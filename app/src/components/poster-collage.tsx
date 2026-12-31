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
const COLUMNS = 3;
// The columns wait for this many posters, but no longer than this. The others
// fade in when they are there.
const ENOUGH_POSTERS = 9;
const PATIENCE_MS = 2500;
// A late frame moves things on by at most this much, instead of making them jump.
const LONGEST_FRAME_MS = 50;
// By this time both scenes have everything in place.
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
      {size &&
        (scene === "wind" ? (
          <Wind posters={posters} card={size} clock={clock} />
        ) : (
          <Columns posters={posters} card={size} clock={clock} />
        ))}
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
    </View>
  );
}

interface SceneProps {
  posters: string[];
  card: Size;
  /** Milliseconds since the scene began, not counting the time it was off screen. */
  clock: SharedValue<number>;
}

function Poster({ uri, height, onLoad }: { uri: string; height: number; onLoad?: () => void }) {
  return (
    <Image
      source={{ uri }}
      cachePolicy="memory-disk"
      style={[styles.poster, { height }]}
      contentFit="cover"
      blurRadius={BLUR}
      transition={200}
      onLoad={onLoad}
      // A browser would drag the picture instead of the card.
      draggable={false}
    />
  );
}

const FLIGHT_MS = 1150;
const LAND_MS = 240;
const BETWEEN_MS = 105;

/** The same "random" number between -1 and 1 for the same seed. */
function scatter(seed: number): number {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

/** When a poster takes off, and how many did before it. */
interface TakeOff {
  at: number;
  order: number;
}

/** Posters that the wind carries onto the card one by one, as soon as each has loaded. */
function Wind({ posters, card, clock }: SceneProps) {
  const last = useRef<TakeOff>({ at: -BETWEEN_MS, order: 0 });
  const nextTakeOff = (): TakeOff => {
    const { at, order } = last.current;
    last.current = { at: Math.max(clock.get(), at + BETWEEN_MS), order: order + 1 };
    return last.current;
  };
  return (
    <View style={styles.wind}>
      {posters.map((uri, index) => (
        <BlownPoster
          key={uri}
          uri={uri}
          index={index}
          count={posters.length}
          card={card}
          clock={clock}
          nextTakeOff={nextTakeOff}
        />
      ))}
    </View>
  );
}

/** A poster carried in from far behind the card, until it sticks to it. */
function BlownPoster({
  uri,
  index,
  count,
  card,
  clock,
  nextTakeOff,
}: {
  uri: string;
  index: number;
  count: number;
  card: Size;
  clock: SharedValue<number>;
  nextTakeOff: () => TakeOff;
}) {
  const [takeOff, setTakeOff] = useState<TakeOff | null>(null);
  const isStill = useReducedMotion();
  const rows = count / COLUMNS;
  // Steps through the places out of order, so the card doesn't fill up row by row.
  const place = (index * 4) % count;
  const column = place % COLUMNS;
  const row = Math.floor(place / COLUMNS);
  // Larger than its share of the card, so that the edges overlap.
  const height = Math.max((card.height / rows) * 1.45, (card.width / COLUMNS) * 1.95);
  const width = (height * 2) / 3;
  const left = ((column + 0.5 + scatter(index + 1) * 0.14) * card.width) / COLUMNS - width / 2;
  const top = ((row + 0.5 + scatter(index + 31) * 0.12) * card.height) / rows - height / 2;
  const tilt = scatter(index + 61) * 9;
  const phase = scatter(index + 91) * Math.PI;
  const fromX = card.width * (0.95 + scatter(index + 121) * 0.25);
  const fromY = card.height * (-0.3 + scatter(index + 151) * 0.3);

  const startsAt = takeOff && (isStill ? 0 : takeOff.at);
  const style = useAnimatedStyle(() => {
    const time = startsAt === null ? 0 : clock.get() - startsAt;
    const flight = Math.max(0, Math.min(1, time / FLIGHT_MS));
    const landing = Math.max(0, Math.min(1, (time - FLIGHT_MS) / LAND_MS));
    // The part of the way that is left.
    const left = (1 - flight) ** 2.2;
    const flutter = left * Math.sin(flight * 11 + phase);
    // Once it sticks, a gust now and then still lifts it, going from right to left.
    const wave = Math.sin(clock.get() / 1100 + column * 0.9 + row * 0.35);
    const gust = landing * Math.max(0, wave) ** 3;
    return {
      opacity: Math.min(1, flight * 5),
      transform: [
        { perspective: 700 },
        { translateX: left * fromX },
        { translateY: left * fromY + flutter * 70 },
        { rotateX: `${flutter * 65 + gust * 9}deg` },
        { rotateY: `${left * 75 * Math.cos(flight * 8 + phase)}deg` },
        { rotateZ: `${tilt + left * 50 + gust * 1.2}deg` },
        // A little too close at the end, then pressed flat against the card.
        { scale: 0.2 + 0.92 * (1 - left) - 0.12 * landing * (2 - landing) + gust * 0.025 },
      ],
    };
  });

  return (
    <Animated.View style={[styles.blown, { left, top, width, zIndex: takeOff?.order }, style]}>
      <Poster
        uri={uri}
        height={height}
        onLoad={() => setTakeOff((current) => current ?? nextTakeOff())}
      />
    </Animated.View>
  );
}

const SLIDE_IN_MS = 1500;
const COLUMN_DELAY_MS = 180;
const GAP = space.sm;
// Points per second. The columns differ, so the posters never line up again.
const DRIFT = [11, 15, 9];

/** Columns of posters sliding past each other. */
function Columns({ posters, card, clock }: SceneProps) {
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
    <View style={styles.columns}>
      {Array.from({ length: COLUMNS }, (_, column) => (
        <SlidingColumn
          key={column}
          uris={posters.filter((_, index) => index % COLUMNS === column)}
          column={column}
          card={card}
          clock={clock}
          startedAt={startedAt}
          onLoad={countLoaded}
        />
      ))}
    </View>
  );
}

