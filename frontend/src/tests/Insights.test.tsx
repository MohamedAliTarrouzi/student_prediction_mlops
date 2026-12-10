import { AxiosError, AxiosHeaders, type AxiosRequestConfig } from "axios";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import type { InsightsResponse } from "../types";

const { request } = vi.hoisted(() => ({ request: vi.fn<(config: AxiosRequestConfig) => Promise<{ data: unknown }>>() }));
vi.mock("axios", async (importOriginal) => {
  const actual = await importOriginal<typeof import("axios")>();
  return { ...actual, default: Object.assign({}, actual.default, { create: vi.fn(() => ({ request })) }) };
});

const group = { count: 8, mae: 0.4, rmse: 0.5, mean_residual: -0.06, mean_predicted: 66, mean_observed: 66, large_errors_gt5: 0, mae_ci_low: 0.2, mae_ci_high: 0.6 };
const insights: InsightsResponse = {
  model_name: "test_regressor", model_version: "7",
  explainability: {
    generated_at: "2026-12-10T00:00:00Z", explainer: "Test explainer",
    data: { explained_split: "validation", explained_rows: 661, background_split: "train", background_rows: 500, test_set_used: false },
    baseline_score: 67.2, additivity: { max_absolute_error_all_rows: 1e-14, tolerance: 1e-6, passed: true },
    global_importance: [{ feature: "Attendance", type: "numerical", mean_abs_shap: 1.92 }, { feature: "Gender", type: "categorical", mean_abs_shap: 0.007 }],
    notes: [],
  },
  local_example: {
    sample: "First validation row", observed_score: 69, baseline_score: 67.2, predicted_score: 69.02,
    additivity: { absolute_error: 0, passed: true },
    contributions: [{ feature: "Hours_Studied", value: 30, shap_value: 2.985 }, { feature: "Previous_Scores", value: 60, shap_value: -0.693 }],
  },
  fairness: {
    generated_at: "2026-12-10T00:00:00Z", data: { split: "validation", rows: 661 }, overall: { mae: 0.519, rmse: 2.195 },
    small_group_threshold: 50,
    attributes: { Distance_from_Home: { groups: { Unknown: { ...group, small_group: true }, Near: { ...group, count: 388, small_group: false } }, small_groups: ["Unknown"] } },
    caveats: ["Similar group error metrics do not establish that the model is fair."],
  },
  final_test: { metrics: { mae: 0.3944, rmse: 1.3934, r2: 0.8556 }, quality_gate: "PASS", test_rows: 661 },
};

let insightsResponse: () => Promise<{ data: unknown }>;

function backend(config: AxiosRequestConfig) {
  switch (config.url) {
    case "/health": return Promise.resolve({ data: { status: "ok", model_ready: true } });
    case "/v1/model-info": return Promise.resolve({ data: { model_name: "test_regressor", model_version: "7", model_alias: "a", algorithm: "LinearRegression", feature_count: 1, numerical_features: 1, categorical_features: 0 } });
    case "/v1/features": return Promise.resolve({ data: { features: [{ name: "Hours_Studied", type: "integer", min: 0, max: 40 }] } });
    case "/v1/history": return Promise.resolve({ data: [] });
    case "/v1/insights": return insightsResponse();
    default: return Promise.reject(new Error("Unexpected request"));
  }
}

async function openInsights() {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText("API key", { exact: true }), "unit-test-only-key");
  await user.click(screen.getByRole("button", { name: "Connect workspace" }));
  await screen.findByRole("heading", { name: "Overview" });
  await user.click(within(screen.getByRole("navigation", { name: "Workspace" })).getByRole("link", { name: "Responsible AI" }));
}

beforeEach(() => {
  window.history.replaceState(null, "", "/#/");
  insightsResponse = () => Promise.resolve({ data: insights });
  request.mockReset().mockImplementation(backend);
});

describe("Responsible AI page", () => {
  it("shows offline SHAP and fairness evidence with its scope", async () => {
    await openInsights();
    expect(await screen.findByText(/not explanations of predictions made in this workspace/)).toBeVisible();
    expect(screen.getByRole("rowheader", { name: "Attendance" })).toBeVisible();
    expect(screen.getByText("+2.985")).toBeVisible();
    expect(screen.getByText("−0.693")).toBeVisible();
    expect(screen.getByText("small group")).toBeVisible();
    expect(screen.getByText("PASS")).toBeVisible();
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: "/v1/insights", headers: { "X-API-Key": "unit-test-only-key" } }));
  });

  it("explains how to generate missing reports", async () => {
    insightsResponse = () => Promise.reject(new AxiosError("missing", undefined, undefined, undefined, {
      data: {}, status: 404, statusText: "404", headers: {}, config: { headers: new AxiosHeaders() },
    }));
    await openInsights();
    expect(await screen.findByRole("alert")).toHaveTextContent("python -m scripts.explain_model");
  });
});
