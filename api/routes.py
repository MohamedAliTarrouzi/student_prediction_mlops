import json
import logging

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
    Request,
    Response
)

from api.schemas import (
    StudentInput,
    PredictionResponse,
    ClearHistoryResponse
)

from api.model_service import (
    ModelService,
    InvalidCategoryError
)

from api.config import PROJECT_ROOT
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


SQLITE_MAX_ID = 2**63 - 1


@router.delete(
    "/history/{prediction_id}",
    status_code=204,
    response_class=Response,
    summary="Delete one saved prediction",
    responses={
        204: {"description": "Prediction deleted."},
        404: {"description": "Prediction not found."}
    }
)
def delete_prediction(
    request: Request,
    prediction_id: int = Path(
        ge=1,
        le=SQLITE_MAX_ID,
        description="Positive SQLite prediction identifier."
    )
):

    repository = (
        request.app.state.prediction_repository
    )

    try:

        deleted = repository.delete_prediction(
            prediction_id
        )

    except Exception as exc:

        logger.error(
            "Prediction deletion failed: error_type=%s",
            type(exc).__name__
        )

        raise HTTPException(
            status_code=500,
            detail="Prediction could not be deleted."
        ) from exc

    if not deleted:

        raise HTTPException(
            status_code=404,
            detail="Prediction not found."
        )

    logger.info(
        "Prediction deleted: id=%s",
        prediction_id
    )

    return Response(status_code=204)


@router.delete(
    "/history",
    response_model=ClearHistoryResponse,
    summary="Delete every saved prediction",
    description=(
        "Permanently deletes all prediction history records. "
        "The query parameter `confirm=true` is required; any other "
        "value is rejected with HTTP 400. Prediction identifiers are "
        "not reused after clearing."
    ),
    responses={
        400: {"description": "Explicit confirmation missing."}
    }
)
def clear_history(
    request: Request,
    confirm: bool = Query(
        description=(
            "Must be true to confirm permanent deletion "
            "of all prediction history."
        )
    )
):

    if not confirm:

        raise HTTPException(
            status_code=400,
            detail="Set confirm=true to delete all prediction history."
        )

    repository = (
        request.app.state.prediction_repository
    )

    try:

        deleted_count = repository.clear_predictions()

    except Exception as exc:

        logger.error(
            "History clearing failed: error_type=%s",
            type(exc).__name__
        )

        raise HTTPException(
            status_code=500,
            detail="Prediction history could not be cleared."
        ) from exc

    logger.warning(
        "Prediction history cleared: deleted_count=%s",
        deleted_count
    )

    return ClearHistoryResponse(
        deleted_count=deleted_count
    )


REPORTS_DIR = PROJECT_ROOT / "reports"


def _read_report(relative: str):

    path = REPORTS_DIR / relative

    if not path.is_file():
        return None

    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


@router.get(
    "/insights",
    summary="Offline explainability and fairness evidence",
    description=(
        "Read-only summaries generated offline by scripts/explain_model.py "
        "and scripts/audit_fairness.py on the validation split. They "
        "describe the registered model, not individual live predictions."
    ),
    responses={404: {"description": "Reports have not been generated."}}
)
def insights():

    try:

        explanation = _read_report("xai/shap_summary.json")
        local = _read_report("xai/shap_local_first_validation.json")
        fairness = _read_report("fairness/fairness_summary.json")
        final_test = _read_report("final_test_metrics.json")

    except (OSError, ValueError) as exc:

        logger.error(
            "Insight report loading failed: error_type=%s",
            type(exc).__name__
        )

        raise HTTPException(
            status_code=500,
            detail="Insight reports unavailable."
        ) from exc

    if explanation is None or local is None or fairness is None:

        raise HTTPException(
            status_code=404,
            detail="Insight reports have not been generated."
        )

    return {
        "model_name": explanation["model_name"],
        "model_version": explanation["model_version"],
        "explainability": {
            "generated_at": explanation["generated_at"],
            "explainer": explanation["explainer"],
            "data": explanation["data"],
            "baseline_score": explanation["baseline_score"],
            "additivity": explanation["additivity"],
            "global_importance": explanation["global_importance"],
            "notes": explanation["notes"]
        },
        "local_example": {
            "sample": local["sample"],
            "observed_score": local["observed_score"],
            "baseline_score": local["baseline_score"],
            "predicted_score": local["predicted_score"],
            "additivity": local["additivity"],
            "contributions": local["contributions"]
        },
        "fairness": {
            "generated_at": fairness["generated_at"],
            "data": fairness["data"],
            "overall": fairness["overall"],
            "small_group_threshold": fairness["small_group_threshold"],
            "attributes": fairness["attributes"],
            "caveats": fairness["caveats"]
        },
        "final_test": None if final_test is None else {
            "metrics": final_test["metrics"],
            "quality_gate": final_test["quality_gate"],
            "test_rows": final_test["test_rows"]
        }
    }
