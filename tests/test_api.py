import pytest

from fastapi.testclient import TestClient
from sklearn.linear_model import LinearRegression

from api.config import Settings
from api.model_service import ModelService

from src.preprocessing import (
    FEATURES,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES
)


TEST_KEY = "test-only-api-key-" + "x" * 32

AUTH = {"X-API-Key": TEST_KEY}

REFERENCE_SCORE = 69.02486979834691

ALLOWED_ORIGIN = "http://localhost:5173"

class StubPipeline:

    def __init__(self):

        self.named_steps = {
            "model": LinearRegression()
        }

    def predict(self, dataframe):

        return [REFERENCE_SCORE]


def fake_load(self):

    self.model = StubPipeline()

    self.model_version = "1"

    self.categorical_values = {
        feature: ["Known"]
        for feature in CATEGORICAL_FEATURES
    }
    
@pytest.fixture
def client(tmp_path, monkeypatch):

    monkeypatch.setenv(
        "STUDENT_API_KEY", TEST_KEY
    )

    monkeypatch.setattr(
        ModelService,
        "load",
        fake_load
    )

    from api.main import create_app

    settings = Settings(
        tracking_uri="http://127.0.0.1:5000",
        model_name="student_performance_regressor",
        model_alias="champion",
        db_path=tmp_path / "test_students.db",
        api_key=TEST_KEY,
        rate_limit=5,
        cors_origins=(ALLOWED_ORIGIN,)
    )

    application = create_app(settings)

    with TestClient(application) as test_client:

        yield test_client


@pytest.fixture
def payload():

    return {
        **{
            feature: 1
            for feature in NUMERICAL_FEATURES
        },
        **{
            feature: "Known"
            for feature in CATEGORICAL_FEATURES
        }
    }
    
def test_health(client):

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["model_ready"] is True
    assert response.json()["model_version"] == "1"


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"X-API-Key": "incorrect-key"}
    ]
)
def test_authentication(client, headers):

    response = client.get(
        "/v1/model-info",
        headers=headers
    )

    assert response.status_code == 401

def test_model_metadata(client):

    response = client.get(
        "/v1/model-info",
        headers=AUTH
    )

    assert response.status_code == 200

    info = response.json()

    assert info["model_version"] == "1"
    assert info["algorithm"] == "LinearRegression"
    assert info["feature_count"] == 19

    response = client.get(
        "/v1/features",
        headers=AUTH
    )

    assert response.status_code == 200

    features = response.json()["features"]

    assert [f["name"] for f in features] == FEATURES

    assert len([
        f for f in features
        if f["type"] == "categorical"
    ]) == 13

    attendance = next(
        f for f in features
        if f["name"] == "Attendance"
    )

    assert attendance["min"] == 0
    assert attendance["max"] == 100

def test_prediction_and_history(client, payload):

    first = client.post(
        "/v1/predict",
        json=payload,
        headers=AUTH
    )

    assert first.status_code == 201

    first_prediction = first.json()

    assert first_prediction["predicted_score"] == (
        pytest.approx(REFERENCE_SCORE)
    )

    assert first_prediction["model_version"] == "1"
    assert first_prediction["inference_ms"] >= 0

    second = client.post(
        "/v1/predict",
        json=payload,
        headers=AUTH
    )

    assert second.status_code == 201

    second_prediction = second.json()

    history = client.get(
        "/v1/history",
        headers=AUTH,
        params={"limit": 1, "offset": 0}
    )

    assert history.status_code == 200
    assert history.json() == [second_prediction]

    previous = client.get(
        "/v1/history",
        headers=AUTH,
        params={"limit": 1, "offset": 1}
    )

    assert previous.status_code == 200
    assert previous.json() == [first_prediction]
    
@pytest.mark.parametrize(
    "field,value",
    [
        ("Attendance", 150),
        ("Attendance", "85"),
        ("Gender", "__unsupported__")
    ]
)
def test_invalid_prediction(
    client, payload, field, value
):

    payload[field] = value

    response = client.post(
        "/v1/predict",
        json=payload,
        headers=AUTH
    )

    assert response.status_code == 422

    if field == "Attendance":

        errors = response.json()["detail"]

        assert all(
            "input" not in error
            for error in errors
        )

    history = client.get(
        "/v1/history",
        headers=AUTH
    )

    assert history.json() == []


@pytest.mark.parametrize(
    "params",
    [
        {"limit": 101},
        {"offset": -1}
    ]
)
def test_invalid_pagination(client, params):

    response = client.get(
        "/v1/history",
        headers=AUTH,
        params=params
    )

    assert response.status_code == 422
    
@pytest.mark.parametrize(
    "origin,expected_status",
    [
        (ALLOWED_ORIGIN, 200),
        ("https://untrusted.example", 400)
    ]
)
def test_cors(client, origin, expected_status):

    response = client.options(
        "/v1/predict",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers":
                "content-type,x-api-key"
        }
    )

    assert response.status_code == expected_status

    if expected_status == 200:

        assert response.headers[
            "Access-Control-Allow-Origin"
        ] == origin

    else:

        assert (
            "Access-Control-Allow-Origin"
            not in response.headers
        )
    
def test_rate_limit(client):

    for _ in range(5):

        response = client.get(
            "/v1/model-info",
            headers=AUTH
        )

        assert response.status_code == 200

    response = client.get(
        "/v1/model-info",
        headers=AUTH
    )

    assert response.status_code == 429

    assert int(
        response.headers["Retry-After"]
    ) > 0

    assert client.get("/health").status_code == 200
    

def test_internal_error(
    client, payload, monkeypatch
):

    def fail(dataframe):

        raise RuntimeError(
            "Internal diagnostic information"
        )

    monkeypatch.setattr(
        client.app.state.model_service.model,
        "predict",
        fail
    )

    response = client.post(
        "/v1/predict",
        json=payload,
        headers=AUTH
    )

    assert response.status_code == 500

    assert response.json()["detail"] == (
        "Prediction could not be completed."
    )

    assert (
        "Internal diagnostic information"
        not in response.text
    )


def test_model_unavailable(client):

    client.app.state.model_service = None

    response = client.get("/health")

    assert response.status_code == 503

    assert response.json()["model_ready"] is False
    
