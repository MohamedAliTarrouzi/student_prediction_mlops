import logging

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request
)

from api.schemas import (
    StudentInput,
    PredictionResponse
)

from api.model_service import (
    ModelService,
    InvalidCategoryError
)

from api.security import require_api_key

from src.preprocessing import (
    FEATURES,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES
)

logger = logging.getLogger("student_api")

router = APIRouter(
    prefix="/v1",
    tags=["Student Predictions"],
    dependencies=[Depends(require_api_key)]
)

def get_model_service(
    request: Request
) -> ModelService:

    service = getattr(
        request.app.state,
        "model_service",
        None
    )

    if service is None or not service.is_ready:

        raise HTTPException(
            status_code=503,
            detail="Model service unavailable."
        )

    return service

@router.get("/model-info")
def model_info(request: Request):

    service = get_model_service(request)

    estimator = service.model.named_steps["model"]

    return {
        "model_name": service.model_name,
        "model_version": service.model_version,
        "model_alias": service.settings.model_alias,
        "algorithm": type(estimator).__name__,
        "feature_count": len(FEATURES),
        "numerical_features": len(NUMERICAL_FEATURES),
        "categorical_features": len(CATEGORICAL_FEATURES)
    }
    
@router.get("/features")
def features(request: Request):

    service = get_model_service(request)

    properties = (
        StudentInput.model_json_schema()["properties"]
    )

    feature_metadata = []

    for name in FEATURES:

        if name in NUMERICAL_FEATURES:

            definition = properties[name]

            feature_metadata.append({
                "name": name,
                "type": "integer",
                "min": definition.get("minimum"),
                "max": definition.get("maximum")
            })

        else:

            feature_metadata.append({
                "name": name,
                "type": "categorical",
                "options": service.categorical_values[name]
            })

    return {
        "model_name": service.model_name,
        "model_version": service.model_version,
        "features": feature_metadata
    }

@router.post(
    "/predict",
    response_model=PredictionResponse,
    status_code=201
)
def predict(
    student: StudentInput,
    request: Request
):

    service = get_model_service(request)

    repository = (
        request.app.state.prediction_repository
    )

    try:

        result = service.predict(student)

        saved = repository.save_prediction(result)

    except InvalidCategoryError as exc:

        raise HTTPException(
            status_code=422,
            detail=str(exc)
        ) from exc

    except Exception as exc:

        logger.error(
            "Prediction failed: error_type=%s",
            type(exc).__name__
        )

        raise HTTPException(
            status_code=500,
            detail="Prediction could not be completed."
        ) from exc

    logger.info(
        "Prediction saved: id=%s model_version=%s inference_ms=%.3f",
        saved.id,
        saved.model_version,
        saved.inference_ms
    )

    return saved

@router.get(
    "/history",
    response_model=list[PredictionResponse]
)
def history(
    request: Request,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(
        default=0,
        ge=0,
        le=2**63 - 1
    )
):

    repository = (
        request.app.state.prediction_repository
    )

    try:

        return repository.list_predictions(
            limit=limit,
            offset=offset
        )

    except Exception as exc:

        logger.error(
            "History retrieval failed: error_type=%s",
            type(exc).__name__
        )

        raise HTTPException(
            status_code=500,
            detail="Prediction history unavailable."
        ) from exc
        
    