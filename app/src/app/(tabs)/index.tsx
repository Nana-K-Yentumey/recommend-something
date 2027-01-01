import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CardFrame } from "@/components/card-frame";
import { Deck, type DeckHandle } from "@/components/deck";
import { IconButton } from "@/components/icon-button";
import { NextButton } from "@/components/next-button";
import { PosterCollage } from "@/components/poster-collage";
import { RecommendationCard } from "@/components/recommendation-card";
import type { Side } from "@/components/side-buttons";
import { TabRow } from "@/components/tab-row";
import { Tappable, WIDE_GIVE } from "@/components/tappable";
import { errorMessage, type MediaItem } from "@/lib/api";
import { useColumnWidth } from "@/lib/column";
import { openDetails } from "@/lib/current";
import { feelChoice, feelNext } from "@/lib/haptics";
import { setMark, useMark, type Mark } from "@/lib/history";
import { typeLabel } from "@/lib/labels";
import { currentOpening, OPENINGS, type Opening } from "@/lib/opening";
import { takePick, useReadyPicks } from "@/lib/ready-picks";
import { useRoom } from "@/lib/room";
import { toggleSaved, useSaved } from "@/lib/saved";
import { isTasteSet, updateTaste, useTaste, type Mode } from "@/lib/taste";
import { colors, MAX_FONT_SCALE, radius, space, type } from "@/lib/theme";

// A second tap this soon after the first was meant for the same card.
const DOUBLE_TAP_MS = 400;

// Narrower than this, at the chosen text size, the back button loses its word.
const ROOMY_WIDTH = 360;

// With less room than this, four lines of the opening message need smaller text.
const ROOM_FOR_LARGE_TEXT = 620;

const MODES: readonly Mode[] = ["anything", "watch", "read"];

interface Dealt {
  item: MediaItem | null;
  /** Counts the cards shown, so the deck knows when one is replaced. */
  turn: number;
  /** The card before this one, which way it left, and what to take back with it. */
  previous: { item: MediaItem; side: Side; marked: boolean; savedOnLeaving: boolean } | null;
}

/** How a card leaves: which way, and whether marking it or saving it did it. */
interface Exit {
  side: Side;
  byMarking?: boolean;
  savedOnLeaving?: boolean;
}

