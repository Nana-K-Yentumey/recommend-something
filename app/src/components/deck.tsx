import { useImperativeHandle, useRef, type ReactNode, type Ref } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { CardFrame } from "@/components/card-frame";
import { SideButtons, signOf, type Side } from "@/components/side-buttons";
import type { MediaItem } from "@/lib/api";
import { useColumnWidth } from "@/lib/column";
import { ignoreClickAfterDrag } from "@/lib/drag-click";
import { colors, radius, size, space } from "@/lib/theme";

const IS_WEB = Platform.OS === "web";

const PEEKS = 2;

// How long a card takes to leave after a button, and after a swipe, which has
// already covered part of the way.
const BUTTON_MS = 450;
const SWIPE_MS = 300;
// How long a tapped side button takes to fill in, before it fades with the card.
const FILL_MS = 140;

// Let go past this share of the width, or faster than this, and it leaves.
const SWIPE_DISTANCE = 0.25;
const SWIPE_VELOCITY = 800; // points per second
// Less than this is a tap that slipped, or a drag up or down.
const DRAG_START = 14;

const TILT_DEGREES = 12;

const timing = (duration: number) => {
  "worklet";
  return { duration, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System };
};
const springBack = { duration: 350, dampingRatio: 0.8, reduceMotion: ReduceMotion.System };

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface DeckHandle {
  /** Sends the front card away. Resolves when it is gone. */
  leave: (side: Side) => Promise<void>;
  /** Puts back a front card that was dragged or is leaving. */
  stay: () => void;
  /** Brings in the card dealt right after this call. Resolves when it is there. */
  comeBack: (side: Side) => Promise<void>;
}

/** Which card moves (by its position), and how far it is from its place. */
interface Drag {
  position: SharedValue<number>;
  x: SharedValue<number>;
}

/**
 * The front card, which can be swiped, with the edges of the next two showing
 * below it. The next one grows into place as the front one leaves.
 */
