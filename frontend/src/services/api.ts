import axios from "axios";

import type { AxiosRequestConfig } from "axios";

import type {
  StudentInput,
  PredictionResponse,
  HealthResponse,
  ModelInfo,
  FeaturesResponse,
  ApiErrorResponse,
} from "../types";

// Axios instance

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    "http://127.0.0.1:8000",

  timeout: 30000,

  headers: {
    Accept: "application/json",
  },
});

// Custom API error

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);

    this.name = "ApiError";
    this.status = status;
  }
}

// Centralized HTTP request

async function request<T>(
  config: AxiosRequestConfig
): Promise<T> {
  try {
    const response = await api.request<T>(config);

    return response.data;
  } catch (error) {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      if (
        error.code === "ECONNABORTED" ||
        error.code === "ETIMEDOUT"
      ) {
        throw new ApiError("Request timed out.", 0);
      }

      if (error.response) {
        const status = error.response.status;
        const detail = error.response.data?.detail;

        if (typeof detail === "string") {
          throw new ApiError(detail, status);
        }

        if (Array.isArray(detail)) {
          const message = detail
            .map(
              (item) =>
                `${item.loc.join(".")}: ${item.msg}`
            )
            .join("; ");

          throw new ApiError(message, status);
        }

        throw new ApiError(
          `Request failed (HTTP ${status}).`,
          status
        );
      }

      throw new ApiError(
        "Unable to connect to the API.",
        0
      );
    }

    throw error;
  }
}

// Authentication header

function authHeaders(apiKey: string) {
  return {
    "X-API-Key": apiKey,
  };
}

// Health

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>({
    method: "GET",
    url: "/health",
  });
}

// Model information

export function getModelInfo(
  apiKey: string
): Promise<ModelInfo> {
  return request<ModelInfo>({
    method: "GET",
    url: "/v1/model-info",
    headers: authHeaders(apiKey),
  });
}

// Feature metadata

export function getFeatures(
  apiKey: string
): Promise<FeaturesResponse> {
  return request<FeaturesResponse>({
    method: "GET",
    url: "/v1/features",
    headers: authHeaders(apiKey),
  });
}

// Student prediction

export function predictStudent(
  student: StudentInput,
  apiKey: string
): Promise<PredictionResponse> {
  return request<PredictionResponse>({
    method: "POST",
    url: "/v1/predict",
    data: student,
    headers: authHeaders(apiKey),
  });
}

// Prediction history

export function getHistory(
  apiKey: string,
  limit = 50,
  offset = 0
): Promise<PredictionResponse[]> {
  return request<PredictionResponse[]>({
    method: "GET",
    url: "/v1/history",
    params: {
      limit,
      offset,
    },
    headers: authHeaders(apiKey),
  });
}

