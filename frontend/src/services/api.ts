import axios, { type AxiosRequestConfig } from "axios";
import type {
  StudentInput, PredictionResponse, HealthResponse, ModelInfo, FeaturesResponse, ClearHistoryResponse, InsightsResponse,
} from "../types";

export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 30_000,
  headers: { Accept: "application/json" },
});

const messages: Record<number, string> = {
  401: "The API key was rejected. Check the key and reconnect.",
  403: "The API key was rejected. Check the key and reconnect.",
  404: "The requested record was not found.",
  422: "The API rejected the input. Review your values and try again.",
  429: "The API rate limit was reached. Wait a moment before trying again.",
  500: "The API encountered an error. Try again in a moment.",
  503: "The model service is unavailable. Check FastAPI and MLflow, then try again.",
};

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    return (await api.request<T>(config)).data;
  } catch (error) {
    if (config.signal?.aborted) throw new DOMException("Request canceled", "AbortError");
    if (axios.isAxiosError(error)) {
      if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        throw new ApiError("The API request timed out.", 0);
      }
      const status = error.response?.status;
      if (status) throw new ApiError(messages[status] ?? `Request failed (HTTP ${status}).`, status);
      throw new ApiError("Unable to reach the API. Check that FastAPI is running and that CORS allows this browser origin.", 0);
    }
    throw new ApiError("The API request could not be completed.", 0);
  }
}

export async function getHealth(signal?: AbortSignal) {
  const health = await request<HealthResponse>({ url: "/health", signal });
  if (!health.model_ready) throw new ApiError(messages[503], 503);
  return health;
}

function authHeaders(apiKey: string) {
  return { "X-API-Key": apiKey };
}

export function getModelInfo(apiKey: string, signal?: AbortSignal) {
  return request<ModelInfo>({ url: "/v1/model-info", headers: authHeaders(apiKey), signal });
}

export function getFeatures(apiKey: string, signal?: AbortSignal) {
  return request<FeaturesResponse>({ url: "/v1/features", headers: authHeaders(apiKey), signal });
}

export function predictStudent(student: StudentInput, apiKey: string, signal?: AbortSignal) {
  return request<PredictionResponse>({
    method: "POST", url: "/v1/predict", data: student, headers: authHeaders(apiKey), signal,
  });
}

export function getHistory(apiKey: string, limit = 50, offset = 0, signal?: AbortSignal) {
  return request<PredictionResponse[]>({
    url: "/v1/history", params: { limit, offset }, headers: authHeaders(apiKey), signal,
  });
}

export async function deletePrediction(id: number, apiKey: string, signal?: AbortSignal) {
  await request<void>({ method: "DELETE", url: `/v1/history/${id}`, headers: authHeaders(apiKey), signal });
}

// The backend requires the explicit confirm=true parameter for bulk deletion.
export function clearHistory(apiKey: string, signal?: AbortSignal) {
  return request<ClearHistoryResponse>({
    method: "DELETE", url: "/v1/history", params: { confirm: true }, headers: authHeaders(apiKey), signal,
  });
}

export function getInsights(apiKey: string, signal?: AbortSignal) {
  return request<InsightsResponse>({ url: "/v1/insights", headers: authHeaders(apiKey), signal });
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Try again.";
}
