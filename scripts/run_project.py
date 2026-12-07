import argparse
import hashlib
import json
import math
import os
import platform
import subprocess
import sys

from pathlib import Path
from importlib.metadata import version

import joblib
import pandas as pd
import yaml
import mlflow
import mlflow.sklearn

from mlflow.models import infer_signature
from src.preprocessing import FEATURES, TARGET
from scripts.quality_gate import check_quality

def sha256_file(path):

    return hashlib.sha256(
        Path(path).read_bytes()
    ).hexdigest()
    
def git_command(*args):

    return subprocess.check_output(
        ["git", *args],
        text=True
    ).strip()
    
def main():

    # Parse MLflow Project parameters
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--gate-profile",
        choices=["standard", "strict_demo"],
        default="standard"
    )

    args = parser.parse_args()
    
    # Load configuration
    with open("params.yaml", encoding="utf-8") as file:
        config = yaml.safe_load(file)

    training = config["training"]
    candidate = config["candidate"]
    thresholds = config["quality_gate"][args.gate_profile]

    model_type = candidate["model_type"]

    # Configure MLflow
    mlflow.set_tracking_uri(
        os.environ.get(
            "MLFLOW_TRACKING_URI",
            training["tracking_uri"]
        )
    )

    mlflow.set_experiment(
        training["experiment_name"]
    )

    # Parent run
    with mlflow.start_run(
        run_name="Candidate_DVC_Project"
    ) as parent_run:
        
        experiment_id = parent_run.info.experiment_id

        mlflow.set_tags({
            "pipeline": "DVC",
            "model_family": "candidate",
            "git_commit": git_command("rev-parse", "HEAD"),
            "git_dirty": str(bool(
                git_command("status", "--porcelain")
            )),
            "quality_gate": "NOT_EVALUATED",
        })

        mlflow.log_params({
            "model_type": model_type,
            "gate_profile": args.gate_profile,
            "target": TARGET,
            "input_features": len(FEATURES),
        })
        
        # ==========================================
        # CHILD RUN 1: DVC reproduction and model
        # ==========================================

        with mlflow.start_run(
            run_name="DVC_Candidate",
            experiment_id=experiment_id,
            nested=True
        ):

            print("\n=== DVC PIPELINE ===")

            subprocess.run(
                [sys.executable, "-m", "dvc", "repro"],
                check=True
            )

            # Load the trusted fitted pipeline
            model_path = Path("models/candidate.joblib")

            pipeline = joblib.load(model_path)

            estimator = pipeline.named_steps["model"]

            mlflow.log_params(estimator.get_params())

            mlflow.log_param("model_type", model_type)
            
            # Record exact artifact and data versions
            lineage = {
                "git_commit": git_command("rev-parse", "HEAD"),
                "train_sha256": sha256_file(
                    "data/processed/train.csv"
                ),
                "validation_sha256": sha256_file(
                    "data/processed/validation.csv"
                ),
                "model_sha256": sha256_file(model_path),
                "dvc_lock_sha256": sha256_file("dvc.lock"),
            }

            mlflow.log_dict(lineage, "lineage.json")
            
            mlflow.set_tag(
                "data_version",
                lineage["train_sha256"]
            )
            
            # Record runtime environment
            environment = {
                "python": platform.python_version(),
                "platform": platform.platform(),
                "packages": {
                    name: version(name)
                    for name in [
                        "scikit-learn",
                        "numpy",
                        "pandas",
                        "joblib",
                        "mlflow",
                        "dvc",
                        "pyyaml",
                    ]
                },
            }

            mlflow.log_dict(
                environment,
                "environment.json"
            )

            # Record configuration and DVC metadata
            for path in [
                "params.yaml",
                "dvc.yaml",
                "dvc.lock",
                "requirements.txt",
                "MLproject",
            ]:
                mlflow.log_artifact(path)

            # Model input/output signature
            input_example = pd.read_csv(
                "data/processed/train.csv",
                nrows=5
            )[FEATURES]

            signature = infer_signature(
                input_example,
                pipeline.predict(input_example)
            )

            # Log the complete fitted pipeline
            model_info = mlflow.sklearn.log_model(
                pipeline,
                name="candidate",
                signature=signature,
                input_example=input_example,
                serialization_format="skops",
                skops_trusted_types=(
                    ["sklearn.tree._tree.Tree"]
                    if model_type == "RandomForest"
                    else []
                )
            )

            model_uri = model_info.model_uri

            print(f"Model URI: {model_uri}")

        # Parent run is active again
        mlflow.set_tag("candidate_model_uri", model_uri)
        
        # ==========================================
        # CHILD RUN 2: Validation and quality gate
        # ==========================================

        with mlflow.start_run(
            run_name="Validation_Quality_Gate",
            experiment_id=experiment_id,
            nested=True
        ):

            metrics_path = Path(
                "reports/validation_metrics.json"
            )

            with metrics_path.open(encoding="utf-8") as file:
                metrics = json.load(file)

            if not all(
                math.isfinite(float(value))
                for value in metrics.values()
            ):
                raise ValueError("Invalid validation metrics")

            logged_metrics = {
                f"val_{key}": value
                for key, value in metrics.items()
            }

            mlflow.log_metrics(logged_metrics)
            mlflow.log_params(thresholds)

            mlflow.set_tag("candidate_model_uri", model_uri)

            mlflow.log_artifact(str(metrics_path))

            passed, checks = check_quality(
                metrics,
                thresholds
            )

            gate_status = "PASS" if passed else "FAIL"

            mlflow.set_tag("quality_gate", gate_status)
            mlflow.log_metric("gate_passed", int(passed))

            mlflow.log_dict(
                {
                    "profile": args.gate_profile,
                    "status": gate_status,
                    "checks": checks,
                },
                "quality_gate.json"
            )

            print("\n=== QUALITY GATE ===")

            for name, result in checks.items():

                status = (
                    "PASS"
                    if result["passed"]
                    else "FAIL"
                )

                print(
                    f"{name.upper()}: "
                    f"{result['value']:.4f} "
                    f"(threshold: {result['threshold']}) "
                    f"-> {status}"
                )
        
        # ==========================================
        # PARENT RUN: Final results and decision
        # ==========================================
        
        mlflow.log_metrics(logged_metrics)
        mlflow.log_metric("gate_passed", int(passed))
        mlflow.set_tag("quality_gate", gate_status)

        print(f"\nQuality gate: {gate_status}")
        print(f"Parent run ID: {parent_run.info.run_id}")

        if not passed:
            raise RuntimeError(
                "Candidate rejected by quality gate."
            )

        print("Candidate accepted for future final evaluation.")


if __name__ == "__main__":
    main()
