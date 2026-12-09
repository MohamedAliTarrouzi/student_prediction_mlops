import { AxiosError, AxiosHeaders, type AxiosRequestConfig } from "axios";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import type { FeatureMetadata, ModelInfo, PredictionResponse } from "../types";

const { request } = vi.hoisted(() => ({ request: vi.fn<(config: AxiosRequestConfig) => Promise<{ data: unknown }>>() }));
vi.mock("axios", async (importOriginal) => {
  const actual = await importOriginal<typeof import("axios")>();
  const create = vi.fn(() => ({ request }));
  return { ...actual, default: Object.assign({}, actual.default, { create }) };
});

// This deliberately small schema verifies the UI follows metadata rather than a fixed field list.
const features: FeatureMetadata[] = [
  { name: "Hours_Studied", type: "integer", min: 0, max: 40 },
  { name: "School_Type", type: "categorical", options: ["Test school", "Another test school"] },
];
const model: ModelInfo = {
  model_name: "test_regressor", model_version: "7", model_alias: "test-alias",
  algorithm: "TestLinearRegressor", feature_count: 2, numerical_features: 1, categorical_features: 1,
};
const saved: PredictionResponse = {
  id: 52, created_at: "2026-01-21T09:30:00Z", predicted_score: 104.125,
  model_name: model.model_name, model_version: model.model_version, inference_ms: 8.402,
};
const testKey = "unit-test-only-key";
type User = ReturnType<typeof userEvent.setup>;

function httpError(status: number) {
  return new AxiosError("Mock HTTP error", undefined, undefined, undefined, {
    data: {}, status, statusText: String(status), headers: {}, config: { headers: new AxiosHeaders() },
  });
}

function successfulRequest(config: AxiosRequestConfig) {
  switch (config.url) {
    case "/health": return Promise.resolve({ data: { status: "ok", model_ready: true } });
    case "/v1/model-info": return Promise.resolve({ data: model });
    case "/v1/features": return Promise.resolve({ data: { features } });
    case "/v1/history": return Promise.resolve({ data: [] });
    case "/v1/predict": return Promise.resolve({ data: saved });
    default: return Promise.reject(new Error("Unexpected request"));
  }
}

function defer<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

async function submitKey(user: User) {
  await user.type(screen.getByLabelText("API key", { exact: true }), testKey);
  await user.click(screen.getByRole("button", { name: "Connect workspace" }));
}

async function connected() {
  const user = userEvent.setup();
  render(<App />);
  await submitKey(user);
  await screen.findByRole("heading", { name: "Overview" });
  return user;
}

async function navigate(user: User, title: string) {
  await user.click(within(screen.getByRole("navigation", { name: "Workspace" })).getByRole("link", { name: title }));
  await screen.findByRole("heading", { level: 1, name: title });
}

async function fillProfile(user: User, hours = "12") {
  await user.type(screen.getByRole("spinbutton", { name: "Hours Studied" }), hours);
  await user.selectOptions(screen.getByRole("combobox", { name: "School Type" }), "Test school");
}

function predictionCalls() {
  return request.mock.calls.filter(([config]) => config.url === "/v1/predict");
}

beforeEach(() => {
  window.history.replaceState(null, "", "/#/");
  request.mockReset().mockImplementation(successfulRequest);
});

describe("API connection", () => {
  it("shows a masked key, permits reveal, and checks health, auth and features", async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText("API key", { exact: true });
    expect(input).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show API key" }));
    expect(input).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Hide API key" }));
    await submitKey(user);
    expect(await screen.findByText("Model ready")).toBeVisible();
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: "/health" }));
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: "/v1/features", headers: { "X-API-Key": testKey } }));
    expect(localStorage.getItem("apiKey")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(await screen.findByLabelText("API key", { exact: true })).toHaveValue("");
    expect(screen.queryByRole("navigation", { name: "Workspace" })).not.toBeInTheDocument();
  });

  it.each([
    [401, "/v1/model-info", /API key was rejected/],
    [403, "/v1/model-info", /API key was rejected/],
    [503, "/health", /model service is unavailable/],
  ] as const)("handles HTTP %s during connection", async (status, endpoint, message) => {
    request.mockImplementation((config) => config.url === endpoint ? Promise.reject(httpError(status)) : successfulRequest(config));
    const user = userEvent.setup();
    render(<App />);
    await submitKey(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: "Connect workspace" })).toBeEnabled();
  });

  it("explains network/CORS failures and allows another attempt", async () => {
    request.mockRejectedValueOnce(new AxiosError("Network error", "ERR_NETWORK"));
    const user = userEvent.setup();
    render(<App />);
    await submitKey(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(/FastAPI.*CORS/);
    await user.click(screen.getByRole("button", { name: "Connect workspace" }));
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeVisible();
  });
});

