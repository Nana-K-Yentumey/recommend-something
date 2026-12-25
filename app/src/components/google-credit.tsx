import { Image } from "expo-image";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { isGoogleBook, type MediaItem } from "@/lib/api";
import { colors, radius, space } from "@/lib/theme";

// Google's branding rules ask for this image, unaltered, next to its results:
// https://developers.google.com/books/branding
const POWERED_BY_GOOGLE = "https://books.google.com/googlebooks/images/poweredby.png";

/** "Powered by Google" for titles that came from Google Books; nothing for the rest. */
export function GoogleCredit({
  item,
  style,
}: {
  item: Pick<MediaItem, "id">;
  style?: StyleProp<ViewStyle>;
}) {
  if (!isGoogleBook(item)) return null;
  return (
    <View style={[styles.backing, style]}>
      <Image
        source={{ uri: POWERED_BY_GOOGLE }}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="Powered by Google"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // The logo has black lettering, which would disappear on the dark screens.
  backing: {
    alignSelf: "flex-start",
    backgroundColor: colors.action,
    borderRadius: radius.sm,
    paddingVertical: space.xs,
    paddingHorizontal: space.sm,
  },
  logo: { width: 62, height: 30 },
});
