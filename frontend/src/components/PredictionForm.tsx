import { useEffect, useRef, useState, type FormEvent } from "react";
import { ClipboardList, RotateCcw, Zap } from "lucide-react";
import PredictionResult from "./PredictionResult";
import { ApiError, errorMessage, predictStudent } from "../services/api";
import type { FeatureMetadata, PredictionResponse, StudentInput } from "../types";

type FieldName = keyof StudentInput;
type FormValues = Partial<Record<FieldName, string>>;
const groups = ["Academic", "Personal", "Family", "School", "Environment", "Other factors"] as const;
type Group = typeof groups[number];

const guidance: Record<FieldName, [Group, string]> = {
  Hours_Studied: ["Academic", "Hours spent studying per week."],
  Attendance: ["Academic", "Percentage of classes attended."],
  Previous_Scores: ["Academic", "Previous exam score as a percentage."],
  Tutoring_Sessions: ["Academic", "Tutoring sessions attended per month."],
  Motivation_Level: ["Academic", "Reported motivation to study."],
  Sleep_Hours: ["Personal", "Average hours of sleep per night."],
  Physical_Activity: ["Personal", "Hours of physical activity per week."],
  Learning_Disabilities: ["Personal", "Reported learning disability status."],
  Gender: ["Personal", "Gender category recorded for the profile."],
  Parental_Involvement: ["Family", "Level of involvement in the student's education."],
  Family_Income: ["Family", "Reported household income category."],
  Parental_Education_Level: ["Family", "Highest reported parental education level."],
  School_Type: ["School", "Type of school attended."],
  Teacher_Quality: ["School", "Reported quality of teaching."],
  Extracurricular_Activities: ["School", "Participation in extracurricular activities."],
  Peer_Influence: ["Environment", "Reported influence of peers on learning."],
  Internet_Access: ["Environment", "Availability of internet access."],
  Access_to_Resources: ["Environment", "Availability of learning resources."],
  Distance_from_Home: ["Environment", "Distance between home and school."],
};

function validate(feature: FeatureMetadata, value = "") {
  if (!value.trim()) return "This field is required.";
  if (feature.type === "categorical") {
    return feature.options.includes(value) ? "" : "Select an available option.";
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number)) return "Enter a whole number.";
  if (number < feature.min || number > feature.max) {
    return `Enter a value from ${feature.min.toLocaleString()} to ${feature.max.toLocaleString()}.`;
  }
  return "";
}

interface Props {
  features: FeatureMetadata[];
  apiKey: string;
  onSaved: (prediction: PredictionResponse) => void;
  /** Identifiers known to have been removed from history. */
  isDeleted?: (id: number) => boolean;
}

