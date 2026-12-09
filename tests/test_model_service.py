import math

import pandas as pd
import pytest

from api.config import load_settings
from api.schemas import StudentInput

from api.model_service import (
    ModelService,
    InvalidCategoryError
)

from src.preprocessing import (
    FEATURES,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES
)


@pytest.fixture(scope="module")
def service():

    instance = ModelService(
        load_settings()
    )

    instance.load()

    return instance


@pytest.fixture
def student():

    sample = pd.read_csv(
        "data/processed/validation.csv",
        nrows=1
    )

    payload = sample[FEATURES].to_dict(
        orient="records"
    )[0]

    return StudentInput.model_validate(
        payload
    )

def test_model_ready(service):

    assert service.is_ready is True

    assert service.model is not None


def test_model_identity(service):

    assert (
        service.model_name
        == "student_performance_regressor"
    )

    assert service.model_version == "1"


def test_load_once(service):

    original_model = service.model

    service.load()

    assert service.model is original_model
    
def test_categorical_values(service):

    assert set(
        service.categorical_values
    ) == set(CATEGORICAL_FEATURES)

    assert len(
        service.categorical_values
    ) == 13

    assert all(
        values
        for values in
        service.categorical_values.values()
    )


def test_invalid_category(service, student):

    payload = student.model_dump()

    payload["Gender"] = (
        "__unsupported_category__"
    )

    invalid_student = (
        StudentInput.model_validate(payload)
    )

    with pytest.raises(
        InvalidCategoryError,
        match="Gender"
    ):

        service.predict(invalid_student)
        
def test_dataframe_structure(
    service,
    student
):

    dataframe = service.to_dataframe(
        student
    )

    assert dataframe.shape == (1, 19)

    assert list(
        dataframe.columns
    ) == FEATURES

    for feature in NUMERICAL_FEATURES:

        assert str(
            dataframe[feature].dtype
        ) == "int64"

    for feature in CATEGORICAL_FEATURES:

        assert str(
            dataframe[feature].dtype
        ) == "object"
        
def test_prediction_consistency(
    service,
    student
):

    result = service.predict(student)

    assert result.predicted_score == (
        pytest.approx(
            69.02486979834691,
            rel=1e-10,
            abs=1e-10
        )
    )

    assert result.model_version == "1"

    assert math.isfinite(
        result.inference_ms
    )

    assert result.inference_ms >= 0

    print(
        "\nPrediction:",
        result.predicted_score
    )

    print(
        "Inference latency:",
        f"{result.inference_ms:.3f} ms"
    )
    
def test_unloaded_service(student):

    instance = ModelService(
        load_settings()
    )

    assert instance.is_ready is False

    with pytest.raises(
        RuntimeError,
        match="not ready"
    ):

        instance.predict(student)
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        
        