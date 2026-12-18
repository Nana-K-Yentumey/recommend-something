import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { colors, size, space, type } from "@/lib/theme";

/** A translucent circle with an icon and a lowercase label under it. */
export function RoundButton({
  icon,
  label,
  onPress,
  large = false,
  active = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  large?: boolean;
  active?: boolean;
}) {
  const diameter = large ? size.roundButtonLarge : size.roundButton;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={styles.wrapper}
    >
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.circle,
              { width: diameter, height: diameter, borderRadius: diameter / 2 },
              { backgroundColor: active ? colors.glassActive : pressed ? colors.glassPressed : colors.glass },
            ]}
          >
            <Icon
              name={icon}
              size={large ? size.iconLarge : size.icon}
              color={active ? colors.actionText : colors.text}
            />
          </View>
          <Text style={styles.label}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: "center", gap: space.sm },
  circle: { alignItems: "center", justifyContent: "center" },
  label: { ...type.label, color: colors.textSecondary },
});
