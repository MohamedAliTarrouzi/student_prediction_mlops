"""Explain the approved champion with SHAP and complementary techniques.

Read-only: loads registered version 1 from MLflow, never refits it, and
uses the validation split only (the held-out test set is not touched).

Outputs are written to reports/xai/.

    python -m scripts.explain_model
"""

import json

from datetime import datetime, timezone

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import shap  # noqa: E402

from sklearn.inspection import (  # noqa: E402
    PartialDependenceDisplay,
    permutation_importance
)

from scripts.champion_loader import (  # noqa: E402
    MODEL_NAME,
    MODEL_VERSION,
    PROJECT_ROOT,
    TRAIN_PATH,
    VALIDATION_PATH,
    check_reference,
    load_champion,
    load_split
)
from src.preprocessing import (  # noqa: E402
    FEATURES,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES
)

OUTPUT_DIR = PROJECT_ROOT / "reports" / "xai"
BACKGROUND_SIZE = 500
RANDOM_STATE = 42
ADDITIVITY_TOLERANCE = 1e-6

# Okabe–Ito blue / vermillion (validated CVD-safe pair) and neutral inks.
INCREASE = "#0072B2"
DECREASE = "#D55E00"
MAGNITUDE = "#0072B2"
TEXT = "#1f2933"
GRID = "#d9dee5"


def build_feature_mapping(preprocessor) -> list[str]:

    """Return, for each transformed column, the original feature it encodes.

    Built from the fitted transformers (not from string parsing) and verified
    against get_feature_names_out().
    """

    mapping: list[str] = []
    expected: list[str] = []

    for name, transformer, columns in preprocessor.transformers_:

        if name == "remainder":
            continue

        if name == "numerical":
            for column in columns:
                mapping.append(column)
                expected.append(f"numerical__{column}")

        elif name == "categorical":
            for column, categories in zip(columns, transformer.categories_):
                for category in categories:
                    mapping.append(column)
                    expected.append(f"categorical__{column}_{category}")

        else:
            raise RuntimeError(f"Unexpected transformer: {name}")

    names = list(preprocessor.get_feature_names_out())

    if names != expected:
        raise RuntimeError("One-hot mapping does not match fitted preprocessor.")

    if set(mapping) != set(FEATURES):
        raise RuntimeError("Mapping does not cover every original feature.")

    return mapping


def aggregate(values: np.ndarray, mapping: list[str]) -> pd.DataFrame:

    """Sum transformed-column SHAP values into original features."""

    frame = pd.DataFrame(values, columns=range(values.shape[1]))
    grouped = {
        feature: frame[[i for i, owner in enumerate(mapping) if owner == feature]].sum(axis=1)
        for feature in FEATURES
    }
    return pd.DataFrame(grouped)


def style_axes(ax):

    ax.spines[["top", "right", "left"]].set_visible(False)
    ax.spines["bottom"].set_color(GRID)
    ax.tick_params(colors=TEXT, length=0)
    ax.xaxis.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)


def plot_global(importance: pd.Series, path):

    ordered = importance.sort_values()
    fig, ax = plt.subplots(figsize=(8, 6.5))
    ax.barh(ordered.index.str.replace("_", " "), ordered.values,
            color=MAGNITUDE, height=0.65)
    for y, value in enumerate(ordered.values):
        ax.text(value, y, f"  {value:.3f}", va="center", fontsize=8, color=TEXT)
    style_axes(ax)
    ax.set_xlabel("Mean |SHAP value| (exam-score points)", color=TEXT)
    ax.set_title(
        "Global feature importance — champion v1, validation set (n=661)",
        loc="left", color=TEXT, fontsize=11
    )
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    plt.close(fig)


def plot_local(contributions: pd.Series, base: float, predicted: float, path):

    ordered = contributions.reindex(
        contributions.abs().sort_values().index
    )
    colors = [INCREASE if value >= 0 else DECREASE for value in ordered.values]
    fig, ax = plt.subplots(figsize=(8, 6.5))
    ax.barh(ordered.index.str.replace("_", " "), ordered.values,
            color=colors, height=0.65)
    ax.axvline(0, color=TEXT, linewidth=0.8)
    span = ordered.max() - min(ordered.min(), 0)
    ax.set_xlim(min(ordered.min(), 0) - 0.22 * span, ordered.max() + 0.12 * span)
    for y, value in enumerate(ordered.values):
        ax.text(value, y, f" {value:+.3f} " if value >= 0 else f" {value:+.3f} ",
                va="center", ha="left" if value >= 0 else "right",
                fontsize=8, color=TEXT)
    style_axes(ax)
    ax.set_xlabel(
        "SHAP contribution (points; blue raises, vermillion lowers the score)",
        color=TEXT
    )
    ax.set_title(
        f"Local explanation — first validation record\n"
        f"baseline {base:.3f} + contributions {contributions.sum():+.3f} "
        f"= prediction {predicted:.3f}",
        loc="left", color=TEXT, fontsize=11
    )
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    plt.close(fig)


