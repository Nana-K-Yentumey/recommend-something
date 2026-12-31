import { Image } from "expo-image";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import type { MediaItem } from "@/lib/api";
import { coverCache } from "@/lib/covers";
import { colors, radius, space } from "@/lib/theme";

// High enough that the backdrop reads as colour, not as a second poster.
const BACKDROP_BLUR = 60;

/** A full-height card, coloured by a title's blurred poster if it is given one. */
export function CardFrame({
  colouredBy,
  backdrop,
  children,
}: {
  colouredBy?: Pick<MediaItem, "id" | "posterUrl">;
  /** Drawn over that colour, behind the content. */
  backdrop?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View style={styles.card}>
      {colouredBy?.posterUrl && (
        <>
          <Image
            source={{ uri: colouredBy.posterUrl }}
            cachePolicy={coverCache(colouredBy)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            blurRadius={BACKDROP_BLUR}
            // A browser would drag the picture instead of the card.
            draggable={false}
          />
          <View style={[StyleSheet.absoluteFill, styles.scrim]} />
        </>
      )}
      {backdrop}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  scrim: { backgroundColor: colors.scrim, backgroundImage: colors.scrimBelow },
  content: { flex: 1, padding: space.lg },
});
