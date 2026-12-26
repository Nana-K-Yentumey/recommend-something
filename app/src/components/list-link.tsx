import { Pressable, StyleSheet, Text } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { colors, size, space, type } from "@/lib/theme";

/** A full-width line of text that does something when tapped. */
export function ListLink({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value?: string;
  icon?: IconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.label}>{label}</Text>
      {value && <Text style={styles.value}>{value}</Text>}
      {icon && <Icon name={icon} color={colors.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: size.touch, flexDirection: "row", alignItems: "center", gap: space.sm },
  pressed: { opacity: 0.6 },
  label: { ...type.body, color: colors.text, flex: 1 },
  value: { ...type.body, color: colors.textSecondary },
});
