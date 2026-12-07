import hashlib 
import pandas as pd
import yaml 
import mlflow 
import mlflow.sklearn 

from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor 
from src.preprocessing import FEATURES, TARGET 
from src.modeling import build_pipeline, evaluate_model 

def main():
    with open("params.yaml","r") as file:
        config = yaml.safe_load(file)
        
    params = config["training"]
    
    #Configure MLflow
    mlflow.set_tracking_uri(params["tracking_uri"])
    mlflow.set_experiment(params["experiment_name"])
    
    # Separate features and datasets
    train = pd.read_csv("data/processed/train.csv")
    validation = pd.read_csv("data/processed/validation.csv")
    
    #Separate features and target
    X_train = train[FEATURES]
    y_train = train[TARGET]
    
    X_val = validation[FEATURES]
    y_val = validation[TARGET]
    
    # Define baseline models
    models = {
        "DummyRegressor": DummyRegressor(strategy="mean"),
        "LinearRegression": LinearRegression(),
        "RandomForest":RandomForestRegressor(**params["random_forest"])
    }
    
    # Identify the exact data pipeline version
    with open("dvc.lock","rb") as file:
        data_version = hashlib.sha256(file.read()).hexdigest()
    
    results=[]
    
    for name, model in models.items():
        print(f"\nTraining {name}...")
        
        with mlflow.start_run(run_name=name):
            # Build and train pipeline
            pipeline = build_pipeline(model)
            pipeline.fit(X_train,y_train)
            
            # Evaluate on validation data
            predictions = pipeline.predict(X_val)
            metrics = evaluate_model(y_val, predictions)
            
            # Log parameters
            mlflow.log_params(model.get_params())
            
            mlflow.log_params({
                "model_type":name,
                "training_rows":len(X_train),
                "validation_rows":len(X_val),
                "input_features":len(FEATURES),
                "encoding":"one-hot",
                "target":TARGET
            })
            
            #Record data version and configuration
            mlflow.set_tag("data_version",data_version)
            mlflow.set_tag("model_family","baseline")
            mlflow.log_artifact("params.yaml")
            mlflow.log_artifact("dvc.lock")
            
            #log validation metrics 
            mlflow.log_metrics({ f"val_{key}": value for key,value in metrics.items()})
            
            #Save the complete fitted pipeline
            model_info = mlflow.sklearn.log_model(pipeline,name="model",input_example=X_train.head(5),
                                                  skops_trusted_types=(
                                                      ["sklearn.tree._tree.Tree"] if name == "RandomForest" else []
                                                  ))
            
            results.append({"model":name,**metrics})
            
            print(f"Model URI: {model_info.model_uri}")
            
            for metric, value in metrics.items():
                print(f"{metric.upper()}:{value:.4f}")
            
            
    #Compare models
    results_df = pd.DataFrame(results)
    results_df = results_df.sort_values("rmse")
    
    print("\n=== BASELINE MODEL COMPARISON ===")
    print(results_df.to_string(index=False))
    
    print("\nBest baseline model: ")
    print(results_df.iloc[0]["model"])
    
if __name__ == "__main__":
    main()
            
    
    