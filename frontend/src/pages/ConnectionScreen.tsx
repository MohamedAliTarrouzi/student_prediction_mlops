import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Blocks, Database, Eye, EyeOff, GraduationCap, KeyRound, Radio, ShieldCheck } from "lucide-react";
import { apiBaseUrl, errorMessage, getFeatures, getHealth, getModelInfo } from "../services/api";
import type { Connection } from "../types";

export default function ConnectionScreen({ onConnect }: { onConnect: (connection: Connection) => void }) {
  const [key, setKey] = useState("");
  const [visible, setVisible] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = "Connect to API | ScholarOps";
    input.current?.focus();
    return () => pending.current?.abort();
  }, []);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const apiKey = key.trim();
    if (!apiKey || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setError("");
    setStage("Checking model readiness…");
    try {
      await getHealth(controller.signal);
      if (controller.signal.aborted) return;
      setStage("Verifying API key…");
      const model = await getModelInfo(apiKey, controller.signal);
      const metadata = await getFeatures(apiKey, controller.signal);
      if (!controller.signal.aborted) onConnect({ apiKey, model, metadata });
    } catch (failure) {
      if (!controller.signal.aborted) {
        controller.abort();
        setError(errorMessage(failure));
      }
    } finally {
      pending.current = null;
      setStage("");
    }
  }

  return (
    <main className="connect">
      <div className="connect-story">
        <div className="brand">
          <span className="brand-icon"><GraduationCap size={24} aria-hidden="true" /></span>
          <div><span className="block font-bold tracking-tight">ScholarOps</span><span className="block text-xs text-muted-foreground">Student Performance MLOps</span></div>
        </div>
        <div className="connect-story-body">
          <p className="eyebrow text-primary">Student performance workspace</p>
          <h1>Student exam score prediction</h1>
          <p className="mt-4 max-w-md text-muted-foreground">Generate score estimates with the registered regression model and review saved predictions and inference timings.</p>
          <ol className="pipeline-preview" aria-label="Prediction service architecture">
            <li><Blocks size={18} aria-hidden="true" /><span><strong>MLflow Model Registry</strong><small>Approved model version</small></span></li>
            <li><Radio size={18} aria-hidden="true" /><span><strong>FastAPI inference</strong><small>Validated student profiles</small></span></li>
            <li><Database size={18} aria-hidden="true" /><span><strong>SQLite prediction history</strong><small>Saved scores and timings</small></span></li>
          </ol>
        </div>
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck size={15} aria-hidden="true" /> Academic demonstration workspace</p>
      </div>
      <div className="connect-entry">
        <section className="panel connection-card" aria-labelledby="connect-title">
          <span className="tile-icon"><KeyRound size={22} aria-hidden="true" /></span>
          <h2 id="connect-title" className="mt-5 text-2xl font-semibold tracking-tight">Connect to the API</h2>
          <p className="mt-2 text-sm text-muted-foreground">Enter the API key configured on your local FastAPI service.</p>
          <form className="mt-6 space-y-4" onSubmit={connect}>
            <div>
              <label className="field-label" htmlFor="api-key">API key</label>
              <div className="relative">
                <input ref={input} id="api-key" className="field pr-12" type={visible ? "text" : "password"}
                  autoComplete="off" spellCheck={false} autoCapitalize="none" required placeholder="Enter your API key"
                  value={key} readOnly={Boolean(stage)} onChange={(event) => { setKey(event.target.value); setError(""); }}
                  aria-describedby="api-key-note" />
                <button type="button" className="icon-button absolute inset-y-0 right-0" aria-label={visible ? "Hide API key" : "Show API key"}
                  onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {error && <p className="alert" role="alert">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={!key.trim() || Boolean(stage)}>
              {stage || "Connect workspace"}{stage ? <span className="spinner" aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
            </button>
            <p className="sr-only" role="status">{stage}</p>
          </form>
          <p id="api-key-note" className="mt-4 text-xs leading-relaxed text-muted-foreground">Your key is kept in memory for this browser session.</p>
          <div className="mt-5 border-t border-line pt-4">
            <p className="eyebrow">API endpoint</p>
            <p className="mt-1 font-mono text-xs break-all text-muted-foreground">{apiBaseUrl}</p>
          </div>
        </section>
      </div>
    </main>
  );
}
