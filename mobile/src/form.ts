import type { FeatureMetadata, StudentInput } from "./types";

export type Values = Partial<Record<keyof StudentInput, string>>;

export function validate(feature: FeatureMetadata, value = "") {
  if (!value.trim()) return "This field is required.";
  if (feature.type === "categorical") return feature.options.includes(value) ? "" : "Select an available option.";
  if (!/^\d+$/.test(value.trim())) return "Enter a whole number.";
  const number = Number(value);
  if (!Number.isSafeInteger(number)) return "Enter a whole number.";
  if (number < feature.min || number > feature.max) return `Enter a value from ${feature.min} to ${feature.max}.`;
  return "";
}

/** Builds the API payload: integers for numerical fields, strings for categories. */
export function buildPayload(features: FeatureMetadata[], values: Values) {
  return Object.fromEntries(features.map((feature) => {
    const value = values[feature.name] ?? "";
    return [feature.name, feature.type === "integer" ? Number.parseInt(value, 10) : value];
  })) as unknown as StudentInput;
}
