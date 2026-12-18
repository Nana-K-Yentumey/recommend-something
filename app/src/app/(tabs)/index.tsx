import * as Localization from "expo-localization";
import { Link, router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FloatingAction } from "@/components/floating-action";
import { CardFrame, RecommendationCard } from "@/components/recommendation-card";
import { DEFAULT_REGION, errorMessage, recommend } from "@/lib/api";
import type { MediaItem } from "@/lib/api";
import { setCurrent } from "@/lib/current";
import { isSaved, toggleSaved, useSaved } from "@/lib/saved";
import { colors, space, type } from "@/lib/theme";

type State =
  | { status: "idle" }
  | { status: "loading"; previous: MediaItem | null }
  | { status: "error"; message: string }
  | { status: "done"; item: MediaItem };

export default function HomeScreen() {
  const [state, setState] = useState<State>({ status: "idle" });
  // Re-renders the card when the item is saved or unsaved elsewhere.
  useSaved();

  async function pick() {
    setState((current) => ({
      status: "loading",
      previous: current.status === "done" ? current.item : null,
    }));
    try {
      const region = Localization.getLocales()[0]?.regionCode ?? DEFAULT_REGION;
      const item = await recommend("any", region);
      setCurrent(item);
      setState({ status: "done", item });
    } catch (error) {
      setState({ status: "error", message: errorMessage(error) });
    }
  }

  // While the next pick loads, keep showing the last card instead of a blank.
  const shown =
    state.status === "done" ? state.item : state.status === "loading" ? state.previous : null;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.cardArea}>
        {shown ? (
          <RecommendationCard
            item={shown}
            saved={isSaved(shown.id)}
            onDetails={() => router.push({ pathname: "/details", params: { id: shown.id } })}
            onTrailer={() =>
              shown.trailer &&
              router.push({ pathname: "/trailer", params: { videoId: shown.trailer.videoId } })
            }
            onToggleSave={() => toggleSaved(shown)}
          />
        ) : (
          <CardFrame>
            <View style={styles.prompt}>
              <Text style={styles.promptLead}>bored?</Text>
              <Text style={styles.promptTitle}>{"let's find you one good thing."}</Text>
              <Text style={styles.promptHint}>
                {state.status === "error"
                  ? state.message
                  : "a movie, series, anime or manga, and where to find it."}
              </Text>
            </View>
            <Link href="/about" style={styles.about}>
              about and credits
            </Link>
          </CardFrame>
        )}
        <FloatingAction
          icon="next"
          label={shown ? "Another one" : "I'm bored"}
          onPress={pick}
          busy={state.status === "loading"}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  cardArea: { flex: 1, padding: space.sm },
  prompt: { flex: 1, justifyContent: "flex-end", gap: space.md, paddingBottom: space.xxl },
  promptLead: { ...type.meta, color: colors.textSecondary },
  promptTitle: { ...type.display, color: colors.text },
  promptHint: { ...type.body, color: colors.textSecondary },
  about: { ...type.label, color: colors.textMuted, marginBottom: space.md },
});
