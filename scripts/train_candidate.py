from pathlib import Path

import joblib
import pandas as pd
import yaml

from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor

from src.preprocessing import FEATURES, TARGET
from src.modeling import build_pipeline

def main():

    # Load configuration
    with open("params.yaml", "r") as file:
        config = yaml.safe_load(file)

    params = config["candidate"]

    # Load training dataset
    train = pd.read_csv("data/processed/train.csv")

    X_train = train[FEATURES]
    y_train = train[TARGET]

    # Select candidate model
    model_type = params["model_type"]

    if model_type == "LinearRegression":
        model = LinearRegression(
            **params["linear_regression"]
        )

    elif model_type == "RandomForest":
        model = RandomForestRegressor(
            **params["random_forest"]
        )

    else:
        raise ValueError(
            f"Unsupported model type: {model_type}"
        )

    # Build and train the complete pipeline
    pipeline = build_pipeline(model)

    pipeline.fit(X_train, y_train)

    # Save the trained pipeline
    model_path = Path("models/candidate.joblib")

    model_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    joblib.dump(pipeline, model_path)

    print("\n=== CANDIDATE TRAINING COMPLETED ===")
    print(f"Model: {model_type}")
    print(f"Training rows: {len(X_train)}")
    print(f"Input features: {len(FEATURES)}")
    print(f"Saved model: {model_path}")


if __name__ == "__main__":
    main()