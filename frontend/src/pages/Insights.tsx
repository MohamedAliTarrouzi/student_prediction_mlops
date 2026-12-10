import { CircleAlert, Info, Scale, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { errorMessage, getInsights } from "../services/api";
import type { InsightsResponse } from "../types";
import { formatScore } from "../utils";

type State = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: InsightsResponse };

const label = (value: string) => value.replaceAll("_", " ");

export default function Insights({ apiKey }: { apiKey: string }) {
  const [result, setResult] = useState<State>({ state: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    getInsights(apiKey, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ state: "ready", data }); },
      (error: unknown) => { if (!controller.signal.aborted) setResult({ state: "error", message: errorMessage(error) }); },
    );
    return () => controller.abort();
  }, [apiKey]);

  return (
    <>
      <header className="page-header">
        <div><p className="eyebrow">Responsible AI</p><h1>Explainability &amp; fairness</h1>
          <p>Offline evidence generated from the registered model on the validation split.</p></div>
      </header>
      {result.state === "loading" && <p className="panel panel-pad text-sm text-muted-foreground" role="status">Loading analysis reports…</p>}
      {result.state === "error" && (
        <p className="alert flex items-start gap-2" role="alert"><CircleAlert size={17} className="shrink-0" aria-hidden="true" />
          {result.message} Generate the reports with <code>python -m scripts.explain_model</code> and <code>python -m scripts.audit_fairness</code>.</p>
      )}
      {result.state === "ready" && <Report data={result.data} />}
    </>
  );
}

