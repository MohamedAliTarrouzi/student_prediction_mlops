"""Read-only access to the approved champion and the validation split.

Used by the XAI and fairness scripts. Nothing here trains, refits,
registers or promotes a model: it only loads the already registered
version and checks prediction parity with the historical reference.
"""

import os
import sys

from pathlib import Path

import mlflow
import mlflow.sklearn
import pandas as pd

from mlflow.tracking import MlflowClient

PROJECT_ROOT = Path(__file__).resolve().parents[1]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.preprocessing import (  # noqa: E402
    FEATURES,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES,
    TARGET
)

MODEL_NAME = "student_performance_regressor"
MODEL_VERSION = "1"
MODEL_ALIAS = "champion"
REFERENCE_PREDICTION = 69.02486979834691
REFERENCE_TOLERANCE = 1e-6

VALIDATION_PATH = PROJECT_ROOT / "data" / "processed" / "validation.csv"
TRAIN_PATH = PROJECT_ROOT / "data" / "processed" / "train.csv"


def tracking_uri() -> str:

    return os.getenv("MLFLOW_TRACKING_URI", "http://127.0.0.1:5000")


def load_champion():

    """Load registered version 1 and confirm it is still the champion."""

    uri = tracking_uri()
    mlflow.set_tracking_uri(uri)
    mlflow.set_registry_uri(uri)

    client = MlflowClient(tracking_uri=uri, registry_uri=uri)
    aliased = client.get_model_version_by_alias(MODEL_NAME, MODEL_ALIAS)

    if str(aliased.version) != MODEL_VERSION:
        raise RuntimeError(
            f"Alias '{MODEL_ALIAS}' points to version {aliased.version}, "
            f"expected {MODEL_VERSION}. Refusing to analyse another model."
        )

    model = mlflow.sklearn.load_model(
        f"models:/{MODEL_NAME}/{MODEL_VERSION}"
    )

    if list(model.feature_names_in_) != FEATURES:
        raise RuntimeError("Champion feature schema mismatch.")

    return model


def load_split(path: Path) -> tuple[pd.DataFrame, pd.Series]:

    frame = pd.read_csv(path)
    features = frame[FEATURES].copy()
    features[NUMERICAL_FEATURES] = features[NUMERICAL_FEATURES].astype("int64")
    features[CATEGORICAL_FEATURES] = features[CATEGORICAL_FEATURES].astype("object")
    return features, frame[TARGET]


def check_reference(model, validation: pd.DataFrame) -> dict:

    """Verify the first validation record reproduces the historical value."""

    predicted = float(model.predict(validation.iloc[[0]])[0])
    difference = abs(predicted - REFERENCE_PREDICTION)

    return {
        "reference_prediction": REFERENCE_PREDICTION,
        "reproduced_prediction": predicted,
        "absolute_difference": difference,
        "tolerance": REFERENCE_TOLERANCE,
        "passed": bool(difference <= REFERENCE_TOLERANCE)
    }
