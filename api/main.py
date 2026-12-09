from contextlib import asynccontextmanager

from fastapi import (
    FastAPI,
    Request,
    Response,
    status
)

from api.config import load_settings
from api.model_service import ModelService
from api.database import PredictionRepository

@asynccontextmanager
async def lifespan(app: FastAPI):

    settings = load_settings()

    model_service = ModelService(settings)

    model_service.load()

    prediction_repository = PredictionRepository(
        settings.db_path
    )

    prediction_repository.initialize()

    app.state.settings = settings
    app.state.model_service = model_service

    app.state.prediction_repository = (
        prediction_repository
    )

    try:

        yield

    finally:

        app.state.model_service = None
        app.state.prediction_repository = None
        

app = FastAPI(
    title="Student Performance Prediction API",
    description="REST API for the Student Performance MLOps project",
    version="1.0.0",
    lifespan=lifespan
)

@app.get("/")
def root():

    return {
        "message": "Student Performance Prediction API",
        "version": "1.0.0"
    }


@app.get("/health")
def health(
    request: Request,
    response: Response
):

    service = getattr(
        request.app.state,
        "model_service",
        None
    )

    if service is None or not service.is_ready:

        response.status_code = (
            status.HTTP_503_SERVICE_UNAVAILABLE
        )

        return {
            "status": "unavailable",
            "model_ready": False
        }

    return {
        "status": "ok",
        "model_ready": True,
        "model_name": service.model_name,
        "model_version": service.model_version,
        "categorical_features": len(
            service.categorical_values
        )
    }