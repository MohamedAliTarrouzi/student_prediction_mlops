"""Tests for prediction-history deletion.

Every test uses a temporary SQLite database under pytest's tmp_path and a
stubbed model, so the demonstration database and MLflow registry are never
touched.
"""

import logging

import pytest

from fastapi.testclient import TestClient
from sklearn.linear_model import LinearRegression

from api.config import Settings
from api.database import PredictionRepository
from api.model_service import ModelService, PredictionResult

from src.preprocessing import (
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES
)


TEST_KEY = "test-only-api-key-" + "y" * 32
AUTH = {"X-API-Key": TEST_KEY}
ALLOWED_ORIGIN = "http://localhost:5173"
REFERENCE_SCORE = 69.02486979834691


class StubPipeline:

    def __init__(self):
        self.named_steps = {"model": LinearRegression()}

    def predict(self, dataframe):
        return [REFERENCE_SCORE]


def fake_load(self):

    self.model = StubPipeline()
    self.model_version = "1"
    self.categorical_values = {
        feature: ["Known"] for feature in CATEGORICAL_FEATURES
    }


@pytest.fixture
def client(tmp_path, monkeypatch):

    # api.main builds a module-level app on import, which reads this key.
    monkeypatch.setenv("STUDENT_API_KEY", TEST_KEY)
    monkeypatch.setattr(ModelService, "load", fake_load)

    from api.main import create_app

    settings = Settings(
        tracking_uri="http://127.0.0.1:5000",
        model_name="student_performance_regressor",
        model_alias="champion",
        db_path=tmp_path / "deletion_test.db",
        api_key=TEST_KEY,
        rate_limit=1000,
        cors_origins=(ALLOWED_ORIGIN,)
    )

    with TestClient(create_app(settings)) as test_client:
        yield test_client


@pytest.fixture
def payload():

    return {
        **{feature: 1 for feature in NUMERICAL_FEATURES},
        **{feature: "Known" for feature in CATEGORICAL_FEATURES}
    }


def create(client, payload, count=1):

    ids = []

    for _ in range(count):
        response = client.post("/v1/predict", json=payload, headers=AUTH)
        assert response.status_code == 201
        ids.append(response.json()["id"])

    return ids


def history_ids(client):

    response = client.get(
        "/v1/history", headers=AUTH, params={"limit": 100}
    )

    assert response.status_code == 200

    return [record["id"] for record in response.json()]


# ---------------------------------------------------------------- HTTP API

def test_delete_single_prediction(client, payload, caplog):

    first, second, third = create(client, payload, 3)

    with caplog.at_level(logging.INFO, logger="student_api"):
        response = client.delete(f"/v1/history/{second}", headers=AUTH)

    assert response.status_code == 204
    assert response.content == b""

    # The other records remain intact.
    assert history_ids(client) == [third, first]

    # Logs record the identifier only, never secrets.
    assert f"Prediction deleted: id={second}" in caplog.text
    assert TEST_KEY not in caplog.text


def test_delete_missing_prediction(client, payload):

    [prediction_id] = create(client, payload)

    response = client.delete("/v1/history/999999", headers=AUTH)

    assert response.status_code == 404
    assert response.json()["detail"] == "Prediction not found."
    assert history_ids(client) == [prediction_id]

    # Deleting the same record twice reports 404 the second time.
    assert client.delete(
        f"/v1/history/{prediction_id}", headers=AUTH
    ).status_code == 204

    assert client.delete(
        f"/v1/history/{prediction_id}", headers=AUTH
    ).status_code == 404


@pytest.mark.parametrize(
    "prediction_id",
    ["0", "-1", "abc", "1.5", str(2**63)]
)
def test_delete_invalid_prediction_id(client, payload, prediction_id):

    create(client, payload)

    response = client.delete(
        f"/v1/history/{prediction_id}", headers=AUTH
    )

    assert response.status_code == 422
    assert len(history_ids(client)) == 1


@pytest.mark.parametrize(
    "headers",
    [{}, {"X-API-Key": "incorrect-key"}]
)
def test_unauthorized_deletion(client, payload, headers):

    [prediction_id] = create(client, payload)

    single = client.delete(
        f"/v1/history/{prediction_id}", headers=headers
    )

    bulk = client.delete(
        "/v1/history", headers=headers, params={"confirm": "true"}
    )

    assert single.status_code == 401
    assert bulk.status_code == 401
    assert history_ids(client) == [prediction_id]


def test_clear_populated_history(client, payload, caplog):

    create(client, payload, 4)

    with caplog.at_level(logging.INFO, logger="student_api"):
        response = client.delete(
            "/v1/history", headers=AUTH, params={"confirm": "true"}
        )

    assert response.status_code == 200
    assert response.json() == {"deleted_count": 4}
    assert history_ids(client) == []
    assert "deleted_count=4" in caplog.text


def test_clear_empty_history(client):

    response = client.delete(
        "/v1/history", headers=AUTH, params={"confirm": "true"}
    )

    assert response.status_code == 200
    assert response.json() == {"deleted_count": 0}


@pytest.mark.parametrize(
    "params,expected_status",
    [
        ({}, 422),
        ({"confirm": "false"}, 400),
        ({"confirm": "maybe"}, 422)
    ]
)
def test_clear_requires_confirmation(
    client, payload, params, expected_status
):

    create(client, payload, 2)

    response = client.delete("/v1/history", headers=AUTH, params=params)

    assert response.status_code == expected_status
    assert len(history_ids(client)) == 2


