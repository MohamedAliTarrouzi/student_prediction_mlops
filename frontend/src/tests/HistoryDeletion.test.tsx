import { AxiosError, AxiosHeaders, type AxiosRequestConfig } from "axios";
import { render, screen, waitFor, within } from "@testing-library/react";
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

const features: FeatureMetadata[] = [
  { name: "Hours_Studied", type: "integer", min: 0, max: 40 },
  { name: "School_Type", type: "categorical", options: ["Test school"] },
];
const model: ModelInfo = {
  model_name: "test_regressor", model_version: "7", model_alias: "test-alias",
  algorithm: "TestLinearRegressor", feature_count: 2, numerical_features: 1, categorical_features: 1,
};
const record = (id: number): PredictionResponse => ({
  id, created_at: "2026-01-21T09:30:00Z", predicted_score: 60 + id / 100,
  model_name: model.model_name, model_version: model.model_version, inference_ms: 1.5,
});

function httpError(status: number) {
  return new AxiosError("Mock HTTP error", undefined, undefined, undefined, {
    data: {}, status, statusText: String(status), headers: {}, config: { headers: new AxiosHeaders() },
  });
}

// A small in-memory stand-in for the FastAPI history endpoints.
let store: PredictionResponse[] = [];
let nextId = 100;
let failDeletes: number | null = null;

function backend(config: AxiosRequestConfig) {
  const method = (config.method ?? "GET").toUpperCase();
  if (config.url === "/health") return Promise.resolve({ data: { status: "ok", model_ready: true } });
  if (config.url === "/v1/model-info") return Promise.resolve({ data: model });
  if (config.url === "/v1/features") return Promise.resolve({ data: { features } });
  if (config.url === "/v1/predict") {
    const saved = record(nextId++);
    store = [saved, ...store];
    return Promise.resolve({ data: saved });
  }
  if (config.url === "/v1/history" && method === "GET") {
    const { limit, offset } = config.params;
    return Promise.resolve({ data: store.slice(offset, offset + limit) });
  }
  if (config.url === "/v1/history" && method === "DELETE") {
    if (config.params?.confirm !== true) return Promise.reject(httpError(400));
    const count = store.length;
    store = [];
    return Promise.resolve({ data: { deleted_count: count } });
  }
  const match = /^\/v1\/history\/(\d+)$/.exec(config.url ?? "");
  if (match && method === "DELETE") {
    if (failDeletes) return Promise.reject(httpError(failDeletes));
    const id = Number(match[1]);
    if (!store.some((item) => item.id === id)) return Promise.reject(httpError(404));
    store = store.filter((item) => item.id !== id);
    return Promise.resolve({ data: "" });
  }
  return Promise.reject(new Error(`Unexpected request ${method} ${config.url}`));
}

function deleteCalls() {
  return request.mock.calls.filter(([config]) => config.method === "DELETE");
}

async function openHistory() {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText("API key", { exact: true }), "unit-test-only-key");
  await user.click(screen.getByRole("button", { name: "Connect workspace" }));
  await screen.findByRole("heading", { name: "Overview" });
  await user.click(within(screen.getByRole("navigation", { name: "Workspace" })).getByRole("link", { name: "Prediction history" }));
  await screen.findByRole("heading", { level: 1, name: "Prediction history" });
  return user;
}

beforeEach(() => {
  window.history.replaceState(null, "", "/#/");
  store = [record(3), record(2), record(1)];
  nextId = 100;
  failDeletes = null;
  request.mockReset().mockImplementation(backend);
});

