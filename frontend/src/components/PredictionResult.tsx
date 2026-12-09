import type { PredictionResponse } from "../types";

interface PredictionResultProps {
  prediction: PredictionResponse;
}

export default function PredictionResult({
  prediction,
}: PredictionResultProps) {
  const createdAt = new Date(prediction.created_at);

  return (
    <section
      className="glass-strong glow-border
        rounded-panel p-6 sm:p-8 animate-fade-in"
      aria-labelledby="prediction-result-title"
    >
      {/* Header */}

      <div className="flex flex-wrap items-center
        justify-between gap-4"
      >
        <div>
          <h2
            id="prediction-result-title"
            className="text-2xl font-semibold"
          >
            Prediction result
          </h2>

          <p className="mt-1 text-sm
            text-muted-foreground"
          >
            Student performance regression
          </p>
        </div>

        <span className="inline-flex items-center gap-2
          rounded-full border border-success/40
          bg-success/10 px-3 py-1.5
          text-xs font-medium text-success"
        >
          <span aria-hidden="true">✓</span>
          Completed
        </span>
      </div>

      {/* Predicted score */}

      <div className="my-8 border-y
        border-border py-8"
      >
        <p className="text-sm uppercase tracking-widest
          text-muted-foreground"
        >
          Estimated exam score
        </p>

        <p className="glow-text mt-3 text-6xl
          font-bold tracking-tight
          tabular-nums text-primary sm:text-7xl"
        >
          {prediction.predicted_score.toFixed(2)}
        </p>

        <p className="mt-3 text-sm
          text-muted-foreground"
        >
          Estimated score, not an observed exam grade.
        </p>
      </div>

      {/* Model and prediction metadata */}

      <dl className="grid gap-4 sm:grid-cols-2">

        <div className="rounded-xl border border-border
          bg-card p-4"
        >
          <dt className="text-sm text-muted-foreground">
            Model version
          </dt>

          <dd className="mt-2 text-xl font-semibold
            text-primary"
          >
            v{prediction.model_version}
          </dd>
        </div>

        <div className="rounded-xl border border-border
          bg-card p-4"
        >
          <dt className="text-sm text-muted-foreground">
            Inference latency
          </dt>

          <dd className="mt-2 text-xl font-semibold
            tabular-nums"
          >
            {prediction.inference_ms.toFixed(3)}
            <span className="ml-1 text-sm
              text-muted-foreground"
            >
              ms
            </span>
          </dd>
        </div>

        <div className="rounded-xl border border-border
          bg-card p-4"
        >
          <dt className="text-sm text-muted-foreground">
            Prediction ID
          </dt>

          <dd className="mt-2 text-xl font-semibold
            tabular-nums"
          >
            #{prediction.id}
          </dd>
        </div>

        <div className="rounded-xl border border-border
          bg-card p-4"
        >
          <dt className="text-sm text-muted-foreground">
            Persistence
          </dt>

          <dd className="mt-2 font-semibold
            text-success"
          >
            Saved to history
          </dd>
        </div>

        <div className="rounded-xl border border-border
          bg-card p-4 sm:col-span-2"
        >
          <dt className="text-sm text-muted-foreground">
            Registered model
          </dt>

          <dd className="mt-2 break-all
            font-mono text-sm"
          >
            {prediction.model_name}
          </dd>
        </div>

        <div className="rounded-xl border border-border
          bg-card p-4 sm:col-span-2"
        >
          <dt className="text-sm text-muted-foreground">
            Prediction timestamp (local time)
          </dt>

          <dd className="mt-2 text-sm">
            <time dateTime={prediction.created_at}>
              {createdAt.toLocaleString()}
            </time>
          </dd>
        </div>

      </dl>

      {/* Responsible AI notice */}

      <div className="mt-6 rounded-xl
        border border-primary/30
        bg-primary/5 p-4"
      >
        <p className="text-sm font-medium text-primary">
          Educational use
        </p>

        <p className="mt-1 text-xs leading-relaxed
          text-muted-foreground"
        >
          This prediction is a model-generated estimate
          for educational demonstration. It should not
          be used as the sole basis for academic
          decisions.
        </p>
      </div>
    </section>
  );
}