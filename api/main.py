from fastapi import FastAPI


app = FastAPI(
    title="Student Performance Prediction API",
    description="REST API for the Student Performance MLOps project",
    version="1.0.0",
)

@app.get("/")
def root():

    return {
        "message": "Student Performance Prediction API",
        "version": "1.0.0"
    }


@app.get("/health")
def health():

    return {
        "status": "ok"
    }