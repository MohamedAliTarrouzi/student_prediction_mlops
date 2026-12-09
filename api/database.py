import sqlite3

from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from api.model_service import PredictionResult
from api.schemas import PredictionResponse

class PredictionRepository:

    def __init__(self, db_path: Path):

        self.db_path = Path(db_path)

    @contextmanager
    def _connect(self):

        connection = sqlite3.connect(
            self.db_path,
            timeout=5.0
        )

        connection.row_factory = sqlite3.Row

        try:

            with connection:

                yield connection

        finally:

            connection.close()
            
    def initialize(self) -> None:

        self.db_path.parent.mkdir(
            parents=True,
            exist_ok=True
        )

        with self._connect() as connection:

            connection.execute("""
                CREATE TABLE IF NOT EXISTS predictions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    predicted_score REAL NOT NULL,
                    model_name TEXT NOT NULL,
                    model_version TEXT NOT NULL,
                    inference_ms REAL NOT NULL
                        CHECK (inference_ms >= 0)
                )
            """)
            
    def save_prediction(
        self,
        result: PredictionResult
    ) -> PredictionResponse:

        created_at = datetime.now(timezone.utc)

        with self._connect() as connection:

            cursor = connection.execute(
                """
                INSERT INTO predictions (
                    created_at,
                    predicted_score,
                    model_name,
                    model_version,
                    inference_ms
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    created_at.isoformat(),
                    result.predicted_score,
                    result.model_name,
                    result.model_version,
                    result.inference_ms
                )
            )

            prediction_id = cursor.lastrowid

        return PredictionResponse(
            id=prediction_id,
            created_at=created_at,
            predicted_score=result.predicted_score,
            model_name=result.model_name,
            model_version=result.model_version,
            inference_ms=result.inference_ms
        )
        
    def list_predictions(
        self,
        limit: int = 50,
        offset: int = 0
    ) -> list[PredictionResponse]:

        if not 1 <= limit <= 100:

            raise ValueError(
                "Limit must be between 1 and 100."
            )

        if not 0 <= offset <= 2**63 - 1:

            raise ValueError(
                "Invalid offset."
            )

        with self._connect() as connection:

            rows = connection.execute(
                """
                SELECT
                    id,
                    created_at,
                    predicted_score,
                    model_name,
                    model_version,
                    inference_ms
                FROM predictions
                ORDER BY id DESC
                LIMIT ? OFFSET ?
                """,
                (limit, offset)
            ).fetchall()

        return [
            PredictionResponse.model_validate(
                dict(row)
            )
            for row in rows
        ]

    def delete_prediction(
        self,
        prediction_id: int
    ) -> bool:

        """Delete one prediction row. Returns False when it does not exist."""

        if not 1 <= prediction_id <= 2**63 - 1:

            raise ValueError(
                "Invalid prediction identifier."
            )

        with self._connect() as connection:

            cursor = connection.execute(
                "DELETE FROM predictions WHERE id = ?",
                (prediction_id,)
            )

            return cursor.rowcount == 1

    def clear_predictions(self) -> int:

        """Delete every prediction row in one transaction.

        The table and its AUTOINCREMENT sequence are preserved, so
        identifiers are never reused after a clear.
        """

        with self._connect() as connection:

            cursor = connection.execute(
                "DELETE FROM predictions"
            )

            return max(cursor.rowcount, 0)
