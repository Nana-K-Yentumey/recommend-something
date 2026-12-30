import { StyleSheet, Text } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { Tappable, WIDE_GIVE } from "@/components/tappable";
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
    <Tappable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      give={WIDE_GIVE}
      style={styles.link}
      pressedStyle={styles.pressed}
    >
      <Text style={styles.label}>{label}</Text>
      {value && <Text style={styles.value}>{value}</Text>}
      {icon && <Icon name={icon} color={colors.textMuted} />}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: size.touch, flexDirection: "row", alignItems: "center", gap: space.sm },
  pressed: { opacity: 0.6 },
  label: { ...type.body, color: colors.text, flex: 1 },
  value: { ...type.body, color: colors.textSecondary },
});
