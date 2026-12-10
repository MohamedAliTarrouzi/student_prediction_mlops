import { ArrowDown, Boxes, Database, GitBranch, HardDrive, Monitor, Radio } from "lucide-react";
import type { ModelInfo } from "../types";
import { humanizeAlgorithm } from "../utils";

const pipeline = [
  { title: "Versioned data", detail: "The student dataset is versioned with Git and DVC.", icon: HardDrive },
  { title: "DVC pipeline", detail: "Reproducible stages prepare data, train a candidate and evaluate it.", icon: GitBranch },
  { title: "MLflow Model Registry", detail: "The API resolves the configured alias to a registered model version.", icon: Boxes },
  { title: "FastAPI inference", detail: "The service validates incoming profiles and runs the loaded regression model.", icon: Radio },
  { title: "React web client", detail: "The workspace submits profiles and displays API responses.", icon: Monitor },
  { title: "SQLite prediction history", detail: "FastAPI saves prediction scores and metadata and serves them to the client.", icon: Database },
];

export default function ModelDetails({ model }: { model: ModelInfo }) {
  return (
    <>
      <header className="page-header"><div><p className="eyebrow">Registry</p><h1>Model details</h1>
        <p>The registered model serving this API session.</p></div></header>
      <div className="model-layout">
        <section className="panel panel-pad" aria-labelledby="registry-title">
          <span className="tile-icon"><Boxes size={20} aria-hidden="true" /></span>
          <h2 id="registry-title" className="mt-4 text-lg font-semibold">Registry metadata</h2>
          <p className="mt-2 font-mono text-sm wrap-anywhere text-primary">{model.model_name}</p>
          <dl className="detail-list mt-5">
            <div><dt>Model version</dt><dd>v{model.model_version}</dd></div>
            <div><dt>Registry alias</dt><dd>{model.model_alias}</dd></div>
            <div><dt>Algorithm</dt><dd>{humanizeAlgorithm(model.algorithm)}</dd></div>
            <div><dt>Task</dt><dd>Exam-score regression</dd></div>
            <div><dt>Total input features</dt><dd>{model.feature_count}</dd></div>
            <div><dt>Numerical features</dt><dd>{model.numerical_features}</dd></div>
            <div><dt>Categorical features</dt><dd>{model.categorical_features}</dd></div>
          </dl>
        </section>
        <section className="panel panel-pad" aria-labelledby="architecture-title">
          <h2 id="architecture-title" className="text-lg font-semibold">MLOps architecture</h2>
          <ol className="architecture">
            {pipeline.map((step, index) => (
              <li key={step.title}>
                <span className="tile-icon"><step.icon size={17} aria-hidden="true" /></span>
                <div><h3 className="text-sm font-semibold">{step.title}</h3><p className="mt-0.5 text-sm text-muted-foreground">{step.detail}</p></div>
                {index < pipeline.length - 1 && <ArrowDown className="architecture-arrow" size={14} aria-hidden="true" />}
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t border-line pt-4 text-sm text-muted-foreground">A React Native (Expo) mobile client in mobile/ uses the same REST API. Explainability and fairness evidence is on the Responsible AI page.</p>
        </section>
      </div>
    </>
  );
}
