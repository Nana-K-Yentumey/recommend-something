import * as Localization from "expo-localization";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Rec = {
  kind: string;
  id: string;
  title: string;
  year: number | null;
  overview: string;
  rating: number | null;
  imageUrl: string | null;
  where: {
    region: string;
    link: string | null;
    stream: string[];
    rent: string[];
    buy: string[];
  } | null;
  attribution: string[];
};

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; rec: Rec };

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");

export default function HomeScreen() {
  const [state, setState] = useState<State>({ status: "idle" });

  async function pick() {
    setState({ status: "loading" });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const region = Localization.getLocales()[0]?.regionCode ?? "US";
      const res = await fetch(`${API_URL}/recommend`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ region }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setState({ status: "done", rec: (await res.json()) as Rec });
    } catch {
      setState({
        status: "error",
        message: "Couldn't find one right now. Tap to retry.",
      });
    } finally {
      clearTimeout(timer);
    }
  }

  const label =
    state.status === "idle"
      ? "I'm bored"
      : state.status === "loading"
        ? "Finding one..."
        : state.status === "error"
          ? "Retry"
          : "Another one";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.heading}>Bored?</Text>

      <Pressable
        onPress={pick}
        disabled={state.status === "loading"}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        {state.status === "loading" ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{label}</Text>
        )}
      </Pressable>

      {state.status === "error" && (
        <Text style={styles.error}>{state.message}</Text>
      )}

      {state.status === "done" && <Card rec={state.rec} />}
    </ScrollView>
  );
}

function Card({ rec }: { rec: Rec }) {
  const w = rec.where;
  const has = w && (w.stream.length || w.rent.length || w.buy.length);
  return (
    <View style={styles.card}>
      {rec.imageUrl && (
        <Image source={{ uri: rec.imageUrl }} style={styles.poster} />
      )}
      <Text style={styles.kind}>{rec.kind.toUpperCase()}</Text>
      <Text style={styles.title}>
        {rec.title}
        {rec.year ? ` (${rec.year})` : ""}
      </Text>
      {rec.rating !== null && (
        <Text style={styles.meta}>Rating {rec.rating} / 10</Text>
      )}
      <Text style={styles.overview}>{rec.overview}</Text>

      <Text style={styles.section}>Where to watch</Text>
      {has ? (
        <>
          {w!.stream.length > 0 && (
            <Text style={styles.meta}>Stream: {w!.stream.join(", ")}</Text>
          )}
          {w!.rent.length > 0 && (
            <Text style={styles.meta}>Rent: {w!.rent.join(", ")}</Text>
          )}
          {w!.buy.length > 0 && (
            <Text style={styles.meta}>Buy: {w!.buy.join(", ")}</Text>
          )}
          {w!.link && (
            <Pressable onPress={() => Linking.openURL(w!.link!)}>
              <Text style={styles.link}>See all options</Text>
            </Pressable>
          )}
        </>
      ) : (
        <Text style={styles.meta}>No streaming info for your region.</Text>
      )}

      {rec.attribution.map((line) => (
        <Text key={line} style={styles.attribution}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0f1115" },
  content: { padding: 24, paddingTop: 64, alignItems: "center" },
  heading: { color: "#fff", fontSize: 32, fontWeight: "700", marginBottom: 24 },
  button: {
    backgroundColor: "#6c5ce7",
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 999,
    minWidth: 200,
    alignItems: "center",
  },
  pressed: { opacity: 0.8 },
  buttonText: { color: "#fff", fontSize: 18, fontWeight: "600" },
  error: { color: "#ff7675", marginTop: 16, textAlign: "center" },
  card: {
    marginTop: 32,
    width: "100%",
    backgroundColor: "#1a1d24",
    borderRadius: 16,
    padding: 16,
  },
  poster: {
    width: "100%",
    aspectRatio: 2 / 3,
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: "#262a33",
  },
  kind: { color: "#a29bfe", fontSize: 12, fontWeight: "700", letterSpacing: 1 },
  title: { color: "#fff", fontSize: 24, fontWeight: "700", marginTop: 4 },
  meta: { color: "#b2b7c2", fontSize: 14, marginTop: 6 },
  overview: { color: "#dfe3ea", fontSize: 15, lineHeight: 22, marginTop: 12 },
  section: { color: "#fff", fontSize: 16, fontWeight: "600", marginTop: 20 },
  link: { color: "#74b9ff", marginTop: 8, fontSize: 14 },
  attribution: { color: "#6b7280", fontSize: 11, marginTop: 12 },
});
