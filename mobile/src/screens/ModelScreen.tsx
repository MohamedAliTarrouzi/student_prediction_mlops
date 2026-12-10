import { ScrollView, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Card, DetailRow, SectionTitle, styles } from "../components/ui";
import { colors, humanize } from "../theme";
import type { Session } from "../session";

const pipeline: { title: string; detail: string; icon: keyof typeof Feather.glyphMap }[] = [
  { title: "Versioned data", detail: "Dataset and splits versioned with Git and DVC.", icon: "hard-drive" },
  { title: "MLflow Model Registry", detail: "The API resolves the champion alias to a registered version.", icon: "box" },
  { title: "FastAPI inference", detail: "Validated profiles, API-key authentication and rate limiting.", icon: "radio" },
  { title: "SQLite prediction history", detail: "Scores and metadata only — no student attributes.", icon: "database" },
  { title: "Web and mobile clients", detail: "React (Vite) and React Native (Expo) share one REST contract.", icon: "smartphone" },
];

export default function ModelScreen({ session }: { session: Session }) {
  const { model, metadata } = session;
  const numeric = metadata.features.filter((feature) => feature.type === "integer");
  const categorical = metadata.features.filter((feature) => feature.type === "categorical");
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <SectionTitle eyebrow="Registry" title="Model details" subtitle="The registered model serving this API session." />
      <Card>
        <Text style={{ color: colors.primary, fontFamily: "monospace" }}>{model.model_name}</Text>
        <DetailRow label="Model version" value={`v${model.model_version}`} />
        <DetailRow label="Registry alias" value={model.model_alias} />
        <DetailRow label="Algorithm" value={humanize(model.algorithm)} />
        <DetailRow label="Task" value="Exam-score regression" />
        <DetailRow label="Features" value={`${model.feature_count} (${model.numerical_features} numerical, ${model.categorical_features} categorical)`} />
      </Card>
      <Card style={{ gap: 6 }}>
        <Text style={styles.h2}>Input schema from /v1/features</Text>
        <Text style={styles.small}>Numerical: {numeric.map((feature) => humanize(feature.name)).join(", ")}</Text>
        <Text style={styles.small}>Categorical: {categorical.map((feature) => humanize(feature.name)).join(", ")}</Text>
      </Card>
      <Card style={{ gap: 14 }}>
        <Text style={styles.h2}>MLOps architecture</Text>
        {pipeline.map((step) => (
          <View key={step.title} style={{ flexDirection: "row", gap: 12 }}>
            <Feather name={step.icon} size={18} color={colors.primary} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.foreground, fontWeight: "600" }}>{step.title}</Text>
              <Text style={styles.small}>{step.detail}</Text>
            </View>
          </View>
        ))}
      </Card>
      <Text style={styles.small}>Explainability and fairness reports for this model are in reports/xai and reports/fairness of the repository.</Text>
    </ScrollView>
  );
}
