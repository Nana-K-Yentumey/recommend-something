import { Image } from "expo-image";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { CardFrame } from "@/components/card-frame";
import { GoogleCredit } from "@/components/google-credit";
import { Icon } from "@/components/icon";
import { RoundButton } from "@/components/round-button";
import { TypePill } from "@/components/type-pill";
import type { MediaItem } from "@/lib/api";
import { coverCache } from "@/lib/covers";
import type { Mark } from "@/lib/history";
import { genreLine, metaLine, typeLabel } from "@/lib/labels";
import { colors, MAX_FONT_SCALE, radius, space, type } from "@/lib/theme";

// Below this window height the full-size title leaves no room for the poster.
const SHORT_SCREEN = 720;
// Longer titles than this don't fit three lines at full size.
const LONG_TITLE = 24;

export function RecommendationCard({
  item,
  saved,
  mark,
  busy,
  nextButton,
  onDetails,
  onTrailer,
  onToggleSave,
  onMark,
}: {
  item: MediaItem;
  saved: boolean;
  mark: Mark | null;
  busy: boolean;
  nextButton: ReactNode;
  onDetails: () => void;
  onTrailer: () => void;
  onToggleSave: () => void;
  onMark: (mark: Mark) => void;
}) {
  const short = useWindowDimensions().height < SHORT_SCREEN;
  const meta = metaLine(item);
  const genres = genreLine(item);
  return (
    <CardFrame colouredBy={item}>
      <View style={styles.topRow}>
        <TypePill label={typeLabel(item)} />
        <GoogleCredit item={item} />
        {item.trailer && (
          <Pressable
            onPress={onTrailer}
            accessibilityRole="button"
            accessibilityLabel="Watch the trailer"
            hitSlop={space.sm}
            style={({ pressed }) => [styles.trailer, pressed && styles.trailerPressed]}
          >
            <Icon name="trailer" size={20} />
            <Text style={styles.trailerText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              trailer
            </Text>
          </Pressable>
        )}
      </View>
      <Pressable
        onPress={onDetails}
        accessibilityRole="button"
        accessibilityLabel={[item.title, typeLabel(item), genres, meta].filter(Boolean).join(", ")}
        accessibilityHint="Opens the details and where to find it"
        style={styles.about}
      >
        <View style={styles.posterArea}>
          {item.posterUrl && (
            <Image
              source={{ uri: item.posterUrl }}
              cachePolicy={coverCache(item)}
              style={styles.poster}
              contentFit="contain"
              transition={200}
              // A browser would drag the picture instead of the card.
              draggable={false}
            />
          )}
        </View>
        {genres !== "" && !short && (
          <Text style={styles.genres} maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={1}>
            {genres}
          </Text>
        )}
        {meta !== "" && (
          <Text style={styles.meta} maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={1}>
            {meta}
          </Text>
        )}
        <View style={styles.titleRow}>
          <Text
            style={[styles.title, (short || item.title.length > LONG_TITLE) && type.displaySmall]}
            numberOfLines={short ? 2 : 3}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {item.title}
          </Text>
          <Icon name="details" color={colors.textSecondary} />
        </View>
      </Pressable>
      <View style={styles.actions}>
        <RoundButton
          icon={saved ? "saved" : "save"}
          label={saved ? "saved" : "save"}
          onPress={onToggleSave}
          active={saved}
        />
        <RoundButton
          icon="seen"
          label="seen it"
          onPress={() => onMark("seen")}
          active={mark === "seen"}
          disabled={busy}
        />
        <RoundButton
          icon="hide"
          label="not for me"
          onPress={() => onMark("hidden")}
          active={mark === "hidden"}
          disabled={busy}
        />
        {nextButton}
      </View>
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: space.sm,
  },
  trailer: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.sm,
    paddingLeft: space.sm,
    paddingRight: space.md,
    borderRadius: radius.full,
    backgroundColor: colors.pill,
  },
  trailerPressed: { backgroundColor: colors.glassPressed },
  trailerText: { ...type.label, color: colors.text },
  about: { flex: 1 },
  posterArea: { flex: 1, marginVertical: space.md },
  poster: { flex: 1 },
  genres: { ...type.meta, color: colors.text },
  meta: { ...type.meta, color: colors.textSecondary, marginBottom: space.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { ...type.display, color: colors.text, flex: 1 },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    // Puts the labels on one line; the main button stands taller.
    alignItems: "flex-end",
    marginTop: space.md,
  },
});