export function Deck({
  ref,
  turn,
  front,
  next,
  renderCard,
  prompt,
  isLocked,
  isSaved,
  waiting,
  onSwipe,
  onPressSide,
}: {
  ref: Ref<DeckHandle>;
  /** Goes up by one per card dealt. */
  turn: number;
  /** Null before the first pick: then `prompt` is in front. */
  front: MediaItem | null;
  next: MediaItem[];
  renderCard: (item: MediaItem) => ReactNode;
  prompt: ReactNode;
  /** Set while a card is on its way, so nothing else moves it. */
  isLocked: boolean;
  /** Whether the front title is saved already. */
  isSaved: boolean;
  /** The card is leaving already if another is there to replace it. */
  onSwipe: (side: Side) => void;
  /** The side whose next card is still loading. */
  waiting: Side | null;
  /** The button at that side was tapped. The card leaves when told to. */
  onPressSide: (side: Side) => void;
}) {
  const width = useColumnWidth();
  const isStill = useReducedMotion();
  const drag: Drag = {
    position: useSharedValue(0),
    x: useSharedValue(0),
  };
  const { position, x } = drag;
  // How far a finger has pulled the card towards leaving: -1 is a skip, 1 a save.
  const pull = useSharedValue(0);
  const away = width * 1.3;
  const hasNext = next.length > 0;
  const swipedAt = useRef<number | null>(null);

  function swiped(side: Side) {
    swipedAt.current = hasNext ? Date.now() : null;
    onSwipe(side);
  }

  function pressed(side: Side) {
    // The same as at the end of a swipe that way.
    pull.set(
      withSequence(withTiming(signOf(side), timing(FILL_MS)), withTiming(0, timing(BUTTON_MS - FILL_MS)))
    );
    onPressSide(side);
  }

  const pan = usePanGesture({
    testID: "deck",
    enabled: !isLocked,
    activeOffsetX: [-DRAG_START, DRAG_START],
    failOffsetY: [-DRAG_START * 2, DRAG_START * 2],
    onActivate: () => {
      "worklet";
      // Still far away, from the last card.
      x.set(0);
      position.set(turn);
      if (IS_WEB) scheduleOnRN(ignoreClickAfterDrag);
    },
    onUpdate: (event) => {
      "worklet";
      x.set(event.translationX);
      const share = event.translationX / (width * SWIPE_DISTANCE);
      pull.set(Math.max(-1, Math.min(1, share)));
    },
    onDeactivate: (event) => {
      "worklet";
      const travelled = event.translationX;
      const isFlick =
        Math.abs(event.velocityX) > SWIPE_VELOCITY && event.velocityX * travelled > 0;
      const leaves =
        !event.canceled && (isFlick || Math.abs(travelled) > width * SWIPE_DISTANCE);
      const goesRight = travelled > 0;
      // With nothing to replace it, the card waits in its place for the next.
      if (leaves && hasNext) x.set(withTiming(goesRight ? away : -away, timing(SWIPE_MS)));
      else x.set(withSpring(0, springBack));
      // A flick can let go early, so its button fills first. Then it fades with the
      // card, to be back at rest for the next one.
      if (leaves) pull.set(goesRight ? 1 : -1);
      pull.set(withTiming(0, timing(SWIPE_MS)));
      if (leaves) scheduleOnRN(swiped, goesRight ? "right" : "left");
    },
  });

  useImperativeHandle(ref, () => ({
    async leave(side) {
      const startedAt = swipedAt.current;
      swipedAt.current = null;
      if (startedAt !== null) {
        if (!isStill) await pause(Math.max(0, startedAt + SWIPE_MS - Date.now()));
        return;
      }
      x.set(0);
      position.set(turn);
      x.set(withTiming(signOf(side) * away, timing(BUTTON_MS)));
      if (!isStill) await pause(BUTTON_MS);
    },
    stay() {
      swipedAt.current = null;
      x.set(withSpring(0, springBack));
    },
    async comeBack(side) {
      position.set(turn + 1);
      x.set(signOf(side) * away);
      // By the next frame the card has been drawn, so none of the way is missed.
      requestAnimationFrame(() => x.set(withTiming(0, timing(BUTTON_MS))));
      if (!isStill) await pause(BUTTON_MS);
    },
  }));

  const cards = Array.from({ length: PEEKS + 1 }, (_, depth) => {
    const item = depth === 0 ? front : next[depth - 1];
    // The key follows the title, so a card stays drawn as it moves up the deck.
    if (item) return { key: item.id, content: renderCard(item) };
    if (depth === 0) return { key: "prompt", content: prompt };
    return { key: `blank ${turn + depth}`, content: <CardFrame /> };
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.deck} collapsable={false}>
        {cards
          .map(({ key, content }, depth) => (
            <DeckCard key={key} position={turn + depth} isFront={depth === 0} drag={drag}>
              {content}
            </DeckCard>
          ))
          .reverse()}
        {front && (
          <SideButtons
            pull={pull}
            isSaved={isSaved}
            isLocked={isLocked}
            waiting={waiting}
            onPress={pressed}
          />
        )}
      </View>
    </GestureDetector>
  );
}

function DeckCard({
  position,
  isFront,
  drag,
  children,
}: {
  position: number;
  isFront: boolean;
  drag: Drag;
  children: ReactNode;
}) {
  const width = useColumnWidth();
  const { position: moving, x } = drag;
  const inset = (2 * space.md) / (width - 2 * space.sm);

  // The cards behind move up by as much of a place as the front one has left.
  const depth = useDerivedValue(() =>
    moving.get() === position
      ? 0
      : Math.max(0, position - moving.get() - Math.min(1, Math.abs(x.get() / width)))
  );
  // Darker further back. Not see-through, or the card behind would show.
  const shade = useAnimatedStyle(() => ({ opacity: depth.get() * 0.2 }));
  const style = useAnimatedStyle(() => {
    const share = x.get() / width;
    if (moving.get() === position) {
      return {
        transform: [
          { translateX: x.get() },
          { translateY: Math.abs(share) * space.lg },
          { rotateZ: `${share * TILT_DEGREES}deg` },
          { scale: 1 },
        ],
      };
    }
    return {
      transform: [
        { translateX: 0 },
        { translateY: depth.get() * size.deckStep },
        { rotateZ: "0deg" },
        { scale: 1 - depth.get() * inset },
      ],
    };
  });

  return (
    <Animated.View
      style={[styles.card, style]}
      pointerEvents={isFront ? "auto" : "none"}
      aria-hidden={!isFront}
      accessibilityElementsHidden={!isFront}
      importantForAccessibility={isFront ? "auto" : "no-hide-descendants"}
    >
      {children}
      <Animated.View style={[styles.shade, shade]} pointerEvents="none" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1 },
  card: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: PEEKS * size.deckStep,
    transformOrigin: "bottom",
  },
  shade: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.card,
    backgroundColor: colors.background,
  },
});
