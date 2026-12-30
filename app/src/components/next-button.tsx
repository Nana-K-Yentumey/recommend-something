import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { Icon } from "@/components/icon";
import { PressSurface } from "@/components/press-surface";
import { colors, MAX_FONT_SCALE, size, space, type } from "@/lib/theme";

/** The large off-white button that deals the first card. */
export function NextButton({
  onPress,
  busy,
  waiting,
}: {
  onPress: () => void;
  busy: boolean;
  /** Shows that the next pick is still loading. */
  waiting: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel="Pick one for me"
      accessibilityState={{ busy, disabled: busy }}
      style={styles.wrapper}
    >
      {({ pressed }) => (
        <>
          <PressSurface pressed={pressed} style={styles.button}>
            {waiting ? (
              <ActivityIndicator color={colors.actionText} />
            ) : (
              <Icon name="next" size={size.iconLarge} color={colors.actionText} />
            )}
          </PressSurface>
          <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Pick one
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: "center", gap: space.xs },
  button: {
    width: size.nextButton,
    height: size.nextButton,
    borderRadius: size.nextButton / 2,
    backgroundColor: colors.action,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { ...type.label, color: colors.text },
});
