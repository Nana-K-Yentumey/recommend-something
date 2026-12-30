import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import { Icon, type IconName } from "@/components/icon";
import { PressSurface } from "@/components/press-surface";
import { colors, MAX_FONT_SCALE, size, space, type } from "@/lib/theme";

export type Side = "left" | "right";
export const signOf = (side: Side) => (side === "left" ? -1 : 1);

// From here on the button fills in; full means that letting go does it.
const FILL_FROM = 0.75;
// With less height than this for the chosen text size, the title comes up to the
// middle of the card.
const ROOMY_HEIGHT = 720;

/**
 * Skip at the left side of the deck and save at the right. They do what a swipe
 * that way does, and show it: they stay put while the card moves under them, and
 * the one being swiped towards fills in.
 */
export function SideButtons({
  pull,
  isSaved,
  isLocked,
  waiting,
  onPress,
}: {
  /** How far the card is towards leaving: -1 is a skip, 1 is a save. */
  pull: SharedValue<number>;
  isSaved: boolean;
  /** Set while a card is on its way. */
  isLocked: boolean;
  /** The side whose next card is still loading. */
  waiting: Side | null;
  onPress: (side: Side) => void;
}) {
  const { height, fontScale } = useWindowDimensions();
  const isTight = height / fontScale < ROOMY_HEIGHT;
  return (
    <View style={[styles.row, isTight && styles.rowTight]} pointerEvents="box-none">
      <SideButton
        side="left"
        icon="next"
        label="Skip"
        accessibilityLabel="Skip, and show another"
        pull={pull}
        isLocked={isLocked}
        isWaiting={waiting === "left"}
        onPress={onPress}
      />
      <SideButton
        side="right"
        icon={isSaved ? "saved" : "save"}
        label={isSaved ? "Saved" : "Save"}
        accessibilityLabel={isSaved ? "Saved, show another" : "Save, and show another"}
        pull={pull}
        isLocked={isLocked}
        isWaiting={waiting === "right"}
        onPress={onPress}
      />
    </View>
  );
}

function SideButton({
  side,
  icon,
  label,
  accessibilityLabel,
  pull,
  isLocked,
  isWaiting,
  onPress,
}: {
  side: Side;
  icon: IconName;
  label: string;
  accessibilityLabel: string;
  pull: SharedValue<number>;
  isLocked: boolean;
  isWaiting: boolean;
  onPress: (side: Side) => void;
}) {
  const sign = signOf(side);
  const place = useAnimatedStyle(() => {
    const towards = pull.get() * sign;
    return {
      opacity: interpolate(towards, [-0.5, 0], [0.3, 1], "clamp"),
      transform: [{ scale: interpolate(towards, [0, FILL_FROM, 1], [1, 1.05, 1.18], "clamp") }],
    };
  });
  const filled = useAnimatedStyle(() => ({
    opacity: interpolate(pull.get() * sign, [FILL_FROM, 1], [0, 1], "clamp"),
  }));
  return (
    <Animated.View style={place}>
      <Pressable
        onPress={() => onPress(side)}
        disabled={isLocked}
        hitSlop={space.sm}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ busy: isWaiting, disabled: isLocked }}
        style={styles.button}
      >
        {({ pressed }) => (
          <>
            <PressSurface pressed={pressed} style={styles.circle}>
              {isWaiting ? <ActivityIndicator color={colors.text} /> : <Icon name={icon} />}
              <Animated.View style={[styles.filled, filled]}>
                <Icon name={icon} color={colors.actionText} />
              </Animated.View>
            </PressSurface>
            <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: "absolute",
    // Beside the poster, clear of the text below it.
    top: "36%",
    left: space.sm,
    right: space.sm,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  // From the top of the poster.
  rowTight: { top: 88 },
  button: { alignItems: "center", gap: space.xs },
  circle: {
    width: size.roundButton,
    height: size.roundButton,
    borderRadius: size.roundButton / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.sideButton,
  },
  filled: {
    ...StyleSheet.absoluteFill,
    borderRadius: size.roundButton / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.action,
  },
  label: { ...type.label, color: colors.text },
});
