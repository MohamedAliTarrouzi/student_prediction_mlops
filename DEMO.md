# ScholarOps — presentation walkthrough (8–12 minutes)

Everything shown here was run on the development machine on 10 December 2026. Numbers quoted are from committed reports; do not present historical measurements as live ones.

## 0. Before the presentation (≈15 min earlier)

**Free disk space on C: first.** On 10 December C: had ≈0.23 GB free, which made Node crash with out-of-memory. If you agree, `npm cache clean --force` and `python -m pip cache purge` reclaim ≈11 GB.

Open five PowerShell terminals at the repository root and run `.venv\Scripts\Activate.ps1` in each Python terminal.

```powershell
# T1 — MLflow (registry + experiments)
mlflow server --backend-store-uri sqlite:///database/mlflow.db --artifacts-destination ./mlartifacts --host 127.0.0.1 --port 5000

# T2 — FastAPI (0.0.0.0 so the phone can reach it; trusted Wi-Fi only)
python -m uvicorn api.main:app --host 0.0.0.0 --port 8000

# T3 — web
cd frontend; npm.cmd run dev                 # http://localhost:5173

# T4 — mobile
cd mobile; npx.cmd expo start                # QR code for Expo Go (SDK 58)

# T5 — checks / commands during the talk
Invoke-RestMethod http://127.0.0.1:8000/health
ipconfig                                     # note the Wi-Fi IPv4 for the phone
```

Have open in a browser: MLflow UI `http://127.0.0.1:5000`, ScholarOps `http://localhost:5173`, Swagger `http://127.0.0.1:8000/docs`, and `reports/MODEL_CARD.md`. Keep the API key at hand (from `.env`) but do not show it on screen.

## 1. Objective (1 min)

Predict a student's exam score (regression) and run it through a complete, reproducible MLOps lifecycle: versioned data, tracked experiments, quality gates, a registered champion, a secured API, web and mobile clients, explainability, fairness auditing, monitoring and deployment. Educational demo, synthetic dataset — not for decisions about real students.

## 2. Dataset and features (1 min)

6,607 rows, 19 inputs (6 numerical, 13 categorical), target `Exam_Score`. Deterministic split (seed 42): 5,285 train / 661 validation / 661 test. Show `src/preprocessing.py` (feature lists) and `params.yaml` (`data:` section).

## 3. Git + DVC versioning and the DAG (1 min) — do not run training

```powershell
git log --oneline -12
dvc dag
dvc status          # "Data and pipelines are up to date."
```

Explain prepare → train → evaluate, `dvc.lock` hashes, and that the raw CSV lives in DVC, not Git. **Do not run `dvc repro` or `dvc exp run`.**

## 4. MLflow experiments and model selection (1.5 min)

In the MLflow UI show the experiment runs and compare on the validation set:

| Model | MAE | RMSE | R² |
|---|---:|---:|---:|
| H2O stacked ensemble | 0.5222 | 2.1932 | 0.7113 |
| **Linear Regression** | **0.5187** | 2.1946 | 0.7109 |
| FLAML LightGBM | 0.7154 | 2.2824 | 0.6873 |
| Random Forest | 1.1666 | 2.4943 | 0.6265 |

Why Linear Regression: best MAE, RMSE within ≈0.06% of H2O, fully interpretable, no Java runtime to serve. Chosen on validation evidence **before** the test set was used.

## 5. Champion v1 and quality gates (1 min)

Models → `student_performance_regressor` → version 1, alias `champion`, tags `quality_gate=PASS`. Historical final test (661 rows, run once): MAE 0.3944, RMSE 1.3934, R² 0.8556 against gates MAE ≤ 0.75, RMSE ≤ 2.30, R² ≥ 0.68 → PASS (`reports/final_test_metrics.json`).

## 6. Web prediction (1.5 min)

ScholarOps → connect with the key → **Overview** (readiness, recent metrics) → **New prediction**: point out the 19 fields come from `/v1/features`. Enter the first validation record:

| Field | Value | Field | Value |
|---|---|---|---|
| Hours Studied | 30 | Internet Access | Yes |
| Attendance | 79 | Family Income | Low |
| Sleep Hours | 9 | Teacher Quality | Medium |
| Previous Scores | 60 | School Type | Public |
| Tutoring Sessions | 1 | Peer Influence | Neutral |
| Physical Activity | 3 | Learning Disabilities | No |
| Parental Involvement | Medium | Parental Education Level | High School |
| Access to Resources | High | Distance from Home | Near |
| Extracurricular Activities | No | Gender | Female |
| Motivation Level | Medium | | |

