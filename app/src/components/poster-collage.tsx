import { Image } from "expo-image";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

import { collagePosters } from "@/lib/collage";
import type { Scene } from "@/lib/opening";
import { colors, radius, space } from "@/lib/theme";

// Softens the posters' own lettering, which would compete with the message.
const BLUR = 2;
const LANES = 3;
// The lanes wait for this many posters, but no longer than this. The others
// fade in when they are there.
const ENOUGH_POSTERS = 9;
const PATIENCE_MS = 2500;
// A late frame moves things on by at most this much, instead of making them jump.
const LONGEST_FRAME_MS = 50;
// By this time either scene has everything in place.
const SETTLED_MS = 6000;

interface Size {
  width: number;
  height: number;
}

/**
 * Posters moving behind the opening message, as wide and high as the card. Every
 * position follows from one clock, so stopping the clock stops all of it.
 */
export function PosterCollage({ scene, start }: { scene: Scene; start: number }) {
  const [size, setSize] = useState<Size | null>(null);
  const isFocused = useIsFocused();
  const isStill = useReducedMotion();
  const clock = useSharedValue(isStill ? SETTLED_MS : 0);
  const posters = collagePosters(start);

  useEffect(() => {
    // So that the next start doesn't have to wait for its posters.
    const timer = setTimeout(
      () => void Image.prefetch(collagePosters(start + 1), "memory-disk").catch(() => false),
      SETTLED_MS
    );
    return () => clearTimeout(timer);
  }, [start]);

  const { setActive } = useFrameCallback(({ timeSincePreviousFrame }) => {
    clock.set(clock.get() + Math.min(timeSincePreviousFrame ?? 0, LONGEST_FRAME_MS));
  }, false);
  const isRunning = size !== null && isFocused && !isStill;
  useEffect(() => {
    setActive(isRunning);
    return () => setActive(false);
  }, [isRunning, setActive]);

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
    >
      {size && <Lanes scene={scene} posters={posters} card={size} clock={clock} />}
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
    </View>
  );
}

function Poster({ uri, size, onLoad }: { uri: string; size: Size; onLoad: () => void }) {
  return (
    <Image
      source={{ uri }}
      cachePolicy="memory-disk"
      style={[styles.poster, size]}
      contentFit="cover"
      blurRadius={BLUR}
      transition={200}
      onLoad={onLoad}
      // A browser would drag the picture instead of the card.
      draggable={false}
    />
  );
}

const SLIDE_IN_MS = 1500;
const LANE_DELAY_MS = 180;
const GAP = space.sm;
// Points per second. The lanes differ, so the posters never line up again.
const DRIFT = [11, 15, 9];

/** Three columns or three rows of posters, sliding past each other. */
function Lanes({
  scene,
  posters,
  card,
  clock,
}: {
  scene: Scene;
  posters: string[];
  card: Size;
  /** Milliseconds since the scene began, not counting the time it was off screen. */
  clock: SharedValue<number>;
}) {
  // When they started, by the clock. Null while too few posters are there.
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const loaded = useRef(new Set<string>());

  useEffect(() => {
    const timer = setTimeout(
      () => setStartedAt((current) => current ?? clock.get()),
      PATIENCE_MS
    );
    return () => clearTimeout(timer);
  }, [clock]);

  function countLoaded(uri: string) {
    loaded.current.add(uri);
    if (loaded.current.size >= ENOUGH_POSTERS) setStartedAt((current) => current ?? clock.get());
  }

  return (
    <View style={[styles.lanes, scene === "columns" && styles.sideBySide]}>
      {Array.from({ length: LANES }, (_, lane) => (
        <Lane
          key={lane}
          scene={scene}
          uris={posters.filter((_, index) => index % LANES === lane)}
          lane={lane}
          card={card}
          clock={clock}
          startedAt={startedAt}
          onLoad={countLoaded}
        />
      ))}
    </View>
  );
}

/** A column or row that slides into place, then keeps going slowly without an end. */
function Lane({
  scene,
  uris,
  lane,
  card,
  clock,
  startedAt,
  onLoad,
}: {
  scene: Scene;
  uris: string[];
  lane: number;
  card: Size;
  clock: SharedValue<number>;
  startedAt: number | null;
  onLoad: (uri: string) => void;
}) {
  const isStill = useReducedMotion();
  const isColumn = scene === "columns";
  const across = ((isColumn ? card.width : card.height) - GAP * (LANES - 1)) / LANES;
  const poster: Size = isColumn
    ? { width: across, height: across * 1.5 }
    : { width: across / 1.5, height: across };
  // Along the way it slides.
  const cardLength = isColumn ? card.height : card.width;
  const posterLength = isColumn ? poster.height : poster.width;
  const round = uris.length * (posterLength + GAP);
  // Enough rounds to still cover the card after a whole one has slid past.
  const rounds = Math.ceil(cardLength / round) + 1;
  // Down or to the right. The lanes beside it go the other way.
  const goesForward = lane % 2 === 1;
  const speed = DRIFT[lane % DRIFT.length]!;

  const style = useAnimatedStyle(() => {
    const time = startedAt === null ? 0 : clock.get() - startedAt - lane * LANE_DELAY_MS;
    // The part of the way that is left.
    const left = isStill ? 0 : (1 - Math.max(0, Math.min(1, time / SLIDE_IN_MS))) ** 4;
    const drifted = ((clock.get() / 1000) * speed + lane * posterLength * 0.4) % round;
    // A lane comes in from the side that it moves away from.
    const place =
      (goesForward ? drifted - round : -drifted) + left * (goesForward ? -1 : 1) * cardLength * 1.2;
    return { transform: [isColumn ? { translateY: place } : { translateX: place }] };
  });

  return (
    <Animated.View style={[styles.lane, !isColumn && styles.sideBySide, style]}>
      {Array.from({ length: rounds }, (_, round) =>
        uris.map((uri) => (
          <Poster key={`${round} ${uri}`} uri={uri} size={poster} onLoad={() => onLoad(uri)} />
        ))
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  poster: { borderRadius: radius.sm / 2 },
  lanes: { flex: 1, gap: GAP, overflow: "hidden" },
  lane: { gap: GAP },
  sideBySide: { flexDirection: "row" },
  scrim: { backgroundImage: colors.scrimOpening },
});
