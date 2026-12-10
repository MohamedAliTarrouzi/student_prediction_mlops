import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import ConnectScreen from "./src/screens/ConnectScreen";
import HomeScreen from "./src/screens/HomeScreen";
import PredictScreen from "./src/screens/PredictScreen";
import HistoryScreen from "./src/screens/HistoryScreen";
import ModelScreen from "./src/screens/ModelScreen";
import { colors } from "./src/theme";
import type { Session } from "./src/session";

type Tab = "home" | "predict" | "history" | "model";

const tabs: { id: Tab; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { id: "home", label: "Overview", icon: "grid" },
  { id: "predict", label: "Predict", icon: "zap" },
  { id: "history", label: "History", icon: "clock" },
  { id: "model", label: "Model", icon: "box" },
];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right", "bottom"]}>
        {session
          ? <Workspace session={session} onDisconnect={() => setSession(null)} />
          : <ConnectScreen onConnect={setSession} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Workspace({ session, onDisconnect }: { session: Session; onDisconnect: () => void }) {
  const [tab, setTab] = useState<Tab>("home");
  // Track removals so a displayed result never claims to be saved after deletion.
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<number>>(new Set());
  const [clearedThrough, setClearedThrough] = useState(0);
  const [latestSaved, setLatestSaved] = useState(0);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20,
        paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.sidebar }}>
        <Text style={{ color: colors.foreground, fontWeight: "700", fontSize: 16 }}>ScholarOps</Text>
        <Pressable onPress={onDisconnect} accessibilityRole="button" accessibilityLabel="Disconnect"
          style={{ flexDirection: "row", alignItems: "center", gap: 6, padding: 8 }}>
          <Feather name="log-out" size={16} color={colors.muted} />
          <Text style={{ color: colors.muted }}>Disconnect</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>
        {tab === "home" && <HomeScreen session={session} onNavigate={setTab} />}
        {/* The prediction screen stays mounted so a draft survives tab changes. */}
        <View style={{ flex: 1, display: tab === "predict" ? "flex" : "none" }}>
          <PredictScreen session={session} onSaved={(prediction) => setLatestSaved(prediction.id)}
            isDeleted={(id) => deletedIds.has(id) || id <= clearedThrough} />
        </View>
        {tab === "history" && <HistoryScreen session={session} onDeleted={(removed) => {
          if (removed === "all") setClearedThrough((previous) => Math.max(previous, latestSaved));
          else setDeletedIds((previous) => new Set(previous).add(removed));
        }} />}
        {tab === "model" && <ModelScreen session={session} />}
      </View>
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.sidebar }}
        accessibilityRole="tablist">
        {tabs.map((item) => {
          const active = item.id === tab;
          return (
            <Pressable key={item.id} onPress={() => setTab(item.id)} accessibilityRole="tab" accessibilityState={{ selected: active }}
              accessibilityLabel={item.label}
              style={{ flex: 1, alignItems: "center", paddingVertical: 10, gap: 3 }}>
              <Feather name={item.icon} size={20} color={active ? colors.primary : colors.muted} />
              <Text style={{ fontSize: 11, color: active ? colors.primary : colors.muted, fontWeight: active ? "700" : "400" }}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
