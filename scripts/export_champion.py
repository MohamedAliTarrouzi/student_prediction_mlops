"""Export the approved champion package for container deployment.

Copies the artifacts of registered model version 1 (exactly as stored in
MLflow; nothing is refit or re-serialized) into deployment/model/, writes
version metadata with SHA-256 checksums, and verifies prediction parity of
the exported copy against the historical reference value.

    $env:MLFLOW_TRACKING_URI = "http://127.0.0.1:5000"
    python -m scripts.export_champion

deployment/model/ is git-ignored: model binaries are never committed.
"""

import hashlib
import json
import os
import shutil

from datetime import datetime, timezone

# Fail fast instead of silently creating a new local MLflow store.
os.environ.setdefault("MLFLOW_TRACKING_URI", "http://127.0.0.1:5000")

import mlflow  # noqa: E402
import mlflow.sklearn  # noqa: E402

from mlflow.tracking import MlflowClient  # noqa: E402

from scripts.champion_loader import (  # noqa: E402
    MODEL_ALIAS,
    MODEL_NAME,
    MODEL_VERSION,
    PROJECT_ROOT,
    VALIDATION_PATH,
    check_reference,
    load_split
)

EXPORT_ROOT = PROJECT_ROOT / "deployment" / "model"
PACKAGE_DIR = EXPORT_ROOT / f"champion_v{MODEL_VERSION}"
METADATA_FILE = PACKAGE_DIR / "export_metadata.json"


def file_checksums(directory):

    checksums = {}

    for path in sorted(directory.rglob("*")):

        if path.is_file() and path.name != METADATA_FILE.name:
            checksums[path.relative_to(directory).as_posix()] = (
                hashlib.sha256(path.read_bytes()).hexdigest()
            )

    return checksums


def main():

    uri = os.environ["MLFLOW_TRACKING_URI"]
    client = MlflowClient(tracking_uri=uri, registry_uri=uri)

    aliased = client.get_model_version_by_alias(MODEL_NAME, MODEL_ALIAS)

    if str(aliased.version) != MODEL_VERSION:
        raise RuntimeError(f"Alias {MODEL_ALIAS} points to v{aliased.version}, not v{MODEL_VERSION}.")

    version = client.get_model_version(MODEL_NAME, MODEL_VERSION)

    if PACKAGE_DIR.exists():
        shutil.rmtree(PACKAGE_DIR)

    PACKAGE_DIR.mkdir(parents=True)

    mlflow.set_tracking_uri(uri)
    mlflow.set_registry_uri(uri)
    mlflow.artifacts.download_artifacts(
        artifact_uri=f"models:/{MODEL_NAME}/{MODEL_VERSION}",
        dst_path=str(PACKAGE_DIR)
    )

    # Parity check on the exported copy (loaded from disk, not the registry).
    exported = mlflow.sklearn.load_model(str(PACKAGE_DIR))
    validation, _ = load_split(VALIDATION_PATH)
    parity = check_reference(exported, validation)

    if not parity["passed"]:
        shutil.rmtree(PACKAGE_DIR)
        raise RuntimeError(f"Exported model failed parity: {parity}")

    checksums = file_checksums(PACKAGE_DIR)
    combined = hashlib.sha256(
        "".join(f"{name}:{digest}\n" for name, digest in checksums.items()).encode()
    ).hexdigest()

    metadata = {
        "model_name": MODEL_NAME,
        "model_version": MODEL_VERSION,
        "model_alias_at_export": MODEL_ALIAS,
        "registry_source": version.source,
        "run_id": version.run_id,
        "registry_tags": dict(version.tags),
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "exported_from": uri,
        "files_sha256": checksums,
        "package_sha256": combined,
        "reference_parity": parity
    }

    METADATA_FILE.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print(json.dumps({
        "package": str(PACKAGE_DIR),
        "files": len(checksums),
        "package_sha256": combined,
        "reference_parity": parity["passed"],
        "reproduced_prediction": parity["reproduced_prediction"]
    }, indent=2))


if __name__ == "__main__":
    main()
