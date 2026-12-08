import json
import time

import numpy as np
import pandas as pd
import requests
import mlflow
import mlflow.pyfunc

from src.preprocessing import FEATURES

def main():

    mlflow.set_tracking_uri("http://127.0.0.1:5000")

    url = "http://127.0.0.1:5001/invocations"

    validation = pd.read_csv(
        "data/processed/validation.csv"
    )

    sample = validation[FEATURES].head(1)

    payload = {
        "dataframe_records": json.loads(
            sample.to_json(orient="records")
        )
    }

    model = mlflow.pyfunc.load_model(
        "models:/student_performance_regressor@champion"
    )

    expected = model.predict(sample)

    with requests.Session() as session:

        # Warm-up
        for _ in range(3):

            response = session.post(
                url, json=payload, timeout=30
            )

            response.raise_for_status()

        latencies = []

        for _ in range(30):

            start = time.perf_counter()

            response = session.post(
                url, json=payload, timeout=30
            )

            response.raise_for_status()

            elapsed = time.perf_counter() - start

            latencies.append(elapsed * 1000)

        predictions = response.json()["predictions"]

        np.testing.assert_allclose(
            predictions, expected,
            rtol=1e-10, atol=1e-10
        )

    print("\n=== INFERENCE BENCHMARK ===")
    print("Requests: 30")
    print("Prediction:", predictions)
    print("Prediction consistency: PASS")
    print(f"Mean latency: {np.mean(latencies):.2f} ms")
    print(f"P50 latency: {np.percentile(latencies, 50):.2f} ms")
    print(f"P95 latency: {np.percentile(latencies, 95):.2f} ms")
    print(f"Maximum latency: {np.max(latencies):.2f} ms")


if __name__ == "__main__":
    main()