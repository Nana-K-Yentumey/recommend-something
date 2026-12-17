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
import { DEFAULT_REGION, errorMessage, recommend } from "@/lib/api";
import type { MediaItem } from "@/lib/api";
import { colors } from "@/lib/theme";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; item: MediaItem };

const BUTTON_LABELS: Record<State["status"], string> = {
  idle: "I'm bored",
  loading: "Finding one...",
  error: "Retry",
  done: "Another one",
};

export default function HomeScreen() {
  const [state, setState] = useState<State>({ status: "idle" });

  async function pick() {
    setState({ status: "loading" });
    try {
      const region = Localization.getLocales()[0]?.regionCode ?? DEFAULT_REGION;
      setState({ status: "done", item: await recommend("any", region) });
    } catch (error) {
      setState({ status: "error", message: errorMessage(error) });
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Bored?</Text>
      <Pressable
        onPress={pick}
        disabled={state.status === "loading"}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        {state.status === "loading" ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <Text style={styles.buttonText}>{BUTTON_LABELS[state.status]}</Text>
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
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 24, paddingTop: 64, alignItems: "center" },
  heading: { color: colors.text, fontSize: 32, fontWeight: "700", marginBottom: 24 },
  button: {
    backgroundColor: colors.accent,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 999,
    minWidth: 200,
    alignItems: "center",
  },
  pressed: { opacity: 0.8 },
  buttonText: { color: colors.text, fontSize: 18, fontWeight: "600" },
  error: { color: colors.error, marginTop: 16, textAlign: "center" },
  aboutLink: { color: colors.link, fontSize: 14, marginTop: 32 },
});