Expected: **69.02** (full precision 69.02486979834691), model v1, latency in ms, "Saved to history". (Values checked against row 1 of `data/processed/validation.csv`; observed score 69.)

## 7. History and safe deletion (1 min)

**Prediction history** → the new record is on top. Delete **only that new demo record**: trash icon → confirmation dialog → *Delete prediction* → success message, list refreshes. Back on New prediction the result now says "Deleted from history". Then open **Clear history**, show that the button stays disabled until `DELETE` is typed, and press **Cancel** — do not clear the real demo history. Mention: parameterized SQL, IDs not reused, shared key = local-operator demo only (no per-user permissions). Optional: Swagger shows `DELETE /v1/history/{prediction_id}` and the required `confirm` parameter.

## 8. Mobile app (1 min)

Phone and laptop on the same private Wi-Fi. Expo Go → scan the QR → base URL `http://<laptop-IP>:8000` → key → Overview → Predict (chips for categories) → History (delete). If the phone cannot connect: check Windows Firewall (Private profile) and the IP; fallback below.

## 9. Responsible AI (1.5 min)

ScholarOps → **Responsible AI** (or `reports/xai/XAI_REPORT.md`, `reports/fairness/FAIRNESS_REPORT.md`):

- SHAP (exact LinearExplainer, validation split, 500-row training background): additivity verified on all 661 rows. Top drivers: Attendance, Hours_Studied, Previous_Scores. Gender ≈ 0.
- Local example: baseline 67.22 + contributions 1.80 = 69.02.
- Fairness (Fairlearn MetricFrame): female MAE 0.72 vs male 0.38 with overlapping 95% intervals, driven by 4 vs 1 large errors; students with learning disabilities over-predicted by 0.34; the model directly uses Family_Income and Learning_Disabilities.
- Say clearly: attributions are not causal; similar metrics would not prove fairness; the dataset is synthetic.

## 10. Automation and deployment (1.5 min)

```powershell
# Prefect monitor (read-only)
.venv-workflows\Scripts\python.exe workflows\champion_monitor.py
```

It checks health, version v1, the recorded acceptance report against `params.yaml`, and latency. On the development history it **fails the latency check** (p95 ≈ 116 ms > 100 ms) — use it to show that monitoring surfaces real issues.

Node-RED (optional, ≈1 min setup): see `workflows/README.md`; stop the API to show the ALERT.

Docker / Kubernetes: show `compose.yaml`, `Dockerfile`, `deployment/kubernetes/api.yaml` and explain the verified results (exact parity, deletion, history persisted across restart / pod replacement; single replica because of SQLite). Running them live needs Docker Desktop and enough free memory — only do it if rehearsed:

```powershell
# stop the T2 API first (port 8000)
docker compose up -d ; docker compose ps     # web http://localhost:8088
docker compose down
```

CI: show `.github/workflows/ci.yml` — artifact-dependent tests are skipped with a reason, never counted as passing (local CI simulation: 55 passed, 18 skipped). It has not yet run on GitHub unless pushed.

## 11. Limitations and future work (1 min)

Synthetic data of unverified provenance; sensitive attributes used as inputs; single shared API key and plain HTTP; SQLite limits to one replica; no drift monitoring or continuous training; mobile not yet shown on many devices. Future: PostgreSQL, OAuth/roles, HTTPS, registry rollback, drift detection, retraining pipeline with approval gates.

## Fallback plan

| If this fails | Do this instead |
|---|---|
| MLflow server | Show `reports/final_test_metrics.json`, the README comparison table and `reports/MODEL_CARD.md`. The running API keeps its loaded model. |
| API won't start (MLflow down) | Start the containerized API from the exported package: `docker compose up -d api` (needs Docker Desktop) |
| Web dev server | `cd frontend; npm.cmd run build; npm.cmd run preview` (http://localhost:4173 — add that origin to `STUDENT_CORS_ORIGINS` in `.env` and restart the API), or Swagger `/docs` |
| Phone can't reach API | `npx.cmd expo start --web` (http://localhost:8081, base URL `http://127.0.0.1:8000`), or the Android emulator with `http://10.0.2.2:8000` |
| Docker/kind | Present the manifests and the verified results in `PROGRESS.md` §12 |
| Prefect/Node-RED | Show `workflows/README.md` results and `reports/monitoring/champion_monitor.jsonl` (local log) |
| Responsible AI page | Open the Markdown reports and PNG charts in `reports/xai/` and `reports/fairness/` |
| Live prediction differs from 69.02 | Stop: wrong inputs or wrong model. `GET /v1/model-info` must show version 1. |
