"""Separate independent tests from tests that need private local artifacts.

* requires_data: needs DVC-tracked data/processed/*.csv (not in Git).
* requires_registry: additionally needs the local MLflow server holding
  student_performance_regressor (not available in CI).

When an artifact is missing, those tests are SKIPPED with an explicit reason
(run pytest with -rs to list them); they are never reported as passing.
"""

import os
import urllib.request

from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
DATA_FILES = [ROOT / "data/processed/train.csv", ROOT / "data/processed/validation.csv"]


def pytest_configure(config):

    config.addinivalue_line("markers", "requires_data: needs DVC-tracked processed CSV files")
    config.addinivalue_line("markers", "requires_registry: needs the local MLflow registry with the champion")


def _registry_reachable() -> bool:

    uri = os.getenv("MLFLOW_TRACKING_URI", "http://127.0.0.1:5000").rstrip("/")

    try:
        with urllib.request.urlopen(f"{uri}/health", timeout=2) as response:
            return response.status == 200
    except Exception:
        return False


def pytest_collection_modifyitems(config, items):

    has_data = all(path.is_file() for path in DATA_FILES)
    has_registry = None

    for item in items:

        if item.path.name == "test_model_service.py":
            item.add_marker(pytest.mark.requires_registry)
            item.add_marker(pytest.mark.requires_data)

        elif "valid_payload" in getattr(item, "fixturenames", ()) and item.path.name == "test_schemas.py":
            item.add_marker(pytest.mark.requires_data)

        if item.get_closest_marker("requires_data") and not has_data:
            item.add_marker(pytest.mark.skip(reason="requires DVC data (dvc pull); not available here"))
            continue

        if item.get_closest_marker("requires_registry"):
            if has_registry is None:
                has_registry = _registry_reachable()
            if not has_registry:
                item.add_marker(pytest.mark.skip(reason="requires the local MLflow registry with the champion"))
