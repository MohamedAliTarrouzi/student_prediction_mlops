import os

from pathlib import Path
from dataclasses import dataclass, field
from dotenv import load_dotenv


PROJECT_ROOT = Path(__file__).resolve().parents[1]

@dataclass(frozen=True)
class Settings:

    tracking_uri: str
    model_name: str
    model_alias: str
    db_path: Path
    api_key: str = field(repr=False)
    rate_limit: int
    cors_origins: tuple[str, ...]
    # Optional: load an exported, checksummed copy of the registered model
    # (scripts/export_champion.py) instead of the registry. Default: registry.
    model_local_dir: Path | None = None

    @property
    def model_uri(self):

        return f"models:/{self.model_name}@{self.model_alias}"
    
def load_settings():

    load_dotenv(
        PROJECT_ROOT / ".env",
        override=False
    )

    api_key = os.getenv("STUDENT_API_KEY", "").strip()

    if api_key == "replace-me" or len(api_key) < 32:

        raise RuntimeError(
            "Configure a secure STUDENT_API_KEY."
        )

    rate_limit = int(
        os.getenv("STUDENT_RATE_LIMIT", "120")
    )

    if rate_limit <= 0:

        raise ValueError(
            "STUDENT_RATE_LIMIT must be positive."
        )

    cors_origins = tuple(
        origin.strip()
        for origin in os.getenv(
            "STUDENT_CORS_ORIGINS", ""
        ).split(",")
        if origin.strip()
    )

    if "*" in cors_origins:

        raise ValueError(
            "Wildcard CORS origins are not allowed."
        )

    return Settings(
        tracking_uri=os.getenv(
            "MLFLOW_TRACKING_URI",
            "http://127.0.0.1:5000"
        ),
        model_name=os.getenv(
            "STUDENT_MODEL_NAME",
            "student_performance_regressor"
        ),
        model_alias=os.getenv(
            "STUDENT_MODEL_ALIAS",
            "champion"
        ),
        db_path=PROJECT_ROOT / os.getenv(
            "STUDENT_DB_PATH",
            "database/students.db"
        ),
        api_key=api_key,
        rate_limit=rate_limit,
        cors_origins=cors_origins,
        model_local_dir=(
            Path(os.environ["STUDENT_MODEL_LOCAL_DIR"])
            if os.getenv("STUDENT_MODEL_LOCAL_DIR", "").strip()
            else None
        )
    )