import { useState, type ReactNode } from "react";
import {
  ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { colors, radius } from "../theme";

type IconName = keyof typeof Feather.glyphMap;

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionTitle}>
      {eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
      <Text style={styles.h1} accessibilityRole="header">{title}</Text>
      {subtitle && <Text style={styles.muted}>{subtitle}</Text>}
    </View>
  );
}

type Variant = "primary" | "secondary" | "danger";

export function Button({ label, onPress, variant = "primary", icon, loading = false, disabled = false, accessibilityLabel }: {
  label: string; onPress: () => void; variant?: Variant; icon?: IconName; loading?: boolean; disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const inactive = disabled || loading;
  const tint = variant === "primary" ? colors.primaryForeground : variant === "danger" ? colors.destructive : colors.foreground;
  return (
    <Pressable onPress={onPress} disabled={inactive} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [styles.button, styles[variant], inactive && styles.disabled, pressed && styles.pressed]}>
      {loading ? <ActivityIndicator size="small" color={tint} /> : icon ? <Feather name={icon} size={16} color={tint} /> : null}
      <Text style={[styles.buttonText, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

export function Notice({ tone, text }: { tone: "error" | "success" | "warning"; text: string }) {
  const color = tone === "error" ? colors.destructive : tone === "success" ? colors.success : colors.warning;
  return (
    <View style={[styles.notice, { borderColor: color }]} accessibilityRole={tone === "error" ? "alert" : "text"}
      accessibilityLiveRegion="polite">
      <Feather name={tone === "error" ? "alert-circle" : tone === "success" ? "check-circle" : "info"} size={16} color={color} />
      <Text style={[styles.noticeText, { color }]}>{text}</Text>
    </View>
  );
}

export function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  const color = ok ? colors.success : colors.warning;
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

/** Confirmation dialog for destructive actions; optionally requires a typed phrase. */
export function ConfirmModal({ visible, title, message, confirmLabel, requiredPhrase, pending, error, onConfirm, onCancel }: {
  visible: boolean; title: string; message: string; confirmLabel: string; requiredPhrase?: string; pending: boolean;
  error?: string; onConfirm: () => void; onCancel: () => void;
}) {
  const [phrase, setPhrase] = useState("");
  const ready = !requiredPhrase || phrase === requiredPhrase;
  const close = () => {
    if (pending) return;
    setPhrase("");
    onCancel();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} onDismiss={() => setPhrase("")}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Feather name="alert-triangle" size={22} color={colors.destructive} />
          <Text style={styles.dialogTitle} accessibilityRole="header">{title}</Text>
          <Text style={styles.muted}>{message}</Text>
          {requiredPhrase && (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.label} nativeID="confirm-phrase-label">Type {requiredPhrase} to confirm</Text>
              <TextInput value={phrase} onChangeText={setPhrase} autoCapitalize="characters" autoCorrect={false}
                editable={!pending} style={styles.input} accessibilityLabel={`Type ${requiredPhrase} to confirm`}
                placeholder={requiredPhrase} placeholderTextColor={colors.border} />
            </View>
          )}
          {error ? <View style={{ marginTop: 12 }}><Notice tone="error" text={error} /></View> : null}
          <View style={styles.dialogActions}>
            <Button label="Cancel" variant="secondary" onPress={close} disabled={pending} />
            <Button label={pending ? "Deleting…" : confirmLabel} variant="danger" icon="trash-2" loading={pending}
              disabled={!ready} onPress={() => { if (ready && !pending) onConfirm(); }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: radius.panel, padding: 16 },
  sectionTitle: { marginBottom: 16, gap: 4 },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
  h1: { color: colors.foreground, fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  h2: { color: colors.foreground, fontSize: 17, fontWeight: "600" },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  small: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  label: { color: colors.foreground, fontSize: 14, fontWeight: "600", marginBottom: 6 },
  input: {
    minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, backgroundColor: colors.background,
    color: colors.foreground, paddingHorizontal: 12, fontSize: 15,
  },
  button: {
    minHeight: 46, paddingHorizontal: 16, borderRadius: radius.control, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 8,
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: "#202c3a", borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: "rgba(255,145,161,0.12)", borderWidth: 1, borderColor: colors.destructive },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  buttonText: { fontSize: 15, fontWeight: "600" },
  notice: { flexDirection: "row", gap: 8, alignItems: "flex-start", borderWidth: 1, borderRadius: radius.control, padding: 12 },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 19 },
  pill: {
    flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10,
    paddingVertical: 4, alignSelf: "flex-start",
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 12, fontWeight: "600" },
  detail: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10, gap: 2 },
  detailLabel: { color: colors.muted, fontSize: 12 },
  detailValue: { color: colors.foreground, fontSize: 15, fontWeight: "500" },
  backdrop: { flex: 1, backgroundColor: "rgba(16,21,28,0.85)", justifyContent: "center", padding: 20 },
  dialog: { backgroundColor: colors.card, borderColor: colors.destructive, borderWidth: 1, borderRadius: radius.panel, padding: 20 },
  dialogTitle: { color: colors.foreground, fontSize: 19, fontWeight: "700", marginVertical: 8 },
  dialogActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 18, flexWrap: "wrap" },
});
