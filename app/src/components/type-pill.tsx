import { StyleSheet, Text, View } from "react-native";

import { colors, radius, space, type } from "@/lib/theme";

/** Small translucent pill naming the kind of title, e.g. "anime". */
export function TypePill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    backgroundColor: colors.glass,
    borderRadius: radius.full,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
  text: { ...type.label, color: colors.text },
});
