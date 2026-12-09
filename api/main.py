import logging

from contextlib import asynccontextmanager

from fastapi import (
    FastAPI,
    Request,
    Response,
    status
)

from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from api.config import Settings, load_settings
from api.model_service import ModelService
from api.database import PredictionRepository
from api.security import RateLimiter
from api.routes import router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s"
)

@asynccontextmanager
async def lifespan(app: FastAPI):

    settings = app.state.settings

    model_service = ModelService(settings)
    model_service.load()

    prediction_repository = PredictionRepository(
        settings.db_path
    )

    prediction_repository.initialize()

    app.state.model_service = model_service

    app.state.prediction_repository = (
        prediction_repository
    )

    app.state.rate_limiter = RateLimiter(
        settings.rate_limit
    )

    try:

        yield

    finally:

        app.state.model_service = None
        app.state.prediction_repository = None
        app.state.rate_limiter = None
        
def root():

    return {
        "message": "Student Performance Prediction API",
        "version": "1.0.0"
    }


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
    
async def validation_error_handler(
    request: Request,
    exc: RequestValidationError
):

    errors = [
        {
            "loc": error["loc"],
            "msg": error["msg"],
            "type": error["type"]
        }
        for error in exc.errors()
    ]

    return JSONResponse(
        status_code=422,
        content={"detail": errors}
    )
    
def create_app(
    settings: Settings | None = None
) -> FastAPI:

    if settings is None:

        settings = load_settings()

    application = FastAPI(
        title="Student Performance Prediction API",
        description="REST API for the Student Performance MLOps project",
        version="1.0.0",
        lifespan=lifespan,
        debug=False
    )
    
    application.state.settings = settings

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Content-Type", "X-API-Key"]
    )

    application.add_exception_handler(
        RequestValidationError,
        validation_error_handler
    )

    application.add_api_route(
        "/",
        root,
        methods=["GET"]
    )

    application.add_api_route(
        "/health",
        health,
        methods=["GET"]
    )

    application.include_router(router)

    return application


app = create_app()