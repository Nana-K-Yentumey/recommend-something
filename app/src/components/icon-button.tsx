import { Pressable, StyleSheet, Text } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { colors, MAX_FONT_SCALE, radius, size, space, type } from "@/lib/theme";

/** An icon, with a word beside it if there is room, and a full-size touch target. */
export function IconButton({
  icon,
  label,
  text,
  onPress,
}: {
  icon: IconName;
  /** For screen readers. Starts with `text`, if there is one. */
  label: string;
  text?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} />
      {text && (
        <Text style={styles.text} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {text}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: size.touch,
    height: size.touch,
    flexDirection: "row",
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { ...type.label, color: colors.text },
  pressed: { backgroundColor: colors.glass },
});
