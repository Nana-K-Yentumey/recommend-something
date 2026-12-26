import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, Keyframe, ReduceMotion } from "react-native-reanimated";

import { CardFrame } from "@/components/card-frame";
import type { MediaItem } from "@/lib/api";
import { size, space } from "@/lib/theme";

const PEEKS = 2;

// The card is tossed off the deck, uncovering the one that was under it.
// It moves fastest at the start, so the tap is answered at once.
const tossed = new Keyframe({
  from: { transform: [{ translateX: 0 }, { translateY: 0 }, { rotateZ: "0deg" }] },
  to: {
    transform: [{ translateX: -520 }, { translateY: 40 }, { rotateZ: "-14deg" }],
    easing: Easing.bezier(0.23, 1, 0.32, 1),
  },
})
  .duration(280)
  .reduceMotion(ReduceMotion.System);

// Phones draw a new view over one that is leaving, whatever its zIndex. So the
// new card stays see-through until the old one is nearly gone.
const uncovered = FadeIn.delay(60).duration(140).reduceMotion(ReduceMotion.System);

/**
 * The card in front, with the edges of the next ones showing below it in
 * their own colours.
 */
export function Deck({
  turn,
  next,
  children,
}: {
  /** Goes up by one per card. */
  turn: number;
  next: MediaItem[];
  children: ReactNode;
}) {
  return (
    <View style={styles.deck}>
      {Array.from({ length: PEEKS }, (_, index) => PEEKS - index).map((depth) => (
        <View
          key={depth}
          pointerEvents="none"
          style={[
            styles.peek,
            {
              top: depth * size.deckStep,
              bottom: (PEEKS - depth) * size.deckStep,
              left: depth * space.md,
              right: depth * space.md,
              opacity: 1 - depth * 0.2,
            },
          ]}
        >
          <CardFrame colouredBy={next[depth - 1]} />
        </View>
      ))}
      <Animated.View
        key={turn}
        entering={turn === 0 ? undefined : uncovered}
        exiting={tossed}
        style={styles.front}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1 },
  peek: { position: "absolute" },
  front: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: PEEKS * size.deckStep,
  },
});
