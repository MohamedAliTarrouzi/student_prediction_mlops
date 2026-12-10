"""Integrity checks for the optional exported-model loading mode.

These tests never contact MLflow and never load a real model: they verify
that tampered or mismatched packages are rejected before deserialization.
"""

import hashlib
import json

import pytest

from api.config import Settings
from api.model_service import ModelService


def make_settings(directory):

    return Settings(
        tracking_uri="http://127.0.0.1:5000",
        model_name="student_performance_regressor",
        model_alias="champion",
        db_path=directory / "unused.db",
        api_key="k" * 40,
        rate_limit=10,
        cors_origins=(),
        model_local_dir=directory
    )


def write_package(directory, name="student_performance_regressor", tamper=False):

    content = b"pretend-model-bytes"
    (directory / "model.skops").write_bytes(content)
    digest = hashlib.sha256(content).hexdigest()

    (directory / "export_metadata.json").write_text(json.dumps({
        "model_name": name,
        "model_version": "1",
        "files_sha256": {"model.skops": digest}
    }))

    if tamper:
        (directory / "model.skops").write_bytes(b"modified")


def test_missing_metadata_rejected(tmp_path):

    with pytest.raises(RuntimeError, match="metadata not found"):
        ModelService(make_settings(tmp_path)).load()


def test_tampered_package_rejected(tmp_path):

    write_package(tmp_path, tamper=True)

    with pytest.raises(RuntimeError, match="checksum"):
        ModelService(make_settings(tmp_path)).load()


def test_wrong_model_name_rejected(tmp_path):

    write_package(tmp_path, name="another_model")

    with pytest.raises(RuntimeError, match="name does not match"):
        ModelService(make_settings(tmp_path)).load()


def test_registry_is_default(monkeypatch):

    monkeypatch.setenv("STUDENT_API_KEY", "k" * 40)
    monkeypatch.delenv("STUDENT_MODEL_LOCAL_DIR", raising=False)

    from api.config import load_settings

    assert load_settings().model_local_dir is None
