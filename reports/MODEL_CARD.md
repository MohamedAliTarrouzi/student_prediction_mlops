# Model card — `student_performance_regressor` v1 (champion)

## Model details

| Item | Value |
|---|---|
| Registered name / version / alias | `student_performance_regressor` / `1` / `champion` |
| Model URI | `models:/student_performance_regressor/1` |
| Registry | Local MLflow server (`database/mlflow.db`, artifacts in `mlartifacts/`) |
| Logged model | `models:/m-4bb6f97d8ec54cc18fb2bdfae2cef7bf`, source run `f2c9bdf34ddc4272860ccd1e76c97fc3` |
| Final evaluation run | `b3fc9ce96e8f48c59e049abc25fb9cce` (candidate parent run `6fa62d9d2eb44a2ca49e2f104aa5e4c6`) |
| Architecture | scikit-learn `Pipeline`: `ColumnTransformer` (6 numerical passthrough + `OneHotEncoder(handle_unknown="ignore")` on 13 categorical) → `LinearRegression(fit_intercept=True)` |
| Task | Regression of `Exam_Score` from 19 student attributes |
| Owners | Two-person academic team (MLOps course project) |
| Status | Educational demonstration. **Not validated for decisions about real students.** |

## Intended use

- Demonstrating an end-to-end MLOps lifecycle: versioned data, tracked experiments, quality gates, registry, serving, monitoring, explainability and auditing.
- Exploring, in a classroom setting, how a simple model responds to study-related inputs.

## Prohibited or inappropriate use

- Admission, grading, streaming/tracking, scholarship, disciplinary or any other consequential decision about an individual student.
- Profiling students by gender, family income or disability status.
- Treating predicted scores or feature attributions as causal advice ("attend more and you will score X").
- Use on populations outside the (synthetic) training data.

## Data

- Source: *Student Performance Factors* (Kaggle, `lainguyn123/student-performance-factors`) — **reported to be synthetic; original provenance, collection method and licence are unverified.**
- 6,607 rows after cleaning; 6 numerical + 13 categorical features; missing categories filled with `Unknown`; exact duplicates removed; one score of 101 retained.
- Deterministic split (seed 42): train 5,285 / validation 661 / test 661. Versioned with DVC (`dvc.yaml`, `dvc.lock`).
- Sensitive or protected-adjacent attributes present as **model inputs**: `Gender`, `Family_Income`, `Learning_Disabilities`, `Parental_Education_Level`.

## Training and selection

- Candidates compared on the common validation split: Dummy, Linear Regression, Random Forest (scikit-learn), H2O AutoML, FLAML AutoML, plus Orange and H2O Flow visual workflows. Experiments tracked in MLflow; pipeline reproducible with DVC and MLflow Projects.
- Validation results: Linear Regression MAE 0.5187 / RMSE 2.1946 / R² 0.7109; H2O stacked ensemble RMSE 2.1932 (≈0.064% better RMSE, worse MAE); FLAML LightGBM RMSE 2.2824; Random Forest RMSE 2.4943.
- Linear Regression was selected **before** the final test, for lowest MAE, near-best RMSE, interpretability and Java-free serving.

## Final evaluation (historical, recorded 8 December 2026)

Held-out test set, 661 rows, evaluated once (`reports/final_test_metrics.json`):

| Metric | Value | Standard gate | Result |
|---|---:|---:|---|
| MAE | 0.3944444810 | ≤ 0.75 | PASS |
| RMSE | 1.3934158333 | ≤ 2.30 | PASS |
| R² | 0.8556270382 | ≥ 0.68 | PASS |

Historical serving measurements (9 December 2026, single client, local machine): FastAPI HTTP mean latency 32.403 ms; model inference mean 12.273 ms. Reference prediction for the first validation row: 69.02486979834691.

## Explainability findings (validation split — see `reports/xai/XAI_REPORT.md`)

- Exact SHAP (LinearExplainer) with additivity verified on all 661 rows (max error 1.4 × 10⁻¹⁴).
- Most influential features: Attendance, Hours_Studied, Previous_Scores, Parental_Involvement, Access_to_Resources, Tutoring_Sessions. Gender, Sleep_Hours and School_Type contribute almost nothing. Permutation importance agrees.
- Attributions depend on the background sample and are not causal.

## Fairness findings (validation split — see `reports/fairness/FAIRNESS_REPORT.md`)

- Female MAE 0.72 vs male 0.38, with overlapping 95% intervals; the gap is driven by 4 vs 1 large errors (> 5 points).
- High family income has the highest MAE (0.84, wide interval).
- Students with learning disabilities are over-predicted by 0.34 points on average.
- The model **directly uses** Family_Income (High vs Low ≈ +1.09 points) and Learning_Disabilities (Yes vs No ≈ −0.85 points).
- These checks do not establish that the model is fair.

## Limitations

- Linear and additive: no interactions; a few students are mispredicted by more than 5 points.
- Synthetic, unverified data; metrics may not reflect any real population.
- Validation and test sets are small (661 rows each); group-level estimates are uncertain.
- Test metrics are better than validation metrics; this reflects sample variation between two small splits, not additional tuning.
- No drift monitoring against real data; the Prefect/Node-RED workflows check service health and the recorded acceptance report only.

## Privacy and security

- Prediction history stores only the score, model name/version, latency and timestamp — **not the submitted student attributes**.
- API access uses one shared API key (`X-API-Key`) with rate limiting and explicit CORS origins. There are no per-user accounts or role-based permissions: anyone with the key can read and delete all history. Suitable for an authorised local operator demo only.
- Keys are read from `.env`/environment variables and are never committed.

## Responsible AI notice

Predictions are estimates from a simple statistical model trained on data of unverified origin. They must not be used to judge, label or make decisions about students. Any real deployment would require verified data, a stakeholder-reviewed purpose, a decision on whether sensitive attributes may be used, individual-level access control, monitoring, and human review.
