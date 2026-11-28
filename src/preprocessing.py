import pandas as pd


NUMERICAL_FEATURES = [
    "Hours_Studied",
    "Attendance",
    "Sleep_Hours",
    "Previous_Scores",
    "Tutoring_Sessions",
    "Physical_Activity",
]

CATEGORICAL_FEATURES = [
    "Parental_Involvement",
    "Access_to_Resources",
    "Extracurricular_Activities",
    "Motivation_Level",
    "Internet_Access",
    "Family_Income",
    "Teacher_Quality",
    "School_Type",
    "Peer_Influence",
    "Learning_Disabilities",
    "Parental_Education_Level",
    "Distance_from_Home",
    "Gender",
]

FEATURES = NUMERICAL_FEATURES + CATEGORICAL_FEATURES

TARGET = "Exam_Score"


def load_data(path):
    """Load the raw student dataset."""
    return pd.read_csv(path)


def clean_data(df, missing_category="Unknown"):
    """Clean and validate the student dataset."""

    df = df.copy()

    # Validate required columns
    required_columns = FEATURES + [TARGET]

    missing_columns = set(required_columns) - set(df.columns)

    if missing_columns:
        raise ValueError(
            f"Missing columns: {missing_columns}"
        )

    df = df[required_columns]

    # Remove duplicate observations
    df = df.drop_duplicates().copy()

    # Clean categorical features
    for col in CATEGORICAL_FEATURES:
        df[col] = (
            df[col]
            .astype("string")
            .str.strip()
            .str.replace(r"\s+", " ", regex=True)
            .replace("", pd.NA)
            .fillna(missing_category)
        )

    # Validate numerical features and target
    for col in NUMERICAL_FEATURES + [TARGET]:
        df[col] = pd.to_numeric(
            df[col],
            errors="coerce",
        )

    if df[NUMERICAL_FEATURES + [TARGET]].isna().any().any():
        raise ValueError(
            "Missing or invalid numerical values detected."
        )

    # Report unusual target values
    unusual_scores = df[~df[TARGET].between(0, 100)]

    if not unusual_scores.empty:
        print(
            f"Warning: {len(unusual_scores)} exam score(s) "
            "outside the expected range [0, 100]."
        )

    return df.reset_index(drop=True)
