import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { colors, size, space } from "@/lib/theme";

/** The off-white round button for the screen's main action. */
export function FloatingAction({
  icon,
  label,
  onPress,
  busy = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      {busy ? (
        <ActivityIndicator color={colors.actionText} />
      ) : (
        <Icon name={icon} color={colors.actionText} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    right: space.lg,
    bottom: space.lg,
    width: size.floatingAction,
    height: size.floatingAction,
    borderRadius: size.floatingAction / 2,
    backgroundColor: colors.action,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.85 },
});
