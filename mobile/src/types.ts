// Shared API contract, copied from frontend/src/types.ts. Keep both files in sync.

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
