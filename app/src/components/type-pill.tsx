import { StyleSheet, Text, View } from "react-native";

import { colors, MAX_FONT_SCALE, radius, size, space, type } from "@/lib/theme";

/** Small dark pill naming the kind of title, e.g. "Anime". */
export function TypePill({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.text} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    backgroundColor: colors.pill,
    borderRadius: radius.full,
    paddingVertical: space.sm,
    paddingHorizontal: size.pillPadding,
  },
  text: { ...type.label, color: colors.text },
});
