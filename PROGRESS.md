# Project Progress — Student Performance Prediction MLOps

**Checkpoint:** 2026-12-09 (after Phase 14 verification; React interface step reached)  
**Team:** Two students; remaining implementation is being carried out by one student, without assigning additional work to the teammate.  
**Current milestone:** Phases 1–11 and Phase 14 core objectives verified; Phase 16.1 React TypeScript web in progress.  
**Resume point:** Phase 16.1.2 — Define TypeScript interfaces. Confirm scaffold and `frontend/src/types.ts`; continue at 16.1.3 if already saved. Next: React web, mandatory React Native TypeScript mobile, XAI, orchestration, deployment and CI.  
**Repository:** [student_prediction_mlops](https://github.com/MohamedAliTarrouzi/student_prediction_mlops)  
**Last audited remote implementation commit:** [`3625699`](https://github.com/MohamedAliTarrouzi/student_prediction_mlops/commit/3625699bd9db3f890199cef0a9555609888f6eee) — `test(api): add integration tests and HTTP performance benchmark`

This is the evolving implementation checkpoint. GitHub HEAD and backend history were checked; the local MLflow store, test outputs and benchmark measurements are based on the student's supplied execution logs. The local frontend contents have not been audited or pushed at the time of this checkpoint. No overall progress percentage is asserted. See [README.md](README.md) for setup and reproduction. TP12 cloud deployment is excluded; React Native mobile is mandatory.

## 1. Completed and verified

- [x] Created a separate GitHub repository for the MLOps project and connected the local VS Code workspace. The earlier project is kept as a reference only.
- [x] Set up Python 3.11, `.venv` and core dependencies; previously verified Git, Java 17, Docker and Docker Compose CLI availability.
- [x] Verified SQLite support; selected SQLite instead of MongoDB for the local demonstration.
- [x] Initialized DVC 3.67.1 and configured the `local_storage` remote.
- [x] Started MLflow 3.18.0 with SQLite and verified a tracking smoke test in the UI. The smoke-test accuracy and F1 values are dummy values, not regression performance.
- [x] Migrated to Student Performance Factors; the previous datasets are no longer part of the active pipeline.
- [x] Versioned the raw CSV with DVC, inspected data quality and implemented deterministic cleaning and splitting.
- [x] Verified successful data preparation, generated `dvc.lock`, and previously confirmed that the unchanged `prepare` stage is skipped and the DVC cache and remote are in sync.
- [x] Implemented reusable scikit-learn preprocessing and regression metrics in `src/modeling.py`.
- [x] Trained Dummy Regressor, Linear Regression and Random Forest on the common training split and logged their validation results to MLflow.
- [x] Trained H2O AutoML with native categorical features; logged its leader, leaderboard and validation results.
- [x] Implemented FLAML AutoML with an internal tuning split, refitted the selected configuration on all training rows, and logged its pipeline and validation results.
- [x] Corrected the pipeline step name from `preprocesser` to `preprocessor`; verified FLAML training completed and the correction is present on `main`.
- [x] Committed FLAML implementation and dependency/configuration updates (`c9facce`).

- [x] H2O Flow AutoML and batch validation inference verified; workflow committed.
- [x] Implemented separate DVC `train` and `evaluate` stages and verified baseline metrics, unchanged-stage skipping, isolated experiments and cache/remote sync.
- [x] Fixed the baseline `.hexdigest()` metadata bug and Windows LF/CRLF checksum mismatch; verified a full rerun and post-experiment DVC status.
- [x] Added MLflow Projects, nested runs, environment/lineage artifacts and configurable validation quality gates; standard PASS and strict FAIL demonstrated.
- [x] Completed Orange visual regression and committed its workflow.
- [x] Generated an accepted standard run from clean committed source, verified the logged model reload against DVC predictions, and verified held-out test dataset checksum.
- [x] Evaluated the selected model on the reserved 661-row test set and passed all final acceptance thresholds.
- [x] Registered model version 1, assigned `champion`, and verified local MLflow REST predictions and latency.
- [x] Committed and pushed the final evaluation, registry and benchmark scripts plus test report (`30d5569`).

- [x] Phase 14.1–14.3: FastAPI initialization, separate API requirements, private environment configuration and strict Pydantic schemas (`bf0603e`).
- [x] Phase 14.4: MLflow model service, exact alias resolution, category extraction, inference parity and lifecycle/readiness integration (`2eb5fcc`, `e702629`); 18 tests passed.
- [x] Phase 14.5: SQLite prediction history with parameterized SQL, UTC timestamps and pagination (`83dd4d9`); 26 tests passed.
- [x] Phase 14.6–14.7: versioned REST routes, API key, CORS, rate limiting and sanitized errors (`3e3f70f`); live smoke test passed.
- [x] Phase 14.8–14.9: 43 tests passed, live benchmark parity PASS, no broken requirements, DVC unchanged, report committed (`3625699`).
- [ ] Phase 16.1: React + Vite + TypeScript; interface checkpoint reached, remaining implementation/build/browser checks pending.
- [ ] Phase 16.2: mandatory React Native + Expo + TypeScript.

**Not yet completed:** second registered version/rollback, direct MLflow Serving invalid-input test, isolated MLflow Project reproduction, XAI, fairness, workflow automation, completed web/mobile applications, HTTPS, Docker/Kubernetes deployment, client/end-to-end tests and CI. Docker engine operation is not yet confirmed.

## 2. Environment and current implementation

| Tool | Observed version or status |
|---|---|
| Operating environment | Windows, PowerShell, VS Code, `.venv` |
| Python | 3.11.9 |
| Git | 2.47.1 |
| Java | Temurin 17.0.20.1 |
| DVC | 3.67.1 |
| MLflow | 3.18.0 |
| SQLite | 3.45.1 |
| Docker / Compose | 28.5.2 / 2.40.3; CLI installed |
| NumPy / pandas | 1.26.4 / 2.3.3 |
| H2O | 3.46.0.12; training verified |
| Node.js / npm | 24.13.1 / 11.21.3 |
| pytest | 9.2.0; 43 backend tests passed |
| Other dependencies | scikit-learn, LightGBM, FLAML, joblib, PyYAML, matplotlib, seaborn, pytest |

Only NumPy, pandas and H2O are currently pinned in `requirements.txt`; other package versions need locking after compatibility checks. Backend tests are implemented and verified. API-specific dependencies remain separate in `requirements-api.txt`; exact dependency locking and independent reproduction remain pending.

| File | Responsibility / state |
|---|---|
| `src/preprocessing.py` | Feature schema and reusable cleaning |
| `src/modeling.py` | One-hot encoding pipeline and MAE, MSE, RMSE, R² metrics |
| `scripts/inspect_data.py` | Data quality, distributions and correlations |
| `scripts/prepare_data.py` | Clean, split and export CSVs |
| `scripts/test_mlflow.py` | Tracking smoke test |
| `scripts/train_baseline.py` | Three scikit-learn baselines; `.hexdigest()` metadata bug corrected |
| `scripts/train_h2o.py` | H2O AutoML, leaderboard and MLflow logging |
| `scripts/train_flaml.py` | FLAML search, refitting and MLflow logging |
| `params.yaml` | Data, training, H2O, FLAML, candidate and quality-gate parameters |
| `dvc.yaml`, `dvc.lock` | Reproducible `prepare`, `train`, `evaluate` stages |
| `.gitattributes` | Standard LF endings for text files |
| `scripts/train_candidate.py` | Configurable fitted model artifact `models/candidate.joblib` |
| `scripts/evaluate.py` | Validation-only metrics written to JSON |
| `scripts/quality_gate.py` | Reusable finite-metric and threshold checks |
| `scripts/run_project.py` | DVC orchestration, nested MLflow logging, quality gate |
| `MLproject`, `python_env.yaml` | Project entry point and environment description |
| `scripts/final_evaluation.py` | Verify parent, model lineage, reload and held-out test acceptance |
| `scripts/register_model.py` | Register accepted logged model and assign champion alias |
| `scripts/benchmark_serving.py` | HTTP prediction parity and sequential latency benchmark |
| `reports/validation_metrics.json`, `reports/final_test_metrics.json` | Recorded validation and final test metrics |
| `reports/h2o_flow/student_prediction_automl.flow`, `reports/orange/student_performance.ows` | Saved visual workflows, both tracked |
| `requirements.txt` | Current Python training dependencies |
| `requirements-api.txt`, `.env.example` | API dependencies and non-secret configuration template |
| `api/config.py`, `api/schemas.py` | Frozen settings and strict 19-feature API contract |
| `api/model_service.py` | Alias resolution, native fitted pipeline, categories and inference |
| `api/database.py` | SQLite prediction repository and pagination |
| `api/security.py` | API-key dependency and per-process sliding-window rate limiter |
| `api/routes.py`, `api/main.py` | Versioned endpoints, app factory, CORS, lifespan and readiness |
| `tests/test_schemas.py`, `tests/test_model_service.py` | Schema and actual model parity tests |
| `tests/test_database.py`, `tests/test_security.py`, `tests/test_api.py` | Isolated persistence, security and HTTP behavior tests |
| `scripts/benchmark_api.py`, `reports/api_benchmark.json` | Actual champion end-to-end benchmark and recorded statistics |
| `frontend/` | React TypeScript scaffold/interface work in progress; local contents unverified |

## 3. Dataset and verified preparation results

Active file: `data/raw/StudentPerformanceFactors.csv`  
Likely source: [Student Performance Factors (Kaggle)](https://www.kaggle.com/datasets/lainguyn123/student-performance-factors). Original download, provenance and license still require confirmation.

| Check | Result |
|---|---:|
| Raw dataset shape | 6,607 × 20 |
| Input features | 19 (6 numerical, 13 categorical) |
| Target | `Exam_Score` |
| Missing cells before cleaning | 235 |
| Missing `Teacher_Quality` | 78 |
| Missing `Parental_Education_Level` | 90 |
| Missing `Distance_from_Home` | 67 |
| Missing cells after cleaning | 0 |
| Exact raw duplicates | 0 |
| Cleaned rows | 6,607 |
| Target range | 55–101 |
| Target mean | 67.24 |
| Exam scores outside 0–100 | 1 (retained) |

All categorical gaps are filled with `Unknown`; whitespace is normalized, required columns and numerical conversions are validated, and exact duplicates are removed. Prepared CSVs retain categorical values. Scikit-learn and FLAML fit their one-hot encoders only on the relevant training data; H2O uses native categorical features.

The reproducible 80/10/10 split uses seed 42:

| Split | Rows | Purpose |
|---|---:|---|
| `train.csv` | 5,285 | Fitting and internal tuning |
| `validation.csv` | 661 | Common candidate comparison |
| `test.csv` | 661 | Reserved final evaluation |

The test set remained excluded from model selection and tuning and was evaluated for the selected candidate on 8 December 2026. It must not become a new tuning set. All observed scores exceed 50, so a conventional pass/fail threshold would produce one class. Regression is the active objective.

Attendance (Pearson r = 0.581) and `Hours_Studied` (r = 0.445) have the largest observed numerical correlations with the target. These are exploratory associations, not causal conclusions or model performance results.

### DVC checkpoint

- Default remote: `local_storage`, resolving to `../student_dvc_storage` from the repository root (`../../student_dvc_storage` in `.dvc/config`).
- Raw CSV MD5: `b4a4c6ce906010dc03956046fa8de891`.
- Current stages: `prepare` produces all three splits; `train` fits on `train.csv`; `evaluate` scores on `validation.csv`.
- Last observed `dvc status`: data and pipelines up to date; `dvc status -c`: cache and remote in sync.
- Shared remote is still pending; these local checks do not establish access from the second student's machine.

## 4. Training results and experiment tracking

### Common validation results (661 rows)

| Model | MAE ↓ | RMSE ↓ | R² ↑ |
|---|---:|---:|---:|
| H2O Stacked Ensemble | 0.5222 | **2.1932** | **0.7113** |
| Linear Regression | **0.5187** | 2.1946 | 0.7109 |
| FLAML LightGBM | 0.7154 | 2.2824 | 0.6873 |
| Random Forest | 1.1666 | 2.4943 | 0.6265 |
| Dummy Regressor | 2.8325 | 4.0861 | -0.0022 |

The Dummy Regressor predicts the training mean and provides a reference floor. The results above are validation metrics, not test-set metrics.

**H2O AutoML:** configured for eight base models, three-fold cross-validation, seed 42, RMSE ranking, 2 GB JVM heap, excluding DeepLearning and XGBoost. The observed leaderboard contains ten models (eight base models and two stacked ensembles). The leader is a stacked ensemble. On 2026-12-06, H2O Flow reproduced the Python AutoML experiment using 5,285 training and 661 validation rows, seed 42, three folds, eight base models plus two ensembles, and RMSE ranking on validation.hex. DeepLearning and XGBoost were excluded. The AllModels stacked ensemble achieved MAE 0.522096, RMSE 2.193207, MSE 4.810158 and R² 0.711261. AutoML took 40.494 seconds; the prediction action displayed 104 ms (not a formal latency benchmark). Scoring produced 661 predictions with identical validation metrics. The saved Flow workflow is tracked; its live cluster state is not persisted by the file. This separate run was not logged to MLflow and did not use the test split.

**FLAML AutoML:** searches LightGBM, Random Forest and Extra Trees for 120 seconds, seed 42, four jobs. The internal fitting/tuning split is 4,228/1,057 rows from the training set. The best configuration is refitted on all 5,285 training rows before common validation. The observed run completed 180 search iterations, selected LightGBM with 512 estimators and logged internal tuning RMSE 1.9334. This internal score must not be compared directly with the common validation scores. A time budget does not guarantee identical searches across hardware.

### MLflow records

Tracking URI: `http://127.0.0.1:5000`  
Experiment: `student_performance_regression` (local ID 2)  
Backend store: `database/mlflow.db`  
Artifact directory: `mlartifacts/`

| Run | Local run ID | Logged model URI |
|---|---|---|
| H2O_AutoML | `3e27b941d2884f2eaf44600faf7c4244` | `models:/m-1ff0c3f9c98044beac656b0d886f0276` |
| FLAML_AutoML | `ad005cb1b776485d9517954e63dccb16` | `models:/m-25a23223078a408ab031ea7c45df77e9` |

The logged artifacts include configuration, DVC lockfiles, the H2O leaderboard and fitted model artifacts. FLAML logs best hyperparameters and internal tuning RMSE separately from `val_*` metrics. Local run and model identifiers are not portable through Git alone. Those earlier AutoML models remain logged comparison artifacts, not the registered champion.

### Final candidate selection

Linear Regression was selected before final test evaluation: near-best validation RMSE, lowest MAE and simpler inference without a JVM. H2O's validation RMSE advantage is about 0.064%. Candidate parameters remain `fit_intercept: true` with full one-hot encoding.

### Orange Data Mining (visual regression)

The saved workflow is [`reports/orange/student_performance.ows`](reports/orange/student_performance.ows). The two CSV imports feed Select Columns widgets that set numeric `Exam_Score` as target and the other 19 columns as features. Train data connects to Test and Score's `Data` input, validation data to `Test Data`, and Linear Regression and Random Forest to `Learner`. The `Test on test data` mode uses **validation.csv**, not the final test set. Predictions feed Data Table. The student verified the workflow and saved it for a live demonstration; screenshots are intentionally not included.

| Model | MSE | RMSE | MAE | MAPE | sMAPE | R² |
|---|---:|---:|---:|---:|---:|---:|
| Linear Regression | 4.816 | 2.195 | 0.519 | 0.697 | 0.725 | 0.711 |
| Random Forest | 6.097 | 2.469 | 1.155 | 1.655 | 1.674 | 0.634 |

Values are as displayed by Orange. Linear Regression wins on all displayed metrics and agrees closely with the Python/DVC baseline. Orange's Random Forest defaults/preprocessing may differ from scikit-learn, so its results are not proof of identical configurations. Orange is the chosen low-code demonstration; omitting KNIME assumes the instructor accepts either tool.

### Phase 8 — DVC training, evaluation and experiments

`train_candidate.py` fits the selected pipeline and writes `models/candidate.joblib`; `evaluate.py` only loads that model and scores validation data into `reports/validation_metrics.json`. `dvc.yaml` declares dependencies and the `candidate` parameter section. Metrics have `cache: false` and are tracked in Git; fitted artifacts are DVC-managed. DVC DAG and unchanged-stage skipping were verified.

| Experiment | Configuration | MAE | MSE | RMSE | R² |
|---|---|---:|---:|---:|---:|---:|
| Reference | Linear Regression, intercept enabled | 0.51865 | 4.81631 | 2.19461 | 0.71089 |
| `lr-no-intercept` (`f584850`) | Linear Regression, intercept disabled | 0.51865 | 4.8163 | 2.1946 | 0.71089 |
| `rf-baseline` (`9e51e9c`) | Random Forest, 100 trees, depth 10 | 1.1666 | 6.2218 | 2.4943 | 0.62653 |
| `rf-tuned` (`906f719`) | Random Forest, 200 trees, depth 15 | 1.1051 | 6.0988 | 2.4696 | 0.63391 |

The intercept-free Linear Regression matches the reference at the reported precision; full one-hot encoding can represent a constant even without an explicit intercept. The tuned Random Forest improves over its baseline but remains worse than Linear Regression on validation. Both forest hyperparameters changed together. The isolated experiments preserved the workspace candidate. The repeat `lr-no-intercept-lf` verified the LF normalization fix; its metrics also match the reference. Experiment refs are local and associated with their original Git commits.

#### LF/CRLF reproducibility issue (resolved locally)

After temporary DVC experiments, Git reported clean tracked files but DVC marked Python dependencies and metrics modified. The eleven checksum comparisons showed that current LF bytes did not match the lockfile, while the CRLF-normalized variants matched. System Git had `core.autocrlf=true`; the lockfile recorded older CRLF checksums.

Correction: repository `.gitattributes` with `* text=auto eol=lf`, local Git `core.autocrlf=false` and `core.eol=lf`, VS Code `files.eol` set to LF, explicit LF CSV and JSON output in preparation/evaluation. DVC regenerated its lockfile normally. The full pipeline reproduced all row counts and unchanged validation metrics; the second run skipped all stages. The repeat `lr-no-intercept-lf` also left `dvc status` clean. Commit `141f823` records the fix. Linux/another-machine reproduction remains unverified.

### Phase 9 — MLflow Projects and quality gates

| Profile | Max MAE | Max RMSE | Min R² | Observed decision |
|---|---:|---:|---:|---|
| `standard` | 0.75 | 2.30 | 0.68 | PASS |
| `strict_demo` | 0.40 | 2.00 | 0.80 | FAIL (intentional) |

The thresholds are academic demonstration policies, fixed for the final test before opening that split. They are not independently established production requirements. The orchestration script runs `dvc repro`, logs the fitted candidate even when DVC skips stages, and creates nested MLflow runs for the candidate and the validation quality gate. It records Git revision/dirty status, SHA-256 hashes of the training and validation data, model and lockfile, environment versions, parameters, signature, and gate report. The standard run succeeded; the strict run deliberately raised `RuntimeError` after recording its rejection and failed at project level. Neither run alone registers a model.

| Run | Parent run ID | Candidate child run ID | Gate child run ID | Logged model URI |
|---|---|---|---|---|
| Standard PASS | `31bf3c84c12a41c093ebc76a71781c3f` | `9281d11f02a44e26a88c49b4a9a7cb67` | `fd36e2e490c64ff5a0778e26293f2c2b` | `models:/m-ff5af72546e242f39d05853d6dd642e3` |
| Strict FAIL | `dc9b05c8baa0493abb2efcd097dcce4c` | `86e6b11eb7c640bebb26a7b40cacf162` | `ca209c4252534e8b8825dbb8c51755c8` | `models:/m-e4a2e6dc16a2454c89880dcc931df418` |

Both runs used the unchanged DVC pipeline and did not retrain. Standard succeeded; strict failed intentionally. `2786751` contains the implementation. An official standard run was subsequently created from clean committed source; its model passed the lineage/reload checks in final evaluation. The integer-column signature warning remains a documented input-validation consideration. Isolated environment reproduction and detailed UI artifact inspection are not independently verified.

### Phase 10 — Final test and Model Registry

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

### Phase 11 — MLflow Serving and benchmark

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

The student ran the final evaluation and registration successfully, then verified inference using the benchmark. The exact final metric values and PASS checks are also available in the committed `reports/final_test_metrics.json`. Local MLflow Serving was verified; the separate FastAPI backend was subsequently implemented and verified in Phase 14. Client and container deployment are still pending.

## 5. Decisions and rationale

| Decision | Rationale |
|---|---|
| Use the new dataset exclusively | Consistent feature schema without merging incompatible datasets |
| Regression | Numerical target and no meaningful class split at threshold 50 |
| SQLite instead of MongoDB | Low setup overhead for a local academic demonstration |
| Preserve all 19 inputs initially | Comparable baselines; assess sensitive features and error patterns during fairness evaluation |
| Fill categorical gaps with `Unknown` | Retain observations without fitting imputation statistics on held-out data |
| Preserve categories in prepared CSVs | Model-specific encoders and H2O native categorical processing |
| Fixed 80/10/10 split, seed 42 | Fair comparison with independent final evaluation |
| H2O and FLAML alongside baselines | Academic comparison of AutoML approaches, not an obligation to deploy AutoML |
| Select Linear Regression as champion | Validation comparison and operational simplicity; independent test gate passed |
| Automate selected-candidate retraining | Avoid expensive AutoML searches on each routine pipeline execution |
| Local DVC remote and MLflow store for now | Simple initial setup; shared alternatives still needed |
| React + Vite + TypeScript; React Native + Expo + TypeScript; FastAPI | Shared typed API contract; dynamic forms from fitted metadata; mandatory mobile client |
| Direct native sklearn model loading | Resolve champion once; exact version metadata; fitted encoder available for SHAP |
| Store only prediction results and metadata | Avoid retaining unnecessary personal input features in application history |
| Runtime API key in client state | Avoid embedding credentials in public JavaScript bundles; local demo only |
| Kubernetes with kind, Prefect and Node-RED planned | Align local deployment and workflow automation with TP7 and TP9 |

React Native mobile is mandatory; Expo with TypeScript is the selected implementation approach. Orange has been completed as the visual ML alternative; KNIME is deferred subject to instructor acceptance. Flask/Django and additional individual TP exercises remain conditional. TP12 cloud deployment is excluded. GitHub Actions and Docker Compose are complementary choices.

## 6. Verification and next implementation task

Last observed DVC status on December 9 after Phase 14: `Data and pipelines are up to date.` The earlier remote/cache sync check also passed; it has not been independently repeated in the latest session. Validation MAE 0.51865, MSE 4.81631, RMSE 2.19461, R² 0.71089 remain the training checkpoint. Backend test and benchmark artifacts were pushed in [`3625699`](https://github.com/MohamedAliTarrouzi/student_prediction_mlops/commit/3625699bd9db3f890199cef0a9555609888f6eee). Run these diagnostics before new changes:

```powershell
git status
git log -1 --oneline
python -m pip check
dvc status
dvc status -c
dvc metrics show
```

Immediate next implementation: verify the React TypeScript scaffold and `frontend/src/types.ts` at Step 16.1.2; if saved, implement Step 16.1.3 (`frontend/src/api.ts`), then the dashboard, styling, build/lint and live prediction/history verification. Both clients share `/v1` endpoints on FastAPI, using the fitted metadata and runtime API key. Continue with mandatory React Native mobile, SHAP/Fairlearn, Prefect/Node-RED and deployment. Avoid retraining and repeated test-set selection. Keep the original tracking server available for model startup. For containers and mobile devices, `127.0.0.1` does not necessarily refer to the host API.

## 7. Remaining roadmap (TP1–TP11)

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
| 14 | FastAPI, Pydantic, SQLite, security and API tests | Core local backend verified (43 tests); HTTPS/container hardening pending |
| 15 | Docker, Compose and local Kubernetes | Pending |
| 16 | React TypeScript web and mandatory React Native TypeScript mobile (Expo) | Web in progress at 16.1.2; mobile pending |
| 17 | Automated tests, GitHub Actions, integration and documentation | Backend tests complete; CI and final integration pending |

Orange visual workflow is also complete and tracked. KNIME is deferred on the assumption that Orange satisfies the visual-tool requirement. Flask/Django, extra XAI methods and additional AutoML budget experiments are lower priority unless explicitly required by the instructor. TP12 cloud deployment is explicitly out of scope. Project milestones are distinct from completing every individual TP exercise.

### Academic coverage still to demonstrate

| TP | Remaining evidence / limitations |
|---|---|
| TP1–3 | Portable isolated environment, detailed artifact inspection, second registry version and rollback, serving invalid-input handling |
| TP4 | Shared-data recovery, independent clone/reproduction, data version rollback if required |
| TP5 | Optional further FLAML budgets/search-history exercises if required; Orange complete, KNIME deferred |
| TP6 | H2O Flow and local champion serving complete; H2O-specific deployment, latency/dependency comparison or failure scenario if required |
| TP7 | Prefect flow, tasks, worker/schedule/UI; Node-RED triggers, alerts and failure handling |
| TP8 | SHAP, fairness analysis, model card; additional permutation importance, PDP/ICE, LIME, leakage/counterfactual and XAI guardrail exercises as required |
| TP9 | Docker engine, images, cache, non-root runtime, Compose; kind/Kubernetes Deployment, Service, health, scaling, self-healing, rolling update and rollback |
| TP10 | Core API, validation, key, rate limit, safe error handling and sequential latency verified; HTTPS, container hardening, worker/concurrent tests and Flask comparison if required remain |
| TP11 | Backend CORS and history verified; finish React web and React Native, client error/timeout handling and end-to-end checks; Flask/Django if required |

## 8. Accelerated implementation schedule and responsibility

The remaining implementation is being completed by one student. The intended deadline was Wednesday night, 9 December 2026. The core backend was verified that evening; the student stopped at the React interface step. No new deadline or guaranteed completion time is assumed. Priorities on resumption:

| Priority | Deliverable |
|---|---|
| 1 | Finish React TypeScript web: typed API client, dynamic form, result/history, build/lint and reference prediction |
| 2 | Mandatory React Native TypeScript mobile with Expo; verify same prediction and history through the shared API |
| 3 | SHAP local/global explanations, Fairlearn regression group errors, model card |
| 4 | Prefect orchestration and Node-RED monitoring/triggers |
| 5 | Docker/Compose and local Kubernetes, non-root runtime and health probes |
| 6 | GitHub Actions, registry rollback, HTTPS, dependency locking, documentation and final demo |

Prioritize working end-to-end functionality, keep the original champion and DVC storage intact, and commit small verified milestones. Optional exercises depend on instructor requirements and time available. Do not claim incomplete work as complete. No TP12 cloud deployment.

## 9. Risks and open questions

- Local DVC and MLflow storage are not automatically shared through GitHub. Model URIs depend on the original tracking/artifact store. Confirm a reliable recovery and collaboration procedure before CI or team deployment.
- Dataset provenance and license are not independently established. The dataset is reported to be synthetic; avoid claiming observed associations establish real-world causality. Retain and document the score of 101 until its meaning is clarified.
- Scores are concentrated near 67 with a rare upper tail; assess residuals and errors across score ranges, not just aggregate metrics.
- Gender, learning disabilities and family income require careful fairness assessment. The project is an educational demonstration, not a validated system for consequential student decisions.
- The baseline data-version bug is corrected in code; earlier tags remain unchanged and fresh legacy baseline tag verification is not recorded. The official candidate records code/data/model hashes. Lock dependency versions and verify a fresh environment.
- FLAML's time-budgeted search can vary between machines; consider controlled iteration budgets for reproducibility experiments. Do not replace the actual observed results with hypothetical runs.
- Only load trusted model artifacts. FLAML uses cloudpickle; pickle/joblib/cloudpickle can execute code during deserialization.
- Docker engine and Kubernetes tooling remain unverified. Future API secrets, TLS certificates/private keys, local databases and model artifacts must not be committed to Git. The application database (`database/students.db`) is separate from MLflow's SQLite backend.
- The registered model and SQLite metadata/artifacts are local. Ensure containers can access a trusted model artifact and tracking server; never commit DBs or credentials. For future multi-worker or multi-pod deployments, a purely in-memory rate limiter is not globally consistent; use a shared limiter or document the local-demo limitation.
- API authentication is a shared local-demo key, not per-user authorization. History is shared; HTTPS, runtime secret handling in both clients, and dependency locking remain pending. The in-memory limiter and SQLite history are not globally shared across Kubernetes replicas.
- One Starlette TestClient deprecation warning advises httpx2; current 43 tests pass and `pip check` is clean. Resolve and retest when locking dependencies, not by upgrading the working environment blindly.
- Orange is implemented; confirm whether the instructor accepts it instead of KNIME and whether separate Flask/Django exercises are required. Mobile is mandatory; TP12 cloud is excluded.

## 10. Milestone log

| Date | Milestone | Evidence |
|---|---|---|
| 2026-11-28 | Environment, dataset migration and initial preprocessing | Earlier notes and split output |
| After initial checkpoint | Reproducible DVC preparation | Successful `dvc repro`, unchanged-stage skipping, lockfile and remote sync |
| By 2026-12-04 | Baselines and MLflow tracking | Common validation results for three baselines |
| By 2026-12-04 | H2O AutoML | Ten-model leaderboard and logged leader |
| 2026-12-03 | FLAML AutoML | 120-second budget, 180 iterations, LightGBM winner; `c9facce` |
| 2026-12-04 | Documentation checkpoint | `13aa1d3` |
| 2026-12-06 | H2O Flow | 10 models, 40.494 seconds, RMSE 2.193207; validation inference verified |
| 2026-12-07 | DVC candidate train/evaluate | `dc536fd`; three-stage DAG and baseline metrics |
| 2026-12-07 | DVC experiments and line-ending fix | Three isolated experiments; `141f823`; post-experiment status clean |
| 2026-12-07 | MLflow Projects and gates | Standard PASS and strict FAIL, `2786751`; cache/remote in sync |
| 2026-12-08 | Orange visual workflow | `19264a6`; regression comparison, saved `.ows` |
| 2026-12-08 | H2O Flow workflow committed | `150a26a`; saved `.flow` |
| 2026-12-08 | Official final evaluation and registration | 661 test rows, MAE 0.39444, RMSE 1.39342, R² 0.85563; champion v1 |
| 2026-12-08 | Serving and benchmark | 30 requests, 24.10 ms mean, prediction parity PASS; `30d5569` |
| 2026-12-08 | Backend initialization and schemas | `bf0603e`; 10 schema tests passed |
| 2026-12-08 | Model service WIP | `2eb5fcc`; service and tests committed |
| 2026-12-09 | Model lifecycle integration | `e702629`; 18 passed in 15.74 s, health ready, reference parity |
| 2026-12-09 | SQLite persistence | `83dd4d9`; 26 passed in 140.47 s, `students.db` created |
| 2026-12-09 | Versioned API and security | `3e3f70f`; all live smoke tests passed, history ID 1 |
| 2026-12-09 | Backend integration tests and benchmark | `3625699`; 43 passed in 12.13 s, mean HTTP 32.403 ms, inference 12.273 ms |
| 2026-12-09 | React TypeScript checkpoint | Student stopped at Step 16.1.2; next frontend SHA not yet supplied |

Latest GitHub audit verified `main` at `3625699bd9db3f890199cef0a9555609888f6eee`. The local MLflow store and DVC remote remain outside GitHub. `frontend/package.json`, `frontend/src/types.ts` and `PROGRESS.md` were not present on remote main at that audit. No new commit is assumed until push output is supplied.

## 11. Updating this document

After each milestone, record the date, implementation commit SHA, verification commands and observed output, any decisions or limitations, and the next task. Mark completion only after execution and verification. Keep README focused on setup and architecture, and keep this file as the evolving handoff.

### Next checkpoint template

- Date:
- Phase / task:
- Files changed:
- Commit SHA:
- Verification commands:
- Observed results:
- Remaining issues:
- Next action:

### Phase 14 — Backend initialization (2026-12-08)

Completed:
- FastAPI application initialization and Uvicorn server verification.
- Swagger UI and health endpoint.
- Separate `requirements-api.txt` to preserve DVC pipeline dependencies.
- Environment configuration with `.env.example` and secure local API key.
- Centralized settings in `api/config.py`.
- Strict Pydantic validation for all 19 input features.
- Prediction response schema with model version and inference latency metadata.
- Schema consistency and input validation tests.

Verification:
- `python -m pytest -v tests/test_schemas.py`: 10 passed in 3.55 seconds.
- `dvc status`: Data and pipelines are up to date.

Subsequently completed: Steps 14.4–14.9, as recorded below.

### Phase 14.4–14.9 — Verified backend (2026-12-09)

**Model service:** native sklearn flavor loads the registered alias's actual version (`models:/student_performance_regressor/1`), checks the training feature contract, extracts fitted encoder categories, constructs one-row DataFrames with six `int64` and thirteen categorical object columns, and measures inference with `perf_counter`. FastAPI lifespan stores a ready service in `app.state`. Initial service and API smoke inference measurements were 152.993 ms and 225.1276 ms respectively; these were single observations, not warmed-up means.

**SQLite:** `database/students.db` was created (12,288 bytes). The `predictions` table stores generated ID, UTC timestamp, score, model name/version and latency, not the raw 19-feature payload. Tests verify initialization, persistence after reopening, ordering, pagination and invalid parameter rejection. Database and journal files are ignored.

**REST and security:** `/health` is public; all `/v1` routes require `X-API-Key`. Model metadata and feature definitions come from the deployed model and Pydantic. `POST /v1/predict` returns 201 after persistence, and `GET /v1/history` returns paginated records. Missing and wrong keys return 401; invalid input and pagination return 422; rate limiting returns 429 with Retry-After. Allowed CORS origin succeeded; an untrusted origin was rejected. Logs omit raw input values and keys, and internal failures use generic responses. The rate limiter is process-local; HTTPS is not implemented yet.

| Method | Route | Authentication | Purpose |
|---|---|---|---|
| GET | `/` | None | Application identity |
| GET | `/health` | None | Loaded-model readiness; 200 or 503 |
| GET | `/v1/model-info` | `X-API-Key` | Actual model version, alias, estimator and feature counts |
| GET | `/v1/features` | `X-API-Key` | Ordered field names, integer bounds, fitted categorical options |
| POST | `/v1/predict` | `X-API-Key` | Validate 19 inputs, predict, persist and return HTTP 201 |
| GET | `/v1/history?limit=20&offset=0` | `X-API-Key` | Latest records first; limit 1–100 and nonnegative offset |

**Test evidence:**

| Command / suite | Observed outcome |
|---|---|
| `python -m pytest -v -s tests/test_schemas.py tests/test_model_service.py` | 18 passed in 15.74 s |
| `python -m pytest -v tests/test_schemas.py tests/test_model_service.py tests/test_database.py` | 26 passed in 140.47 s |
| Live smoke test against `127.0.0.1:8000` | All checks passed; reference prediction persisted as ID 1 |
| `python -m pytest -v tests/` | 43 passed, 1 warning in 12.13 s |
| `python -m scripts.benchmark_api` | PASS; 30 measured requests plus 3 warm-ups |
| `dvc status` | Data and pipelines are up to date. |
| `python -m pip check` | No broken requirements found. |

Final test breakdown: 11 Pydantic schema tests, 8 actual model service tests, 8 database tests, 1 rate limiter test and 15 isolated HTTP tests. The HTTP tests substitute a deterministic model and use temporary SQLite storage; the real local service tests and benchmark independently verify the registered champion. The warning concerns the Starlette TestClient's use of `httpx` (migration to `httpx2` advised); do not claim a warning-free run.

| Metric | MLflow Serving HTTP (Dec 8) | FastAPI HTTP (Dec 9) | FastAPI model inference (Dec 9) |
|---|---:|---:|---:|
| Mean | 24.10 ms | 32.403 ms | 12.273 ms |
| P50 | 23.53 ms | 30.890 ms | 12.050 ms |
| P95 | 27.97 ms | 43.258 ms | 16.419 ms |
| Maximum | 29.89 ms | 44.094 ms | 19.615 ms |

Both benchmarks used 30 sequential measured requests after 3 warm-ups, reusing the first validation record. All FastAPI requests returned version 1 and the reference score `69.02486979834691` within the stated tolerance. FastAPI HTTP latency includes request validation, inference, SQLite persistence and response/network overhead; `inference_ms` measures the fitted pipeline's `predict()` call only. These are separate local runs, not a controlled concurrent load test or a production SLA. The API benchmark creates 33 demonstration history records; it does not retrain or access the final test split. Report: `reports/api_benchmark.json` (2026-12-09 18:35 UTC).

**Observed readiness:** `status=ok`, `model_ready=true`, `model_name=student_performance_regressor`, `model_version=1`, `categorical_features=13`.

**Git evidence:** `bf0603e` initialization; `2eb5fcc` model service WIP; `e702629` lifecycle integration; `83dd4d9` SQLite; `3e3f70f` REST and security; `3625699` tests and benchmark. All reached remote main. No change to the training pipeline, registered champion, or held-out final test data was made for the backend work.

### Phase 16.1 — React TypeScript web (current checkpoint)

- [x] Node.js `v24.13.1` and npm `11.21.3` verified.
- [x] Selected React + Vite + TypeScript (`react-ts` template); Fetch API and CSS without additional UI/state libraries for the initial implementation. React Native + Expo + TypeScript is planned next.
- [ ] 16.1.1 — Confirm scaffold and package lock locally; `npm run dev -- --port 5173 --strictPort` and browser startup have not been supplied as evidence.
- [ ] 16.1.2 — **Resume here:** confirm `frontend/src/types.ts` exists and is complete. Student reports stopping at this step; no file or execution output confirms completion yet. Expected contracts: `NumericalFeature`, `CategoricalFeature`, `Feature`, `FeaturesResponse`, `ModelInfo`, `Prediction`, `StudentInput`, `FormValues`.
- [ ] 16.1.3 — Implement `frontend/src/api.ts`: configurable `VITE_API_URL` (default `http://127.0.0.1:8000`), typed fetch, timeout/error handling, metadata, prediction and history calls.
- [ ] 16.1.4 — Implement `App.tsx`: runtime API key, connect/disconnect, model metadata, 19 fields generated dynamically, strict numeric conversion, prediction result and latest history.
- [ ] 16.1.5 — Responsive CSS in `frontend/src/index.css`; preserve `main.tsx` entry point.
- [ ] 16.1.6–16.1.7 — Start backend and Vite, verify wrong/correct key, all 19 fields, first validation record score `69.02` (full precision `69.02486979834691`), persisted history, `npm run build` and `npm run lint`.
- [ ] 16.1 — Verify and push frontend milestone; checkpoint commit is recommended before stopping, but its SHA/push result has not been received.

Use `http://localhost:5173` for the web demo and keep MLflow `:5000` and FastAPI `:8000` running. Never put the API key into `VITE_*`, tracked frontend files, or local storage. The API's CORS template already permits Vite and Expo web local origins. Native mobile access will require a reachable API address and trusted demo-only transport until HTTPS is implemented.

**Handoff:** start from Step 16.1.2, not Phase 14. Confirm whether the interface file was saved; if so, proceed directly to Step 16.1.3. Give individual filenames, code blocks and PowerShell commands, explain key technical decisions, verify each milestone using actual execution output, then provide targeted Git commands. The student assembles the code locally. Keep changes focused; no retraining, no reuse of the final test for model selection, no unnecessary dependency upgrades or optional refactors. Do not commit secrets, data, local databases, MLflow artifacts, `node_modules` or build outputs. Both frontend applications are mandatory and share the same FastAPI backend. TP12 cloud deployment remains excluded.
---

## 12. Completion sprint — 9–10 December 2026 (supersedes the Phase 16.1 checklist above)

The Phase 16.1 checklist above is historical. The web frontend was completed at `0cc4454` (before this sprint); everything below was implemented and verified on top of it. Sections 1–11 are preserved unchanged as the earlier record.

### Commits (local, not pushed)

| Commit | Milestone |
|---|---|
| `5d772f6` | feat(api): authenticated prediction-history deletion |
| `4f10217` | feat(frontend): history management (delete row, clear with typed DELETE) |
| `be72a8c` | feat(xai): SHAP / permutation / coefficients / PDP-ICE on the champion |
| `7071fe1` | feat(audit): Fairlearn regression audit and model card |
| `44045e1` | feat(mobile): Expo prediction client |
| `f5f05dc` | feat(frontend): Responsible AI page + read-only `/v1/insights` |
| `97b6bf9` | feat(deployment): Docker images, Compose, exported-model loader |
| `980279b` | feat(workflows): Prefect champion monitor |
| `a1801b0` | feat(workflows): Node-RED monitoring flow |
| `d7fc003` | ci: GitHub Actions (backend, web, mobile) |
| `de2ac5c` | feat(deployment): kind Kubernetes manifests |
| (next) | docs: README, PROGRESS, DEMO |

### Verified results

| Check | Observed outcome |
|---|---|
| Backend `python -m pytest` | 73 passed, 1 warning (43 previous + 23 deletion + 3 insights + 4 exported-model/config) |
| Backend without data/registry (clean worktree, CI conditions) | 55 passed, 18 skipped with explicit reasons |
| Web, clean copy: `npm ci`, build, lint, Vitest | pass, pass, pass, 25 passed (15 previous + 8 deletion + 2 Responsible AI) |
| Mobile, clean copy: `npm ci`, `tsc --noEmit`; `expo-doctor`; `expo export --platform web` | pass, pass, 20/20, bundled |
| Live deletion test (real champion, temporary DB on port 8001) | reference `69.02486979834691` exact; 204 then 404; no confirm 422; clear `{"deleted_count": 2}`; unauthenticated 401; next ID 4 > 3 (AUTOINCREMENT kept); DELETE preflight allowed |
| Mobile API client + form helpers run in Node against the live API | 19 features, integers submitted, exact reference score, delete/404/clear/401 handled |
| XAI | SHAP additivity max error 1.4e-14 over 661 validation rows; local explanation 67.222 + 1.803 = 69.025 |
| Fairness | Reports generated; overall validation MAE 0.519 / RMSE 2.195 match historical validation metrics |
| Docker Compose (API on 8002, web on 8088) | healthy; parity exact; deletion; history survived container restart; CORS for web origin |
| kind Kubernetes | both pods Ready; parity exact; deletion; replacement pod served history from PVC; web 200 |
| Prefect | passed 4/4 on the container API; **failed latency check on the development API** (p95 115.8 ms > 100 ms, p50 13.2 ms, 38 records); unreachable API → flow Failed |
| Node-RED 4 | health + authenticated champion check green; stopping API raised ALERT (`consecutiveFailures: 1`) |
| Protected files since `0cc4454` | `dvc.yaml`, `dvc.lock`, `params.yaml`, `MLproject`, training/evaluation scripts, `reports/final_test_metrics.json`, `validation_metrics.json`, `api_benchmark.json`: unchanged |
| `dvc status` | Data and pipelines are up to date |
| Registry | only version 1; aliases `{'champion': '1'}` |

### Decisions

- **Bulk delete** requires `confirm=true` (missing → 422, false → 400); the UI additionally requires typing `DELETE`.
- **SHAP/Fairlearn** installed with pins (`requirements-xai.txt`) because the latest SHAP would have upgraded numpy 1.26.4 → 2.4.6.
- **Prefect** lives in `.venv-workflows` to keep its dependencies away from the API stack.
- **Containers load an exported copy** of registry v1 (`scripts/export_champion.py`, SHA-256 checksums, parity check): MLflow 3 rejected the `host.docker.internal` Host header ("Invalid Host header - possible DNS rebinding attack detected"). Registry loading remains the default outside containers; the model is mounted, never baked into an image.
- Web container on **8088**: port 8080 is held by an Oracle TNS listener on the development machine.
- Insights are offline, validation-split evidence; no live per-prediction explanations are offered.

### Incidents during the sprint

- A `mlflow.artifacts.download_artifacts(..., tracking_uri=...)` call ignored the URI for the registry and created an empty `mlflow.db` in the repository root (default experiment only). It was verified empty and deleted; `database/mlflow.db` was never touched. Scripts now set `MLFLOW_TRACKING_URI` explicitly.
- The **C: drive ran out of space** (≈0.23 GB free) during final verification; Node then failed with out-of-memory because the page file could not grow. The npm cache (≈6.9 GB) and pip cache (≈4.9 GB) on C: are the largest reclaimable items; they were **not** purged without the owner's approval. Docker Desktop, the kind cluster and the Compose stack were stopped after verification to free memory.

### Unverified / remaining

- Mobile app on a physical phone or emulator (Expo Go SDK 58 required).
- CI workflow on GitHub runners (commits are not pushed).
- Web UI driven in a real browser during this sprint (dev server was running; verified via build, tests and live API calls).
- HTTPS, per-user authorization, registry rollback, drift monitoring, continuous training.

### Next steps before the presentation

1. Free space on C: (see incident above), then restart the services in DEMO.md.
2. Rehearse DEMO.md once end to end, including the phone on the same Wi-Fi.
3. Review and push the commits (`git push origin main`) if the team agrees, then check the CI run.
