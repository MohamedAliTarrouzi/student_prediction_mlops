import { Activity, ArrowRight, Boxes, ChartNoAxesCombined, Gauge, Layers, RefreshCw, Zap } from "lucide-react";
import { lazy, Suspense } from "react";
import type { Connection } from "../types";
import { EmptyRecords, HistoryError, LoadingRecords } from "../components/HistoryFeedback";
import PredictionTable from "../components/PredictionTable";
import { useHistory } from "../hooks/useHistory";
import { formatScore, humanizeAlgorithm } from "../utils";

const recentLimit = 20;
const HistoryCharts = lazy(() => import("../components/HistoryCharts"));

interface Props {
  connection: Connection;
  revision: number;
  health: { checked: Date; error: string; pending: boolean };
  refreshHealth: () => void;
}

export default function Dashboard({ connection, revision, health, refreshHealth }: Props) {
  const { result, refresh } = useHistory(connection.apiKey, recentLimit, 0, revision);
  const records = result.state === "ready" ? result.records : [];
  const { model } = connection;
  const count = records.length;
  const scores = records.map((record) => record.predicted_score);
  const scope = `${count} latest ${count === 1 ? "prediction" : "predictions"} retrieved`;

  return (
    <>
      <header className="page-header">
        <div><p className="eyebrow">Workspace</p><h1>Overview</h1>
          <p>Model readiness and recent inference activity.</p></div>
        <a href="#/prediction" className="btn-primary"><Zap size={16} aria-hidden="true" />New prediction</a>
      </header>

      <div className="dashboard-status">
        <section className="panel panel-pad readiness" aria-labelledby="readiness-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <span className="tile-icon"><Activity size={20} aria-hidden="true" /></span>
            <span className={health.error ? "status-pill text-warning" : "status-pill text-success"}>
              <span className="status-dot" aria-hidden="true" />{health.error ? "Check failed" : "Model ready"}
            </span>
          </div>
          <h2 id="readiness-title" className="mt-4 font-semibold">Prediction service</h2>
          <p className="mt-1 text-sm text-muted-foreground" role="status">
            {health.pending ? "Checking API readiness…" : `Last checked at ${health.checked.toLocaleTimeString()}`}
          </p>
          {health.error && <p className="mt-2 text-sm text-warning" role="alert">{health.error}</p>}
          <button type="button" className="btn-secondary mt-4" disabled={health.pending} onClick={refreshHealth}>
            <RefreshCw size={14} aria-hidden="true" />Check readiness
          </button>
        </section>
        <section className="panel panel-pad" aria-labelledby="active-model-title">
          <div className="flex items-center justify-between gap-3">
            <span className="tile-icon"><Boxes size={20} aria-hidden="true" /></span>
            <span className="version-tag">{model.model_alias} · v{model.model_version}</span>
          </div>
          <h2 id="active-model-title" className="mt-4 font-semibold">Registered model</h2>
          <p className="mt-1 font-mono text-sm wrap-anywhere text-primary">{model.model_name}</p>
          <p className="mt-2 text-sm text-muted-foreground">{humanizeAlgorithm(model.algorithm)} · {model.feature_count} features</p>
          <a className="text-link mt-4" href="#/model">Model details <ArrowRight size={15} aria-hidden="true" /></a>
        </section>
      </div>

      <section className="mt-7" aria-labelledby="activity-title">
        <header className="section-header">
          <div><h2 id="activity-title">Recent activity</h2>
            <p>{result.state === "ready" ? scope : `Up to ${recentLimit} latest records`}</p></div>
          <a className="text-link" href="#/history">View history <ArrowRight size={15} aria-hidden="true" /></a>
        </header>
        {result.state !== "ready" || count === 0 ? (
          <div className="panel">
            {result.state === "loading" && <LoadingRecords />}
            {result.state === "error" && <HistoryError message={result.message} retry={refresh} />}
            {result.state === "ready" && <EmptyRecords />}
          </div>
        ) : (
          <>
            <dl className="metrics-grid">
              <div className="panel metric"><Layers size={17} aria-hidden="true" /><dt>Records retrieved</dt><dd>{count}</dd></div>
              <div className="panel metric"><ChartNoAxesCombined size={17} aria-hidden="true" /><dt>Average score</dt><dd>{formatScore(scores.reduce((sum, score) => sum + score, 0) / count)}</dd></div>
              <div className="panel metric"><Gauge size={17} aria-hidden="true" /><dt>Mean inference</dt><dd>{(records.reduce((sum, record) => sum + record.inference_ms, 0) / count).toFixed(3)} <small>ms</small></dd></div>
              <div className="panel metric"><Activity size={17} aria-hidden="true" /><dt>Min / max score</dt><dd className="metric-range">{formatScore(Math.min(...scores))} / {formatScore(Math.max(...scores))}</dd></div>
            </dl>
            <Suspense fallback={<p className="panel panel-pad mt-4 text-sm text-muted-foreground" role="status">Loading charts…</p>}>
              <HistoryCharts records={records} />
            </Suspense>
            <section className="panel mt-4 overflow-hidden" aria-labelledby="recent-records-title">
              <div className="panel-heading">
                <h2 id="recent-records-title">Recent prediction records</h2>
                <p className="mt-1 text-xs text-muted-foreground">{scope} · newest first</p>
              </div>
              <PredictionTable records={records} />
            </section>
          </>
        )}
      </section>
    </>
  );
}
