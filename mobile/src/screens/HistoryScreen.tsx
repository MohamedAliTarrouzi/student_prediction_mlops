import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ApiError, errorMessage } from "../api";
import { Button, Card, ConfirmModal, Notice, SectionTitle, styles } from "../components/ui";
import { colors, formatDate, formatScore } from "../theme";
import type { PredictionResponse } from "../types";
import type { Session } from "../session";

const pageSize = 20;

type Pending = { kind: "one"; record: PredictionResponse } | { kind: "all" };

interface Props {
  session: Session;
  onDeleted: (removed: number | "all") => void;
}

export default function HistoryScreen({ session, onDeleted }: Props) {
  const [records, setRecords] = useState<PredictionResponse[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "warning"; text: string } | null>(null);
  const inFlight = useRef(false);

  // Reload the first `count` records from SQLite (never edits local state only).
  const reload = useCallback(async (count = pageSize) => {
    setState((previous) => (previous === "ready" ? previous : "loading"));
    try {
      const limit = Math.min(Math.max(count, pageSize), 100);
      const page = await session.client.history(limit + 1, 0);
      setRecords(page.slice(0, limit));
      setHasMore(page.length > limit);
      setState("ready");
      setLoadError("");
    } catch (failure) {
      setLoadError(errorMessage(failure));
      setState("error");
    }
  }, [session]);

  useEffect(() => { void reload(); }, [reload]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const page = await session.client.history(pageSize + 1, records.length);
      setRecords((previous) => [...previous, ...page.slice(0, pageSize)]);
      setHasMore(page.length > pageSize);
    } catch (failure) {
      setNotice({ tone: "warning", text: errorMessage(failure) });
    } finally {
      setLoadingMore(false);
    }
  }

  async function confirm() {
    if (!pending || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setDialogError("");
    try {
      if (pending.kind === "one") {
        const { id } = pending.record;
        try {
          await session.client.deletePrediction(id);
          setNotice({ tone: "success", text: `Prediction #${id} was deleted from SQLite history.` });
        } catch (failure) {
          if (!(failure instanceof ApiError && failure.status === 404)) throw failure;
          setNotice({ tone: "warning", text: `Prediction #${id} had already been deleted. The list has been refreshed.` });
        }
        onDeleted(id);
        setPending(null);
        await reload(records.length);
      } else {
        const { deleted_count: count } = await session.client.clearHistory();
        setNotice({ tone: "success", text: `Prediction history cleared. ${count} ${count === 1 ? "record was" : "records were"} deleted.` });
        onDeleted("all");
        setPending(null);
        await reload();
      }
    } catch (failure) {
      setDialogError(errorMessage(failure));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const header = (
    <View style={{ gap: 12, marginBottom: 12 }}>
      <SectionTitle eyebrow="Activity" title="Prediction history" subtitle="Saved predictions from SQLite, newest first." />
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
        <Button label="Refresh" icon="refresh-cw" variant="secondary" disabled={busy} onPress={() => { setNotice(null); void reload(records.length); }} />
        <Button label="Clear history" icon="trash-2" variant="danger" disabled={busy || state !== "ready" || records.length === 0}
          onPress={() => { setDialogError(""); setNotice(null); setPending({ kind: "all" }); }} />
      </View>
      {notice ? <Notice tone={notice.tone} text={notice.text} /> : null}
      {state === "loading" ? <Text style={styles.muted}>Loading prediction history…</Text> : null}
      {state === "error" ? (
        <View style={{ gap: 10 }}>
          <Notice tone="error" text={loadError} />
          <Button label="Retry loading history" variant="secondary" onPress={() => void reload()} />
        </View>
      ) : null}
      {state === "ready" && records.length === 0 ? (
        <Card><Text style={styles.h2}>No predictions yet</Text><Text style={styles.muted}>Generate a prediction to see it here.</Text></Card>
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        data={state === "ready" ? records : []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 20, gap: 10 }}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void reload(records.length)} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>#{item.id}
                <Text style={{ color: colors.primary, fontWeight: "700" }}>  {formatScore(item.predicted_score)}</Text>
              </Text>
              <Text style={styles.small}>v{item.model_version} · {item.inference_ms.toFixed(3)} ms</Text>
              <Text style={styles.small}>{formatDate(item.created_at)}</Text>
            </View>
            <Pressable onPress={() => { setDialogError(""); setNotice(null); setPending({ kind: "one", record: item }); }}
              disabled={busy} accessibilityRole="button" accessibilityLabel={`Delete prediction #${item.id}`}
              style={({ pressed }) => ({ padding: 12, borderRadius: 10, opacity: busy ? 0.5 : pressed ? 0.7 : 1,
                borderWidth: 1, borderColor: "rgba(255,145,161,0.5)" })}>
              <Feather name="trash-2" size={18} color={colors.destructive} />
            </Pressable>
          </Card>
        )}
        ListFooterComponent={hasMore && state === "ready"
          ? <Button label={loadingMore ? "Loading…" : "Load more"} variant="secondary" loading={loadingMore} onPress={loadMore} />
          : undefined}
      />
      <ConfirmModal visible={pending?.kind === "one"} pending={busy} error={dialogError}
        title={pending?.kind === "one" ? `Delete prediction #${pending.record.id}?` : ""}
        message={pending?.kind === "one"
          ? `This permanently removes the saved score of ${formatScore(pending.record.predicted_score)} from SQLite history. The model and other records are not affected.`
          : ""}
        confirmLabel="Delete prediction" onConfirm={confirm} onCancel={() => setPending(null)} />
      <ConfirmModal visible={pending?.kind === "all"} pending={busy} error={dialogError} requiredPhrase="DELETE"
        title="Clear all prediction history?"
        message="This permanently deletes every saved prediction in the application database. The registered model, MLflow experiments and reports are not affected."
        confirmLabel="Clear all history" onConfirm={confirm} onCancel={() => setPending(null)} />
    </>
  );
}
