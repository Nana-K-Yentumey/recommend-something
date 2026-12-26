import { StyleSheet, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import { Icon, type IconName } from "@/components/icon";
import { colors, size, space } from "@/lib/theme";

// Quiet enough at rest not to compete with the poster.
const REST_OPACITY = 0.4;
// From here on the hint fills in; full means that letting go does it.
const FILL_FROM = 0.75;

/**
 * An icon at each side of the deck: skip on the left, save on the right, the
 * same icons as on the buttons. They stay put while the card moves under them,
 * so the one being swiped towards is always on the screen.
 */
export function SwipeHints({ pull, isSaved }: { pull: SharedValue<number>; isSaved: boolean }) {
  return (
    // The buttons say the same to a screen reader.
    <View
      style={styles.hints}
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    >
      <Hint icon="next" sign={-1} pull={pull} />
      <Hint icon={isSaved ? "saved" : "save"} sign={1} pull={pull} />
    </View>
  );
}

function Hint({
  icon,
  sign,
  pull,
}: {
  icon: IconName;
  /** -1 on the left, 1 on the right. */
  sign: -1 | 1;
  /** How far the card is towards leaving: -1 is a skip, 1 is a save. */
  pull: SharedValue<number>;
}) {
  const hint = useAnimatedStyle(() => {
    const towards = pull.get() * sign;
    return {
      opacity: interpolate(towards, [-0.5, 0, 0.5], [0, REST_OPACITY, 1], "clamp"),
      transform: [
        { translateX: -sign * interpolate(towards, [0, 1], [0, space.md], "clamp") },
        { scale: interpolate(towards, [0, FILL_FROM, 1], [1, 1.1, 1.35], "clamp") },
      ],
    };
  });
  const circle = useAnimatedStyle(() => ({
    opacity: interpolate(pull.get() * sign, [0, 0.5], [0, 1], "clamp"),
  }));
  const filled = useAnimatedStyle(() => ({
    opacity: interpolate(pull.get() * sign, [FILL_FROM, 1], [0, 1], "clamp"),
  }));
  return (
    <Animated.View style={[styles.hint, hint]}>
      <Animated.View style={[styles.circle, styles.dim, circle]} />
      <Icon name={icon} size={size.hintIcon} />
      <Animated.View style={[styles.circle, styles.filled, filled]}>
        <Icon name={icon} size={size.hintIcon} color={colors.actionText} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hints: {
    position: "absolute",
    // Beside the poster, clear of the text and the buttons.
    top: "34%",
    left: space.xs,
    right: space.xs,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  hint: {
    width: size.hint,
    height: size.hint,
    alignItems: "center",
    justifyContent: "center",
  },
  circle: {
    ...StyleSheet.absoluteFill,
    borderRadius: size.hint / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  dim: { backgroundColor: colors.pill },
  filled: { backgroundColor: colors.action },
});
