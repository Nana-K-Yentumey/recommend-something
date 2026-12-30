import { StyleSheet, Text } from "react-native";

import { Tappable } from "@/components/tappable";
import { colors, MAX_FONT_SCALE, radius, size, space, type } from "@/lib/theme";

/** A choice that can be switched on or off, on its own or in a group. */
export function Chip({
  label,
  selected,
  onPress,
  role = "checkbox",
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** "checkbox" when several can be on, "tab" when exactly one is. */
  role?: "checkbox" | "tab";
}) {
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={role === "tab" ? { selected } : { checked: selected }}
      style={[styles.chip, selected && styles.selected]}
      pressedStyle={!selected && styles.pressed}
    >
      <Text
        style={[styles.label, selected && styles.labelSelected]}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {label}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: size.touch,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.glassPressed },
  selected: { backgroundColor: colors.action },
  label: { ...type.label, color: colors.textSecondary },
  labelSelected: { color: colors.actionText },
});
