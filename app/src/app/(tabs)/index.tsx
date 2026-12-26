import { router } from "expo-router";
import { useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CardFrame } from "@/components/card-frame";
import { Deck } from "@/components/deck";
import { IconButton } from "@/components/icon-button";
import { NextButton } from "@/components/next-button";
import { RecommendationCard } from "@/components/recommendation-card";
import { TabRow } from "@/components/tab-row";
import { errorMessage, type MediaItem } from "@/lib/api";
import { openDetails } from "@/lib/current";
import { feelChoice, feelNext } from "@/lib/haptics";
import { setMark, useMark, type Mark } from "@/lib/history";
import { typeLabel } from "@/lib/labels";
import { takePick, useReadyPicks } from "@/lib/ready-picks";
import { toggleSaved, useSaved } from "@/lib/saved";
import { isTasteSet, updateTaste, useTaste, type Mode } from "@/lib/taste";
import { colors, MAX_FONT_SCALE, radius, space, type } from "@/lib/theme";

// A second tap this soon after a card lands was meant for the one before it.
const SETTLE_MS = 400;

// Narrower than this, at the chosen text size, the back button loses its word.
const ROOMY_WIDTH = 360;

const MODES: readonly Mode[] = ["anything", "watch", "read"];

interface Dealt {
  item: MediaItem | null;
  /** Counts the cards shown, so the deck knows when one is replaced. */
  turn: number;
  /** The card before this one, and whether leaving it was a choice to undo. */
  previous: { item: MediaItem; marked: boolean } | null;
}

export default function HomeScreen() {
  const [dealt, setDealt] = useState<Dealt>({ item: null, turn: 0, previous: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = useReadyPicks();
  const saved = useSaved();
  const taste = useTaste();
  const { item, previous } = dealt;
  const mark = useMark(item?.id ?? "");
  const { width, fontScale } = useWindowDimensions();
  const landedAt = useRef(0);
  const hasLanded = () => Date.now() - landedAt.current > SETTLE_MS;

  function announce(shown: MediaItem) {
    AccessibilityInfo.announceForAccessibility(`${shown.title}, ${typeLabel(shown)}`);
  }

  /** `byMarking` when a mark, not the next button, moves the deck on. */
  async function showNext(byMarking = false) {
    if (!hasLanded()) return;
    setBusy(true);
    setError(null);
    try {
      const pick = await takePick();
      landedAt.current = Date.now();
      setDealt((now) => ({
        item: pick,
        turn: now.turn + 1,
        previous: now.item && { item: now.item, marked: byMarking || mark !== null },
      }));
      // Marking was felt already: one vibration per tap.
      if (!byMarking) feelNext();
      announce(pick);
    } catch (reason) {
      // The card stays: it may be a title the user hasn't saved yet.
      const message = errorMessage(reason, isTasteSet(taste));
      setError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setBusy(false);
    }
  }

  function choose(choice: Mark) {
    if (!item || !hasLanded()) return;
    feelChoice();
    if (mark === choice) {
      setMark(item, null);
      return;
    }
    setMark(item, choice);
    void showNext(true);
  }

  function goBack() {
    if (!previous) return;
    if (previous.marked) setMark(previous.item, null);
    setDealt((now) => ({ item: previous.item, turn: now.turn + 1, previous: null }));
    setError(null);
    announce(previous.item);
  }

  // Going back also takes back a mark, and the word says so.
  const backWord = previous?.marked ? "undo" : "back";

  const nextButton = (
    <NextButton
      label={item ? "another" : "pick one"}
      accessibilityLabel={item ? "Another one" : "Pick one for me"}
      onPress={() => void showNext()}
      busy={busy}
    />
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.bar}>
        <TabRow values={MODES} selected={taste.mode} onSelect={(value) => updateTaste({ mode: value })} />
        {previous && !busy && (
          <IconButton
            icon="undo"
            text={width / fontScale >= ROOMY_WIDTH ? backWord : undefined}
            label={`${backWord}, to ${previous.item.title}`}
            onPress={goBack}
          />
        )}
      </View>
      <View style={styles.deck}>
        <Deck turn={dealt.turn} next={item ? ready : ready.slice(1)}>
          {item ? (
            <RecommendationCard
              item={item}
              saved={saved.some((entry) => entry.id === item.id)}
              mark={mark}
              busy={busy}
              nextButton={nextButton}
              onDetails={() => openDetails(item)}
              onTrailer={() =>
                item.trailer &&
                router.push({ pathname: "/trailer", params: { videoId: item.trailer.videoId } })
              }
              onToggleSave={() => {
                feelChoice();
                toggleSaved(item);
              }}
              onMark={choose}
            />
          ) : (
            // Coloured by the pick on its way, without giving it away.
            <CardFrame colouredBy={ready[0]}>
              <Pressable
                onPress={() => void showNext()}
                disabled={busy}
                // The round button says the same thing to a screen reader.
                accessible={false}
                style={styles.prompt}
              >
                <Text
                  style={styles.promptTitle}
                  accessibilityRole="header"
                  // Already huge, and any bigger it doesn't fit a small phone.
                  maxFontSizeMultiplier={1}
                >
                  {"bored? here's one good thing."}
                </Text>
                <Text style={styles.promptHint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  Something to watch or read, and where to find it.
                </Text>
              </Pressable>
              <View style={styles.promptAction}>{nextButton}</View>
            </CardFrame>
          )}
        </Deck>
        {error && (
          <Pressable
            onPress={() => void showNext()}
            accessibilityRole="button"
            style={styles.error}
          >
            <Text style={styles.errorText}>{error}</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  bar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    // The back button comes and goes without moving the deck.
    minHeight: 64,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  deck: { flex: 1, paddingHorizontal: space.sm, paddingBottom: space.sm },
  prompt: { flex: 1, justifyContent: "flex-end", gap: space.md, paddingBottom: space.lg },
  promptTitle: { ...type.display, fontSize: 56, lineHeight: 56, letterSpacing: -1.2, color: colors.text },
  promptHint: { ...type.body, color: colors.textSecondary },
  promptAction: { alignItems: "flex-end" },
  error: {
    position: "absolute",
    top: space.md,
    left: space.lg,
    right: space.lg,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.action,
  },
  errorText: { ...type.label, color: colors.actionText },
});
