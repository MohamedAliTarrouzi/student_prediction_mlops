# Student Performance Prediction - MLOps

An academic, two-person project demonstrating the end-to-end machine learning lifecycle through student exam-score prediction. It builds on the team's earlier student prediction application, using a new dataset and an MLOps-oriented architecture.

**Current checkpoint (10 December 2026):** the full application stack is implemented and verified locally — FastAPI backend with prediction-history deletion, ScholarOps React web app, React Native (Expo) mobile app, SHAP explainability, Fairlearn audit and model card, Docker/Compose, Prefect and Node-RED monitoring, GitHub Actions CI and a local kind Kubernetes deployment. Verified totals: **73 backend tests** (55 independent of private artifacts), **25 web tests**, web build + lint, mobile type check. The approved champion (`student_performance_regressor` v1, alias `champion`), DVC pipeline, parameters and original final-test report were not changed. See [PROGRESS.md](PROGRESS.md) for evidence and [DEMO.md](DEMO.md) for the presentation walkthrough.

Commits after `0cc4454` are local until pushed by the team.

## Objectives

- Predict `Exam_Score` from academic, personal and environmental factors using regression.
- Version datasets and reproduce pipelines with Git and DVC.
- Compare scikit-learn baselines, H2O AutoML, FLAML and Orange visual workflows; track experiments and register the selected model with MLflow.
- Automate training, evaluation, quality gates and monitoring with DVC, MLflow Projects, Prefect and Node-RED.
- Explain predictions and examine model fairness using XAI and Fairlearn.
- Expose predictions through a secure FastAPI service, a React + TypeScript web frontend, a mandatory React Native + TypeScript mobile application (Expo) and SQLite prediction history.
- Package the application with Docker and demonstrate local Kubernetes deployment using kind and kubectl.
- Add automated tests, reproducible deployment and, where useful, GitHub Actions CI/CD.

## Repositories and dataset

