import { Archive, CircleAlert } from "lucide-react";

export function LoadingRecords() {
  return (
    <div className="history-state" role="status">
      <span>Loading prediction history…</span>
      <div className="skeleton" aria-hidden="true" />
      <div className="skeleton" aria-hidden="true" />
      <div className="skeleton" aria-hidden="true" />
    </div>
  );
}

export function HistoryError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="history-state">
      <p className="flex items-start gap-2 text-destructive" role="alert"><CircleAlert size={17} className="shrink-0" aria-hidden="true" />{message}</p>
      <button type="button" className="btn-secondary self-start" onClick={retry}>Retry loading history</button>
    </div>
  );
}

export function EmptyRecords({ laterPage = false }: { laterPage?: boolean }) {
  return (
    <div className="history-state">
      <Archive size={23} className="text-primary" aria-hidden="true" />
      <p className="font-medium text-foreground">{laterPage ? "No records on this page" : "No predictions yet"}</p>
      <p>{laterPage ? "Return to the previous page to view saved predictions." : "Generate a prediction to see its score and inference time here."}</p>
      {!laterPage && <a className="btn-secondary self-start" href="#/prediction">Create a prediction</a>}
    </div>
  );
}
