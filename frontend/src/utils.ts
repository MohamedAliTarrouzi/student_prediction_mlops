const timestamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});
const scores = new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatDate(value: string) {
  return timestamp.format(new Date(value));
}

export function humanizeAlgorithm(value: string) {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

export function formatScore(value: number) {
  return scores.format(value);
}
