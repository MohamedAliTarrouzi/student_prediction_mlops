import hashlib
  
import pandas as pd
import yaml
  
import mlflow
import mlflow.sklearn

from flaml import AutoML
from sklearn.base import clone
from sklearn.model_selection import train_test_split

from src.preprocessing import FEATURES, TARGET
from src.modeling import build_pipeline, evaluate_model


def main():

    with open("params.yaml", "r") as file:
        config = yaml.safe_load(file)

    params = config["flaml"]
    tracking = config["training"]

    mlflow.set_tracking_uri(tracking["tracking_uri"])
    mlflow.set_experiment(tracking["experiment_name"])

    # Load datasets
    train = pd.read_csv("data/processed/train.csv")
    validation = pd.read_csv("data/processed/validation.csv")

    X_train = train[FEATURES]
    y_train = train[TARGET]

    X_val = validation[FEATURES]
    y_val = validation[TARGET]

    # Internal split for hyperparameter optimization
    X_fit, X_tune, y_fit, y_tune = train_test_split(
        X_train,
        y_train,
        test_size=0.2,
        random_state=params["seed"],
    )

    # Reuse our preprocessing
    preprocessor = build_pipeline(None).named_steps["preprocessor"]

    X_fit_encoded = preprocessor.fit_transform(X_fit)
    X_tune_encoded = preprocessor.transform(X_tune)

    automl = AutoML(mlflow_logging=False)

    with open("dvc.lock", "rb") as file:
        data_version = hashlib.sha256(file.read()).hexdigest()

    with mlflow.start_run(run_name="FLAML_AutoML"):

        # Automated model and hyperparameter search
        automl.fit(
            X_train=X_fit_encoded,
            y_train=y_fit.to_numpy(),
            X_val=X_tune_encoded,
            y_val=y_tune.to_numpy(),
            task="regression",
            eval_method="holdout",
            retrain_full=False,
            **params,
        )

        # Rebuild and train the winning configuration
        best_model = clone(automl.model.estimator)

        pipeline = build_pipeline(best_model)
        pipeline.fit(X_train, y_train)

        # Evaluate using our common validation dataset
        predictions = pipeline.predict(X_val)
        metrics = evaluate_model(y_val, predictions)

        # Log configuration and best hyperparameters
        mlflow.log_params(params)

        mlflow.log_params({
            "model_type": "FLAML_AutoML",
            "best_estimator": automl.best_estimator,
            "training_rows": len(X_train),
            "validation_rows": len(X_val),
            "input_features": len(FEATURES),
            "encoding": "one_hot",
            "target": TARGET,
        })

        mlflow.log_params({
            f"best_{key}": value
            for key, value in automl.best_config.items()
        })

        mlflow.log_metric(
            "internal_tuning_rmse",
            float(automl.best_loss),
        )

        mlflow.log_metrics({
            f"val_{key}": value
            for key, value in metrics.items()
        })

        mlflow.set_tag("model_family", "automl")
        mlflow.set_tag("data_version", data_version)

        mlflow.log_artifact("params.yaml")
        mlflow.log_artifact("dvc.lock")

        # Save the fitted preprocessing + model pipeline
        model_info = mlflow.sklearn.log_model(
            pipeline,
            name="model",
            input_example=X_train.head(5),
            serialization_format="cloudpickle",
        )

        print("\n=== BEST FLAML MODEL ===")
        print(f"Estimator: {automl.best_estimator}")
        print(f"Best configuration: {automl.best_config}")
        print(f"Model URI: {model_info.model_uri}")

        for metric, value in metrics.items():
            print(f"{metric.upper()}: {value:.4f}")


if __name__ == "__main__":
    main()
