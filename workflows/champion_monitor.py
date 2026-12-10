"""Prefect flow: read-only monitoring of the deployed champion.

What it does (GET requests and file reads only):
  1. checks API readiness (/health)
  2. retrieves model metadata (/v1/model-info)
  3. verifies the deployed name/version against the approved champion
  4. reads the existing final acceptance report (reports/final_test_metrics.json)
  5. re-checks it against the quality-gate thresholds in params.yaml
  6. summarises recent inference latency from saved prediction history
  7. records the result (reports/monitoring/champion_monitor.jsonl + Prefect artifact)
  8. fails the flow run if any check fails

It never posts predictions, trains, runs DVC, or touches the model registry.
This demonstrates orchestration and monitoring, not continuous training.

    .venv-workflows\\Scripts\\python.exe workflows\\champion_monitor.py
"""

import json
import os
import statistics

from datetime import datetime, timezone
from pathlib import Path

import httpx
import yaml

from prefect import flow, get_run_logger, task
from prefect.artifacts import create_markdown_artifact

PROJECT_ROOT = Path(__file__).resolve().parents[1]
EXPECTED_MODEL = "student_performance_regressor"
EXPECTED_VERSION = "1"
LATENCY_P95_WARN_MS = 100.0
RESULT_LOG = PROJECT_ROOT / "reports" / "monitoring" / "champion_monitor.jsonl"


def api_key() -> str:

    """STUDENT_API_KEY from the environment, else from the local .env file."""

    key = os.getenv("STUDENT_API_KEY", "").strip()

    if not key:
        env_file = PROJECT_ROOT / ".env"
        if env_file.is_file():
            for line in env_file.read_text(encoding="utf-8").splitlines():
                name, _, value = line.partition("=")
                if name.strip() == "STUDENT_API_KEY":
                    key = value.strip().strip('"').strip("'")

    if not key:
        raise RuntimeError("STUDENT_API_KEY is not configured.")

    return key


# Safe, idempotent reads: retried.
@task(retries=3, retry_delay_seconds=5)
def check_health(base_url: str) -> dict:

    response = httpx.get(f"{base_url}/health", timeout=10)
    body = response.json()

    if response.status_code != 200 or not body.get("model_ready"):
        raise RuntimeError(f"API not ready: HTTP {response.status_code}")

    get_run_logger().info("API ready: %s v%s", body.get("model_name"), body.get("model_version"))
    return body


@task(retries=2, retry_delay_seconds=5)
def get_model_info(base_url: str, key: str) -> dict:

    response = httpx.get(f"{base_url}/v1/model-info", headers={"X-API-Key": key}, timeout=10)
    response.raise_for_status()
    return response.json()


@task
def verify_version(info: dict) -> dict:

    passed = info["model_name"] == EXPECTED_MODEL and str(info["model_version"]) == EXPECTED_VERSION
    get_run_logger().info("Deployed %s v%s (expected v%s): %s",
                          info["model_name"], info["model_version"], EXPECTED_VERSION,
                          "OK" if passed else "MISMATCH")
    return {"check": "deployed_version", "passed": passed,
            "detail": f"{info['model_name']} v{info['model_version']} alias {info['model_alias']}"}


@task
def read_acceptance_report() -> dict:

    return json.loads((PROJECT_ROOT / "reports" / "final_test_metrics.json").read_text(encoding="utf-8"))


