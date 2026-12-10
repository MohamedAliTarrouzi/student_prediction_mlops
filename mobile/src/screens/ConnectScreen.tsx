import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ApiError, ScholarOpsClient, defaultBaseUrl, errorMessage, normalizeBaseUrl } from "../api";
import { Button, Card, Notice, styles } from "../components/ui";
import { colors } from "../theme";
import type { Session } from "../session";

export default function ConnectScreen({ onConnect }: { onConnect: (session: Session) => void }) {
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [apiKey, setApiKey] = useState("");
  const [visible, setVisible] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");

  async function connect() {
    if (stage) return;
    setError("");
    try {
      const url = normalizeBaseUrl(baseUrl);
      const key = apiKey.trim();
      if (!key) throw new ApiError("Enter the API key configured on the FastAPI service.", 0);
      const client = new ScholarOpsClient(url, key);
      setStage("Checking model readiness…");
      await client.health();
      setStage("Verifying API key…");
      const model = await client.modelInfo();
      const metadata = await client.features();
      onConnect({ client, baseUrl: url, model, metadata });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setStage("");
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 }}>
          <View style={{ backgroundColor: colors.primary, borderRadius: 12, padding: 9 }}>
            <Feather name="book-open" size={22} color={colors.primaryForeground} />
          </View>
          <View>
            <Text style={{ color: colors.foreground, fontWeight: "700", fontSize: 17 }}>ScholarOps</Text>
            <Text style={styles.small}>Student Performance MLOps</Text>
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>Mobile workspace</Text>
          <Text style={styles.h1}>Student exam score prediction</Text>
          <Text style={styles.muted}>Connect to the local FastAPI service that serves the registered champion model.</Text>
        </View>
        <Card style={{ gap: 14 }}>
          <View>
            <Text style={styles.label}>API base URL</Text>
            <TextInput value={baseUrl} onChangeText={(value) => { setBaseUrl(value); setError(""); }} style={styles.input}
              autoCapitalize="none" autoCorrect={false} keyboardType="url" editable={!stage}
              accessibilityLabel="API base URL" placeholder="http://192.168.1.20:8000" placeholderTextColor={colors.border} />
            <Text style={[styles.small, { marginTop: 6 }]}>
              Android emulator: http://10.0.2.2:8000 · Phone with Expo Go: http://&lt;computer-LAN-IP&gt;:8000 · Browser: http://127.0.0.1:8000
            </Text>
          </View>
          <View>
            <Text style={styles.label}>API key</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput value={apiKey} onChangeText={(value) => { setApiKey(value); setError(""); }}
                style={[styles.input, { flex: 1 }]} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}
                editable={!stage} accessibilityLabel="API key" placeholder="Enter your API key" placeholderTextColor={colors.border}
                onSubmitEditing={connect} />
              <Pressable onPress={() => setVisible(!visible)} accessibilityRole="button"
                accessibilityLabel={visible ? "Hide API key" : "Show API key"} style={{ padding: 10 }}>
                <Feather name={visible ? "eye-off" : "eye"} size={18} color={colors.muted} />
              </Pressable>
            </View>
            <Text style={[styles.small, { marginTop: 6 }]}>Kept in memory for this session only; never stored on the device.</Text>
          </View>
          {error ? <Notice tone="error" text={error} /> : null}
          {stage ? <Text style={styles.muted} accessibilityLiveRegion="polite">{stage}</Text> : null}
          <Button label={stage ? "Connecting…" : "Connect workspace"} icon="arrow-right" loading={Boolean(stage)} onPress={connect} />
        </Card>
        <Text style={[styles.small, { textAlign: "center" }]}>Academic demonstration. Use only on a trusted local network.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
