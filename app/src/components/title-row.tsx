import { Image } from "expo-image";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { GoogleCredit } from "@/components/google-credit";
import { Tappable, WIDE_GIVE } from "@/components/tappable";
import type { MediaItem } from "@/lib/api";
import { coverCache } from "@/lib/covers";
import { openDetails } from "@/lib/current";
import { metaLine, typeLabel } from "@/lib/labels";
import { colors, radius, space, type } from "@/lib/theme";

const THUMBNAIL_WIDTH = 60;

/** A title in a list: tapping it opens the details, `action` sits beside it. */
export function TitleRow({
  item,
  note,
  action,
}: {
  item: MediaItem;
  /** Said in place of the year and length, e.g. "seen it". */
  note?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <Tappable
        onPress={() => openDetails(item)}
        accessibilityRole="button"
        accessibilityLabel={[item.title, typeLabel(item), note].filter(Boolean).join(", ")}
        give={WIDE_GIVE}
        outerStyle={styles.place}
        style={styles.details}
        pressedStyle={styles.pressed}
      >
        <Image
          source={item.posterUrl ? { uri: item.posterUrl } : null}
          cachePolicy={coverCache(item)}
          style={styles.thumbnail}
          contentFit="cover"
        />
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {[typeLabel(item), note ?? metaLine(item)].filter(Boolean).join(", ")}
          </Text>
          <GoogleCredit item={item} />
        </View>
      </Tappable>
      {/* Beside the row's button, not inside it: screen readers can't reach a nested one. */}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  place: { flex: 1 },
  details: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderRadius: radius.sm,
  },
  pressed: { backgroundColor: colors.surface },
  thumbnail: {
    width: THUMBNAIL_WIDTH,
    aspectRatio: 2 / 3,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  text: { flex: 1, gap: space.xs },
  title: { ...type.heading, color: colors.text },
  meta: { ...type.caption, color: colors.textSecondary },
});
