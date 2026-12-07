# Student Performance Prediction - MLOps

An academic, two-person project demonstrating the end-to-end machine learning lifecycle through student exam-score prediction. It builds on the team's earlier student prediction application, using a new dataset and an MLOps-oriented architecture.

**Current checkpoint (7 December 2026): Phase 7 complete - baseline models, H2O AutoML and FLAML trained and logged in MLflow. H2O Flow training and inference verified; Phase 8 (complete DVC training and evaluation pipeline) is next.**

## Objectives

- Predict `Exam_Score` from academic, personal and environmental factors using regression.
- Version datasets and reproduce pipelines with Git and DVC.
- Compare scikit-learn baselines, H2O AutoML and FLAML; track experiments and register the selected model with MLflow.
- Automate training, evaluation, quality gates and monitoring with DVC, MLflow Projects, Prefect and Node-RED.
- Explain predictions and examine model fairness using XAI and Fairlearn.
- Expose predictions through a secure FastAPI service, a React frontend and SQLite prediction history.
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

A conventional pass threshold of 50 would yield only one class, so the project uses regression. The test set has not been used for model selection or evaluation. Correlation and model explanations should not be interpreted as causal evidence.

## Technology stack

| Component | Technology | Status |
|---|---|---|
| Source control | Git, GitHub | Active |
| Data and pipeline versioning | DVC | Raw data versioned; preparation stage reproduced; training/evaluation pending |
| Experiment tracking | MLflow + SQLite | Working; baseline and AutoML runs logged |
| Data preparation | pandas, NumPy, scikit-learn, PyYAML | Implemented and verified |
| Baseline regression | scikit-learn | Dummy, Linear Regression and Random Forest trained |
| AutoML | H2O, FLAML, LightGBM | Both AutoML workflows completed |
| H2O graphical interface | H2O Flow | Training and inference verified |
| Model lifecycle | MLflow Registry, Projects, Serving | Planned |
| Explainability and fairness | SHAP, LIME, PDP/ICE, Fairlearn; other TP8 techniques as needed | Planned |
| Workflow automation | Prefect, Node-RED | Planned |
| Backend / frontend | FastAPI, Pydantic, Uvicorn / React + Vite | Planned |
| Application storage | SQLite | Schema and application integration pending |
| API security | HTTPS, API keys, validation, rate limiting, CORS, safe logging | Planned |
| Containerization | Docker / Docker Compose | CLI installed; engine and deployment not yet verified |
| Container orchestration | Kubernetes, kind, kubectl | Planned |
| Testing / CI | pytest / GitHub Actions | pytest installed; test suite and CI pending |
| Additional web/mobile demonstrations | Flask, Django, React Native + Expo (proposed) | Scope to confirm |

Orange and KNIME are not currently implemented. FLAML is retained alongside H2O; whether other low-code tools, Flask/Django demonstrations and a mobile application must be included in the final project depends on the instructor's requirements. The TP11 mobile exercise explicitly offers a choice between Flutter and React Native. GitHub Actions and Docker Compose are complementary choices, not replacements for Prefect, Node-RED or Kubernetes.

## Current workflow

```text
Raw CSV -> DVC versioning
        -> Data inspection and cleaning
        -> DVC prepare stage (80/10/10 split)
        -> Training: scikit-learn / H2O AutoML / FLAML
        -> Common validation metrics + MLflow tracking
        -> Candidate recommendation [current checkpoint]
        -> Automated training and evaluation [planned]
        -> Quality gate / final test / Model Registry [planned]
        -> XAI / secure API / applications / deployment [planned]
```

Only data preparation is currently orchestrated by DVC. Training scripts are executed separately. MLflow stores model artifacts, parameters and validation metrics; logging a model is not the same as registering or deploying it.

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

**Recommended deployment candidate: Linear Regression.** H2O has the lowest validation RMSE, but its advantage is only about 0.064%; Linear Regression has the lowest MAE, is easier to explain and does not require Java for serving. This is a provisional choice based on validation performance and operational simplicity. Final test evaluation, quality gates, registry promotion and deployment remain pending.

### MLflow records

Experiment: `student_performance_regression` (local experiment ID 2 in the observed environment).

| AutoML run | Run ID | Logged model URI |
|---|---|---|
| H2O_AutoML | `3e27b941d2884f2eaf44600faf7c4244` | `models:/m-1ff0c3f9c98044beac656b0d886f0276` |
| FLAML_AutoML | `ad005cb1b776485d9517954e63dccb16` | `models:/m-25a23223078a408ab031ea7c45df77e9` |

These identifiers refer to the original local MLflow store; they are not portable just by cloning GitHub. New runs receive new IDs. The H2O leaderboard, configuration and DVC lockfile are logged as artifacts. FLAML logs its best hyperparameters, internal tuning RMSE, validation metrics and the complete fitted scikit-learn pipeline. Only deserialize trusted model artifacts (especially pickle, joblib and cloudpickle files).

## Project structure

