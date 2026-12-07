import math


def check_quality(metrics, thresholds):

    checks = {}

    rules = [
        ("mae", "max_mae", "max"),
        ("rmse", "max_rmse", "max"),
        ("r2", "min_r2", "min"),
    ]

    for metric_name, threshold_name, direction in rules:

        value = float(metrics[metric_name])
        threshold = float(thresholds[threshold_name])

        if not math.isfinite(value) or not math.isfinite(threshold):
            passed = False

        elif direction == "max":
            passed = value <= threshold

        else:
            passed = value >= threshold

        checks[metric_name] = {
            "value": value,
            "threshold": threshold,
            "passed": passed,
        }

    passed = all(
        check["passed"]
        for check in checks.values()
    )

    return passed, checks