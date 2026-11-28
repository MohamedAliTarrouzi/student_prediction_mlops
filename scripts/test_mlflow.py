
import mlflow

# Connect to the MLflow tracking server
mlflow.set_tracking_uri("http://127.0.0.1:5000")

# Create or select an experiment
mlflow.set_experiment("setup_test")

# Start a training run
with mlflow.start_run(run_name="first_test"):

    mlflow.log_param("model", "test_model")
    mlflow.log_param("random_state", 42)

    mlflow.log_metric("accuracy", 0.95)
    mlflow.log_metric("f1_score", 0.93)

    print("MLflow tracking successful!")
