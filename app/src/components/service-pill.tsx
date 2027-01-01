import { StyleSheet, Text } from "react-native";

import { Tappable } from "@/components/tappable";
import type { MediaLink } from "@/lib/api";
import { openService } from "@/lib/links";
import { colors, MAX_FONT_SCALE, radius, size, space, type } from "@/lib/theme";

/** Off-white pill naming a service that has the title. A tap opens it there. */
export function ServicePill({ link }: { link: MediaLink }) {
  return (
    <Tappable
      onPress={() => openService(link.url)}
      accessibilityRole="link"
      accessibilityLabel={`Watch on ${link.label}`}
      hitSlop={space.sm}
      outerStyle={styles.place}
      style={styles.pill}
      pressedStyle={styles.pressed}
    >
      <Text style={styles.text} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {`On ${link.label}`}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  // A long name is cut off before it runs into the trailer button.
  place: { flexShrink: 1 },
  pill: {
    backgroundColor: colors.action,
    borderRadius: radius.full,
    paddingVertical: space.sm,
    paddingHorizontal: size.pillPadding,
  },
  pressed: { backgroundColor: colors.actionPressed },
  text: { ...type.label, color: colors.actionText },
});
