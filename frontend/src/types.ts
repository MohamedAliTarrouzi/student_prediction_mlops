// Student prediction input

export interface StudentInput {
  // Numerical features
  Hours_Studied: number;
  Attendance: number;
  Sleep_Hours: number;
  Previous_Scores: number;
  Tutoring_Sessions: number;
  Physical_Activity: number;

  // Categorical features
  Parental_Involvement: string;
  Access_to_Resources: string;
  Extracurricular_Activities: string;
  Motivation_Level: string;
  Internet_Access: string;
  Family_Income: string;
  Teacher_Quality: string;
  School_Type: string;
  Peer_Influence: string;
  Learning_Disabilities: string;
  Parental_Education_Level: string;
  Distance_from_Home: string;
  Gender: string;
}

// Prediction response

export interface PredictionResponse {
  id: number;
  created_at: string;
  predicted_score: number;
  model_name: string;
  model_version: string;
  inference_ms: number;
}

// Bulk history deletion

export interface ClearHistoryResponse {
  deleted_count: number;
}

// Health endpoint

export interface HealthResponse {
  status: "ok" | "unavailable";
  model_ready: boolean;
  model_name?: string;
  model_version?: string;
  categorical_features?: number;
}

// Model information

export interface ModelInfo {
  model_name: string;
  model_version: string;
  model_alias: string;
  algorithm: string;
  feature_count: number;
  numerical_features: number;
  categorical_features: number;
}

// Feature metadata

export interface NumericalFeature {
  name: keyof StudentInput;
  type: "integer";
  min: number;
  max: number;
}

export interface CategoricalFeature {
  name: keyof StudentInput;
  type: "categorical";
  options: string[];
}

export type FeatureMetadata =
  | NumericalFeature
  | CategoricalFeature;

export interface FeaturesResponse {
  model_name: string;
  model_version: string;
  features: FeatureMetadata[];
}

export interface Connection {
  apiKey: string;
  metadata: FeaturesResponse;
  model: ModelInfo;
}

// Offline explainability and fairness evidence (/v1/insights)

export interface GroupMetrics {
  count: number;
  mae: number;
  rmse: number;
  mean_residual: number;
  mean_predicted: number;
  mean_observed: number;
  large_errors_gt5: number;
  mae_ci_low: number;
  mae_ci_high: number;
  small_group: boolean;
}

export interface InsightsResponse {
  model_name: string;
  model_version: string;
  explainability: {
    generated_at: string;
    explainer: string;
    data: { explained_split: string; explained_rows: number; background_split: string; background_rows: number; test_set_used: boolean };
    baseline_score: number;
    additivity: { max_absolute_error_all_rows: number; tolerance: number; passed: boolean };
    global_importance: { feature: string; type: string; mean_abs_shap: number }[];
    notes: string[];
  };
  local_example: {
    sample: string;
    observed_score: number;
    baseline_score: number;
    predicted_score: number;
    additivity: { absolute_error: number; passed: boolean };
    contributions: { feature: string; value: string | number; shap_value: number }[];
  };
  fairness: {
    generated_at: string;
    data: { split: string; rows: number };
    overall: { mae: number; rmse: number };
    small_group_threshold: number;
    attributes: Record<string, { groups: Record<string, GroupMetrics>; small_groups: string[] }>;
    caveats: string[];
  };
  final_test: { metrics: { mae: number; rmse: number; r2: number }; quality_gate: string; test_rows: number } | null;
}