describe("Prediction", () => {
  it("renders API fields, validates missing and out-of-range entries, and preserves the draft on navigation", async () => {
    const user = await connected();
    await navigate(user, "New prediction");
    expect(screen.getByRole("combobox", { name: "School Type" })).toHaveTextContent("Another test school");
    const input = screen.getByRole("spinbutton", { name: "Hours Studied" });
    expect(input).toHaveAttribute("max", "40");
    await user.click(screen.getByRole("button", { name: "Generate prediction" }));
    expect(input).toHaveFocus();
    expect(screen.getAllByText("This field is required.")).toHaveLength(2);
    await fillProfile(user, "41");
    await user.click(screen.getByRole("button", { name: "Generate prediction" }));
    expect(screen.getByText("Enter a value from 0 to 40.")).toBeVisible();
    expect(predictionCalls()).toHaveLength(0);
    await navigate(user, "Model details");
    expect(screen.getByText("test_regressor")).toBeVisible();
    expect(screen.getByText("Test Linear Regressor")).toBeVisible();
    expect(screen.getByText("test-alias")).toBeVisible();
    await navigate(user, "New prediction");
    expect(input).toHaveValue(41);
    expect(screen.getByRole("combobox", { name: "School Type" })).toHaveValue("Test school");
    await user.click(screen.getByRole("button", { name: "Reset form" }));
    expect(input).toHaveValue(null);
    expect(screen.getByText("0 of 2 fields complete")).toBeVisible();
  });

  it("submits an integer once, shows the unclamped saved result and refreshes visited history", async () => {
    const response = defer<{ data: PredictionResponse }>();
    request.mockImplementation((config) => {
      if (config.url === "/v1/predict") return response.promise;
      return successfulRequest(config);
    });
    const user = await connected();
    await navigate(user, "New prediction");
    await fillProfile(user);
    const submit = screen.getByRole("button", { name: "Generate prediction" });
    const form = submit.closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(predictionCalls()).toHaveLength(1);
    expect(predictionCalls()[0][0]).toEqual(expect.objectContaining({
      method: "POST", data: { Hours_Studied: 12, School_Type: "Test school" },
    }));
    expect(screen.getByRole("button", { name: "Generating prediction…" })).toBeDisabled();
    await navigate(user, "Prediction history");
    await screen.findByText("No predictions yet");
    request.mockImplementation((config) => config.url === "/v1/history"
      ? Promise.resolve({ data: [saved] }) : successfulRequest(config));
    await act(async () => response.resolve({ data: saved }));
    expect(await screen.findByRole("rowheader", { name: "#52" })).toBeVisible();
    await navigate(user, "New prediction");
    const result = screen.getByRole("region", { name: "Prediction result" });
    for (const value of ["104.13", "#52", "v7", "8.402 ms", "Saved to history", "test_regressor"]) {
      expect(within(result).getByText(value)).toBeVisible();
    }
    expect(result.querySelector("time")).toHaveAttribute("datetime", saved.created_at);
  });

  it.each([
    [422, "The API rejected the input."],
    [429, "The API rate limit was reached."],
    [500, "The API encountered an error."],
    [503, "The model service is unavailable."],
    [0, "Check prediction history before submitting again."],
  ])("handles prediction failure (%s) without retrying", async (status, message) => {
    request.mockImplementation((config) => config.url === "/v1/predict"
      ? Promise.reject(status ? httpError(status) : new AxiosError("Timeout", "ECONNABORTED"))
      : successfulRequest(config));
    const user = await connected();
    await navigate(user, "New prediction");
    await fillProfile(user);
    await user.click(screen.getByRole("button", { name: "Generate prediction" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(predictionCalls()).toHaveLength(1);
    expect(screen.queryByText("Saved to history")).not.toBeInTheDocument();
  });
});

describe("Prediction history", () => {
  it("shows loading, uses an extra record for pagination and refreshes the selected page", async () => {
    const first = defer<{ data: PredictionResponse[] }>();
    const records = Array.from({ length: 11 }, (_, index) => ({ ...saved, id: 52 - index }));
    request.mockImplementation((config) => {
      if (config.url !== "/v1/history" || config.params.limit !== 11) return successfulRequest(config);
      return config.params.offset === 0 ? first.promise : Promise.resolve({ data: [records[10]] });
    });
    const user = await connected();
    await navigate(user, "Prediction history");
    expect(screen.getByText("Loading prediction history…")).toBeVisible();
    await act(async () => first.resolve({ data: records }));
    expect(await screen.findByText("Page 1 · Records 1–10")).toBeVisible();
    expect(screen.queryByText("#42")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("#42")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => {
      const matches = request.mock.calls.filter(([config]) => config.url === "/v1/history" && config.params.offset === 10);
      expect(matches).toHaveLength(2);
    });
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(await screen.findByText("#52")).toBeVisible();
  });

  it("recovers from a failed history request", async () => {
    let attempts = 0;
    request.mockImplementation((config) => {
      if (config.url === "/v1/history" && config.params.limit === 11 && attempts++ === 0) {
        return Promise.reject(httpError(500));
      }
      return successfulRequest(config);
    });
    const user = await connected();
    await navigate(user, "Prediction history");
    expect(await screen.findByRole("alert")).toHaveTextContent("The API encountered an error.");
    await user.click(screen.getByRole("button", { name: "Retry loading history" }));
    expect(await screen.findByText("No predictions yet")).toBeVisible();
  });
});

describe("Dashboard activity", () => {
  it("labels the retrieved scope and keeps extreme scores visible in the table", async () => {
    const records = [{ ...saved, predicted_score: 4_145_622_845 }, { ...saved, id: 51, predicted_score: 69.02 }];
    request.mockImplementation((config) => config.url === "/v1/history"
      ? Promise.resolve({ data: records }) : successfulRequest(config));
    await connected();
    const activity = screen.getByRole("region", { name: "Recent activity" });
    expect(await within(activity).findByText("2 latest predictions retrieved")).toBeVisible();
    const row = within(activity).getByRole("row", { name: /#52/ });
    expect(within(row).getByText("4,145,622,845.00")).toBeVisible();
  });
});
