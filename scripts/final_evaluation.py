import argparse
import hashlib
import json
from pathlib import Path

import joblib
import mlflow
import mlflow.pyfunc
import numpy as np
import pandas as pd
import yaml

from mlflow.tracking import MlflowClient
from src.preprocessing import FEATURES, TARGET
from src.modeling import evaluate_model
from scripts.quality_gate import check_quality
from scripts.run_project import sha256_file


def main():

    parser = argparse.ArgumentParser()
    parser.add_argument("--parent-run-id", required=True)
    args = parser.parse_args()

    mlflow.set_tracking_uri("http://127.0.0.1:5000")

    client = MlflowClient()
    
    
    # Verify the candidate's parent run
    parent = client.get_run(args.parent_run_id)

    if (
        parent.info.status != "FINISHED"
        or parent.data.tags.get("quality_gate") != "PASS"
        or parent.data.params.get("gate_profile") != "standard"
        or parent.data.tags.get("git_dirty", "").lower() != "false"
    ):
        raise RuntimeError(
            "A successful standard run from clean Git source is required."
        )

    model_uri = parent.data.tags["candidate_model_uri"]

    print("Accepted model:", model_uri)

    # Verify the model's origin
    logged = client.get_logged_model(
        model_uri.removeprefix("models:/")
    )

    child_id = logged.source_run_id
    source_parent = client.get_parent_run(child_id)

    if (
        source_parent is None
        or source_parent.info.run_id != args.parent_run_id
    ):
        raise RuntimeError("Model lineage mismatch.")

    # Verify the original DVC artifact
    lineage_path = client.download_artifacts(
        child_id, "lineage.json"
    )

    lineage = json.loads(
        Path(lineage_path).read_text(encoding="utf-8")
    )

    if sha256_file("models/candidate.joblib") != lineage["model_sha256"]:
        raise RuntimeError("Local candidate has changed.")

    if sha256_file("data/processed/validation.csv") != lineage["validation_sha256"]:
        raise RuntimeError("Validation dataset has changed.")

    # Reload both trusted models
    logged_model = mlflow.pyfunc.load_model(model_uri)
    local_model = joblib.load("models/candidate.joblib")

    # Verify prediction consistency
    validation = pd.read_csv("data/processed/validation.csv")

    X_val = validation[FEATURES]

    np.testing.assert_allclose(
        logged_model.predict(X_val),
        local_model.predict(X_val),
        rtol=1e-10,
        atol=1e-10
    )

    print("\nModel reload verification: PASS")

    # Load the previously recorded configuration
    params_path = client.download_artifacts(
        child_id, "params.yaml"
    )

    config = yaml.safe_load(
        Path(params_path).read_text(encoding="utf-8")
    )

    thresholds = config["quality_gate"]["standard"]

    # Verify the reserved test dataset against the original lockfile
    lock_path = client.download_artifacts(
        child_id, "dvc.lock"
    )

    lock = yaml.safe_load(
        Path(lock_path).read_text(encoding="utf-8")
    )

    test_path = Path("data/processed/test.csv")

    expected_md5 = next(
        item["md5"]
        for item in lock["stages"]["prepare"]["outs"]
        if item["path"].replace("\\", "/")
        == "data/processed/test.csv"
    )

    actual_md5 = hashlib.md5(
        test_path.read_bytes()
    ).hexdigest()

    if actual_md5 != expected_md5:
        raise RuntimeError("Reserved test dataset has changed.")
    
    # Final test evaluation
    with mlflow.start_run(
        experiment_id=parent.info.experiment_id,
        run_name="Final_Test_Evaluation"
    ) as run:

        test = pd.read_csv(test_path)

        X_test = test[FEATURES]
        y_test = test[TARGET]

        predictions = logged_model.predict(X_test)

        metrics = evaluate_model(y_test, predictions)

        passed, checks = check_quality(metrics, thresholds)

        status = "PASS" if passed else "FAIL"

        mlflow.log_metrics({
            f"test_{key}": value
            for key, value in metrics.items()
        })

        mlflow.log_params(thresholds)

        mlflow.log_param("test_rows", len(test))
        
        mlflow.set_tags({
            "candidate_parent_run_id": args.parent_run_id,
            "candidate_model_uri": model_uri,
            "test_gate": status,
            "test_sha256": sha256_file(test_path),
        })

        report = {
            "evaluation_run_id": run.info.run_id,
            "candidate_parent_run_id": args.parent_run_id,
            "model_uri": model_uri,
            "test_rows": len(test),
            "metrics": metrics,
            "quality_gate": status,
            "checks": checks,
        }

        report_path = Path("reports/final_test_metrics.json")
        
        
        report_path.write_text(
            json.dumps(report, indent=4, allow_nan=False),
            encoding="utf-8",
            newline="\n"
        )

        mlflow.log_artifact(str(report_path))
        
        print("\n=== FINAL TEST EVALUATION ===")
        print("Test rows:", len(test))

        for name, value in metrics.items():
            print(f"{name.upper()}: {value:.5f}")

        print("Test quality gate:", status)
        print("Evaluation run ID:", run.info.run_id)

        if not passed:
            raise RuntimeError(
                "Candidate did not satisfy final acceptance criteria."
            )

        print("Candidate eligible for registration.")


if __name__ == "__main__":
    main()