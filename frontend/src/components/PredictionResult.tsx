import { CheckCircle2, Info, Trash2 } from "lucide-react";
import type { PredictionResponse } from "../types";
import { formatDate, formatScore } from "../utils";

export default function PredictionResult({ prediction, deleted = false }: { prediction: PredictionResponse; deleted?: boolean }) {
  return (
    <section className="panel panel-pad result-panel" aria-labelledby="prediction-result-title">
      {deleted
        ? <p className="status-pill text-warning" role="status"><Trash2 size={15} aria-hidden="true" />Deleted from history</p>
        : <p className="status-pill text-success" role="status"><CheckCircle2 size={15} aria-hidden="true" />Saved to history</p>}
      <h2 id="prediction-result-title" className="mt-4 font-semibold">Prediction result</h2>
      <p className="mt-2 text-xs text-muted-foreground">Estimated exam score</p>
      <p className="text-4xl font-semibold tabular-nums tracking-tight wrap-anywhere text-primary">{formatScore(prediction.predicted_score)}</p>
      <dl className="detail-list mt-4">
        <div><dt>Prediction ID</dt><dd>#{prediction.id}</dd></div>
        <div><dt>Registered model</dt><dd>{prediction.model_name}</dd></div>
        <div><dt>Model version</dt><dd>v{prediction.model_version}</dd></div>
        <div><dt>Inference latency</dt><dd>{prediction.inference_ms.toFixed(3)} ms</dd></div>
        <div><dt>Timestamp (UTC)</dt><dd><time dateTime={prediction.created_at}>{formatDate(prediction.created_at)}</time></dd></div>
      </dl>
      <div className="mt-4 flex gap-2 border-t border-line pt-4 text-xs leading-relaxed text-muted-foreground">
        <Info size={16} className="shrink-0 text-primary" aria-hidden="true" />
        <p>Use this estimate for educational demonstration. Academic decisions require additional evidence and human judgment.</p>
      </div>
      <a href="#/history" className="btn-secondary mt-4 w-full">View prediction history</a>
    </section>
  );
}
