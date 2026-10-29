import * as Localization from "expo-localization";
import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
} from "react-native";

import { MediaCard } from "@/components/media-card";
import { errorMessage, recommend } from "@/lib/api";
import type { MediaItem } from "@/lib/api";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; item: MediaItem };

export default function HomeScreen() {
  const [state, setState] = useState<State>({ status: "idle" });

  async function pick() {
    setState({ status: "loading" });
    try {
      const region = Localization.getLocales()[0]?.regionCode ?? "US";
      setState({ status: "done", item: await recommend("any", region) });
    } catch (err) {
      setState({ status: "error", message: errorMessage(err) });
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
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
      
      {state.status === "done" && <MediaCard item={state.item} />}
        <Link href="/about" style={styles.aboutLink}>
          About and credits
        </Link>
    </ScrollView>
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
  aboutLink: { color: "#74b9ff", fontSize: 14, marginTop: 32 },
});