/** A column that slides into place, then keeps going slowly without an end. */
function SlidingColumn({
  uris,
  column,
  card,
  clock,
  startedAt,
  onLoad,
}: {
  uris: string[];
  column: number;
  card: Size;
  clock: SharedValue<number>;
  startedAt: number | null;
  onLoad: (uri: string) => void;
}) {
  const isStill = useReducedMotion();
  const width = (card.width - GAP * (COLUMNS - 1)) / COLUMNS;
  const height = width * 1.5;
  const round = uris.length * (height + GAP);
  // Enough rounds to still cover the card after a whole one has slid past.
  const rounds = Math.ceil(card.height / round) + 1;
  const goesDown = column % 2 === 1;
  const speed = DRIFT[column % DRIFT.length]!;

  const style = useAnimatedStyle(() => {
    const time = startedAt === null ? 0 : clock.get() - startedAt - column * COLUMN_DELAY_MS;
    // The part of the way that is left.
    const left = isStill ? 0 : (1 - Math.max(0, Math.min(1, time / SLIDE_IN_MS))) ** 4;
    const drifted = ((clock.get() / 1000) * speed + column * height * 0.4) % round;
    const y = goesDown ? drifted - round : -drifted;
    // Up means it comes from below, and the other way around.
    return { transform: [{ translateY: y + left * (goesDown ? -1 : 1) * card.height * 1.2 }] };
  });

  return (
    <Animated.View style={[styles.column, { width }, style]}>
      {Array.from({ length: rounds }, (_, round) =>
        uris.map((uri) => (
          <Poster key={`${round} ${uri}`} uri={uri} height={height} onLoad={() => onLoad(uri)} />
        ))
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  poster: { width: "100%", borderRadius: radius.sm / 2 },
  // Its own stack, so that no poster rises above the scrim.
  wind: { ...StyleSheet.absoluteFill, zIndex: 0, overflow: "hidden" },
  blown: { position: "absolute" },
  columns: { flex: 1, flexDirection: "row", gap: GAP, overflow: "hidden" },
  column: { gap: GAP },
  scrim: { backgroundImage: colors.scrimOpening },
});
