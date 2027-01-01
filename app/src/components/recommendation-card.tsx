import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { CardFrame } from "@/components/card-frame";
import { GoogleCredit } from "@/components/google-credit";
import { Icon } from "@/components/icon";
import { RoundButton } from "@/components/round-button";
import { ServicePill } from "@/components/service-pill";
import { Tappable } from "@/components/tappable";
import { TypePill } from "@/components/type-pill";
import type { MediaItem } from "@/lib/api";
import { useColumnWidth } from "@/lib/column";
import { coverCache } from "@/lib/covers";
import type { Mark } from "@/lib/history";
import { genreLine, metaLine, typeLabel } from "@/lib/labels";
import { streamingLink } from "@/lib/links";
import { useRoom } from "@/lib/room";
import { colors, MAX_FONT_SCALE, radius, size, space, type } from "@/lib/theme";

// The text takes its height from the poster, so with less room than this, some of it
// goes. In between, the title is smaller, and one that needs three lines takes the
// place of the synopsis.
const ROOM_FOR = { everything: 760, synopsis: 690, genres: 640 };
// Longer titles than this don't fit three lines at full size.
const LONG_TITLE = 24;
// Longer ones than this don't fit two lines at the smaller size either.
const VERY_LONG_TITLE = 32;
// Narrower than this, at the chosen text size, the trailer button loses its word, so
// that the name of the service fits.
const ROOMY_WIDTH = 360;

export function RecommendationCard({
  item,
  mark,
  busy,
  onDetails,
  onTrailer,
  onMark,
}: {
  item: MediaItem;
  mark: Mark | null;
  busy: boolean;
  onDetails: () => void;
  onTrailer: () => void;
  onMark: (mark: Mark) => void;
}) {
  const room = useRoom();
  const isWide = useColumnWidth() / useWindowDimensions().fontScale >= ROOMY_WIDTH;
  const hasBigTitle = room >= ROOM_FOR.everything && item.title.length <= LONG_TITLE;
  const showsSynopsis =
    item.synopsis !== "" &&
    room >= (item.title.length > VERY_LONG_TITLE ? ROOM_FOR.everything : ROOM_FOR.synopsis);
  const meta = metaLine(item);
  const genres = genreLine(item);
  const service = streamingLink(item);
  return (
    <CardFrame colouredBy={item}>
      <View style={styles.topRow}>
        <View style={styles.pills}>
          <TypePill label={typeLabel(item)} />
          {service && <ServicePill link={service} />}
        </View>
        <GoogleCredit item={item} />
        {item.trailer && (
          <Tappable
            onPress={onTrailer}
            accessibilityRole="button"
            accessibilityLabel="Watch the trailer"
            hitSlop={space.sm}
            style={[styles.trailer, isWide && styles.trailerWithWord]}
            pressedStyle={styles.trailerPressed}
          >
            <Icon name="trailer" size={20} />
            {isWide && (
              <Text style={styles.trailerText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                Trailer
              </Text>
            )}
          </Tappable>
        )}
      </View>
      <Pressable
        onPress={onDetails}
        accessibilityRole="button"
        accessibilityLabel={[item.title, typeLabel(item), genres, meta, item.synopsis]
          .filter(Boolean)
          .join(", ")}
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
        {genres !== "" && room >= ROOM_FOR.genres && (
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
            style={[styles.title, !hasBigTitle && type.displaySmall]}
            numberOfLines={room >= ROOM_FOR.synopsis ? 3 : 2}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {item.title}
          </Text>
          <Icon name="details" color={colors.textSecondary} />
        </View>
        {showsSynopsis && (
          <Text style={styles.synopsis} maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={2}>
            {item.synopsis}
          </Text>
        )}
      </Pressable>
      <View style={styles.actions}>
        <RoundButton
          icon="seen"
          label="Seen it"
          onPress={() => onMark("seen")}
          active={mark === "seen"}
          disabled={busy}
        />
        <RoundButton
          icon="hide"
          label="Not for me"
          onPress={() => onMark("hidden")}
          active={mark === "hidden"}
          disabled={busy}
        />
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
  pills: { flexDirection: "row", gap: space.sm, flexShrink: 1 },
  trailer: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.full,
    backgroundColor: colors.pill,
  },
  trailerWithWord: { paddingRight: size.pillPadding },
  trailerPressed: { backgroundColor: colors.glassPressed },
  trailerText: { ...type.label, color: colors.text },
  about: { flex: 1 },
  posterArea: {
    flex: 1,
    marginVertical: space.md,
    // Leaves the sides to the skip and save buttons.
    marginHorizontal: size.roundButton - space.md + space.xs,
  },
  poster: { flex: 1 },
  genres: { ...type.meta, color: colors.text },
  meta: { ...type.meta, color: colors.textSecondary, marginBottom: space.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { ...type.display, color: colors.text, flex: 1 },
  synopsis: { ...type.meta, color: colors.textSecondary, marginTop: space.sm },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: space.xl,
    marginTop: space.md,
  },
});
