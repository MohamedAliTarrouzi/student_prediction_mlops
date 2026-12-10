"""Regression fairness audit of the approved champion.

Read-only: loads registered version 1, predicts on the validation split
(never the held-out test set) and compares error metrics across groups
with Fairlearn's MetricFrame. Only regression metrics are used.

Outputs are written to reports/fairness/.

    python -m scripts.audit_fairness
"""

import json

from datetime import datetime, timezone

import matplotlib

matplotlib.use("Agg")

import fairlearn  # noqa: E402
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

from fairlearn.metrics import MetricFrame  # noqa: E402

from scripts.champion_loader import (  # noqa: E402
    MODEL_NAME,
    MODEL_VERSION,
    PROJECT_ROOT,
    VALIDATION_PATH,
    check_reference,
    load_champion,
    load_split
)

OUTPUT_DIR = PROJECT_ROOT / "reports" / "fairness"

SENSITIVE = [
    "Gender",
    "Family_Income",
    "Learning_Disabilities",
    "School_Type",
    "Parental_Education_Level",
    "Distance_from_Home"
]

SMALL_GROUP = 50
BOOTSTRAP_SAMPLES = 1000
RANDOM_STATE = 42

BAR = "#0072B2"
TEXT = "#1f2933"
GRID = "#d9dee5"


def count(y_true, y_pred):
    return len(y_true)


def mae(y_true, y_pred):
    return float(np.mean(np.abs(np.asarray(y_true) - np.asarray(y_pred))))


def rmse(y_true, y_pred):
    return float(np.sqrt(np.mean((np.asarray(y_true) - np.asarray(y_pred)) ** 2)))


def mean_residual(y_true, y_pred):
    # Positive: the model under-predicts (observed above predicted).
    return float(np.mean(np.asarray(y_true) - np.asarray(y_pred)))


def mean_predicted(y_true, y_pred):
    return float(np.mean(y_pred))


def mean_observed(y_true, y_pred):
    return float(np.mean(y_true))


def large_errors(y_true, y_pred):
    # Records whose absolute error exceeds 5 exam-score points.
    return int(np.sum(np.abs(np.asarray(y_true) - np.asarray(y_pred)) > 5))


METRICS = {
    "count": count,
    "mae": mae,
    "rmse": rmse,
    "mean_residual": mean_residual,
    "mean_predicted": mean_predicted,
    "mean_observed": mean_observed,
    "large_errors_gt5": large_errors
}


def bootstrap_mae_ci(errors: np.ndarray, rng) -> tuple[float, float]:

    samples = rng.choice(errors, size=(BOOTSTRAP_SAMPLES, len(errors)), replace=True)
    means = samples.mean(axis=1)
    return float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5))


def plot(tables: dict[str, pd.DataFrame], overall_mae: float, path):

    columns = 3
    rows = int(np.ceil(len(tables) / columns))
    fig, axes = plt.subplots(rows, columns, figsize=(13, 3.6 * rows))

    for ax, (attribute, table) in zip(axes.flat, tables.items()):

        labels = [f"{group}\n(n={int(n)})" for group, n in zip(table.index, table["count"])]
        lower = table["mae"] - table["mae_ci_low"]
        upper = table["mae_ci_high"] - table["mae"]
        ax.bar(labels, table["mae"], color=BAR, width=0.6,
               yerr=[lower, upper], error_kw={"ecolor": TEXT, "elinewidth": 1, "capsize": 3})
        ax.axhline(overall_mae, color=TEXT, linestyle="--", linewidth=0.9)
        ax.set_title(attribute.replace("_", " "), loc="left", fontsize=10, color=TEXT)
        ax.set_ylabel("MAE (points)", color=TEXT, fontsize=9)
        ax.spines[["top", "right"]].set_visible(False)
        ax.yaxis.grid(True, color=GRID, linewidth=0.8)
        ax.set_axisbelow(True)
        ax.tick_params(labelsize=8, colors=TEXT)

    for ax in list(axes.flat)[len(tables):]:
        ax.axis("off")

    fig.suptitle(
        "Validation MAE by group with 95% bootstrap intervals — champion v1\n"
        f"dashed line = overall validation MAE ({overall_mae:.3f})",
        color=TEXT, fontsize=12
    )
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    plt.close(fig)


