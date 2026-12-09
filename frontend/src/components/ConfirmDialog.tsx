import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

interface Props {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  pending: boolean;
  error?: string;
  /** When set, the user must type this exact phrase before confirming. */
  requiredPhrase?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Accessible modal confirmation for destructive actions. */
export default function ConfirmDialog({
  title, children, confirmLabel, pendingLabel, pending, error, requiredPhrase, onConfirm, onCancel,
}: Props) {
  const titleId = useId();
  const bodyId = useId();
  const phraseId = useId();
  const [phrase, setPhrase] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (firstField.current ?? cancel.current)?.focus();
    return () => previous?.focus();
  }, []);

  const ready = !requiredPhrase || phrase === requiredPhrase;

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape" && !pending) {
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== "Tab" || !dialog.current) return;
    // Keep keyboard focus inside the modal.
    const focusable = Array.from(dialog.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)"));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="dialog-backdrop" onKeyDown={onKeyDown}>
      <div ref={dialog} className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId}>
        <span className="tile-icon border-destructive/30 bg-destructive/10 text-destructive"><TriangleAlert size={19} aria-hidden="true" /></span>
        <h2 id={titleId} className="mt-4 text-lg font-semibold">{title}</h2>
        <div id={bodyId} className="mt-2 space-y-2 text-sm text-muted-foreground">{children}</div>
        <form className="mt-5 space-y-4" onSubmit={(event) => {
          event.preventDefault();
          if (ready && !pending) onConfirm();
        }}>
          {requiredPhrase && (
            <div>
              <label className="field-label" htmlFor={phraseId}>Type {requiredPhrase} to confirm</label>
              <input ref={firstField} id={phraseId} className="field font-mono" autoComplete="off" spellCheck={false}
                autoCapitalize="characters" value={phrase} disabled={pending} onChange={(event) => setPhrase(event.target.value)} />
            </div>
          )}
          {error && <p role="alert" className="alert">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button ref={cancel} type="button" className="btn-secondary" disabled={pending} onClick={onCancel}>Cancel</button>
            <button type="submit" className="btn-danger" disabled={!ready || pending} aria-busy={pending}>
              {pending && <span className="spinner" aria-hidden="true" />}
              {pending ? pendingLabel : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
