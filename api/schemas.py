from datetime import datetime
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints
)

# Reusable constrained data types

NonNegativeInt = Annotated[
    int,
    Field(ge=0, le=2**53 - 1)
]

Percentage = Annotated[
    int,
    Field(ge=0, le=100)
]

DailyHours = Annotated[
    int,
    Field(ge=0, le=24)
]

Category = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=80
    )
]


class StudentInput(BaseModel):

    model_config = ConfigDict(
        strict=True,
        extra="forbid"
    )

    # Numerical features

    Hours_Studied: NonNegativeInt
    Attendance: Percentage
    Sleep_Hours: DailyHours
    Previous_Scores: Percentage
    Tutoring_Sessions: NonNegativeInt
    Physical_Activity: NonNegativeInt

    # Categorical features

    Parental_Involvement: Category
    Access_to_Resources: Category
    Extracurricular_Activities: Category
    Motivation_Level: Category
    Internet_Access: Category
    Family_Income: Category
    Teacher_Quality: Category
    School_Type: Category
    Peer_Influence: Category
    Learning_Disabilities: Category
    Parental_Education_Level: Category
    Distance_from_Home: Category
    Gender: Category
    
class PredictionResponse(BaseModel):

    model_config = ConfigDict(
        allow_inf_nan=False
    )

    id: int

    created_at: datetime

    predicted_score: float

    model_name: str

    model_version: str

    inference_ms: float = Field(ge=0)


class ClearHistoryResponse(BaseModel):

    deleted_count: int = Field(ge=0)