export default function HomeScreen() {
  const [dealt, setDealt] = useState<Dealt>({ item: null, turn: 0, previous: null });
  const [busy, setBusy] = useState(false);
  const [leavingTo, setLeavingTo] = useState<Side>("left");
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<Opening | null>(null);
  useEffect(() => {
    void currentOpening().then(setOpening);
  }, []);
  const ready = useReadyPicks();
  const saved = useSaved();
  const taste = useTaste();
  const { item, previous } = dealt;
  const mark = useMark(item?.id ?? "");
  const { fontScale } = useWindowDimensions();
  const width = useColumnWidth();
  const room = useRoom();
  const isItemSaved = saved.some((entry) => entry.id === item?.id);
  const deck = useRef<DeckHandle>(null);
  const startedAt = useRef(0);
  // The cards under the front one while it moves. Taking a pick changes the
  // ready ones, which mustn't redraw the deck halfway through.
  const [held, setHeld] = useState<MediaItem[] | null>(null);
  const under = held ?? ready;

  const isDoubleTap = () => Date.now() - startedAt.current < DOUBLE_TAP_MS;

  function announce(shown: MediaItem) {
    AccessibilityInfo.announceForAccessibility(`${shown.title}, ${typeLabel(shown)}`);
  }

  async function showNext({ side, byMarking = false, savedOnLeaving = false }: Exit) {
    startedAt.current = Date.now();
    setBusy(true);
    setLeavingTo(side);
    setError(null);
    setHeld(ready);
    try {
      const pick = await takePick();
      setHeld([pick, ...ready.filter((entry) => entry.id !== pick.id)]);
      await deck.current?.leave(side);
      setDealt((now) => ({
        item: pick,
        turn: now.turn + 1,
        previous: now.item && {
          item: now.item,
          side,
          marked: byMarking || mark !== null,
          savedOnLeaving,
        },
      }));
      announce(pick);
    } catch (reason) {
      // The card stays: it may be a title the user hasn't saved yet.
      deck.current?.stay();
      const message = errorMessage(reason, isTasteSet(taste));
      setError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setHeld(null);
      setBusy(false);
    }
  }

  function skip() {
    if (isDoubleTap()) return;
    feelNext();
    void showNext({ side: "left" });
  }

  /** Skips to the left, or saves and moves on to the right. */
  function leave(side: Side) {
    const savesNow = side === "right" && item !== null && !isItemSaved;
    if (savesNow) {
      feelChoice();
      toggleSaved(item);
    } else {
      feelNext();
    }
    void showNext({ side, savedOnLeaving: savesNow });
  }

  function choose(choice: Mark) {
    if (!item || isDoubleTap()) return;
    feelChoice();
    if (mark === choice) {
      setMark(item, null);
      return;
    }
    setMark(item, choice);
    void showNext({ side: "left", byMarking: true });
  }

  async function goBack() {
    if (!previous || !item) return;
    if (previous.marked) setMark(previous.item, null);
    if (previous.savedOnLeaving && saved.some((entry) => entry.id === previous.item.id)) {
      toggleSaved(previous.item);
    }
    const isBack = deck.current?.comeBack(previous.side);
    setBusy(true);
    setHeld([item, ...ready]);
    setDealt((now) => ({ item: previous.item, turn: now.turn + 1, previous: null }));
    setError(null);
    announce(previous.item);
    await isBack;
    setHeld(null);
    setBusy(false);
  }

  // Going back also takes back a mark or a save, and the word says so.
  const backWord = previous?.marked || previous?.savedOnLeaving ? "Undo" : "Back";

  const isWaiting = busy && under.length === 0;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.bar}>
        <TabRow values={MODES} selected={taste.mode} onSelect={(value) => updateTaste({ mode: value })} />
        {previous && !busy && (
          <IconButton
            icon="undo"
            text={width / fontScale >= ROOMY_WIDTH ? backWord : undefined}
            label={`${backWord}, to ${previous.item.title}`}
            onPress={() => void goBack()}
          />
        )}
      </View>
      <View style={styles.deck}>
        <Deck
          ref={deck}
          turn={dealt.turn}
          front={item}
          next={under}
          isLocked={busy}
          isSaved={isItemSaved}
          waiting={isWaiting ? leavingTo : null}
          onSwipe={leave}
          onPressSide={(side) => {
            if (!isDoubleTap()) leave(side);
          }}
          renderCard={(shown) => (
            <RecommendationCard
              item={shown}
              // Only the front card can have one: marked titles leave the deck.
              mark={shown.id === item?.id ? mark : null}
              busy={busy}
              onDetails={() => openDetails(shown)}
              onTrailer={() =>
                shown.trailer &&
                router.push({ pathname: "/trailer", params: { videoId: shown.trailer.videoId } })
              }
              onMark={choose}
            />
          )}
          prompt={
            // Coloured by the pick on its way, without giving it away.
            <CardFrame
              colouredBy={under[0]}
              backdrop={opening && <PosterCollage scene={opening.scene} start={opening.start} />}
            >
              <Pressable
                onPress={skip}
                disabled={busy}
                // The round button says the same thing to a screen reader.
                accessible={false}
                style={styles.prompt}
              >
                <Text
                  // Unseen for the moment it takes to look up whose turn it is.
                  style={[
                    styles.promptTitle,
                    // The web page is drawn ahead of time, before the height is known.
                    opening !== null && room < ROOM_FOR_LARGE_TEXT && type.display,
                    opening === null && styles.unseen,
                  ]}
                  accessibilityRole="header"
                  // Already huge, and any bigger it doesn't fit a small phone.
                  maxFontSizeMultiplier={1}
                >
                  {opening?.message ?? OPENINGS[0]}
                </Text>
                <Text style={styles.promptHint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  Something to watch or read, and where to find it.
                </Text>
              </Pressable>
              <View style={styles.promptAction}><NextButton onPress={skip} busy={busy} waiting={isWaiting} /></View>
            </CardFrame>
          }
        />
        {error && (
          <Tappable
            onPress={skip}
            accessibilityRole="button"
            give={WIDE_GIVE}
            outerStyle={styles.errorPlace}
            style={styles.error}
          >
            <Text style={styles.errorText}>{error}</Text>
          </Tappable>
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
  unseen: { opacity: 0 },
  promptHint: { ...type.body, color: colors.textSecondary },
  promptAction: { alignItems: "flex-end" },
  errorPlace: { position: "absolute", top: space.md, left: space.lg, right: space.lg },
  error: {
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.action,
  },
  errorText: { ...type.label, color: colors.actionText },
});
