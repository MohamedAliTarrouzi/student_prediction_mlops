import { ChevronLeft, ChevronRight, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import { EmptyRecords, HistoryError, LoadingRecords } from "../components/HistoryFeedback";
import PredictionTable from "../components/PredictionTable";
import { useHistory } from "../hooks/useHistory";
import { ApiError, clearHistory, deletePrediction, errorMessage } from "../services/api";
import type { PredictionResponse } from "../types";
import { formatScore } from "../utils";

const pageSize = 10;

type Pending =
  | { kind: "one"; record: PredictionResponse }
  | { kind: "all" };

interface Props {
  apiKey: string;
  /** Reports identifiers removed from SQLite; "all" after the history is cleared. */
  onDeleted?: (removed: number | "all") => void;
}

export default function History({ apiKey, onDeleted }: Props) {
  const [page, setPage] = useState(0);
  const offset = page * pageSize;
  const { result, refresh } = useHistory(apiKey, pageSize + 1, offset);
  const records = result.state === "ready" ? result.records.slice(0, pageSize) : [];
  const hasNext = result.state === "ready" && result.records.length > pageSize;

  const [dialog, setDialog] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "warning"; text: string } | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => () => inFlight.current?.abort(), []);

  function open(next: Pending) {
    setDialogError("");
    setNotice(null);
    setDialog(next);
  }

  // After removing rows, move back a page if the current page would become empty.
  function reload(removedOnPage: number) {
    if (page > 0 && removedOnPage >= records.length) setPage(page - 1);
    else refresh();
  }

  async function confirm() {
    if (!dialog || inFlight.current) return;
    const controller = new AbortController();
    inFlight.current = controller;
    setBusy(true);
    setDialogError("");
    try {
      if (dialog.kind === "one") {
        const { id } = dialog.record;
        try {
          await deletePrediction(id, apiKey, controller.signal);
          setNotice({ tone: "success", text: `Prediction #${id} was deleted from SQLite history.` });
        } catch (failure) {
          if (!(failure instanceof ApiError && failure.status === 404)) throw failure;
          setNotice({ tone: "warning", text: `Prediction #${id} had already been deleted. The list has been refreshed.` });
        }
        onDeleted?.(id);
        setDialog(null);
        reload(1);
      } else {
        const { deleted_count: count } = await clearHistory(apiKey, controller.signal);
        setNotice({ tone: "success", text: `Prediction history cleared. ${count} ${count === 1 ? "record was" : "records were"} deleted.` });
        onDeleted?.("all");
        setDialog(null);
        if (page === 0) refresh();
        else setPage(0);
      }
    } catch (failure) {
      if (!controller.signal.aborted) setDialogError(errorMessage(failure));
    } finally {
      inFlight.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const emptyFirstPage = result.state === "ready" && page === 0 && records.length === 0;

  return (
    <>
      <header className="page-header">
        <div><p className="eyebrow">Activity</p><h1>Prediction history</h1><p>Saved predictions from SQLite, newest first.</p></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" type="button" onClick={refresh} disabled={result.state === "loading" || busy}>
            <RefreshCw size={16} aria-hidden="true" />Refresh
          </button>
          <button className="btn-danger" type="button" onClick={() => open({ kind: "all" })}
            disabled={busy || result.state !== "ready" || emptyFirstPage}>
            <Trash2 size={16} aria-hidden="true" />Clear history
          </button>
        </div>
      </header>
      <div aria-live="polite">
        {notice && <p role="status" className={`${notice.tone === "success" ? "notice" : "notice-warning"} mb-4`}>{notice.text}</p>}
      </div>
      <section className="panel overflow-hidden" aria-labelledby="records-title">
        <div className="panel-heading"><h2 id="records-title">Saved predictions</h2></div>
        {result.state === "loading" && <LoadingRecords />}
        {result.state === "error" && <HistoryError message={result.message} retry={refresh} />}
        {result.state === "ready" && (records.length
          ? <PredictionTable records={records} disabled={busy} onDelete={(record) => open({ kind: "one", record })} />
          : <EmptyRecords laterPage={page > 0} />)}
        <nav aria-label="History pagination" className="pagination">
          <span role="status" className="text-sm text-muted-foreground">
            Page {page + 1}{records.length > 0 && ` · Records ${offset + 1}–${offset + records.length}`}
          </span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" disabled={page === 0 || result.state === "loading"}
              onClick={() => setPage(page - 1)}><ChevronLeft size={16} aria-hidden="true" />Previous</button>
            <button type="button" className="btn-secondary" disabled={!hasNext}
              onClick={() => setPage(page + 1)}>Next<ChevronRight size={16} aria-hidden="true" /></button>
          </div>
        </nav>
      </section>

      {dialog?.kind === "one" && (
        <ConfirmDialog title={`Delete prediction #${dialog.record.id}?`} confirmLabel="Delete prediction" pendingLabel="Deleting…"
          pending={busy} error={dialogError} onConfirm={confirm} onCancel={() => setDialog(null)}>
          <p>This permanently removes the saved score of {formatScore(dialog.record.predicted_score)} from the SQLite prediction history.</p>
          <p>The registered model and other records are not affected. This cannot be undone.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === "all" && (
        <ConfirmDialog title="Clear all prediction history?" confirmLabel="Clear all history" pendingLabel="Clearing…"
          requiredPhrase="DELETE" pending={busy} error={dialogError} onConfirm={confirm} onCancel={() => setDialog(null)}>
          <p>This permanently deletes <strong className="text-foreground">every saved prediction</strong> in the application database, not only this page.</p>
          <p>The registered model, MLflow experiments and evaluation reports are not affected. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