function Report({ data }: { data: InsightsResponse }) {
  const { explainability: xai, local_example: local, fairness } = data;
  const maxGlobal = Math.max(...xai.global_importance.map((item) => item.mean_abs_shap));
  const maxLocal = Math.max(...local.contributions.map((item) => Math.abs(item.shap_value)));

  return (
    <div className="space-y-4">
      <p className="notice-warning flex items-start gap-2"><Info size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
        These results explain registered model {data.model_name} v{data.model_version} on {xai.data.explained_rows} validation records.
        They are not explanations of predictions made in this workspace, and attributions are not causal effects.</p>

      <section className="panel panel-pad" aria-labelledby="global-title">
        <div className="flex items-center gap-3"><span className="tile-icon"><Sparkles size={18} aria-hidden="true" /></span>
          <h2 id="global-title" className="text-lg font-semibold">Global feature importance (mean |SHAP|)</h2></div>
        <p className="mt-2 text-sm text-muted-foreground">
          {xai.explainer}. Background: {xai.data.background_rows} {xai.data.background_split} rows. Baseline {formatScore(xai.baseline_score)} points.
          Additivity {xai.additivity.passed ? "verified" : "FAILED"} on every row (max error {xai.additivity.max_absolute_error_all_rows.toExponential(1)}).
        </p>
        <div className="mt-4" role="table" aria-label="Mean absolute SHAP value by feature, in exam-score points">
          <div role="rowgroup" className="sr-only"><div role="row"><span role="columnheader">Feature</span><span role="columnheader">Relative size</span><span role="columnheader">Mean |SHAP|</span></div></div>
          <div role="rowgroup">
            {xai.global_importance.map((item) => (
              <div role="row" className="bar-row" key={item.feature}>
                <span role="rowheader" className="truncate">{label(item.feature)}</span>
                <span role="cell" className="bar-track" aria-hidden="true">
                  <span className="bar-fill left-0 bg-raise" style={{ width: `${(item.mean_abs_shap / maxGlobal) * 100}%` }} />
                </span>
                <span role="cell" className="text-right tabular-nums">{item.mean_abs_shap.toFixed(3)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="panel panel-pad" aria-labelledby="local-title">
        <h2 id="local-title" className="text-lg font-semibold">Local explanation — selected validation record</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {local.sample}. Baseline {formatScore(local.baseline_score)} + contributions = predicted {formatScore(local.predicted_score)} (observed {formatScore(local.observed_score)}).
          Additivity {local.additivity.passed ? "verified" : "FAILED"}.
        </p>
        <p className="mt-2 text-xs text-muted-foreground"><span className="font-semibold text-raise">■ Raises</span> · <span className="font-semibold text-lower">■ Lowers</span> the predicted score</p>
        <div className="mt-3" role="table" aria-label="SHAP contribution by feature for the selected record">
          <div role="rowgroup">
            {local.contributions.map((item) => {
              const width = (Math.abs(item.shap_value) / maxLocal) * 50;
              const positive = item.shap_value >= 0;
              return (
                <div role="row" className="bar-row" key={item.feature}>
                  <span role="rowheader" className="truncate">{label(item.feature)} <span className="text-muted-foreground">= {String(item.value)}</span></span>
                  <span role="cell" className="bar-track" aria-hidden="true">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
                    <span className={`bar-fill ${positive ? "bg-raise" : "bg-lower"}`}
                      style={positive ? { left: "50%", width: `${width}%` } : { right: "50%", width: `${width}%` }} />
                  </span>
                  <span role="cell" className="text-right tabular-nums">{positive ? "+" : "−"}{Math.abs(item.shap_value).toFixed(3)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="panel overflow-hidden" aria-labelledby="fairness-title">
        <div className="panel-pad">
          <div className="flex items-center gap-3"><span className="tile-icon"><Scale size={18} aria-hidden="true" /></span>
            <h2 id="fairness-title" className="text-lg font-semibold">Group error audit (Fairlearn MetricFrame)</h2></div>
          <p className="mt-2 text-sm text-muted-foreground">
            Validation split, {fairness.data.rows} rows. Overall MAE {fairness.overall.mae.toFixed(3)}, RMSE {fairness.overall.rmse.toFixed(3)}.
            Residual = observed − predicted. Groups under {fairness.small_group_threshold} rows are flagged as unreliable.
          </p>
        </div>
        <div className="table-scroll" role="region" aria-label="Group metrics table" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col">Attribute</th><th scope="col">Group</th><th scope="col">n</th><th scope="col">MAE [95% CI]</th>
              <th scope="col">RMSE</th><th scope="col">Mean residual</th><th scope="col">|error| &gt; 5</th>
            </tr></thead>
            <tbody>
              {Object.entries(fairness.attributes).flatMap(([attribute, details]) =>
                Object.entries(details.groups).map(([group, metrics]) => (
                  <tr key={`${attribute}-${group}`}>
                    <td>{label(attribute)}</td>
                    <th scope="row">{group}{metrics.small_group && <span className="version-tag ml-2 text-warning">small group</span>}</th>
                    <td className="tabular-nums">{metrics.count}</td>
                    <td className="tabular-nums">{metrics.mae.toFixed(3)} [{metrics.mae_ci_low.toFixed(2)}, {metrics.mae_ci_high.toFixed(2)}]</td>
                    <td className="tabular-nums">{metrics.rmse.toFixed(3)}</td>
                    <td className="tabular-nums">{metrics.mean_residual >= 0 ? "+" : "−"}{Math.abs(metrics.mean_residual).toFixed(3)}</td>
                    <td className="tabular-nums">{metrics.large_errors_gt5}</td>
                  </tr>
                )))}
            </tbody>
          </table>
        </div>
        <ul className="list-disc space-y-1 border-t border-line px-8 py-4 text-sm text-muted-foreground">
          {fairness.caveats.map((caveat) => <li key={caveat}>{caveat}</li>)}
        </ul>
      </section>

      {data.final_test && (
        <section className="panel panel-pad" aria-labelledby="final-title">
          <h2 id="final-title" className="text-lg font-semibold">Historical final test (recorded once, {data.final_test.test_rows} rows)</h2>
          <dl className="metrics-grid mt-3">
            <div className="panel metric"><dt>MAE</dt><dd>{data.final_test.metrics.mae.toFixed(4)}</dd></div>
            <div className="panel metric"><dt>RMSE</dt><dd>{data.final_test.metrics.rmse.toFixed(4)}</dd></div>
            <div className="panel metric"><dt>R²</dt><dd>{data.final_test.metrics.r2.toFixed(4)}</dd></div>
            <div className="panel metric"><dt>Quality gate</dt><dd>{data.final_test.quality_gate}</dd></div>
          </dl>
        </section>
      )}
    </div>
  );
}
