# Student Performance Prediction - MLOps

An academic, two-person project demonstrating the end-to-end machine learning lifecycle through student exam-score prediction. It builds on the team's earlier student prediction application, using a new dataset and an MLOps-oriented architecture.

**Current checkpoint (8 December 2026): Phases 1–11 core objectives verified, including DVC experiments, MLflow Projects and quality gates, Orange, final test evaluation, Model Registry version 1 (`champion`) and local serving. Next: FastAPI + SQLite, then web/mobile integration, XAI, automation and local deployment.**

The final test report and implementation were verified on GitHub at [`30d5569`](https://github.com/MohamedAliTarrouzi/student_prediction_mlops/commit/30d5569b0b787dd402418eaa88be39bf53522e25). The current progress estimate is approximately 60% by implementation scope, not a precise workload measure.

## Objectives

- Predict `Exam_Score` from academic, personal and environmental factors using regression.
- Version datasets and reproduce pipelines with Git and DVC.
- Compare scikit-learn baselines, H2O AutoML, FLAML and Orange visual workflows; track experiments and register the selected model with MLflow.
- Automate training, evaluation, quality gates and monitoring with DVC, MLflow Projects, Prefect and Node-RED.
- Explain predictions and examine model fairness using XAI and Fairlearn.
- Expose predictions through a secure FastAPI service, a React web frontend, a mandatory React Native mobile application (Expo proposed) and SQLite prediction history.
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
| Source control | Git, GitHub | Active; implementation committed and pushed |
| Data/pipeline versioning | DVC | Three stages, isolated experiments, local remote sync and LF fix verified |
| Tracking | MLflow + SQLite | Baselines, AutoML, nested project runs and test evaluation logged |
| Data preparation | pandas, NumPy, scikit-learn, PyYAML | Verified |
| Regression | scikit-learn | Dummy, Linear Regression, Random Forest |
| AutoML | H2O, FLAML, LightGBM | Completed |
| Visual ML | H2O Flow, Orange | Workflows saved and tracked |
| Model lifecycle | MLflow Projects, Registry, Serving | Quality gates, champion v1 and local REST benchmark verified |
| XAI/fairness | SHAP, Fairlearn; LIME/PDP/ICE as scope permits | Planned |
| Workflow automation | Prefect, Node-RED | Planned |
| Backend | FastAPI, Pydantic, Uvicorn | Next priority |
| Application storage | SQLite | Prediction history planned; separate from MLflow DB |
| Web client | React + Vite | Planned |
| Mobile client | React Native + Expo (proposed) | Mandatory; planned |
| Security | Input validation, API keys, CORS, HTTPS, rate limiting, safe logging | Planned; demonstration scope to be defined |
| Containerization | Docker, Docker Compose | CLI installed; deployment unverified |
| Orchestration | Kubernetes, kind, kubectl | Local deployment planned |
| Testing/CI | pytest, GitHub Actions | Test suite and CI pending |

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

Next: champion -> FastAPI + SQLite + SHAP -> React web / React Native mobile
      Prefect / Node-RED -> Docker Compose -> local Kubernetes -> tests / CI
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

## Project structure

```text
student_prediction_mlops/
├── .dvc/                         # configuration, local cache
├── .gitattributes                # LF text convention
├── data/
│   ├── raw/
│   │   ├── StudentPerformanceFactors.csv      # DVC-managed
│   │   └── StudentPerformanceFactors.csv.dvc  # tracked metadata
│   └── processed/                # train.csv, validation.csv, test.csv (DVC)
├── src/
│   ├── preprocessing.py
│   └── modeling.py
├── scripts/
│   ├── inspect_data.py
│   ├── prepare_data.py
│   ├── test_mlflow.py
│   ├── train_baseline.py
│   ├── train_h2o.py
│   ├── train_flaml.py
│   ├── train_candidate.py
│   ├── evaluate.py
│   ├── quality_gate.py
│   ├── run_project.py
│   ├── final_evaluation.py
│   ├── register_model.py
│   └── benchmark_serving.py
├── models/candidate.joblib       # DVC output; not committed directly
├── reports/
│   ├── validation_metrics.json
│   ├── final_test_metrics.json
│   ├── h2o_flow/student_prediction_automl.flow
│   └── orange/student_performance.ows
├── database/mlflow.db             # local, ignored; app DB planned separately
├── mlartifacts/                   # local, ignored
├── params.yaml
├── dvc.yaml                       # prepare -> train -> evaluate
├── dvc.lock
├── MLproject
├── python_env.yaml
├── requirements.txt
└── README.md
```

`api/`, `frontend/`, `mobile/`, automation, deployment and test files are planned, not implemented components. Local/empty directories may not appear in a clone. `PROGRESS.md` is maintained as a separate checkpoint and was not tracked on `main` at the audit. Do not commit virtual environments, secrets, local databases, DVC cache, managed CSVs or MLflow artifacts directly.

## Getting started (Windows PowerShell)

Observed local tool versions: Python 3.11.9, Git 2.47.1, Java 17, DVC 3.67.1, MLflow 3.18.0, SQLite 3.45.1, Docker 28.5.2 and Compose 2.40.3. Dependencies are not fully pinned; `requirements.txt` currently pins NumPy 1.26.4, pandas 2.3.3 and H2O 3.46.0.12.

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

The MLflow REST API accepts `POST /invocations` with `dataframe_records` containing the 19 input features. See the benchmark script for a validation-record payload. The inference service binds locally; it is not the public application API. The integer-input signature warning is expected when signatures are inferred from integer columns without missing values. Future Pydantic validation must enforce valid numerical inputs and handle missing categorical values explicitly; do not assume null values are supported.

### Visual workflows

Open `reports/orange/student_performance.ows` in the standalone Orange application and `reports/h2o_flow/student_prediction_automl.flow` in H2O Flow. Confirm file paths point to the DVC-generated training and validation CSVs; rerun as necessary. The workflow files are tracked; screenshots are not required for the planned live demo.

## Roadmap (TP1–TP11)

| Phase | Workstream | Status |
|---|---|---|
| 1–3 | Environment, Git/GitHub, data preparation | Complete for local demo |
| 4–7 | MLflow Tracking, scikit-learn, H2O AutoML/Flow, FLAML | Complete for local demo |
| 8 | DVC train/evaluate, experiments and LF consistency | Verified |
| 9 | MLflow Projects, nested runs and quality gates | PASS/FAIL and reload verified |
| 10 | Final test, Registry version 1 and champion alias | Verified; second version/rollback pending |
| 11 | MLflow Serving and inference benchmark | Verified locally; invalid-input and concurrent tests pending |
| 12 | Prefect and Node-RED | Pending |
| 13 | SHAP, fairness and model card | Pending |
| 14 | FastAPI, Pydantic, SQLite, security and API tests | **Next implementation priority** |
| 15 | Docker, Compose and local Kubernetes | Pending |
| 16 | React web and mandatory React Native mobile (Expo proposed) | Pending |
| 17 | Automated tests, GitHub Actions, integration and documentation | Pending |

Orange visual workflow is also complete and tracked. KNIME is deferred on the assumption that Orange satisfies the visual-tool requirement. Flask/Django, extra XAI methods and additional AutoML budget experiments are lower priority unless explicitly required by the instructor. TP12 cloud deployment is explicitly out of scope. Project milestones are distinct from completing every individual TP exercise.

## Collaboration

Use feature branches, small commits and pull requests. Pull the latest code before starting; use DVC to retrieve matching data. Agree on changes to the feature schema, split seed, target and model-selection criteria before editing shared pipeline files. Never commit secrets, student database contents, local environments or untrusted model artifacts.

The MLflow tracking store (`database/mlflow.db`) is separate from the planned application database (`database/students.db`). Model artifacts live in the MLflow artifact directory rather than the SQLite metadata store. Shared DVC and MLflow storage arrangements, dependency locking and application-level privacy/fairness safeguards are still open tasks.

## Current implementation priorities

FastAPI should load the verified champion once at startup and expose a shared API for the React and React Native clients. The immediate goal is a minimal working prediction API, input validation, SQLite history and security controls. Keep local MLflow/DVC storage available for the demo. See the updated `PROGRESS.md` for detailed evidence and the compressed schedule.
