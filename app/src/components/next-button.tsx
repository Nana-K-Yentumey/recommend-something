import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Icon } from "@/components/icon";
import { colors, size } from "@/lib/theme";

/** The off-white round button for the app's main action: the next pick. */
export function NextButton({
  label,
  onPress,
  busy,
}: {
  label: string;
  onPress: () => void;
  busy: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
    >
      {({ pressed }) => (
        <View style={[styles.button, pressed && styles.pressed]}>
          {busy ? (
            <ActivityIndicator color={colors.actionText} />
          ) : (
            <Icon name="next" size={size.iconLarge} color={colors.actionText} />
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.nextButton,
    height: size.nextButton,
    borderRadius: size.nextButton / 2,
    backgroundColor: colors.action,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { transform: [{ scale: 0.94 }] },
});