@task
def check_quality_gate(report: dict) -> dict:

    """Re-check the recorded final metrics against the configured thresholds."""

    gate = yaml.safe_load((PROJECT_ROOT / "params.yaml").read_text(encoding="utf-8"))["quality_gate"]["standard"]
    metrics = report["metrics"]
    checks = {
        "mae": metrics["mae"] <= gate["max_mae"],
        "rmse": metrics["rmse"] <= gate["max_rmse"],
        "r2": metrics["r2"] >= gate["min_r2"],
    }
    passed = all(checks.values()) and report.get("quality_gate") == "PASS"
    get_run_logger().info("Recorded final metrics MAE %.4f RMSE %.4f R2 %.4f -> %s",
                          metrics["mae"], metrics["rmse"], metrics["r2"], "PASS" if passed else "FAIL")
    return {"check": "quality_gate", "passed": passed,
            "detail": f"MAE {metrics['mae']:.4f}<={gate['max_mae']}, RMSE {metrics['rmse']:.4f}<={gate['max_rmse']}, "
                      f"R2 {metrics['r2']:.4f}>={gate['min_r2']}"}


@task(retries=2, retry_delay_seconds=5)
def latency_statistics(base_url: str, key: str, p95_limit_ms: float) -> dict:

    response = httpx.get(f"{base_url}/v1/history", headers={"X-API-Key": key},
                         params={"limit": 100, "offset": 0}, timeout=10)
    response.raise_for_status()
    values = sorted(record["inference_ms"] for record in response.json())

    if not values:
        get_run_logger().warning("No saved predictions yet: latency not assessed.")
        return {"check": "inference_latency", "passed": True, "records": 0,
                "detail": "no saved predictions to assess"}

    p95 = values[min(len(values) - 1, int(round(0.95 * (len(values) - 1))))]
    stats = {"records": len(values), "mean_ms": round(statistics.fmean(values), 3),
             "p50_ms": round(statistics.median(values), 3), "p95_ms": round(p95, 3), "max_ms": round(values[-1], 3)}
    passed = p95 <= p95_limit_ms
    get_run_logger().info("Recent inference latency: %s", stats)
    return {"check": "inference_latency", "passed": passed, **stats,
            "detail": f"p95 {stats['p95_ms']} ms over {len(values)} saved predictions (limit {p95_limit_ms} ms)"}


@task
def record_result(base_url: str, checks: list[dict]) -> dict:

    result = {
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "api": base_url,
        "status": "PASS" if all(check["passed"] for check in checks) else "FAIL",
        "checks": checks,
    }
    RESULT_LOG.parent.mkdir(parents=True, exist_ok=True)
    with RESULT_LOG.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(result) + "\n")

    rows = "\n".join(f"| {c['check']} | {'PASS' if c['passed'] else 'FAIL'} | {c['detail']} |" for c in checks)
    create_markdown_artifact(
        key="champion-monitor",
        markdown=f"# Champion monitor: {result['status']}\n\n| Check | Result | Detail |\n|---|---|---|\n{rows}\n",
        description="Read-only champion monitoring result",
    )
    return result


@flow(name="champion-monitor", log_prints=True)
def champion_monitor(
    base_url: str = os.getenv("SCHOLAROPS_API_URL", "http://127.0.0.1:8000"),
    latency_p95_limit_ms: float = LATENCY_P95_WARN_MS,
) -> dict:

    logger = get_run_logger()
    key = api_key()
    checks: list[dict] = []

    try:
        health = check_health(base_url)
        checks.append({"check": "api_health", "passed": True,
                       "detail": f"{health['model_name']} v{health['model_version']} ready"})
    except Exception as exc:  # recorded, then the flow fails below
        checks.append({"check": "api_health", "passed": False, "detail": type(exc).__name__})

    if checks[0]["passed"]:
        checks.append(verify_version(get_model_info(base_url, key)))
        checks.append(latency_statistics(base_url, key, latency_p95_limit_ms))

    checks.append(check_quality_gate(read_acceptance_report()))
    result = record_result(base_url, checks)

    if result["status"] != "PASS":
        failed = [check["check"] for check in checks if not check["passed"]]
        logger.error("Champion monitor failed: %s", failed)
        raise RuntimeError(f"Champion monitoring failed: {failed}")

    logger.info("Champion monitor passed all %d checks.", len(checks))
    return result


if __name__ == "__main__":
    champion_monitor()