def plot_permutation(table: pd.DataFrame, path):

    ordered = table.sort_values("importance_mean")
    fig, ax = plt.subplots(figsize=(8, 6.5))
    ax.barh(ordered["feature"].str.replace("_", " "), ordered["importance_mean"],
            xerr=ordered["importance_std"], color=MAGNITUDE, height=0.65,
            error_kw={"ecolor": TEXT, "elinewidth": 0.8})
    style_axes(ax)
    ax.set_xlabel("Increase in MAE when the feature is shuffled (points)", color=TEXT)
    ax.set_title("Permutation importance — validation set, 10 repeats",
                 loc="left", color=TEXT, fontsize=11)
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    plt.close(fig)


def main():

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    model = load_champion()
    preprocessor = model.named_steps["preprocessor"]
    regressor = model.named_steps["model"]

    validation, target = load_split(VALIDATION_PATH)
    train, _ = load_split(TRAIN_PATH)

    parity = check_reference(model, validation)

    if not parity["passed"]:
        raise RuntimeError(f"Reference prediction mismatch: {parity}")

    mapping = build_feature_mapping(preprocessor)
    transformed_names = list(preprocessor.get_feature_names_out())

    # Background: bounded random sample of the training split.
    background_raw = train.sample(n=BACKGROUND_SIZE, random_state=RANDOM_STATE)
    background = preprocessor.transform(background_raw)
    explained = preprocessor.transform(validation)

    if not (explained.shape[1] == len(transformed_names) == regressor.coef_.shape[0]
            == background.shape[1]):
        raise RuntimeError("Transformed dimensions do not match the model.")

    explainer = shap.LinearExplainer(
        regressor,
        shap.maskers.Independent(background, max_samples=BACKGROUND_SIZE)
    )
    explanation = explainer(explained)
    shap_values = np.asarray(explanation.values)
    base_value = float(np.ravel(explanation.base_values)[0])

    if shap_values.shape != explained.shape:
        raise RuntimeError("SHAP dimensions do not match transformed data.")

    predictions = model.predict(validation)
    reconstructed = base_value + shap_values.sum(axis=1)
    max_additivity_error = float(np.max(np.abs(reconstructed - predictions)))

    # Aggregate one-hot columns back to the 19 original features.
    aggregated = aggregate(shap_values, mapping)
    importance = aggregated.abs().mean().sort_values(ascending=False)

    plot_global(importance, OUTPUT_DIR / "shap_global_importance.png")

    # ---- Local explanation of the first validation record
    local = aggregated.iloc[0]
    local_prediction = float(predictions[0])
    local_error = abs(base_value + local.sum() - local_prediction)

    plot_local(local, base_value, local_prediction,
               OUTPUT_DIR / "shap_local_first_validation.png")

    local_record = validation.iloc[0].to_dict()
    local_payload = {
        "model_name": MODEL_NAME,
        "model_version": MODEL_VERSION,
        "sample": "First row of data/processed/validation.csv",
        "input": {k: (int(v) if k in NUMERICAL_FEATURES else str(v))
                  for k, v in local_record.items()},
        "observed_score": float(target.iloc[0]),
        "baseline_score": base_value,
        "predicted_score": local_prediction,
        "sum_of_contributions": float(local.sum()),
        "additivity": {
            "check": "baseline_score + sum(contributions) == predicted_score",
            "absolute_error": float(local_error),
            "tolerance": ADDITIVITY_TOLERANCE,
            "passed": bool(local_error <= ADDITIVITY_TOLERANCE)
        },
        "reference_parity": parity,
        "contributions": [
            {"feature": feature, "value": local_payload_value(local_record[feature]),
             "shap_value": float(local[feature])}
            for feature in local.abs().sort_values(ascending=False).index
        ]
    }

    # ---- Linear coefficients (transformed space, exact model parameters)
    coefficients = pd.DataFrame({
        "transformed_feature": transformed_names,
        "original_feature": mapping,
        "coefficient": regressor.coef_
    })
    coefficients.to_csv(OUTPUT_DIR / "linear_coefficients.csv", index=False)

    # ---- Permutation importance on original features (validation set)
    permutation = permutation_importance(
        model, validation, target,
        scoring="neg_mean_absolute_error",
        n_repeats=10, random_state=RANDOM_STATE
    )
    permutation_table = pd.DataFrame({
        "feature": FEATURES,
        "importance_mean": permutation.importances_mean,
        "importance_std": permutation.importances_std
    }).sort_values("importance_mean", ascending=False)
    permutation_table.to_csv(OUTPUT_DIR / "permutation_importance.csv", index=False)
    plot_permutation(permutation_table, OUTPUT_DIR / "permutation_importance.png")

    # ---- PDP + ICE for the three most important numerical features
    top_numeric = [f for f in importance.index if f in NUMERICAL_FEATURES][:3]
    # sklearn refuses integer columns for PDP; a float copy is used only here
    # (numeric columns pass straight through the preprocessor).
    pdp_data = validation.copy()
    pdp_data[NUMERICAL_FEATURES] = pdp_data[NUMERICAL_FEATURES].astype("float64")
    fig, axes = plt.subplots(1, len(top_numeric), figsize=(12, 4))
    PartialDependenceDisplay.from_estimator(
        model, pdp_data, top_numeric, kind="both", subsample=100,
        random_state=RANDOM_STATE, ax=axes,
        ice_lines_kw={"color": "#9aa5b1", "alpha": 0.25, "linewidth": 0.6},
        pd_line_kw={"color": INCREASE, "linewidth": 2}
    )
    fig.suptitle("Partial dependence (blue) and ICE curves (grey), validation set",
                 color=TEXT, fontsize=11)
    fig.tight_layout()
    fig.savefig(OUTPUT_DIR / "pdp_ice_top_numerical.png", dpi=150)
    plt.close(fig)

    global_table = pd.DataFrame({
        "feature": importance.index,
        "feature_type": ["numerical" if f in NUMERICAL_FEATURES else "categorical"
                         for f in importance.index],
        "mean_abs_shap": importance.values
    })
    global_table.to_csv(OUTPUT_DIR / "shap_global_importance.csv", index=False)

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "model_name": MODEL_NAME,
        "model_version": MODEL_VERSION,
        "model_uri": f"models:/{MODEL_NAME}/{MODEL_VERSION}",
        "algorithm": type(regressor).__name__,
        "explainer": f"shap.LinearExplainer (shap {shap.__version__}), interventional, "
                     "independent masker",
        "data": {
            "explained_split": "validation",
            "explained_rows": int(len(validation)),
            "background_split": "train (random sample)",
            "background_rows": BACKGROUND_SIZE,
            "background_random_state": RANDOM_STATE,
            "test_set_used": False
        },
        "transformed_feature_count": len(transformed_names),
        "original_feature_count": len(FEATURES),
        "baseline_score": base_value,
        "additivity": {
            "max_absolute_error_all_rows": max_additivity_error,
            "tolerance": ADDITIVITY_TOLERANCE,
            "passed": bool(max_additivity_error <= ADDITIVITY_TOLERANCE)
        },
        "reference_parity": parity,
        "global_importance": [
            {"feature": row.feature, "type": row.feature_type,
             "mean_abs_shap": float(row.mean_abs_shap)}
            for row in global_table.itertuples()
        ],
        "permutation_importance_top5": [
            {"feature": row.feature, "mae_increase": float(row.importance_mean)}
            for row in permutation_table.head(5).itertuples()
        ],
        "pdp_ice_features": top_numeric,
        "notes": [
            "SHAP values are attributions relative to the background mean prediction; "
            "a different background sample changes the baseline and the attributions.",
            "Attributions describe the model's behaviour, not causal effects on students.",
            "One-hot SHAP values are summed per original feature using a mapping built "
            "from the fitted OneHotEncoder and verified against get_feature_names_out()."
        ]
    }

    with open(OUTPUT_DIR / "shap_summary.json", "w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2)

    with open(OUTPUT_DIR / "shap_local_first_validation.json", "w", encoding="utf-8") as handle:
        json.dump(local_payload, handle, indent=2)

    print(json.dumps({
        "baseline": base_value,
        "reference_parity": parity["passed"],
        "max_additivity_error": max_additivity_error,
        "local_prediction": local_prediction,
        "top_features": list(importance.index[:5])
    }, indent=2))


def local_payload_value(value):

    return int(value) if isinstance(value, (np.integer, int)) else str(value)


if __name__ == "__main__":
    main()
