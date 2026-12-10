// ScholarOps palette, mirrored from frontend/src/index.css (Okabe–Ito accents).
export const colors = {
  background: "#10151c",
  foreground: "#edf2f7",
  card: "#171f29",
  sidebar: "#121923",
  surface: "#202a36",
  primary: "#56b4e9",
  primaryForeground: "#10151c",
  muted: "#a9b6c5",
  line: "#303d4d",
  border: "#627286",
  success: "#71c9b6",
  warning: "#f1b94e",
  destructive: "#ff91a1",
};

export const radius = { panel: 14, control: 10 };

export function formatScore(value: number) {
  return value.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function humanize(value: string) {
  return value.replaceAll("_", " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}
