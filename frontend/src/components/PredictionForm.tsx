import { useState } from "react";
import type { FormEvent } from "react";

import { predictStudent } from "../services/api";

import type {
  FeatureMetadata,
  StudentInput,
  PredictionResponse,
} from "../types";

interface PredictionFormProps {
  features: FeatureMetadata[];
  apiKey: string;
}

type FormValues = Partial<
  Record<keyof StudentInput, string>
>;

export default function PredictionForm({
  features,
  apiKey,
}: PredictionFormProps) {
  const [values, setValues] = useState<FormValues>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] =
    useState<PredictionResponse | null>(null);

  const numericalFeatures = features.filter(
    (feature) => feature.type === "integer"
  );

  const categoricalFeatures = features.filter(
    (feature) => feature.type === "categorical"
  );

  function handleChange(
    name: keyof StudentInput,
    value: string
  ) {
    setValues((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function buildPayload(): StudentInput {
    const payload: Record<string, string | number> = {};

    for (const feature of features) {
      const value = values[feature.name]?.trim();

      const label = feature.name.replaceAll("_", " ");

      if (!value) {
        throw new Error(`${label} is required.`);
      }

      if (feature.type === "integer") {
        const number = Number(value);

        if (
          !Number.isSafeInteger(number) ||
          number < feature.min ||
          number > feature.max
        ) {
          throw new Error(
            `${label} must be an integer between ` +
              `${feature.min} and ${feature.max}.`
          );
        }

        payload[feature.name] = number;
      } else {
        if (!feature.options.includes(value)) {
          throw new Error(`Invalid value for ${label}.`);
        }

        payload[feature.name] = value;
      }
    }

    // The feature names follow the backend API contract.
    return payload as unknown as StudentInput;
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const payload = buildPayload();

      const prediction = await predictStudent(
        payload,
        apiKey
      );

      setResult(prediction);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Prediction could not be completed."
      );
    } finally {
      setLoading(false);
    }
  }

  function renderField(feature: FeatureMetadata) {
    const id = `field-${feature.name}`;

    const label = feature.name.replaceAll("_", " ");

    return (
      <div key={feature.name} className="space-y-2">
        <label
          htmlFor={id}
          className="block text-sm font-medium"
        >
          {label}
        </label>

        {feature.type === "integer" ? (
          <input
            id={id}
            name={feature.name}
            type="number"
            min={feature.min}
            max={feature.max}
            step={1}
            required
            className="field"
            value={values[feature.name] ?? ""}
            placeholder={`Enter ${label.toLowerCase()}`}
            onChange={(event) =>
              handleChange(
                feature.name,
                event.target.value
              )
            }
          />
        ) : (
          <select
            id={id}
            name={feature.name}
            required
            className="field"
            value={values[feature.name] ?? ""}
            onChange={(event) =>
              handleChange(
                feature.name,
                event.target.value
              )
            }
          >
            <option value="">Select an option</option>

            {feature.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        )}
      </div>
    );
  }

  function handleReset() {
    setValues({});
    setError("");
    setResult(null);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <form
        onSubmit={handleSubmit}
        aria-busy={loading}
        className="glass rounded-panel p-6 sm:p-8"
      >
        <div className="mb-8">
          <h2 className="text-2xl font-semibold">
            Student profile
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            Complete all {features.length} features to
            generate an exam score prediction.
          </p>
        </div>

        <fieldset disabled={loading} className="space-y-8">
          {/* Numerical features */}

          <section>
            <h3 className="mb-4 text-sm font-semibold
              uppercase tracking-widest text-primary"
            >
              Numerical factors
            </h3>

            <div className="grid gap-5 sm:grid-cols-2
              lg:grid-cols-3"
            >
              {numericalFeatures.map(renderField)}
            </div>
          </section>

          {/* Categorical features */}

          <section className="border-t border-border pt-8">
            <h3 className="mb-4 text-sm font-semibold
              uppercase tracking-widest text-primary"
            >
              Categorical factors
            </h3>

            <div className="grid gap-5 sm:grid-cols-2
              lg:grid-cols-3"
            >
              {categoricalFeatures.map(renderField)}
            </div>
          </section>
        </fieldset>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border
              border-destructive/30 bg-destructive/10
              p-4 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={loading}
            className="btn-primary"
          >
            {loading ? "Predicting..." : "Predict score"}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handleReset}
            className="btn-secondary"
          >
            Reset form
          </button>
        </div>
      </form>

      {/* Temporary prediction result */}

      {result && (
        <section
          aria-live="polite"
          className="glass-strong glow-border
            rounded-panel p-8 animate-fade-in"
        >
          <p className="text-sm uppercase tracking-widest
            text-muted-foreground"
          >
            Predicted exam score
          </p>

          <p className="glow-text mt-3 text-5xl
            font-bold tabular-nums text-primary"
          >
            {result.predicted_score.toFixed(2)}
          </p>

          <p className="mt-4 text-sm text-muted-foreground">
            Model version: {result.model_version}
            {" | "}
            Inference: {result.inference_ms.toFixed(3)} ms
          </p>

          <p className="mt-2 text-xs text-muted-foreground">
            Prediction ID: #{result.id}
          </p>
        </section>
      )}
    </div>
  );
}