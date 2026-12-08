import argparse

import mlflow

from mlflow.tracking import MlflowClient

def main():

    parser = argparse.ArgumentParser()
    parser.add_argument("--evaluation-run-id", required=True)
    args = parser.parse_args()
    
    mlflow.set_tracking_uri("http://127.0.0.1:5000")

    client = MlflowClient()

    evaluation = client.get_run(args.evaluation_run_id)
    
    if (
        evaluation.info.status != "FINISHED"
        or evaluation.data.tags.get("test_gate") != "PASS"
    ):
        raise RuntimeError("Final test quality gate not satisfied.")
    
    model_uri = evaluation.data.tags["candidate_model_uri"]
    
    model_name = "student_performance_regressor"
    
    # Register the exact evaluated model
    registered = mlflow.register_model(
        model_uri=model_uri,
        name=model_name
    )
    
    version = registered.version

    # Record approval information
    client.set_model_version_tag(
        model_name, version, "quality_gate", "PASS"
    )
    
    client.set_model_version_tag(
        model_name, version, "evaluation_run_id",
        args.evaluation_run_id
    )
    
    for metric, value in evaluation.data.metrics.items():

        client.set_model_version_tag(
            model_name, version, metric, str(value)
        )
    
    # First champion promotion
    client.set_registered_model_alias(
        model_name, "champion", version
    )
    
    print("\n=== MODEL REGISTRATION ===")
    print("Model name:", model_name)
    print("Version:", version)
    print("Alias: champion")
    print(f"Model URI: models:/{model_name}@champion")


if __name__ == "__main__":
    main()