export default function PredictionForm({ features, apiKey, onSaved, isDeleted }: Props) {
  const [values, setValues] = useState<FormValues>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const resultContainer = useRef<HTMLDivElement>(null);

  useEffect(() => () => inFlight.current?.abort(), []);

  useEffect(() => {
    const container = resultContainer.current;
    if (result && container && !container.closest("[hidden]")) container.focus();
  }, [result]);

  const complete = features.filter((feature) => !validate(feature, values[feature.name])).length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    setSubmitted(true);
    setError("");
    const invalid = features.find((feature) => validate(feature, values[feature.name]));
    if (invalid) {
      const field = form.current?.elements.namedItem(invalid.name);
      if (field instanceof HTMLElement) field.focus();
      return;
    }

    // The API enumerates the complete StudentInput contract. Each entry is validated above.
    const payload: Partial<Record<FieldName, StudentInput[FieldName]>> = Object.fromEntries(features.map((feature) => {
      const value = values[feature.name] ?? "";
      return [feature.name, feature.type === "integer" ? Number(value) : value];
    }));

    const controller = new AbortController();
    inFlight.current = controller;
    setLoading(true);
    setResult(null);
    try {
      const response = await predictStudent(payload as StudentInput, apiKey, controller.signal);
      if (!controller.signal.aborted) {
        setResult(response);
        onSaved(response);
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        const message = errorMessage(failure);
        setError(failure instanceof ApiError && failure.status === 0
          ? `${message} Check prediction history before submitting again.`
          : message);
      }
    } finally {
      inFlight.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function reset() {
    setValues({});
    setTouched({});
    setSubmitted(false);
    setResult(null);
    setError("");
    form.current?.querySelector<HTMLElement>("input, select")?.focus();
  }

  return (
    <>
      <header className="page-header">
        <div><p className="eyebrow">Inference</p><h1>New prediction</h1>
          <p>Complete the student profile to generate and save an estimated exam score.</p></div>
      </header>
      <div className="prediction-layout">
        <form ref={form} noValidate onSubmit={submit} aria-busy={loading} className="panel min-w-0">
          {groups.map((group) => {
            const fields = features.filter((feature) => (guidance[feature.name]?.[0] ?? "Other factors") === group);
            if (!fields.length) return null;
            return (
              <div className="form-section" key={group}>
                <fieldset disabled={loading} className="min-w-0">
                  <legend className="mb-4 text-base font-semibold">{group}</legend>
                  <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                    {fields.map((feature) => {
                      const { name } = feature;
                      const id = `field-${name}`;
                      const value = values[name] ?? "";
                      const issue = submitted || touched[name] ? validate(feature, value) : "";
                      const props = {
                        id, name, required: true, value, className: "field",
                        "aria-invalid": issue ? true : undefined,
                        "aria-describedby": `${id}-help${issue ? ` ${id}-error` : ""}`,
                        onBlur: () => setTouched((previous) => ({ ...previous, [name]: true })),
                        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                          const next = event.target.value;
                          setValues((previous) => ({ ...previous, [name]: next }));
                        },
                      };
                      return (
                        <div className="min-w-0" key={name}>
                          <label className="field-label" htmlFor={id}>{name.replaceAll("_", " ")}</label>
                          {feature.type === "integer"
                            ? <input {...props} type="number" inputMode="numeric" min={feature.min} max={feature.max} step={1} placeholder="Enter a whole number" />
                            : <select {...props}><option value="">Select an option</option>
                              {feature.options.map((option) => <option key={option} value={option}>{option}</option>)}
                            </select>}
                          <p id={`${id}-help`} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                            {guidance[name]?.[1]}
                            {feature.type === "integer" && feature.max < Number.MAX_SAFE_INTEGER ? ` Range ${feature.min}–${feature.max}.` : ""}
                          </p>
                          {issue && <p id={`${id}-error`} className="mt-1 text-xs text-destructive">{issue}</p>}
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            );
          })}
          <div className="form-section space-y-3">
            {error && <p role="alert" className="alert">{error}</p>}
            {submitted && complete < features.length && <p role="alert" className="alert">Review the required fields and values marked above.</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? <span className="spinner" aria-hidden="true" /> : <Zap size={16} aria-hidden="true" />}
                {loading ? "Generating prediction…" : "Generate prediction"}
              </button>
              <button type="button" className="btn-secondary" disabled={loading} onClick={reset}><RotateCcw size={15} aria-hidden="true" />Reset form</button>
            </div>
          </div>
        </form>
        <aside className="space-y-4 min-w-0 prediction-summary">
          <section className="panel panel-pad">
            <span className="tile-icon"><ClipboardList size={19} aria-hidden="true" /></span>
            <h2 className="mt-4 font-semibold">Profile completion</h2>
            <label htmlFor="profile-completion" className="my-2 block text-sm text-muted-foreground">{complete} of {features.length} fields complete</label>
            <progress id="profile-completion" value={complete} max={features.length || 1} />
          </section>
          {loading && <p className="panel panel-pad text-sm text-muted-foreground" role="status">Running inference and saving your prediction…</p>}
          {result && <div ref={resultContainer} tabIndex={-1} aria-labelledby="prediction-result-title">
            <PredictionResult prediction={result} deleted={isDeleted?.(result.id) ?? false} />
          </div>}
        </aside>
      </div>
    </>
  );
}
