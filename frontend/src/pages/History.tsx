import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { useState } from "react";
import { EmptyRecords, HistoryError, LoadingRecords } from "../components/HistoryFeedback";
import PredictionTable from "../components/PredictionTable";
import { useHistory } from "../hooks/useHistory";

const pageSize = 10;

export default function History({ apiKey }: { apiKey: string }) {
  const [page, setPage] = useState(0);
  const offset = page * pageSize;
  const { result, refresh } = useHistory(apiKey, pageSize + 1, offset);
  const records = result.state === "ready" ? result.records.slice(0, pageSize) : [];
  const hasNext = result.state === "ready" && result.records.length > pageSize;

  return (
    <>
      <header className="page-header">
        <div><p className="eyebrow">Activity</p><h1>Prediction history</h1><p>Saved predictions from SQLite, newest first.</p></div>
        <button className="btn-secondary" type="button" onClick={refresh} disabled={result.state === "loading"}>
          <RefreshCw size={16} aria-hidden="true" />Refresh
        </button>
      </header>
      <section className="panel overflow-hidden" aria-labelledby="records-title">
        <div className="panel-heading"><h2 id="records-title">Saved predictions</h2></div>
        {result.state === "loading" && <LoadingRecords />}
        {result.state === "error" && <HistoryError message={result.message} retry={refresh} />}
        {result.state === "ready" && (records.length
          ? <PredictionTable records={records} />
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
    </>
  );
}
