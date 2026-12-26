import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { colors, MAX_FONT_SCALE, size, space, type } from "@/lib/theme";

/** A translucent circle with an icon and a lowercase label under it. */
export function RoundButton({
  icon,
  label,
  onPress,
  active,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** Set for buttons that stay on or off; leave out for one-off actions. */
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      style={styles.wrapper}
    >
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.circle,
              pressed && styles.circlePressed,
              active && styles.circleActive,
            ]}
          >
            <Icon name={icon} color={active ? colors.actionText : colors.text} />
          </View>
          <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: "center", gap: space.sm },
  circle: {
    width: size.roundButton,
    height: size.roundButton,
    borderRadius: size.roundButton / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.glass,
  },
  circlePressed: { backgroundColor: colors.glassPressed },
  circleActive: { backgroundColor: colors.action },
  label: { ...type.label, color: colors.textSecondary },
});
