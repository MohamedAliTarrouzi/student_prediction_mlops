import hashlib
import json
import logging
import math

from dataclasses import dataclass
from pathlib import Path
from time import perf_counter

import mlflow
import mlflow.sklearn
import pandas as pd

from mlflow.tracking import MlflowClient
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from api.config import Settings
from api.schemas import StudentInput

from src.preprocessing import (
    FEATURES,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES
)


logger = logging.getLogger(__name__)

@dataclass(frozen=True)
class PredictionResult:

    predicted_score: float
    model_name: str
    model_version: str
    inference_ms: float


class InvalidCategoryError(ValueError):

    pass

class ModelService:

    def __init__(self, settings: Settings):

        self.settings = settings

        self.model: Pipeline | None = None

        self.model_name = settings.model_name

        self.model_version: str | None = None

        self.categorical_values: dict[
            str, list[str]
        ] = {}

    @property
    def is_ready(self) -> bool:

        return (
            self.model is not None
            and self.model_version is not None
            and set(self.categorical_values)
            == set(CATEGORICAL_FEATURES)
        )
        
    def load(self) -> None:

        if self.is_ready:
            return

        if self.settings.model_local_dir is not None:

            model, version = self._load_exported(
                Path(self.settings.model_local_dir)
            )

            self._activate(model, version)

            return

        mlflow.set_tracking_uri(
            self.settings.tracking_uri
        )

        mlflow.set_registry_uri(
            self.settings.tracking_uri
        )

        client = MlflowClient(
            tracking_uri=self.settings.tracking_uri,
            registry_uri=self.settings.tracking_uri
        )

        model_info = client.get_model_version_by_alias(
            name=self.model_name,
            alias=self.settings.model_alias
        )

        version = str(model_info.version)

        versioned_uri = (
            f"models:/{self.model_name}/{version}"
        )

        logger.info(
            "Loading registered model: %s",
            versioned_uri
        )

        model = mlflow.sklearn.load_model(
            versioned_uri
        )

        self._activate(model, version)

    def _activate(self, model, version: str) -> None:

        if not isinstance(model, Pipeline):

            raise TypeError(
                "Expected a fitted scikit-learn Pipeline."
            )

        if list(model.feature_names_in_) != FEATURES:

            raise RuntimeError(
                "Registered model feature schema mismatch."
            )

        categories = self._extract_categories(model)

        self.model = model
        self.model_version = version
        self.categorical_values = categories

        logger.info(
            "Model ready: %s version %s",
            self.model_name,
            self.model_version
        )
        
    def _load_exported(self, directory: Path):

        """Load an exported package after verifying identity and checksums."""

        metadata_path = directory / "export_metadata.json"

        if not metadata_path.is_file():

            raise RuntimeError(
                "Exported model metadata not found."
            )

        metadata = json.loads(
            metadata_path.read_text(encoding="utf-8")
        )

        if metadata.get("model_name") != self.model_name:

            raise RuntimeError(
                "Exported model name does not match configuration."
            )

        checksums = metadata.get("files_sha256") or {}

        if "model.skops" not in checksums and "model.pkl" not in checksums:

            raise RuntimeError(
                "Exported model metadata lists no model file."
            )

        for name, expected in checksums.items():

            path = directory / name

            if not path.is_file() or hashlib.sha256(
                path.read_bytes()
            ).hexdigest() != expected:

                raise RuntimeError(
                    "Exported model checksum verification failed."
                )

        logger.info(
            "Loading exported model package: %s version %s",
            self.model_name,
            metadata["model_version"]
        )

        model = mlflow.sklearn.load_model(str(directory))

        return model, str(metadata["model_version"])

    @staticmethod
    def _extract_categories(
        model: Pipeline
    ) -> dict[str, list[str]]:

        preprocessor = model.named_steps[
            "preprocessor"
        ]

        encoder = preprocessor.named_transformers_[
            "categorical"
        ]

        if not isinstance(encoder, OneHotEncoder):

            raise TypeError(
                "Expected a fitted OneHotEncoder."
            )

        feature_names = list(
            encoder.feature_names_in_
        )

        if feature_names != CATEGORICAL_FEATURES:

            raise RuntimeError(
                "Categorical feature schema mismatch."
            )

        if len(encoder.categories_) != len(
            feature_names
        ):

            raise RuntimeError(
                "Unexpected number of encoded features."
            )

        return {
            feature: [
                str(value) for value in values
            ]
            for feature, values in zip(
                feature_names,
                encoder.categories_
            )
        }
        
    def _require_ready(self) -> None:

        if not self.is_ready:

            raise RuntimeError(
                "Model service is not ready."
            )

    def validate_categories(
        self,
        student: StudentInput
    ) -> None:

        self._require_ready()

        payload = student.model_dump()

        for feature, allowed_values in (
            self.categorical_values.items()
        ):

            value = payload[feature]

            if value not in allowed_values:

                raise InvalidCategoryError(
                    f"Invalid category for {feature}. "
                    f"Allowed values: {allowed_values}"
                )
    
    def to_dataframe(
        self,
        student: StudentInput
    ) -> pd.DataFrame:

        self.validate_categories(student)

        payload = student.model_dump()

        dataframe = pd.DataFrame(
            [payload],
            columns=FEATURES
        )

        dataframe[NUMERICAL_FEATURES] = (
            dataframe[NUMERICAL_FEATURES]
            .astype("int64")
        )

        dataframe[CATEGORICAL_FEATURES] = (
            dataframe[CATEGORICAL_FEATURES]
            .astype("object")
        )

        return dataframe
    
    def predict(
        self,
        student: StudentInput
    ) -> PredictionResult:

        self._require_ready()

        dataframe = self.to_dataframe(student)

        start = perf_counter()

        predictions = self.model.predict(
            dataframe
        )

        inference_ms = (
            perf_counter() - start
        ) * 1000

        score = float(predictions[0])

        if not math.isfinite(score):

            raise RuntimeError(
                "Model returned a non-finite prediction."
            )

        return PredictionResult(
            predicted_score=score,
            model_name=self.model_name,
            model_version=self.model_version,
            inference_ms=inference_ms
        )