```text
student_prediction_mlops/
|-- .dvc/                         # DVC configuration and local cache
|-- data/
|   |-- raw/
|   |   |-- StudentPerformanceFactors.csv      # DVC-managed, local
|   |   `-- StudentPerformanceFactors.csv.dvc  # tracked metadata
|   `-- processed/                # DVC outputs: train, validation, test CSVs
|-- src/
|   |-- __init__.py
|   |-- preprocessing.py          # feature schema and cleaning
|   `-- modeling.py               # sklearn preprocessing pipeline and metrics
|-- scripts/
|   |-- __init__.py
|   |-- inspect_data.py
|   |-- prepare_data.py
|   |-- test_mlflow.py
|   |-- train_baseline.py
|   |-- train_h2o.py
|   `-- train_flaml.py
|-- database/                     # local MLflow SQLite database; app DB planned
|-- mlartifacts/                  # local MLflow artifacts
|-- api/                          # planned backend
|-- frontend/                     # planned frontend
|-- configs/                      # additional configuration as needed
|-- models/                       # future local model exports
|-- notebooks/                    # exploration
|-- reports/                      # future evaluation and XAI outputs
|-- tests/                        # future automated tests
|-- params.yaml                   # data, training, H2O and FLAML parameters
|-- dvc.yaml                      # preparation stage
|-- dvc.lock                      # reproducible stage dependencies and outputs
|-- requirements.txt
`-- README.md
```

The tracked tree was checked against `main` at commit `13aa1d3a81296757a9d29395c84f1ede80c29c6a` (documentation checkpoint). Local or empty directories may be absent from clones. A separate progress/checkpoint document can be maintained locally; `PROGRESS.md` is not currently tracked on `main`.

Do not commit virtual environments, secrets, local databases, the DVC cache, DVC-managed CSVs or MLflow artifacts directly to Git.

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

Expected split: 5,285 / 661 / 661 rows. The preparation stage was previously reproduced successfully; unchanged stages should be skipped on subsequent runs. For manual debugging, the preparation command is `python -m scripts.prepare_data`.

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

Known baseline issue: in `scripts/train_baseline.py`, the SHA-256 data-version expression currently uses `.hexdigest` without parentheses. It must be changed to `.hexdigest()` before relying on the `data_version` tag in new baseline runs. This is a metadata issue, not a reason to discard the observed validation metrics. The fix has not yet been committed at this checkpoint.

### Explore H2O Flow (optional for training, useful for TP6)

If the H2O cluster is still running, open [H2O Flow](http://localhost:54321). Otherwise, start a cluster in an activated Python session:

```powershell
python
```

```python
import h2o
h2o.init(max_mem_size="2G")
```

A new cluster does not automatically restore previous models. To inspect the original H2O model, load its trusted MLflow artifact into a running H2O cluster while the original MLflow server and artifact store are available, or reproduce training. On 2026-12-06, H2O Flow reproduced the Python AutoML experiment using 5,285 training and 661 validation rows, seed 42, three folds, eight base models plus two ensembles, and RMSE ranking on validation.hex. DeepLearning and XGBoost were excluded. The AllModels stacked ensemble achieved MAE 0.522096, RMSE 2.193207, MSE 4.810158 and R² 0.711261. AutoML took 40.494 seconds; the prediction action displayed 104 ms (not a formal latency benchmark). Scoring produced 661 predictions with identical validation metrics. Workflow and academic evidence were saved according to the student; files were not independently inspected. This separate Flow run was not logged to MLflow. The test set remains untouched.

## Roadmap (TP1-TP11)

- [x] Phase 1: Environment and tools.
- [x] Phase 2: Git/GitHub and repository initialization.
- [x] Phase 3: Dataset versioning, data quality and preprocessing with DVC.
- [x] Phase 4: MLflow Tracking and SQLite backend.
- [x] Phase 5: Scikit-learn baseline regression.
- [x] Phase 6: H2O AutoML through Python and Flow.
- [x] Phase 7: FLAML AutoML and validation comparison.
- [ ] Phase 8: Complete the DVC pipeline with distinct training and evaluation stages; use DVC experiments and demonstrate cache/reproduction.
- [ ] Add MLflow Projects, automated quality gates and reproducible training metadata.
- [ ] Finalize the model choice; evaluate the selected model on the untouched test set; register versions, promote with aliases and demonstrate rollback.
- [ ] Demonstrate MLflow Serving and compare inference latency and dependencies.
- [ ] Implement Prefect orchestration and Node-RED triggers/monitoring (TP7).
- [ ] Add XAI, fairness evaluation and a model card (TP8).
- [ ] Build and test the secure FastAPI API, with prediction history in SQLite (TP9-11).
- [ ] Containerize the API, verify Docker cache and non-root execution, then demonstrate Kubernetes replicas, health checks, scaling, rolling updates and rollback (TP9-10).
- [ ] Build the frontend; confirm requirements for Flask, Django and mobile demonstrations (TP11).
- [ ] Complete integration tests, documentation and optional CI/CD.

The completed checkpoints describe project implementation progress, not completion of every separately graded exercise in the corresponding TPs. Multiple FLAML budget experiments and any required Orange/KNIME exercises remain to be demonstrated or confirmed. The instructor's final project rubric and TP12 cloud scope have not been confirmed.

## Collaboration

Use feature branches, small commits and pull requests. Pull the latest code before starting; use DVC to retrieve matching data. Agree on changes to the feature schema, split seed, target and model-selection criteria before editing shared pipeline files. Never commit secrets, student database contents, local environments or untrusted model artifacts.

The MLflow tracking store (`database/mlflow.db`) is separate from the planned application database (`database/students.db`). Model artifacts live in the MLflow artifact directory rather than the SQLite metadata store. Shared DVC and MLflow storage arrangements, dependency locking and application-level privacy/fairness safeguards are still open tasks.
