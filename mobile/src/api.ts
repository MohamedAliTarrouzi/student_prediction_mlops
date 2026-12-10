import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import type {
  ClearHistoryResponse, FeaturesResponse, HealthResponse, ModelInfo, PredictionResponse, StudentInput,
} from "./types";

// Only the base URL may come from the build environment. The API key is
// typed at runtime and kept in memory; it is never an EXPO_PUBLIC_ variable.
export const defaultBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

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

export function normalizeBaseUrl(value: string) {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/i.test(trimmed)) {
    throw new ApiError("Enter a URL such as http://192.168.1.20:8000", 0);
  }
  return trimmed;
}

/** A small client bound to one base URL and one in-memory API key. */
export class ScholarOpsClient {
  private readonly http: AxiosInstance;
  private readonly apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.http = axios.create({ baseURL: baseUrl, timeout: 20_000, headers: { Accept: "application/json" } });
    this.apiKey = apiKey;
  }

  private async request<T>(config: AxiosRequestConfig, authenticated = true): Promise<T> {
    try {
      const headers = authenticated ? { ...config.headers, "X-API-Key": this.apiKey } : config.headers;
      return (await this.http.request<T>({ ...config, headers })).data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
          throw new ApiError("The API request timed out.", 0);
        }
        const status = error.response?.status;
        if (status) throw new ApiError(messages[status] ?? `Request failed (HTTP ${status}).`, status);
        throw new ApiError(
          "Unable to reach the API. Check the address, that FastAPI listens on 0.0.0.0, and that the phone is on the same network.",
          0,
        );
      }
      throw new ApiError("The API request could not be completed.", 0);
    }
  }

  async health() {
    const health = await this.request<HealthResponse>({ url: "/health" }, false);
    if (!health.model_ready) throw new ApiError(messages[503], 503);
    return health;
  }

  modelInfo() {
    return this.request<ModelInfo>({ url: "/v1/model-info" });
  }

  features() {
    return this.request<FeaturesResponse>({ url: "/v1/features" });
  }

  // Never retried automatically: a repeated POST would save a duplicate record.
  predict(student: StudentInput) {
    return this.request<PredictionResponse>({ method: "POST", url: "/v1/predict", data: student });
  }

  history(limit = 20, offset = 0) {
    return this.request<PredictionResponse[]>({ url: "/v1/history", params: { limit, offset } });
  }

  async deletePrediction(id: number) {
    await this.request<void>({ method: "DELETE", url: `/v1/history/${id}` });
  }

  clearHistory() {
    return this.request<ClearHistoryResponse>({ method: "DELETE", url: "/v1/history", params: { confirm: true } });
  }
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Try again.";
}
