import json
from pathlib import Path

import joblib
import pandas as pd

from src.preprocessing import FEATURES, TARGET
from src.modeling import evaluate_model

def main():

    # Load validation dataset
    validation = pd.read_csv(
        "data/processed/validation.csv"
    )

    X_val = validation[FEATURES]
    y_val = validation[TARGET]

    # Load the trusted trained pipeline
    pipeline = joblib.load(
        "models/candidate.joblib"
    )
    
    # Generate predictions
    predictions = pipeline.predict(X_val)
    
    # Calculate regression metrics
    metrics = evaluate_model(
        y_val,
        predictions
    )

    # Save metrics for DVC
    metrics_path = Path(
        "reports/validation_metrics.json"
    )
    
    metrics_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    with metrics_path.open("w", encoding="utf-8", newline="\n") as file:
        json.dump(
            metrics,
            file,
            indent=4,
            allow_nan=False
        )

    print("\n=== VALIDATION RESULTS ===")
    print(f"Validation rows: {len(X_val)}")

    for metric, value in metrics.items():
        print(f"{metric.upper()}: {value:.4f}")

    print(f"Saved metrics: {metrics_path}")


if __name__ == "__main__":
    main()