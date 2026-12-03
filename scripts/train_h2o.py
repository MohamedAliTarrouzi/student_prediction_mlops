
import hashlib
from pathlib import Path

import pandas as pd
import yaml

import h2o
from h2o.automl import H2OAutoML

import mlflow
import mlflow.h2o
from mlflow.models import infer_signature

from src.preprocessing import (
    FEATURES,
    TARGET,
    CATEGORICAL_FEATURES,
)

from src.modeling import evaluate_model


def main():

    # Load configuration
    with open("params.yaml", "r") as file:
        config = yaml.safe_load(file)

    params = config["h2o"]
    tracking = config["training"]

    # Configure MLflow
    mlflow.set_tracking_uri(tracking["tracking_uri"])
    mlflow.set_experiment(tracking["experiment_name"])

    # Initialize H2O
    h2o.init(
        max_mem_size=params["max_mem_size"]
    )

    # Explicitly identify categorical columns
    column_types = {
        col: "enum"
        for col in CATEGORICAL_FEATURES
    }

    # Load the same versioned datasets
    train = h2o.import_file(
        str(Path("data/processed/train.csv").resolve()),
        col_types=column_types,
    )

    validation = h2o.import_file(
        str(Path("data/processed/validation.csv").resolve()),
        col_types=column_types,
    )

    # Configure AutoML
    automl = H2OAutoML(
        max_models=params["max_models"],
        nfolds=params["nfolds"],
        seed=params["seed"],
        sort_metric=params["sort_metric"],
        exclude_algos=params["exclude_algos"],
    )

    # Identify the data version
    with open("dvc.lock", "rb") as file:
        data_version = hashlib.sha256(
            file.read()
        ).hexdigest()

    with mlflow.start_run(run_name="H2O_AutoML"):

        # Train candidate models
        automl.train(
            x=FEATURES,
            y=TARGET,
            training_frame=train,
            leaderboard_frame=validation,
        )

        # Get the best model
        leader = automl.leader

        # Retrieve the leaderboard
        leaderboard = automl.leaderboard.as_data_frame()

        print("\n=== H2O LEADERBOARD ===")
        print(leaderboard.to_string(index=False))

        # Evaluate the leader on validation data
        predictions = leader.predict(
            validation
        ).as_data_frame()["predict"]

        y_val = validation[TARGET].as_data_frame()[TARGET]

        metrics = evaluate_model(y_val, predictions)

        # Log configuration
        mlflow.log_params(params)

        mlflow.log_params({
            "model_type": "H2O_AutoML",
            "leader_algorithm": leader.algo,
            "leader_model_id": leader.model_id,
            "training_rows": train.nrows,
            "validation_rows": validation.nrows,
            "input_features": len(FEATURES),
            "target": TARGET,
        })

        # Log metrics
        mlflow.log_metrics({
            f"val_{key}": value
            for key, value in metrics.items()
        })

        # Log metadata
        mlflow.set_tag("model_family", "automl")
        mlflow.set_tag("data_version", data_version)

        # Log artifacts
        mlflow.log_artifact("params.yaml")
        mlflow.log_artifact("dvc.lock")

        mlflow.log_text(
            leaderboard.to_csv(index=False),
            "h2o_leaderboard.csv",
        )

        # Define model input/output signature
        input_example = pd.read_csv(
            "data/processed/train.csv"
        )[FEATURES].head(5)

        signature = infer_signature(
            input_example,
            predictions.to_numpy(),
        )

        # Save the best H2O model in MLflow
        model_info = mlflow.h2o.log_model(
            leader,
            name="model",
            signature=signature,
            input_example=input_example,
        )

        print("\n=== BEST H2O MODEL ===")
        print(f"Algorithm: {leader.algo}")
        print(f"Model ID: {leader.model_id}")
        print(f"Model URI: {model_info.model_uri}")

        for metric, value in metrics.items():
            print(f"{metric.upper()}: {value:.4f}")


if __name__ == "__main__":
    main()
