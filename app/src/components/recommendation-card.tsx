import { Image, type ImageProps } from "expo-image";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { GoogleCredit } from "@/components/google-credit";
import { RoundButton } from "@/components/round-button";
import { TypePill } from "@/components/type-pill";
import type { MediaItem } from "@/lib/api";
import { coverCache } from "@/lib/covers";
import { metaLine, typeLabel } from "@/lib/labels";
import { colors, radius, size, space, type } from "@/lib/theme";

// High enough that the backdrop reads as colour, not as a second poster.
const BACKDROP_BLUR = 60;

/** The full-height card: rounded, dark, with room for a backdrop. */
export function CardFrame({
  backdropUrl,
  backdropCache,
  children,
}: {
  backdropUrl?: string | null;
  backdropCache?: ImageProps["cachePolicy"];
  children: ReactNode;
}) {
  return (
    <View style={styles.card}>
      {backdropUrl && (
        <>
          <Image
            source={{ uri: backdropUrl }}
            cachePolicy={backdropCache}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            blurRadius={BACKDROP_BLUR}
          />
          <View style={[StyleSheet.absoluteFill, styles.scrim]} />
        </>
      )}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

export function RecommendationCard({
  item,
  saved,
  onDetails,
  onTrailer,
  onToggleSave,
}: {
  item: MediaItem;
  saved: boolean;
  onDetails: () => void;
  onTrailer: () => void;
  onToggleSave: () => void;
}) {
  const meta = metaLine(item);
  return (
    <CardFrame backdropUrl={item.posterUrl} backdropCache={coverCache(item)}>
      <View style={styles.topRow}>
        <TypePill label={typeLabel(item)} />
        <GoogleCredit item={item} />
      </View>
      <View style={styles.posterArea}>
        {item.posterUrl && (
          <Image
            source={{ uri: item.posterUrl }}
            cachePolicy={coverCache(item)}
            style={styles.poster}
            contentFit="contain"
            transition={200}
            accessibilityLabel={`Poster for ${item.title}`}
          />
        )}
      </View>
      {meta !== "" && <Text style={styles.meta}>{meta}</Text>}
      <Text style={styles.title} numberOfLines={3}>
        {item.title}
      </Text>
      <View style={styles.actions}>
        <RoundButton icon="details" label="details" onPress={onDetails} />
        {item.trailer && (
          <RoundButton icon="trailer" label="trailer" onPress={onTrailer} large />
        )}
        <RoundButton
          icon={saved ? "saved" : "save"}
          label={saved ? "saved" : "save"}
          onPress={onToggleSave}
          active={saved}
        />
      </View>
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  scrim: { backgroundColor: colors.scrim },
  content: { flex: 1, padding: space.lg },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  posterArea: { flex: 1, marginVertical: space.lg },
  poster: { flex: 1, borderRadius: radius.md },
  meta: { ...type.meta, color: colors.textSecondary, marginBottom: space.sm },
  title: { ...type.display, color: colors.text },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-end",
    gap: space.xl,
    marginTop: space.xl,
    // Keeps the row above the floating action button in the card's corner.
    marginBottom: size.floatingAction,
  },
});