describe("Deleting one prediction", () => {
  it("asks for confirmation, deletes from the API and refreshes the list", async () => {
    const user = await openHistory();
    await screen.findByRole("rowheader", { name: "#2" });
    await user.click(screen.getByRole("button", { name: "Delete prediction #2" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete prediction #2?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(deleteCalls()).toHaveLength(0);

    await user.click(within(dialog).getByRole("button", { name: "Delete prediction" }));
    expect(await screen.findByText("Prediction #2 was deleted from SQLite history.")).toBeVisible();
    expect(deleteCalls()).toHaveLength(1);
    expect(deleteCalls()[0][0]).toEqual(expect.objectContaining({ url: "/v1/history/2", headers: { "X-API-Key": "unit-test-only-key" } }));
    await waitFor(() => expect(screen.queryByRole("rowheader", { name: "#2" })).not.toBeInTheDocument());
    expect(screen.getByRole("rowheader", { name: "#3" })).toBeVisible();
    expect(screen.getByRole("rowheader", { name: "#1" })).toBeVisible();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("cancels without calling the API, including with Escape", async () => {
    const user = await openHistory();
    const trigger = await screen.findByRole("button", { name: "Delete prediction #3" });
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(deleteCalls()).toHaveLength(0);
    expect(screen.getByRole("rowheader", { name: "#3" })).toBeVisible();
  });

  it("shows a failure inside the dialog and keeps the record", async () => {
    failDeletes = 500;
    const user = await openHistory();
    await user.click(await screen.findByRole("button", { name: "Delete prediction #1" }));
    const dialog = screen.getByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete prediction" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The API encountered an error.");
    expect(within(dialog).getByRole("button", { name: "Delete prediction" })).toBeEnabled();
    expect(screen.getByRole("rowheader", { name: "#1" })).toBeInTheDocument();
    expect(store).toHaveLength(3);
  });

  it("handles a record that was already deleted elsewhere", async () => {
    const user = await openHistory();
    await user.click(await screen.findByRole("button", { name: "Delete prediction #3" }));
    store = store.filter((item) => item.id !== 3);
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete prediction" }));
    expect(await screen.findByText(/#3 had already been deleted/)).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("rowheader", { name: "#3" })).not.toBeInTheDocument());
  });

  it("returns to the previous page when the last record on a page is deleted", async () => {
    store = Array.from({ length: 11 }, (_, index) => record(11 - index));
    const user = await openHistory();
    await screen.findByText("Page 1 · Records 1–10");
    await user.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Page 2 · Records 11–11");
    await user.click(screen.getByRole("button", { name: "Delete prediction #1" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete prediction" }));
    expect(await screen.findByText("Page 1 · Records 1–10")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});

describe("Clearing history", () => {
  it("requires typing DELETE before clearing every record", async () => {
    const user = await openHistory();
    await screen.findByRole("rowheader", { name: "#3" });
    await user.click(screen.getByRole("button", { name: "Clear history" }));
    const dialog = screen.getByRole("alertdialog", { name: "Clear all prediction history?" });
    const confirmButton = within(dialog).getByRole("button", { name: "Clear all history" });
    expect(confirmButton).toBeDisabled();
    const phrase = within(dialog).getByLabelText("Type DELETE to confirm");
    expect(phrase).toHaveFocus();
    await user.type(phrase, "delete");
    expect(confirmButton).toBeDisabled();
    await user.clear(phrase);
    await user.type(phrase, "DELETE");
    expect(confirmButton).toBeEnabled();
    await user.click(confirmButton);

    expect(await screen.findByText("Prediction history cleared. 3 records were deleted.")).toBeVisible();
    expect(deleteCalls()[0][0]).toEqual(expect.objectContaining({ url: "/v1/history", params: { confirm: true } }));
    expect(await screen.findByText("No predictions yet")).toBeVisible();
    expect(screen.getByRole("button", { name: "Clear history" })).toBeDisabled();
  });

  it("can be cancelled without deleting anything", async () => {
    const user = await openHistory();
    await screen.findByRole("rowheader", { name: "#3" });
    await user.click(screen.getByRole("button", { name: "Clear history" }));
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(deleteCalls()).toHaveLength(0);
    expect(store).toHaveLength(3);
  });

  it("no longer reports a deleted prediction result as saved", async () => {
    const user = await openHistory();
    const nav = within(screen.getByRole("navigation", { name: "Workspace" }));
    await user.click(nav.getByRole("link", { name: "New prediction" }));
    await user.type(screen.getByRole("spinbutton", { name: "Hours Studied" }), "10");
    await user.selectOptions(screen.getByRole("combobox", { name: "School Type" }), "Test school");
    await user.click(screen.getByRole("button", { name: "Generate prediction" }));
    expect(await screen.findByText("Saved to history")).toBeVisible();

    await user.click(nav.getByRole("link", { name: "Prediction history" }));
    await user.click(await screen.findByRole("button", { name: "Delete prediction #100" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete prediction" }));
    await screen.findByText("Prediction #100 was deleted from SQLite history.");

    await user.click(nav.getByRole("link", { name: "New prediction" }));
    const result = screen.getByRole("region", { name: "Prediction result" });
    expect(within(result).getByText("Deleted from history")).toBeVisible();
    expect(within(result).queryByText("Saved to history")).not.toBeInTheDocument();
  });
});