def main():

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    model = load_champion()
    validation, target = load_split(VALIDATION_PATH)

    parity = check_reference(model, validation)

    if not parity["passed"]:
        raise RuntimeError(f"Reference prediction mismatch: {parity}")

    predictions = pd.Series(model.predict(validation), index=validation.index)
    errors = (target - predictions).abs()
    rng = np.random.default_rng(RANDOM_STATE)

    overall = {name: metric(target, predictions) for name, metric in METRICS.items()}
    tables: dict[str, pd.DataFrame] = {}
    rows = []
    summary_groups = {}

    for attribute in SENSITIVE:

        frame = MetricFrame(
            metrics=METRICS,
            y_true=target,
            y_pred=predictions,
            sensitive_features=validation[attribute]
        )

        table = frame.by_group.copy()
        table["count"] = table["count"].astype(int)
        table["large_errors_gt5"] = table["large_errors_gt5"].astype(int)

        intervals = [
            bootstrap_mae_ci(errors[validation[attribute] == group].to_numpy(), rng)
            for group in table.index
        ]
        table["mae_ci_low"] = [low for low, _ in intervals]
        table["mae_ci_high"] = [high for _, high in intervals]
        table["small_group"] = table["count"] < SMALL_GROUP
        tables[attribute] = table

        for group, row in table.iterrows():
            rows.append({"attribute": attribute, "group": group, **row.to_dict()})

        differences = frame.difference(method="between_groups")
        summary_groups[attribute] = {
            "groups": {
                str(group): {
                    key: (bool(value) if key == "small_group"
                          else int(value) if key in ("count", "large_errors_gt5")
                          else float(value))
                    for key, value in row.items()
                }
                for group, row in table.iterrows()
            },
            "max_between_group_difference": {
                key: float(differences[key])
                for key in ["mae", "rmse", "mean_residual"]
            },
            "small_groups": [str(g) for g in table.index[table["small_group"]]]
        }

    results = pd.DataFrame(rows)
    results.to_csv(OUTPUT_DIR / "group_metrics.csv", index=False)

    plot(tables, overall["mae"], OUTPUT_DIR / "group_mae.png")

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "model_name": MODEL_NAME,
        "model_version": MODEL_VERSION,
        "fairlearn_version": fairlearn.__version__,
        "data": {"split": "validation", "rows": int(len(validation)), "test_set_used": False},
        "reference_parity": parity,
        "residual_definition": "observed - predicted (positive = under-prediction)",
        "small_group_threshold": SMALL_GROUP,
        "bootstrap_samples": BOOTSTRAP_SAMPLES,
        "overall": overall,
        "attributes": summary_groups,
        "caveats": [
            "Similar group error metrics do not establish that the model is fair.",
            "Groups with fewer than 50 validation rows give unstable estimates.",
            "The dataset's provenance and the meaning of its categories are not documented "
            "well enough to support conclusions about real populations.",
            "Classification fairness metrics (e.g. demographic parity of a decision) are "
            "not applicable to this regression output and were not computed."
        ]
    }

    with open(OUTPUT_DIR / "fairness_summary.json", "w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2)

    print(f"Overall validation MAE {overall['mae']:.4f}, RMSE {overall['rmse']:.4f}")

    for attribute, details in summary_groups.items():
        diff = details["max_between_group_difference"]
        print(f"{attribute:26s} MAE gap {diff['mae']:.3f}  RMSE gap {diff['rmse']:.3f}  "
              f"residual gap {diff['mean_residual']:.3f}  small={details['small_groups']}")


if __name__ == "__main__":
    main()
