# FastAPI backend for ScholarOps. The champion is NOT baked into the image:
# it is loaded at startup from the existing MLflow registry (default
# http://host.docker.internal:5000), exactly as in local development.
FROM python:3.11.9-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    MLFLOW_DISABLE_AGENT_HINT=1 \
    STUDENT_DB_PATH=/data/students.db

WORKDIR /app

COPY deployment/requirements-api-docker.txt ./requirements.txt
RUN pip install -r requirements.txt

# Application code and the small, committed JSON reports served by /v1/insights.
COPY api/ ./api/
COPY src/__init__.py src/preprocessing.py ./src/
COPY reports/final_test_metrics.json ./reports/
COPY reports/xai/ ./reports/xai/
COPY reports/fairness/ ./reports/fairness/

RUN useradd --create-home --uid 10001 scholarops \
    && mkdir -p /data \
    && chown scholarops:scholarops /data

USER scholarops

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4).status == 200 else 1)"

CMD ["python", "-m", "uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