def test_clear_confirmation_documented_in_openapi(client):

    schema = client.get("/openapi.json").json()

    operation = schema["paths"]["/v1/history"]["delete"]

    confirm = next(
        parameter for parameter in operation["parameters"]
        if parameter["name"] == "confirm"
    )

    assert confirm["required"] is True
    assert confirm["in"] == "query"

    single = schema["paths"]["/v1/history/{prediction_id}"]["delete"]

    assert "204" in single["responses"]
    assert "404" in single["responses"]


def test_cors_preflight_allows_delete(client):

    response = client.options(
        "/v1/history/1",
        headers={
            "Origin": ALLOWED_ORIGIN,
            "Access-Control-Request-Method": "DELETE",
            "Access-Control-Request-Headers": "x-api-key"
        }
    )

    assert response.status_code == 200
    assert response.headers[
        "Access-Control-Allow-Origin"
    ] == ALLOWED_ORIGIN
    assert "DELETE" in response.headers["Access-Control-Allow-Methods"]


def test_cors_preflight_rejects_untrusted_origin(client):

    response = client.options(
        "/v1/history/1",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "DELETE"
        }
    )

    assert response.status_code == 400
    assert "Access-Control-Allow-Origin" not in response.headers


def test_prediction_after_deletion_keeps_identifiers(client, payload):

    first, second = create(client, payload, 2)

    assert client.delete(
        f"/v1/history/{second}", headers=AUTH
    ).status_code == 204

    [third] = create(client, payload)

    # AUTOINCREMENT: the deleted id is never reused.
    assert third > second

    assert client.delete(
        "/v1/history", headers=AUTH, params={"confirm": "true"}
    ).json() == {"deleted_count": 2}

    [fourth] = create(client, payload)

    assert fourth > third
    assert history_ids(client) == [fourth]


def test_deletion_internal_error_is_sanitized(client, monkeypatch):

    def fail(*args, **kwargs):
        raise RuntimeError("sqlite internal path C:/secret/location")

    monkeypatch.setattr(
        client.app.state.prediction_repository, "delete_prediction", fail
    )

    monkeypatch.setattr(
        client.app.state.prediction_repository, "clear_predictions", fail
    )

    single = client.delete("/v1/history/1", headers=AUTH)
    bulk = client.delete(
        "/v1/history", headers=AUTH, params={"confirm": "true"}
    )

    assert single.status_code == 500
    assert bulk.status_code == 500
    assert "secret" not in single.text
    assert "secret" not in bulk.text


# --------------------------------------------------------- Repository layer

@pytest.fixture
def repository(tmp_path):

    instance = PredictionRepository(tmp_path / "repository.db")
    instance.initialize()
    return instance


def make_result():

    return PredictionResult(
        predicted_score=REFERENCE_SCORE,
        model_name="student_performance_regressor",
        model_version="1",
        inference_ms=1.0
    )


def test_repository_delete_and_clear(repository):

    saved = [repository.save_prediction(make_result()) for _ in range(3)]

    assert repository.delete_prediction(saved[0].id) is True
    assert repository.delete_prediction(saved[0].id) is False
    assert [p.id for p in repository.list_predictions()] == [
        saved[2].id, saved[1].id
    ]

    assert repository.clear_predictions() == 2
    assert repository.clear_predictions() == 0

    # The database file and table survive a clear.
    assert repository.db_path.is_file()
    assert repository.list_predictions() == []


@pytest.mark.parametrize("bad_id", [0, -5, 2**63])
def test_repository_rejects_invalid_id(repository, bad_id):

    with pytest.raises(ValueError):
        repository.delete_prediction(bad_id)


# ------------------------------------------------------------ Insights API

def test_insights_requires_key(client):

    assert client.get("/v1/insights").status_code == 401


def test_insights_returns_report_summaries(client, tmp_path, monkeypatch):

    import json

    from api import routes

    (tmp_path / "xai").mkdir()
    (tmp_path / "fairness").mkdir()

    summary = {
        "model_name": "student_performance_regressor", "model_version": "1",
        "generated_at": "t", "explainer": "e", "data": {}, "baseline_score": 1.0,
        "additivity": {"passed": True}, "global_importance": [], "notes": []
    }
    local = {
        "sample": "s", "observed_score": 1.0, "baseline_score": 1.0,
        "predicted_score": 1.0, "additivity": {"passed": True}, "contributions": []
    }
    fairness = {
        "generated_at": "t", "data": {}, "overall": {}, "small_group_threshold": 50,
        "attributes": {}, "caveats": []
    }

    (tmp_path / "xai" / "shap_summary.json").write_text(json.dumps(summary))
    (tmp_path / "xai" / "shap_local_first_validation.json").write_text(json.dumps(local))
    (tmp_path / "fairness" / "fairness_summary.json").write_text(json.dumps(fairness))

    monkeypatch.setattr(routes, "REPORTS_DIR", tmp_path)

    response = client.get("/v1/insights", headers=AUTH)

    assert response.status_code == 200
    body = response.json()
    assert body["model_version"] == "1"
    assert body["explainability"]["additivity"]["passed"] is True
    assert body["final_test"] is None


def test_insights_missing_reports(client, tmp_path, monkeypatch):

    from api import routes

    monkeypatch.setattr(routes, "REPORTS_DIR", tmp_path)

    assert client.get("/v1/insights", headers=AUTH).status_code == 404
