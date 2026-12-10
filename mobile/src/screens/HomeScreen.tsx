import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { errorMessage } from "../api";
import { Button, Card, DetailRow, Notice, SectionTitle, StatusPill, styles } from "../components/ui";
import { colors, formatScore, humanize } from "../theme";
import type { PredictionResponse } from "../types";
import type { Session } from "../session";

const recentLimit = 20;

export default function HomeScreen({ session, onNavigate }: { session: Session; onNavigate: (tab: "predict" | "history") => void }) {
  const [records, setRecords] = useState<PredictionResponse[] | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; message: string; checked: Date } | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      await session.client.health();
      setHealth({ ok: true, message: "Model ready", checked: new Date() });
    } catch (failure) {
      setHealth({ ok: false, message: errorMessage(failure), checked: new Date() });
    }
    try {
      setRecords(await session.client.history(recentLimit, 0));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => { void load(); }, [load]);

  const scores = records?.map((record) => record.predicted_score) ?? [];
  const count = scores.length;

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.primary} />}>
      <SectionTitle eyebrow="Workspace" title="Overview" subtitle="Model readiness and recent inference activity." />
      <Card style={{ gap: 8 }}>
        <StatusPill ok={health?.ok ?? true} label={health ? (health.ok ? "Model ready" : "Check failed") : "Checking…"} />
        <Text style={styles.h2}>Prediction service</Text>
        {health && !health.ok ? <Notice tone="warning" text={health.message} /> : null}
        <Text style={styles.small}>{health ? `Last checked ${health.checked.toLocaleTimeString()}` : "Checking API readiness…"} · {session.baseUrl}</Text>
      </Card>
      <Card>
        <Text style={styles.h2}>Registered model</Text>
        <Text style={{ color: colors.primary, fontFamily: "monospace", marginTop: 4 }}>{session.model.model_name}</Text>
        <DetailRow label="Version · alias" value={`v${session.model.model_version} · ${session.model.model_alias}`} />
        <DetailRow label="Algorithm" value={`${humanize(session.model.algorithm)} · ${session.model.feature_count} features`} />
      </Card>
      <Card style={{ gap: 10 }}>
        <Text style={styles.h2}>Recent activity</Text>
        {error ? <Notice tone="error" text={error} /> : null}
        {records === null && !error ? <Text style={styles.muted}>Loading prediction history…</Text> : null}
        {records && count === 0 ? <Text style={styles.muted}>No predictions yet. Create one to see statistics here.</Text> : null}
        {count > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <Metric label="Records retrieved" value={String(count)} />
            <Metric label="Average score" value={formatScore(scores.reduce((a, b) => a + b, 0) / count)} />
            <Metric label="Min / max" value={`${formatScore(Math.min(...scores))} / ${formatScore(Math.max(...scores))}`} />
            <Metric label="Mean inference" value={`${(records!.reduce((a, r) => a + r.inference_ms, 0) / count).toFixed(3)} ms`} />
          </View>
        )}
        <Text style={styles.small}>Based on the {recentLimit} most recent saved predictions. Pull down to refresh.</Text>
      </Card>
      <View style={{ gap: 10 }}>
        <Button label="New prediction" icon="zap" onPress={() => onNavigate("predict")} />
        <Button label="View history" icon="clock" variant="secondary" onPress={() => onNavigate("history")} />
      </View>
    </ScrollView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexBasis: "47%", flexGrow: 1, backgroundColor: colors.background, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.line }}>
      <Text style={styles.small}>{label}</Text>
      <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: "700", marginTop: 2 }}>{value}</Text>
    </View>
  );
}
