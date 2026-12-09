import json
import math

from pathlib import Path
from datetime import datetime, timezone
from time import perf_counter

import numpy as np
import pandas as pd
import requests

from api.config import load_settings
from src.preprocessing import FEATURES

BASE_URL = "http://127.0.0.1:8000"

WARMUP_REQUESTS = 3
BENCHMARK_REQUESTS = 30

REFERENCE_SCORE = 69.02486979834691

def summarize(values):

    return {
        "mean_ms": round(float(np.mean(values)), 3),
        "p50_ms": round(float(np.percentile(values, 50)), 3),
        "p95_ms": round(float(np.percentile(values, 95)), 3),
        "max_ms": round(float(np.max(values)), 3)
    }
    
def predict(session, payload):

    start = perf_counter()

    response = session.post(
        f"{BASE_URL}/v1/predict",
        json=payload,
        timeout=30
    )

    elapsed_ms = (
        perf_counter() - start
    ) * 1000

    response.raise_for_status()

    assert response.status_code == 201

    result = response.json()

    assert result["model_version"] == "1"

    assert math.isclose(
        result["predicted_score"],
        REFERENCE_SCORE,
        rel_tol=1e-10,
        abs_tol=1e-10
    )

    assert math.isfinite(result["inference_ms"])

    return elapsed_ms, result["inference_ms"]

def main():

    settings = load_settings()

    sample = pd.read_csv(
        "data/processed/validation.csv",
        nrows=1
    )

    payload = sample[FEATURES].to_dict(
        orient="records"
    )[0]

    http_latencies = []
    inference_latencies = []

    with requests.Session() as session:

        session.headers.update({
            "X-API-Key": settings.api_key
        })

        # Warm-up
        for _ in range(WARMUP_REQUESTS):

            predict(session, payload)

        # Measurements
        for _ in range(BENCHMARK_REQUESTS):

            http_ms, inference_ms = predict(
                session, payload
            )

            http_latencies.append(http_ms)
            inference_latencies.append(inference_ms)

    report = {
        "created_at": datetime.now(
            timezone.utc
        ).isoformat(),
        "model_name": settings.model_name,
        "model_version": "1",
        "warmup_requests": WARMUP_REQUESTS,
        "benchmark_requests": BENCHMARK_REQUESTS,
        "reference_prediction": REFERENCE_SCORE,
        "prediction_consistency": "PASS",
        "http_latency": summarize(http_latencies),
        "model_inference": summarize(
            inference_latencies
        )
    }

    output = Path("reports/api_benchmark.json")

    output.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    output.write_text(
        json.dumps(report, indent=4),
        encoding="utf-8"
    )

    print(json.dumps(report, indent=4))

    print("\nBenchmark completed successfully.")


if __name__ == "__main__":

    main()
    
    