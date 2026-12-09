from datetime import timedelta

import pytest

from api.database import PredictionRepository
from api.model_service import PredictionResult


@pytest.fixture
def repository(tmp_path):

    instance = PredictionRepository(
        tmp_path / "students.db"
    )

    instance.initialize()

    return instance


@pytest.fixture
def prediction():

    return PredictionResult(
        predicted_score=69.02486979834691,
        model_name="student_performance_regressor",
        model_version="1",
        inference_ms=5.0
    )

def test_database_initialization(repository):

    assert repository.db_path.exists()

    repository.initialize()

    assert repository.db_path.is_file()


def test_empty_history(repository):

    assert repository.list_predictions() == []
    
def test_save_and_retrieve(
    repository,
    prediction
):

    saved = repository.save_prediction(
        prediction
    )

    assert saved.id == 1

    assert saved.predicted_score == (
        prediction.predicted_score
    )

    assert saved.model_name == (
        prediction.model_name
    )

    assert saved.model_version == "1"

    assert saved.inference_ms == 5.0

    assert saved.created_at.utcoffset() == (
        timedelta(0)
    )

    # Simulate reopening the application database
    reopened = PredictionRepository(
        repository.db_path
    )

    reopened.initialize()

    history = reopened.list_predictions()

    assert len(history) == 1

    assert history[0] == saved
    
def test_history_pagination(
    repository,
    prediction
):

    first = repository.save_prediction(
        prediction
    )

    second = repository.save_prediction(
        prediction
    )

    third = repository.save_prediction(
        prediction
    )

    history = repository.list_predictions(
        limit=2,
        offset=0
    )

    assert [item.id for item in history] == [
        third.id,
        second.id
    ]

    next_page = repository.list_predictions(
        limit=2,
        offset=2
    )

    assert [item.id for item in next_page] == [
        first.id
    ]

    assert repository.list_predictions(
        limit=2,
        offset=4
    ) == []
    
@pytest.mark.parametrize(
    "limit,offset",
    [
        (0, 0),
        (101, 0),
        (10, -1),
        (10, 2**63)
    ]
)
def test_invalid_pagination(
    repository,
    limit,
    offset
):

    with pytest.raises(ValueError):

        repository.list_predictions(
            limit=limit,
            offset=offset
        )
        