- Current repository: [student_prediction_mlops](https://github.com/MohamedAliTarrouzi/student_prediction_mlops)
- Previous project (reference only): [STUDENT_PREDICTION_PROJECT](https://github.com/MohamedAliTarrouzi/STUDENT_PREDICTION_PROJECT)
- Likely dataset source: [Student Performance Factors (Kaggle)](https://www.kaggle.com/datasets/lainguyn123/student-performance-factors)
- Active file: `data/raw/StudentPerformanceFactors.csv`

The active dataset contains 6,607 rows, 19 input features (6 numerical and 13 categorical), and one numerical target, `Exam_Score`. The previous mathematics, Portuguese and synthetic datasets are no longer part of the active pipeline. The new dataset is reported to be synthetic; confirm its original download, provenance and license before redistribution or claims about real students. The project is an educational demonstration, not a validated system for making decisions about students.

### Data quality and preprocessing

| Check | Result |
|---|---:|
| Raw rows | 6,607 |
| Exact duplicate rows | 0 |
| Missing cells | 235 |
| Missing `Teacher_Quality` | 78 |
| Missing `Parental_Education_Level` | 90 |
| Missing `Distance_from_Home` | 67 |
| Target range | 55-101 |
| Target mean | 67.24 |
| Missing cells after cleaning | 0 |

`src/preprocessing.py` defines the feature schema and reusable cleaning functions. Cleaning selects the expected columns, normalizes categorical whitespace, fills missing categories with `Unknown`, validates numerical conversions, removes exact duplicates and reports scores outside 0-100. The single score of 101 is retained pending clarification.

The prepared CSV files preserve categorical values. Scikit-learn and FLAML use one-hot encoding fitted on training data; H2O uses native categorical features. A fixed random seed (42) produces the following split:

| Dataset | Rows | Purpose |
|---|---:|---|
| Training | 5,285 | Model fitting and internal tuning |
| Validation | 661 | Common model comparison |
| Test | 661 | Reserved final evaluation |
| Total | 6,607 | |

A conventional pass threshold of 50 would yield only one class, so the project uses regression. The test set was excluded from training, tuning and model selection, then used once for the recorded final evaluation of the selected champion on 8 December 2026. Correlation and model explanations should not be interpreted as causal evidence.

## Technology stack

| Component | Technology | Status |
|---|---|---|
| Source control | Git, GitHub | Active; latest milestones committed locally |
| Data/pipeline versioning | DVC | Three stages, isolated experiments, local remote sync and LF fix verified |
| Tracking | MLflow + SQLite | Baselines, AutoML, nested project runs and test evaluation logged |
| Data preparation | pandas, NumPy, scikit-learn, PyYAML | Verified |
| Regression | scikit-learn | Dummy, Linear Regression, Random Forest |
| AutoML | H2O, FLAML, LightGBM | Completed |
| Visual ML | H2O Flow, Orange | Workflows saved and tracked |
| Model lifecycle | MLflow Projects, Registry, Serving | Quality gates, champion v1 and local REST benchmark verified |
| XAI/fairness | SHAP 0.49.1, Fairlearn 0.15.0, permutation importance, PDP/ICE | Reports generated and verified (`reports/xai`, `reports/fairness`, `reports/MODEL_CARD.md`) |
| Workflow automation | Prefect 3.9.6, Node-RED 4 | Read-only monitoring flows executed and verified |
| Backend | FastAPI, Pydantic, Uvicorn | Verified, incl. history deletion and `/v1/insights` |
| Application storage | SQLite | Persistence, pagination and deletion verified; separate from MLflow DB |
| Web client | React 19 + TypeScript + Vite + Tailwind v4 | Implemented; build, lint and 25 tests pass |
| Mobile client | React Native 0.88 + Expo SDK 58 + TypeScript | Implemented; type check, expo-doctor and web bundle pass; API client verified live; native device run not verified |
| Security | Validation, API key, CORS, rate limiting, safe logging, non-root containers | Verified locally; HTTPS and per-user authorization not implemented |
| Containerization | Docker, Docker Compose | Built and verified (parity, deletion, persistence) |
| Orchestration | Kubernetes (kind v0.33, kubectl v1.34) | Deployed and verified locally (probes, PVC, pod recovery) |
| Testing/CI | pytest, Vitest, GitHub Actions | Local suites pass; CI workflow written, not yet run on GitHub |

TP12 cloud deployment is excluded. Orange is implemented in place of KNIME, subject to instructor acceptance. Flask/Django and additional exercises remain conditional on the grading rubric.

## Current workflow

```text
Raw CSV (DVC) -> prepare -> train -> evaluate (validation metrics)
                               |       |
                               |       +-- DVC experiments / metrics
                               +-- models/candidate.joblib

Comparison: scikit-learn / H2O AutoML / FLAML / H2O Flow / Orange
MLflow Project -> DVC repro -> candidate + lineage -> validation quality gate
    PASS -> independent final test + acceptance gate -> Model Registry v1 @champion
         -> MLflow REST serving :5001 [verified]
    FAIL -> reject; log evidence; do not register

Champion v1 -> FastAPI :8000 + SQLite [verified]
            -> React TypeScript web :5173 [verified]
            -> React Native / Expo mobile [verified: type check + live API client]
            -> SHAP + Fairlearn reports, model card [verified]
            -> Prefect + Node-RED monitoring [verified]
            -> Docker Compose :8000/:8088, kind Kubernetes [verified]
```

DVC manages reproducible computation and artifacts; MLflow records the model lifecycle. Candidate training reads only `train.csv`, and routine evaluation reads only `validation.csv`. The orchestration layer logs results even when DVC skips unchanged stages. Final evaluation and registration are explicit, separate commands, not routine DVC stages.

## Model training and validation results

| Model | MAE (lower) | RMSE (lower) | R2 (higher) |
|---|---:|---:|---:|
| H2O Stacked Ensemble | 0.5222 | **2.1932** | **0.7113** |
| Linear Regression | **0.5187** | 2.1946 | 0.7109 |
| FLAML LightGBM | 0.7154 | 2.2824 | 0.6873 |
| Random Forest | 1.1666 | 2.4943 | 0.6265 |
| Dummy Regressor | 2.8325 | 4.0861 | -0.0022 |

These are observed results from the common 661-row validation set, not test-set results. The Dummy Regressor predicts the training mean and provides a minimum-performance reference.

- **H2O:** configured for up to 8 base models, three-fold cross-validation, seed 42, RMSE ranking and a 2 GB JVM heap; DeepLearning and XGBoost are excluded. The observed leaderboard contains 10 models including two stacked ensembles. The leader is a stacked ensemble.
- **FLAML:** searches LightGBM, Random Forest and Extra Trees with a 120-second budget, seed 42 and four jobs. It uses an internal 80/20 split of the training data (4,228 / 1,057 rows), fits the encoder on the internal fitting subset, then refits the winning pipeline on all 5,285 training rows. The observed run completed 180 search iterations and selected LightGBM with 512 estimators. The internal tuning RMSE (1.9334) is not comparable to the common validation RMSE (2.2824). Time-budgeted searches can vary across machines.

**Selected and registered champion: Linear Regression.** H2O has the lowest validation RMSE, but its advantage is only about 0.064%; Linear Regression has the lowest MAE, is easier to explain and does not require Java for serving. The choice was fixed using validation evidence and operational simplicity before final test evaluation. The selected pipeline has now passed both gates and is registered as champion version 1.

### Orange Data Mining (visual regression)

The saved workflow is [`reports/orange/student_performance.ows`](reports/orange/student_performance.ows). The two CSV imports feed Select Columns widgets that set numeric `Exam_Score` as target and the other 19 columns as features. Train data connects to Test and Score's `Data` input, validation data to `Test Data`, and Linear Regression and Random Forest to `Learner`. The `Test on test data` mode uses **validation.csv**, not the final test set. Predictions feed Data Table. The student verified the workflow and saved it for a live demonstration; screenshots are intentionally not included.

| Model | MSE | RMSE | MAE | MAPE | sMAPE | R² |
|---|---:|---:|---:|---:|---:|---:|
| Linear Regression | 4.816 | 2.195 | 0.519 | 0.697 | 0.725 | 0.711 |
| Random Forest | 6.097 | 2.469 | 1.155 | 1.655 | 1.674 | 0.634 |

Values are as displayed by Orange. Linear Regression wins on all displayed metrics and agrees closely with the Python/DVC baseline. Orange's Random Forest defaults/preprocessing may differ from scikit-learn, so its results are not proof of identical configurations. Orange is the chosen low-code demonstration; omitting KNIME assumes the instructor accepts either tool.

### DVC experiments

| Experiment | Configuration | MAE | MSE | RMSE | R² |
|---|---|---:|---:|---:|---:|---:|
| Reference | Linear Regression, intercept enabled | 0.51865 | 4.81631 | 2.19461 | 0.71089 |
| `lr-no-intercept` (`f584850`) | Linear Regression, intercept disabled | 0.51865 | 4.8163 | 2.1946 | 0.71089 |
| `rf-baseline` (`9e51e9c`) | Random Forest, 100 trees, depth 10 | 1.1666 | 6.2218 | 2.4943 | 0.62653 |
| `rf-tuned` (`906f719`) | Random Forest, 200 trees, depth 15 | 1.1051 | 6.0988 | 2.4696 | 0.63391 |

The intercept-free Linear Regression matches the reference at the reported precision; full one-hot encoding can represent a constant even without an explicit intercept. The tuned Random Forest improves over its baseline but remains worse than Linear Regression on validation. Both forest hyperparameters changed together. The isolated experiments preserved the workspace candidate. The repeat `lr-no-intercept-lf` verified the LF normalization fix; its metrics also match the reference. Experiment refs are local and associated with their original Git commits.

### MLflow records

Experiment: `student_performance_regression` (local experiment ID 2 in the observed environment).

| AutoML run | Run ID | Logged model URI |
|---|---|---|
| H2O_AutoML | `3e27b941d2884f2eaf44600faf7c4244` | `models:/m-1ff0c3f9c98044beac656b0d886f0276` |
| FLAML_AutoML | `ad005cb1b776485d9517954e63dccb16` | `models:/m-25a23223078a408ab031ea7c45df77e9` |

These identifiers refer to the original local MLflow store; they are not portable just by cloning GitHub. New runs receive new IDs. The H2O leaderboard, configuration and DVC lockfile are logged as artifacts. FLAML logs its best hyperparameters, internal tuning RMSE, validation metrics and the complete fitted scikit-learn pipeline. Only deserialize trusted model artifacts (especially pickle, joblib and cloudpickle files).

### MLflow Projects and quality gates

| Profile | Max MAE | Max RMSE | Min R² | Observed decision |
|---|---:|---:|---:|---|
| `standard` | 0.75 | 2.30 | 0.68 | PASS |
| `strict_demo` | 0.40 | 2.00 | 0.80 | FAIL (intentional) |

The thresholds are academic demonstration policies, fixed for the final test before opening that split. They are not independently established production requirements. The orchestration script runs `dvc repro`, logs the fitted candidate even when DVC skips stages, and creates nested MLflow runs for the candidate and the validation quality gate. It records Git revision/dirty status, SHA-256 hashes of the training and validation data, model and lockfile, environment versions, parameters, signature, and gate report. The standard run succeeded; the strict run deliberately raised `RuntimeError` after recording its rejection and failed at project level. Neither run alone registers a model.

### Final test and Model Registry

| Metric | Validation (661 rows) | Final test (661 rows) | Standard threshold |
|---|---:|---:|---:|
| MAE | 0.51865 | 0.39444 | ≤ 0.75 |
| MSE | 4.81631 | 1.94161 | — |
| RMSE | 2.19461 | 1.39342 | ≤ 2.30 |
| R² | 0.71089 | 0.85563 | ≥ 0.68 |

All three final acceptance checks passed. The same training-only fitted candidate was reloaded from MLflow, checked against the local DVC pipeline on validation, and evaluated on the independently reserved test split only after candidate selection. The original test MD5 was verified against the logged DVC lockfile. Test performance is better than validation on this split; this does not guarantee generalization to new schools or students. Do not tune or select future competing models using this test set.

| Item | Verified record |
|---|---|
| Official parent run | `6fa62d9d2eb44a2ca49e2f104aa5e4c6` |
| Accepted logged model | `models:/m-4bb6f97d8ec54cc18fb2bdfae2cef7bf` |
| Final evaluation run | `b3fc9ce96e8f48c59e049abc25fb9cce` |
| Registered model | `student_performance_regressor` |
| Registered version | `1` |
| Alias | `champion` |
| Alias URI | `models:/student_performance_regressor@champion` |
| Final report | `reports/final_test_metrics.json` |

The candidate is the fitted scikit-learn Linear Regression pipeline with one-hot preprocessing, `fit_intercept: true`, and all 19 input features. The recorded model URI and Registry alias refer to the local MLflow store, not GitHub. The registered version is the approved academic deployment candidate, not a production certification. No second model version, `challenger` alias or rollback demonstration has been implemented yet.

### MLflow Serving benchmark (8 December 2026)

| Benchmark measure | Observed |
|---|---:|
| Sequential HTTP requests (after 3 warm-up requests) | 30 |
| Sample prediction | 69.02486979834691 |
| Prediction consistency with loaded champion | PASS |
| Mean latency | 24.10 ms |
| P50 latency | 23.53 ms |
| P95 latency | 27.97 ms |
| Maximum latency | 29.89 ms |

Local HTTP inference on `127.0.0.1:5001/invocations` used one validation record per request. This is a single-client sequential benchmark excluding startup and warm-up, not a concurrent load test, production SLA or comparison of all model families.

### FastAPI backend and benchmark (9 December 2026)

The model service resolves the configured `champion` alias through MLflow, loads the exact versioned fitted scikit-learn pipeline once per API process, checks its feature schema and extracts the 13 categorical option lists from the fitted `OneHotEncoder`. Pydantic enforces strict integer/string inputs, rejects extra fields, and the service rejects unsupported categories before inference. Numerical values have schema bounds, including a technical safe-integer ceiling; this is not a domain-validity guarantee. Predictions are not rounded or clipped before persistence.

`PredictionRepository` uses Python's built-in SQLite driver, a connection per operation, parameterized SQL and UTC timestamps. The `predictions` table stores only `id`, `created_at`, `predicted_score`, `model_name`, `model_version` and `inference_ms`; raw student features are not stored. Successful requests return HTTP 201 and a persisted ID. API key checking uses `secrets.compare_digest`, with a sliding-window in-memory limiter (default 120 authenticated requests/minute/process). CORS uses an explicit origin allowlist. Validation responses omit raw input values, internal prediction errors return generic messages, and application logs record IDs, model versions and timings rather than raw inputs or keys.

| Method | Route | Authentication | Purpose |
|---|---|---|---|
| GET | `/` | None | Application identity |
| GET | `/health` | None | Loaded-model readiness; 200 or 503 |
| GET | `/v1/model-info` | `X-API-Key` | Actual model version, alias, estimator and feature counts |
| GET | `/v1/features` | `X-API-Key` | Ordered field names, integer bounds, fitted categorical options |
| POST | `/v1/predict` | `X-API-Key` | Validate 19 inputs, predict, persist and return HTTP 201 |
| GET | `/v1/history?limit=20&offset=0` | `X-API-Key` | Latest records first; limit 1–100 and nonnegative offset |
| DELETE | `/v1/history/{prediction_id}` | `X-API-Key` | Delete one record: 204, or 404 if absent; ID must be 1…2^63−1 (else 422) |
| DELETE | `/v1/history?confirm=true` | `X-API-Key` | Delete all records: 200 `{"deleted_count": n}`; missing confirm → 422, `confirm=false` → 400 |
| GET | `/v1/insights` | `X-API-Key` | Read-only summaries of the offline XAI/fairness reports and recorded final test |

Deletion uses parameterized, transactional SQLite statements on the `predictions` table only; the database file, schema and AUTOINCREMENT sequence are preserved (IDs are never reused). Deletions are logged by ID/count only. **Limitation:** one shared API key means any key holder can read and delete all history — suitable for an authorized local operator demo, not for per-user ownership or role-based access control.

**Update (10 December 2026):** the backend suite now has 73 tests (adds 26 deletion/insights tests and 4 exported-model integrity tests); see the test table below.

All 43 backend tests passed in 12.13 seconds (11 schema, 8 model service, 8 database, 1 rate limiter and 15 HTTP integration tests). The HTTP integration tests use a controlled model substitute and temporary SQLite database; the model service tests and live HTTP benchmark verify the actual champion. The live smoke test passed authentication, feature metadata, prediction parity, history, input rejection, pagination and CORS checks. `dvc status` remained up to date and `python -m pip check` reported no broken requirements. One non-blocking Starlette warning advises replacing `httpx` with `httpx2` for TestClient; no dependency upgrade was performed.

| Metric | MLflow Serving HTTP (Dec 8) | FastAPI HTTP (Dec 9) | FastAPI model inference (Dec 9) |
|---|---:|---:|---:|
| Mean | 24.10 ms | 32.403 ms | 12.273 ms |
| P50 | 23.53 ms | 30.890 ms | 12.050 ms |
| P95 | 27.97 ms | 43.258 ms | 16.419 ms |
| Maximum | 29.89 ms | 44.094 ms | 19.615 ms |

Both benchmarks used 30 sequential measured requests after 3 warm-ups, reusing the first validation record. All FastAPI requests returned version 1 and the reference score `69.02486979834691` within the stated tolerance. FastAPI HTTP latency includes request validation, inference, SQLite persistence and response/network overhead; `inference_ms` measures the fitted pipeline's `predict()` call only. These are separate local runs, not a controlled concurrent load test or a production SLA. The API benchmark creates 33 demonstration history records; it does not retrain or access the final test split. Report: `reports/api_benchmark.json` (2026-12-09 18:35 UTC).

The shared API key and history are intended for a trusted local demonstration, not per-user production authorization. HTTPS, shared/distributed rate limiting and a multi-replica database design remain outstanding (non-root containers were added on 10 December 2026). Use synthetic/demo inputs; do not send real student information over plain HTTP.

## Project structure

```text
student_prediction_mlops/
├── .github/workflows/ci.yml      # backend, web and mobile checks
├── api/                          # FastAPI app (routes incl. deletion + insights)
├── src/                          # feature schema, preprocessing, modeling
├── scripts/                      # data, training, evaluation (unchanged) +
│   ├── champion_loader.py        #   read-only champion access
│   ├── explain_model.py          #   SHAP / permutation / PDP-ICE
│   ├── audit_fairness.py         #   Fairlearn regression audit
│   └── export_champion.py        #   checksummed export for containers
├── tests/                        # pytest (conftest marks artifact-dependent tests)
├── frontend/                     # ScholarOps web (React + Vite + Tailwind), Dockerfile
├── mobile/                       # ScholarOps mobile (Expo + React Native)
├── workflows/                    # Prefect flow, Node-RED flow
├── deployment/
│   ├── kubernetes/               # kind manifests
│   ├── requirements-api-docker.txt
│   └── model/                    # exported champion package (git-ignored)
├── reports/
│   ├── xai/  fairness/  MODEL_CARD.md
│   ├── final_test_metrics.json  validation_metrics.json  api_benchmark.json
│   └── h2o_flow/  orange/
├── Dockerfile  compose.yaml  .dockerignore  pytest.ini
├── data/  database/  mlartifacts/  models/   # DVC / local, not committed
├── dvc.yaml  dvc.lock  params.yaml  MLproject
├── requirements.txt  requirements-api.txt  requirements-xai.txt
├── README.md  PROGRESS.md  DEMO.md
```

Do not commit virtual environments, secrets, local databases, DVC cache, managed CSVs, MLflow artifacts or the exported model package.

## Getting started (Windows PowerShell)

Observed local tool versions: Python 3.11.9, Git 2.47.1, Java 17, DVC 3.67.1, MLflow 3.18.0, SQLite 3.45.1, Docker 28.5.2, Compose 2.40.3, Node.js 24.13.1 and npm 11.21.3. Dependencies are not fully pinned; `requirements.txt` currently pins NumPy 1.26.4, pandas 2.3.3 and H2O 3.46.0.12.

```powershell
git clone https://github.com/MohamedAliTarrouzi/student_prediction_mlops.git
cd student_prediction_mlops
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip check
java -version
```

Java 17 is needed for the H2O workflow. Run the remaining commands from the project root. If PowerShell blocks activation, use `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` and retry activation.

### Obtain the dataset

The configured DVC remote, `local_storage`, is a local sibling directory (`../student_dvc_storage` relative to the repository root; `../../student_dvc_storage` in `.dvc/config`). It is not a shared online service. GitHub stores DVC metadata, not the dataset itself.

Each teammate needs a copy of that remote, a shared remote configured by the team, or the exact original CSV from the verified source.

If the remote is available:

```powershell
dvc remote list
dvc pull
```

If only the CSV is available, place the unchanged file at `data/raw/StudentPerformanceFactors.csv` and verify it:

```powershell
Get-FileHash data/raw/StudentPerformanceFactors.csv -Algorithm MD5
dvc status
```

Expected raw-file MD5: `b4a4c6ce906010dc03956046fa8de891`. Do not run `dvc add` merely to hide a version mismatch; coordinate dataset changes with the team.

### Inspect and prepare data

```powershell
python -m scripts.inspect_data
dvc repro
dvc dag
dvc status
```

Expected split: 5,285 / 661 / 661 rows. All three DVC stages were reproduced successfully; unchanged stages should be skipped on subsequent runs. `dvc metrics show` should reproduce the recorded validation metrics in a compatible environment. For manual debugging, the preparation command is `python -m scripts.prepare_data`.

Use `dvc push` to upload cached data to the configured DVC remote and `git push` to upload source code and DVC metadata. A shared DVC remote is still needed for reliable collaboration and future CI.

### Start MLflow

In a dedicated activated terminal:

```powershell
New-Item -ItemType Directory -Force -Path database | Out-Null
mlflow server --backend-store-uri sqlite:///database/mlflow.db --artifacts-destination ./mlartifacts --host 127.0.0.1 --port 5000
```

Open [MLflow UI](http://127.0.0.1:5000). Leave the server running while training in a second activated terminal.

Optional tracking smoke test:

```powershell
python -m scripts.test_mlflow
```

The smoke test logs dummy metrics (accuracy 0.95 and F1 0.93) in `setup_test`. They are **not model performance results**. Each teammate currently has a separate local MLflow store.

### Train and compare models

Run only the workflows you need to reproduce:

```powershell
python -m scripts.train_baseline
python -m scripts.train_h2o
python -m scripts.train_flaml
```

All three use `params.yaml` and log to `student_performance_regression`. Review the `val_mae`, `val_mse`, `val_rmse` and `val_r2` metrics in MLflow. The AutoML parameters are configurable; exact results and runtimes may vary with dependency versions, hardware and the FLAML time budget.

The former SHA-256 metadata bug (`.hexdigest` without parentheses) was fixed in `scripts/train_baseline.py` and committed. Old run tags were not retroactively corrected; the new orchestration script logs explicit hashes. A fresh baseline run verifying the corrected legacy tag remains optional.

### Explore H2O Flow (optional for training, useful for TP6)

If the H2O cluster is still running, open [H2O Flow](http://localhost:54321). Otherwise, start a cluster in an activated Python session:

```powershell
python
```

```python
import h2o
h2o.init(max_mem_size="2G")
```

A new cluster does not automatically restore previous models. To inspect the original H2O model, load its trusted MLflow artifact into a running H2O cluster while the original MLflow server and artifact store are available, or reproduce training. On 2026-12-06, H2O Flow reproduced the Python AutoML experiment using 5,285 training and 661 validation rows, seed 42, three folds, eight base models plus two ensembles, and RMSE ranking on validation.hex. DeepLearning and XGBoost were excluded. The AllModels stacked ensemble achieved MAE 0.522096, RMSE 2.193207, MSE 4.810158 and R² 0.711261. AutoML took 40.494 seconds; the prediction action displayed 104 ms (not a formal latency benchmark). Scoring produced 661 predictions with identical validation metrics. The saved workflow is tracked at `reports/h2o_flow/student_prediction_automl.flow`. This separate Flow run was not logged to MLflow and did not use the test set. Open the workflow and adjust local CSV paths if needed; live cluster state is not preserved by the workflow file.

### Reproduce the candidate and run DVC experiments

```powershell
dvc repro
dvc dag
dvc metrics show
dvc status
dvc status -c
```

On Windows, `.gitattributes` sets `* text=auto eol=lf`. The local repository uses `core.autocrlf=false` and `core.eol=lf`; CSV generation explicitly uses `lineterminator="\n"` and JSON generation uses `newline="\n"`. This resolved a DVC checksum mismatch following temporary experiments. Verify on other machines before claiming cross-platform reproducibility.

Optional validation-only experiments (use fresh names if these already exist):

```powershell
dvc exp run --temp -n lr-no-intercept -S "candidate.linear_regression.fit_intercept=false"
dvc exp run --temp -n rf-baseline -S "candidate.model_type=RandomForest"
dvc exp run --temp -n rf-tuned -S "candidate.model_type=RandomForest" -S "candidate.random_forest.n_estimators=200" -S "candidate.random_forest.max_depth=15"
dvc exp show --all-commits --no-pager --only-changed
```

These do not replace the reference model. Do not rerun them against the final test set.

### Run the MLflow Project

With the tracking server running, in a separate activated terminal:

```powershell
$env:MLFLOW_TRACKING_URI = "http://127.0.0.1:5000"
mlflow run . --env-manager local --experiment-name student_performance_regression --run-name Candidate_DVC_Project -P gate_profile=standard
```

The standard gate should pass with the recorded candidate. For the intentional failure demonstration:

```powershell
mlflow run . --env-manager local --experiment-name student_performance_regression --run-name Candidate_Strict_Gate -P gate_profile=strict_demo
```

The strict run exits unsuccessfully by design. Both scenarios log evidence. `python_env.yaml` describes Python 3.11.9 and requirements, but isolated environment creation has not been verified and dependencies are not fully pinned.

### Final evaluation and registration (already completed)

The following commands document the completed procedure. Do not repeat final test evaluation to select models or register duplicate versions. If reproducing in a fresh MLflow store, create a standard project run from clean committed source and use its actual parent ID, then use its successful final evaluation run ID:

```powershell
python -m scripts.final_evaluation --parent-run-id <accepted-parent-run-id>
python -m scripts.register_model --evaluation-run-id <successful-evaluation-run-id>
```

The second command is permitted only after final acceptance. The script assigns `champion`; avoid running it against an existing registry unless a deliberate promotion is intended. The already-approved champion can be inspected in [MLflow Model Registry](http://127.0.0.1:5000/#/models).

### Serve the registered champion and test inference

With the tracking server still running, open another activated terminal:

```powershell
$env:MLFLOW_TRACKING_URI = "http://127.0.0.1:5000"
mlflow models serve -m "models:/student_performance_regressor@champion" --env-manager local --host 127.0.0.1 --port 5001
```

From a separate terminal:

```powershell
Invoke-WebRequest http://127.0.0.1:5001/ping
python -m scripts.benchmark_serving
```

The MLflow REST API accepts `POST /invocations` with `dataframe_records` containing the 19 input features. See the benchmark script for a validation-record payload. The inference service binds locally; it is not the public application API. The integer-input signature warning is expected when signatures are inferred from integer columns without missing values. The application API now enforces strict Pydantic validation and rejects unsupported categories. Do not assume null values are supported.

### Run the verified FastAPI backend

From the activated environment at the repository root, install the API dependencies alongside the existing compatible training/model dependencies (do not unnecessarily upgrade the working environment):

```powershell
python -m pip install -r requirements-api.txt
python -m pip check
```

If `.env` does not already exist, copy `.env.example` to `.env` and replace `STUDENT_API_KEY=replace-me` with a securely generated private key of at least 32 characters. Generate a key locally with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Never commit or share the key; do not overwrite an existing working `.env`.

| Environment setting | Default/example |
|---|---|
| `MLFLOW_TRACKING_URI` | `http://127.0.0.1:5000` |
| `STUDENT_MODEL_NAME` | `student_performance_regressor` |
| `STUDENT_MODEL_ALIAS` | `champion` |
| `STUDENT_DB_PATH` | `database/students.db` |
| `STUDENT_API_KEY` | Private key, required (at least 32 characters) |
| `STUDENT_RATE_LIMIT` | `120` |
| `STUDENT_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:8081,http://127.0.0.1:8081` (template) |

Keep the original MLflow server running on port 5000 with its original database/artifacts available. In a second activated terminal:

```powershell
python -m uvicorn api.main:app --reload --host 127.0.0.1 --port 8000
```

Open [Swagger UI](http://127.0.0.1:8000/docs) and use **Authorize** with your private key. The health route is public; `/v1/*` requires `X-API-Key`. Port 5001 is not required for FastAPI, which uses the native loaded pipeline directly.

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
python -m pytest -v tests/
python -m scripts.benchmark_api
dvc status
```

The complete tests require the original MLflow store and DVC-managed data; the isolated HTTP, security and database tests can run without the registry or CSV files, given compatible imports/dependencies. The API benchmark uses the live server and adds 33 demo history entries; rerunning it overwrites the report with new timings. Expected reference score: `69.02486979834691`. Do not rerun training or final test evaluation just to start the backend.

### ScholarOps web application

React 19 + TypeScript + Vite + Tailwind CSS v4 (single stylesheet `src/index.css`, Okabe–Ito / Paul Tol palettes), Axios, Lucide, Recharts. Pages: API connection, Overview (readiness, metrics, charts), New prediction (19 fields generated from `/v1/features`), Prediction history (per-row delete, **Clear history** requiring the typed word `DELETE`, pagination correction after deletion), Model details, and **Responsible AI** (offline SHAP + fairness evidence from `/v1/insights`, explicitly not live explanations). The API key is typed at runtime and held in memory only.

```powershell
# terminal 1 — MLflow (holds the champion)
mlflow server --backend-store-uri sqlite:///database/mlflow.db --artifacts-destination ./mlartifacts --host 127.0.0.1 --port 5000
# terminal 2 — API
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000
# terminal 3 — web
cd frontend
npm.cmd ci
npm.cmd run dev            # http://localhost:5173
npm.cmd run build; npm.cmd run lint; npm.cmd run test
```

### ScholarOps mobile application (Expo)

See [mobile/README.md](mobile/README.md). Same screens and contract as the web app (shared `types.ts`), history deletion included, API base URL configurable on the connection screen, API key in memory only (never an `EXPO_PUBLIC_` variable).

```powershell
python -m uvicorn api.main:app --host 0.0.0.0 --port 8000   # reachable from the phone; trusted LAN only
cd mobile
npm.cmd ci
npx.cmd expo start           # scan with Expo Go (SDK 58); or: npx.cmd expo start --web
```

Base URL: Android emulator `http://10.0.2.2:8000` (the emulator's alias for the host — not `10.0.0.2`), phone `http://<computer-LAN-IP>:8000`, browser `http://127.0.0.1:8000`. Allow Python through Windows Firewall on **Private** networks only (or a narrow inbound rule for TCP 8000, Private profile); never disable the firewall or expose the API to the internet. For Expo web, keep `http://localhost:8081` in `STUDENT_CORS_ORIGINS`.

### Explainability and fairness reports

Install the pinned extras once (adds SHAP/Fairlearn without changing numpy/pandas/scikit-learn): `python -m pip install -r requirements-xai.txt`. With MLflow running:

```powershell
$env:MLFLOW_TRACKING_URI = "http://127.0.0.1:5000"
python -m scripts.explain_model    # -> reports/xai/   (SHAP global + local, permutation, coefficients, PDP/ICE)
python -m scripts.audit_fairness   # -> reports/fairness/ (Fairlearn MetricFrame, bootstrap CIs)
```

Both load registered version 1 read-only, use the **validation** split only, and abort unless the first validation row reproduces `69.02486979834691`. Results: [XAI report](reports/xai/XAI_REPORT.md), [fairness report](reports/fairness/FAIRNESS_REPORT.md), [model card](reports/MODEL_CARD.md). Key findings: SHAP additivity holds on all 661 rows (max error 1.4e-14); Attendance and Hours_Studied dominate; Gender has negligible influence; female MAE 0.72 vs male 0.38 with overlapping intervals; the model directly uses Family_Income and Learning_Disabilities.

### Docker Compose

```powershell
$env:MLFLOW_TRACKING_URI = "http://127.0.0.1:5000"
python -m scripts.export_champion    # copies registry v1 (no refit) + SHA-256 checksums + parity check
docker compose up --build -d         # API http://localhost:8000, web http://localhost:8088
docker compose ps
docker compose down                  # history persists in the scholarops-history volume
```

Stop the development API first (both use port 8000) or set `$env:API_HOST_PORT = "8002"` before building. Port 8080 is avoided because an Oracle TNS listener occupies it on the development machine. Images run as non-root, contain no `.env`, databases, data or model binaries, and have health checks. Verified: exact reference prediction, deletion semantics, history surviving a container restart, CORS for the web origin.

### Monitoring workflows and Kubernetes

- Prefect and Node-RED: [workflows/README.md](workflows/README.md) (isolated `.venv-workflows`; read-only checks; verified pass, alert and failure paths).
- Kubernetes (kind): [deployment/kubernetes/README.md](deployment/kubernetes/README.md) (verified deployment, probes, PVC and pod recovery).

### Continuous integration

`.github/workflows/ci.yml` runs on push/PR: backend pytest (registry- and DVC-dependent tests are **skipped with an explicit reason**, never counted as passed; no training), web `npm ci` + lint + build + Vitest, mobile `npm ci` + `tsc --noEmit`. Simulated locally on a clean checkout without data, `.env` or registry: **55 passed, 18 skipped**. The workflow has not yet run on GitHub. Full integration (all 73 tests) requires the local MLflow store and `dvc pull`.

### Test results (10 December 2026)

| Suite | Result |
|---|---|
| Backend `python -m pytest` (with registry + data) | **73 passed**, 1 Starlette/httpx deprecation warning |
| Backend, CI conditions (no data/registry) | 55 passed, 18 skipped with reasons |
| Web `npm ci` / build / lint / Vitest (clean copy) | pass / pass / pass / **25 passed** (3 files) |
| Mobile `npm ci` / `tsc --noEmit` / `expo-doctor` / web export | pass / pass / 20 of 20 checks / bundles |
| Live API (real champion, temporary DB) | reference prediction exact; delete 204→404; clear 200; 401/422 enforced |
| Docker Compose / kind | parity exact, deletion, persistence (volume / PVC + pod replacement) |

### Visual workflows

Open `reports/orange/student_performance.ows` in the standalone Orange application and `reports/h2o_flow/student_prediction_automl.flow` in H2O Flow. Confirm file paths point to the DVC-generated training and validation CSVs; rerun as necessary. The workflow files are tracked; screenshots are not required for the planned live demo.

## Roadmap (TP1–TP11)

| Phase | Workstream | Status |
|---|---|---|
| 1–3 | Environment, Git/GitHub, data preparation | Complete for local demo |
| 4–7 | MLflow Tracking, scikit-learn, H2O AutoML/Flow, FLAML | Complete for local demo |
| 8 | DVC train/evaluate, experiments and LF consistency | Verified |
| 9 | MLflow Projects, nested runs and quality gates | PASS/FAIL and reload verified |
| 10 | Final test, Registry version 1 and champion alias | Verified; second version/rollback not done |
| 11 | MLflow Serving and inference benchmark | Verified locally |
| 12 | Prefect and Node-RED | Read-only monitoring verified (not continuous training) |
| 13 | SHAP, fairness and model card | Verified (validation split) |
| 14 | FastAPI, Pydantic, SQLite, security and API tests | Verified, incl. history deletion (73 tests) |
| 15 | Docker, Compose and local Kubernetes | Verified locally |
| 16 | React web and React Native mobile (Expo) | Web verified; mobile verified except on a physical device/emulator |
| 17 | Tests, GitHub Actions, integration and documentation | Local suites pass; CI not yet run on GitHub |

Orange visual workflow is also complete and tracked. KNIME is deferred on the assumption that Orange satisfies the visual-tool requirement. Flask/Django, extra XAI methods and additional AutoML budget experiments are lower priority unless explicitly required by the instructor. TP12 cloud deployment is explicitly out of scope. Project milestones are distinct from completing every individual TP exercise.

## Collaboration

Use feature branches, small commits and pull requests. Pull the latest code before starting; use DVC to retrieve matching data. Agree on changes to the feature schema, split seed, target and model-selection criteria before editing shared pipeline files. Never commit secrets, student database contents, local environments or untrusted model artifacts.

The MLflow tracking store (`database/mlflow.db`) is separate from the application database (`database/students.db`). Model artifacts live in the MLflow artifact directory rather than the SQLite metadata store. Shared DVC and MLflow storage arrangements, dependency locking and application-level privacy/fairness safeguards are still open tasks.

## Known limitations and unverified items

- **Not verified:** the mobile app on a physical phone or Android emulator (only type check, expo-doctor, web bundling and a live run of its API client/form logic); the CI workflow on GitHub runners; the web UI through a real browser in this session (verified by build, 25 component tests and live API calls).
- One shared API key, no per-user accounts or roles; plain HTTP for local use only; in-memory, per-process rate limiting.
- SQLite history ⇒ one API replica; Kubernetes is a local kind demonstration only.
- Docker/Kubernetes load an exported, checksummed copy of registry v1 because the MLflow 3 server rejects the `host.docker.internal` Host header unless started with `--allowed-hosts`; registry loading remains the application default.
- The Prefect monitor flagged real latency outliers on the development history (p95 115.8 ms > 100 ms); see `workflows/README.md`.
- Dataset reported to be synthetic, provenance unverified; the model directly uses Family_Income and Learning_Disabilities (see the model card).
- Registry rollback/second version, drift monitoring and continuous training are not implemented. TP12 cloud deployment is out of scope.
