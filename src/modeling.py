import numpy as np
from sklearn.compose import ColumnTransformer 
from sklearn.preprocessing import OneHotEncoder 
from sklearn.pipeline import Pipeline
from sklearn.metrics import (mean_absolute_error,mean_squared_error,r2_score)

from src.preprocessing import (NUMERICAL_FEATURES,CATEGORICAL_FEATURES)

def build_pipeline(model):
    preprocessor = ColumnTransformer(
        transformers=[
            ("numerical","passthrough",NUMERICAL_FEATURES),
            ("categorical",OneHotEncoder(handle_unknown="ignore",sparse_output=False),CATEGORICAL_FEATURES)
        ]
    )
    
    return Pipeline([
        ("preprocesser",preprocessor),("model",model)
    ])
    
    
def evaluate_model(y_true,y_pred):
    mse = mean_squared_error(y_true,y_pred)
    
    return{
        "mae": float(mean_absolute_error(y_true,y_pred)),
        "mse": float(mse),
        "rmse": float(np.sqrt(mse)),
        "r2": float(r2_score(y_true,y_pred))
    }