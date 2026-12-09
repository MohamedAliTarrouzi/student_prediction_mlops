import pandas as pd
import pytest

from pydantic import ValidationError

from api.schemas import StudentInput
from src.preprocessing import FEATURES


@pytest.fixture
def valid_payload():

    sample = pd.read_csv(
        "data/processed/train.csv",
        nrows=1
    )

    return sample[FEATURES].to_dict(
        orient="records"
    )[0]


def test_feature_consistency():

    assert list(StudentInput.model_fields) == FEATURES


def test_valid_input(valid_payload):

    student = StudentInput.model_validate(
        valid_payload
    )

    assert len(student.model_dump()) == 19


@pytest.mark.parametrize(
    "field,value",
    [
        ("Attendance", 150),
        ("Hours_Studied", -5),
        ("Sleep_Hours", 30),
        ("Attendance", "85"),
        ("Previous_Scores", None),
        ("Gender", ""),
        ("Hours_Studied", 2**53),
    ]
)
def test_invalid_input(valid_payload, field, value):

    valid_payload[field] = value

    with pytest.raises(ValidationError):

        StudentInput.model_validate(
            valid_payload
        )


def test_missing_feature(valid_payload):

    del valid_payload["Attendance"]

    with pytest.raises(ValidationError):

        StudentInput.model_validate(
            valid_payload
        )


def test_unexpected_feature(valid_payload):

    valid_payload["Exam_Score"] = 75

    with pytest.raises(ValidationError):

        StudentInput.model_validate(
            valid_payload
        )