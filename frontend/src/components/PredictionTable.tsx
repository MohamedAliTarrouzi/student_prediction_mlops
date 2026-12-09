import { Trash2 } from "lucide-react";
import type { PredictionResponse } from "../types";
import { formatDate, formatScore } from "../utils";

interface Props {
  records: PredictionResponse[];
  /** When provided, every row offers a delete action. */
  onDelete?: (record: PredictionResponse) => void;
  disabled?: boolean;
}

export default function PredictionTable({ records, onDelete, disabled = false }: Props) {
  return (
    <div className="table-scroll" role="region" aria-label="Scrollable prediction records" tabIndex={0}>
      <table>
        <caption className="sr-only">Saved prediction scores, model versions and inference timings</caption>
        <thead><tr>
          <th scope="col">Prediction</th><th scope="col">Score</th><th scope="col">Registered model</th>
          <th scope="col">Inference</th><th scope="col">Timestamp (UTC)</th>
          {onDelete && <th scope="col"><span className="sr-only">Actions</span></th>}
        </tr></thead>
        <tbody>{records.map((record) => <tr key={record.id}>
          <th scope="row">#{record.id}</th>
          <td className="font-semibold tabular-nums text-primary">{formatScore(record.predicted_score)}</td>
          <td><span className="font-mono text-xs">{record.model_name}</span><span className="version-tag ml-2">v{record.model_version}</span></td>
          <td className="tabular-nums">{record.inference_ms.toFixed(3)} ms</td>
          <td><time dateTime={record.created_at}>{formatDate(record.created_at)}</time></td>
          {onDelete && <td className="text-right">
            <button type="button" className="btn-danger-sm" disabled={disabled}
              aria-label={`Delete prediction #${record.id}`} onClick={() => onDelete(record)}>
              <Trash2 size={15} aria-hidden="true" /><span className="hidden sm:inline">Delete</span>
            </button>
          </td>}
        </tr>)}</tbody>
      </table>
    </div>
  );
}
