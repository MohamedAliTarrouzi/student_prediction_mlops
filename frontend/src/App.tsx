import { useState } from "react";
import type { FormEvent } from "react";

import PredictionForm from "./components/PredictionForm";

import {
  getHealth,
  getFeatures,
} from "./services/api";

import type { FeaturesResponse } from "./types";

interface Connection {
  apiKey: string;
  metadata: FeaturesResponse;
}

export default function App() {
  const [apiKey, setApiKey] = useState("");

  const [connection, setConnection] =
    useState<Connection | null>(null);

  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");

  async function handleConnect(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const key = apiKey.trim();

    if (!key || connecting) return;

    setConnecting(true);
    setError("");

    try {
      const health = await getHealth();

      if (!health.model_ready) {
        throw new Error("The model is not ready.");
      }

      const metadata = await getFeatures(key);

      setConnection({
        apiKey: key,
        metadata,
      });

      setApiKey("");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to connect to the API."
      );
    } finally {
      setConnecting(false);
    }
  }

  function handleDisconnect() {
    setConnection(null);
    setApiKey("");
    setError("");
  }

  return (
    <div className="min-h-screen">
      {/* Header */}

      <header className="glass-strong sticky top-0 z-20">
        <div className="mx-auto flex max-w-7xl flex-wrap
          items-center justify-between gap-4 px-6 py-4"
        >
          <div>
            <p className="font-semibold tracking-tight
              text-primary"
            >
              Student Performance
            </p>

            <p className="text-xs text-muted-foreground">
              MLOps Platform
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center
              gap-2 rounded-full border border-border
              px-3 py-1.5 text-xs"
            >
              <span
                className={`size-2 rounded-full ${
                  connection
                    ? "bg-aurora"
                    : "bg-muted-foreground"
                }`}
              />

              {connection
                ? "Connected"
                : "Not connected"}
            </span>

            {connection && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="text-sm text-muted-foreground
                  hover:text-foreground"
              >
                Disconnect
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main content */}

      <main className="mx-auto max-w-7xl px-6 py-12">
        <section className="mb-10 animate-fade-in">
          <p className="mb-3 text-xs font-semibold
            uppercase tracking-[0.25em] text-primary"
          >
            Machine Learning Operations
          </p>

          <h1 className="text-4xl font-bold
            tracking-tight sm:text-5xl"
          >
            Student Performance
            <span className="glow-text block text-primary">
              Prediction
            </span>
          </h1>

          <p className="mt-4 max-w-2xl leading-relaxed
            text-muted-foreground"
          >
            Predict student exam scores using a
            versioned machine learning model served
            through a secure REST API.
          </p>
        </section>

        {!connection ? (
          /* API connection */

          <section className="glass glow-border
            max-w-lg rounded-panel p-6 sm:p-8"
          >
            <h2 className="text-xl font-semibold">
              Connect to the prediction API
            </h2>

            <p className="mt-2 text-sm
              text-muted-foreground"
            >
              Enter your local API key to access
              the prediction service.
            </p>

            <form
              onSubmit={handleConnect}
              className="mt-6 space-y-4"
            >
              <div className="space-y-2">
                <label
                  htmlFor="api-key"
                  className="block text-sm font-medium"
                >
                  API key
                </label>

                <input
                  id="api-key"
                  type="password"
                  autoComplete="off"
                  required
                  disabled={connecting}
                  className="field"
                  placeholder="Enter your API key"
                  value={apiKey}
                  onChange={(event) =>
                    setApiKey(event.target.value)
                  }
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={connecting || !apiKey.trim()}
                className="btn-primary w-full"
              >
                {connecting
                  ? "Connecting..."
                  : "Connect"}
              </button>
            </form>

            <p className="mt-4 text-xs
              text-muted-foreground"
            >
              The API key is kept in application memory,
              not in local storage or the source code.
            </p>
          </section>
        ) : (
          /* Connected application */

          <div className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="glass rounded-panel p-5">
                <p className="text-sm text-muted-foreground">
                  API connection
                </p>

                <p className="mt-2 text-xl font-semibold
                  text-success"
                >
                  Established
                </p>
              </div>

              <div className="glass rounded-panel p-5">
                <p className="text-sm text-muted-foreground">
                  Model version
                </p>

                <p className="mt-2 text-xl font-semibold
                  text-primary"
                >
                  v{connection.metadata.model_version}
                </p>
              </div>

              <div className="glass rounded-panel p-5">
                <p className="text-sm text-muted-foreground">
                  Input features
                </p>

                <p className="mt-2 text-xl font-semibold
                  text-primary"
                >
                  {connection.metadata.features.length}
                </p>
              </div>
            </section>

            <PredictionForm
              apiKey={connection.apiKey}
              features={connection.metadata.features}
            />
          </div>
        )}
      </main>

      {/* Footer */}

      <footer className="border-t border-border
        px-6 py-6 text-center text-xs
        text-muted-foreground"
      >
        Student Performance Prediction — MLOps Project.
        Educational demonstration only.
      </footer>
    </div>
  );
}