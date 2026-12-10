import { useRef, useState, type ComponentRef } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ApiError, errorMessage } from "../api";
import { Button, Card, DetailRow, Notice, SectionTitle, StatusPill, styles } from "../components/ui";
import { colors, formatDate, formatScore, humanize } from "../theme";
import type { PredictionResponse } from "../types";
import { buildPayload, validate, type Values } from "../form";
import type { Session } from "../session";

interface Props {
  session: Session;
  isDeleted: (id: number) => boolean;
  onSaved: (prediction: PredictionResponse) => void;
}

export default function PredictScreen({ session, isDeleted, onSaved }: Props) {
  const { features } = session.metadata;
  const [values, setValues] = useState<Values>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const inFlight = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const complete = features.filter((feature) => !validate(feature, values[feature.name])).length;

  async function submit() {
    if (inFlight.current) return;
    setSubmitted(true);
    setError("");
    if (complete < features.length) {
      setError("Review the required fields and values marked below.");
      return;
    }
    inFlight.current = true;
    setLoading(true);
    setResult(null);
    try {
      const saved = await session.client.predict(buildPayload(features, values));
      setResult(saved);
      onSaved(saved);
      scroll.current?.scrollTo({ y: 0, animated: true });
    } catch (failure) {
      const message = errorMessage(failure);
      setError(failure instanceof ApiError && failure.status === 0
        ? `${message} Check prediction history before submitting again.` : message);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  function reset() {
    setValues({});
    setSubmitted(false);
    setResult(null);
    setError("");
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <SectionTitle eyebrow="Inference" title="New prediction"
          subtitle={`Complete all ${features.length} fields from /v1/features. ${complete} of ${features.length} complete.`} />
        {result && <ResultCard prediction={result} deleted={isDeleted(result.id)} />}
        <Card style={{ gap: 18 }}>
          {features.map((feature) => {
            const value = values[feature.name] ?? "";
            const issue = submitted ? validate(feature, value) : "";
            const set = (next: string) => setValues((previous) => ({ ...previous, [feature.name]: next }));
            return (
              <View key={feature.name}>
                <Text style={styles.label}>{humanize(feature.name)}</Text>
                {feature.type === "integer" ? (
                  <>
                    <TextInput value={value} onChangeText={(text) => set(text.replace(/[^0-9]/g, ""))} keyboardType="number-pad"
                      editable={!loading} style={[styles.input, issue ? { borderColor: colors.destructive } : null]}
                      accessibilityLabel={humanize(feature.name)} placeholder="Whole number" placeholderTextColor={colors.border} />
                    <Text style={[styles.small, { marginTop: 4 }]}>
                      {feature.max < Number.MAX_SAFE_INTEGER ? `Range ${feature.min}–${feature.max}` : `Minimum ${feature.min}`}
                    </Text>
                  </>
                ) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup"
                    accessibilityLabel={humanize(feature.name)}>
                    {feature.options.map((option) => {
                      const selected = value === option;
                      return (
                        <Pressable key={option} onPress={() => set(option)} disabled={loading} accessibilityRole="radio"
                          accessibilityState={{ selected, disabled: loading }}
                          style={{
                            minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderRadius: 999, borderWidth: 1,
                            borderColor: selected ? colors.primary : colors.border,
                            backgroundColor: selected ? "rgba(86,180,233,0.16)" : colors.background,
                          }}>
                          <Text style={{ color: selected ? colors.primary : colors.foreground, fontWeight: selected ? "700" : "400" }}>{option}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
                {issue ? <Text style={{ color: colors.destructive, fontSize: 12, marginTop: 4 }}>{issue}</Text> : null}
              </View>
            );
          })}
        </Card>
        {error ? <Notice tone="error" text={error} /> : null}
        <Button label={loading ? "Generating prediction…" : "Generate prediction"} icon="zap" loading={loading} onPress={submit} />
        <Button label="Reset form" icon="rotate-ccw" variant="secondary" disabled={loading} onPress={reset} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ResultCard({ prediction, deleted }: { prediction: PredictionResponse; deleted: boolean }) {
  return (
    <Card style={{ borderColor: colors.primary, gap: 6 }}>
      <StatusPill ok={!deleted} label={deleted ? "Deleted from history" : "Saved to history"} />
      <Text style={styles.h2} accessibilityRole="header">Prediction result</Text>
      <Text style={styles.small}>Estimated exam score</Text>
      <Text style={{ color: colors.primary, fontSize: 40, fontWeight: "700" }}>{formatScore(prediction.predicted_score)}</Text>
      <DetailRow label="Prediction ID" value={`#${prediction.id}`} />
      <DetailRow label="Model" value={`${prediction.model_name} v${prediction.model_version}`} />
      <DetailRow label="Inference latency" value={`${prediction.inference_ms.toFixed(3)} ms`} />
      <DetailRow label="Timestamp" value={formatDate(prediction.created_at)} />
      <Text style={styles.small}>Educational estimate only. Academic decisions require additional evidence and human judgment.</Text>
    </Card>
  );
}
