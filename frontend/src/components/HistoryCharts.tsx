import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { PredictionResponse } from "../types";
import { formatScore } from "../utils";

const chartColors = {
  score: "var(--color-oi-sky)",
  latency: "var(--color-tol-muted-7)",
  distribution: "var(--color-tol-muted-3)",
  grid: "var(--color-line)",
  text: "var(--color-muted-foreground)",
};
const tooltipStyle = {
  background: "var(--color-surface)", borderColor: "var(--color-border)", color: "var(--color-foreground)",
};
const axisTick = { fill: chartColors.text, fontSize: 11 };
const initialDimension = { width: 360, height: 220 };
const compactNumber = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const plainNumber = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

function axisNumber(value: number) {
  if (Math.abs(value) >= 1e15) return value.toExponential(1);
  return (Math.abs(value) >= 1_000 ? compactNumber : plainNumber).format(value);
}

interface TrendProps {
  records: PredictionResponse[];
  kind: "score" | "latency";
}

function TrendChart({ records, kind }: TrendProps) {
  const score = kind === "score";
  const label = score ? "Predicted score" : "Inference time (ms)";
  const id = `${kind}-chart`;
  const data = [...records].reverse().map((record) => ({
    id: record.id,
    value: score ? record.predicted_score : record.inference_ms,
  }));
  return (
    <figure aria-labelledby={id} className="panel panel-pad min-w-0">
      <figcaption id={id}><h2 className="text-base font-semibold">{score ? "Predicted scores" : "Inference latency"}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{score ? "Exam score" : "Milliseconds"} by prediction ID · {records.length} retrieved</p></figcaption>
      <div className="chart-plot" aria-hidden="true">
        <ResponsiveContainer width="100%" height={220} minWidth={0} initialDimension={initialDimension}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 3, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="4 5" />
            <XAxis dataKey="id" tick={axisTick} minTickGap={18} axisLine={false} tickLine={false} tickFormatter={(id) => `#${id}`} />
            <YAxis width={51} tick={axisTick} axisLine={false} tickLine={false} tickFormatter={axisNumber}
              domain={score ? ["auto", "auto"] : [0, "auto"]} />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: chartColors.text }}
              labelFormatter={(value) => `Prediction #${value}`}
              formatter={(value) => [score ? formatScore(Number(value)) : Number(value).toFixed(3), label]} />
            <Line dataKey="value" type="linear" stroke={chartColors[kind]} strokeWidth={2}
              dot={{ r: 3, fill: chartColors[kind], strokeWidth: 0 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground">Oldest to newest across retrieved predictions. See the records below for exact values.</p>
    </figure>
  );
}

function distribution(records: PredictionResponse[]) {
  const scores = records.map((record) => record.predicted_score);
  const minimum = Math.floor(Math.min(...scores));
  const maximum = Math.max(...scores);
  const width = Math.max(1, Math.ceil((maximum - minimum) / 5));
  const count = Math.max(1, Math.min(5, Math.floor((maximum - minimum) / width) + 1));
  const bins = Array.from({ length: count }, (_, index) => {
    const lower = minimum + index * width;
    const upper = minimum + (index + 1) * width;
    return {
      range: `${lower}–${upper}`,
      axisRange: `${axisNumber(lower)}–${axisNumber(upper)}`,
      accessibleRange: `${plainNumber.format(lower)} to ${plainNumber.format(upper)}${index === count - 1 ? " inclusive" : " exclusive"}`,
      count: 0,
    };
  });
  scores.forEach((value) => {
    const index = Math.min(count - 1, Math.floor((value - minimum) / width));
    bins[index].count++;
  });
  return bins;
}

function DistributionChart({ records }: { records: PredictionResponse[] }) {
  const bins = distribution(records);
  return (
    <figure aria-labelledby="distribution-title" className="panel panel-pad min-w-0">
      <figcaption id="distribution-title"><h2 className="text-base font-semibold">Score distribution</h2>
        <p className="mt-1 text-xs text-muted-foreground">Prediction count by score range · {records.length} retrieved</p></figcaption>
      <div className="chart-plot" aria-hidden="true">
        <ResponsiveContainer width="100%" height={220} minWidth={0} initialDimension={initialDimension}>
          <BarChart data={bins} margin={{ top: 8, right: 12, bottom: 3, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="4 5" />
            <XAxis dataKey="range" tick={axisTick} axisLine={false} tickLine={false} minTickGap={8}
              tickFormatter={(value) => bins.find((bin) => bin.range === value)?.axisRange ?? value} />
            <YAxis width={32} tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} domain={[0, "auto"]} />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: chartColors.text }} cursor={{ fill: chartColors.grid }}
              labelFormatter={(value) => bins.find((bin) => bin.range === value)?.accessibleRange ?? value}
              formatter={(value) => [value, "Predictions"]} />
            <Bar dataKey="count" fill={chartColors.distribution} maxBarSize={44} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">View range counts</summary>
        <ul className="mt-2 space-y-1">
          {bins.map((bin) => <li key={bin.range}>{bin.accessibleRange} · {bin.count} {bin.count === 1 ? "prediction" : "predictions"}</li>)}
        </ul>
      </details>
    </figure>
  );
}

export default function HistoryCharts({ records }: { records: PredictionResponse[] }) {
  return (
    <div className="charts-grid mt-4">
      <TrendChart records={records} kind="score" />
      <TrendChart records={records} kind="latency" />
      <DistributionChart records={records} />
    </div>
  );
}
