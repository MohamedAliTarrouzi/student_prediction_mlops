# Monitoring workflows

Both workflows are **read-only**: they send GET requests and read existing reports. They never post predictions, train, run DVC, or change the MLflow registry. They demonstrate orchestration and monitoring, not continuous training.

## Prefect — `champion_monitor.py`

Tasks: API readiness (`/health`, 3 retries) → model metadata (`/v1/model-info`) → deployed name/version check (expected `student_performance_regressor` v1) → read `reports/final_test_metrics.json` → re-check it against `quality_gate.standard` in `params.yaml` → recent inference latency from saved history (p95 limit, default 100 ms) → record result (`reports/monitoring/champion_monitor.jsonl`, git-ignored, plus a Prefect markdown artifact) → fail the run if any check fails.

Prefect lives in its own venv so its dependencies cannot disturb the API's pinned stack:

```powershell
# one-time setup (from the repo root)
py -3.11 -m venv .venv-workflows
.venv-workflows\Scripts\python.exe -m pip install -r workflows\requirements.txt

# run (API key is read from $env:STUDENT_API_KEY or the root .env; never printed)
$env:SCHOLAROPS_API_URL = "http://127.0.0.1:8000"
.venv-workflows\Scripts\python.exe workflows\champion_monitor.py

# optional UI with run history
.venv-workflows\Scripts\prefect.exe server start    # http://127.0.0.1:4200
```

Without a running Prefect server the flow uses a temporary local one automatically.

Verified on 10 December 2026:
- Against the Docker API (port 8002): all 4 checks passed, flow state `Completed`.
- Against the development API (port 8000): the latency check **failed** — p50 13.2 ms but p95 115.8 ms (max 226 ms) over 38 saved predictions. That is a real observation (a few slow outlier requests), reported rather than hidden; pass a different limit with the `latency_p95_limit_ms` flow parameter if the team agrees on another threshold.
- Against an unreachable port: the health task retried, failed, and the flow ended `Failed`.

## Node-RED — `node-red/scholarops_monitor_flow.json`

Flow: inject every 30 s (and on deploy) → GET `/health` → evaluate readiness (node status green/red, consecutive-failure counter) → debug output, or an **ALERT** (warning + console log) when unavailable. A second, authenticated branch checks `/v1/model-info` for champion v1. `GET /scholarops/status` on the Node-RED port returns the latest results as JSON.

The API key is **not** in the flow; it is read from the `STUDENT_API_KEY` environment variable of the Node-RED process. The metadata check is skipped if it is not set.

```powershell
# from the repo root, in PowerShell
$env:SCHOLAROPS_API_URL = "http://127.0.0.1:8000"
$env:STUDENT_API_KEY = (Get-Content .env | Select-String '^STUDENT_API_KEY=').Line.Split('=',2)[1]
npx.cmd --yes node-red@4          # editor at http://127.0.0.1:1880
```

Import: editor menu (☰) → *Import* → select `workflows/node-red/scholarops_monitor_flow.json` → *Import* → **Deploy**. Watch the debug sidebar, or open `http://127.0.0.1:1880/scholarops/status`. To demonstrate an alert, stop the API; within 30 s the health node turns red and an ALERT appears.

Verified on 10 December 2026 with Node-RED 4 (via `npx`) against the Docker API: health and champion checks green; stopping the container produced an ALERT and `consecutiveFailures: 1`; restarting it recovered.
