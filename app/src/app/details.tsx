import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { GoogleCredit } from "@/components/google-credit";
import { RoundButton } from "@/components/round-button";
import { TypePill } from "@/components/type-pill";
import type { MediaItem, MediaLink } from "@/lib/api";
import { JUSTWATCH_CREDIT } from "@/lib/credits";
import { findCurrent } from "@/lib/current";
import { metaLine, typeLabel } from "@/lib/labels";
import { openLink } from "@/lib/links";
import { toggleSaved, useSaved } from "@/lib/saved";
import { colors, radius, space, type } from "@/lib/theme";

const GROUPS: { kind: MediaLink["kind"]; title: string }[] = [
  { kind: "stream", title: "stream" },
  { kind: "rent", title: "rent" },
  { kind: "buy", title: "buy" },
];

const POSTER_WIDTH = 120;

// TMDB's provider data comes from JustWatch; AniList links do not, and are
// not region-specific.
const fromJustWatch = (item: MediaItem) => item.type === "movie" || item.type === "series";

const isReadable = (item: MediaItem) => item.type === "manga" || item.type === "book";

// Said when there are no stream, rent or buy links. Books and manga often have
// none, and their source link is enough.
function noLinksMessage(item: MediaItem): string | null {
  if (isReadable(item)) return null;
  return fromJustWatch(item) ? "No streaming info for your region." : "No streaming links listed.";
}

function linkGroups(item: MediaItem) {
  const readable = isReadable(item);
  return GROUPS.map((group) => ({
    ...group,
    title: group.kind === "stream" && readable ? "read" : group.title,
    links: item.links.filter((link) => link.kind === group.kind),
  })).filter((group) => group.links.length > 0);
}

export default function DetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const savedItems = useSaved();
  const savedItem = savedItems.find((entry) => entry.id === id);
  const item = (typeof id === "string" ? findCurrent(id) : undefined) ?? savedItem;

  if (!item) {
    return (
      <View style={styles.missing}>
        <Stack.Screen options={{ title: "details" }} />
        <Text style={styles.body}>{"This title isn't available any more. Pick another one."}</Text>
      </View>
    );
  }

  const groups = linkGroups(item);
  const info = item.links.find((link) => link.kind === "info");
  const saved = savedItem !== undefined;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: "details" }} />
      <View style={styles.header}>
        {item.posterUrl && (
          <Image source={{ uri: item.posterUrl }} style={styles.poster} contentFit="cover" />
        )}
        <View style={styles.headerText}>
          <TypePill label={typeLabel(item)} />
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.meta}>{metaLine(item)}</Text>
          {item.genres.length > 0 && (
            <Text style={styles.meta}>{item.genres.join(", ")}</Text>
          )}
        </View>
      </View>

      <View style={styles.actions}>
        {item.trailer && (
          <RoundButton
            icon="trailer"
            label="trailer"
            onPress={() =>
              item.trailer &&
              router.push({ pathname: "/trailer", params: { videoId: item.trailer.videoId } })
            }
          />
        )}
        <RoundButton
          icon={saved ? "saved" : "save"}
          label={saved ? "saved" : "save"}
          onPress={() => toggleSaved(item)}
          active={saved}
        />
      </View>

      <Text style={styles.body}>{item.synopsis}</Text>

      <Text style={styles.section}>where to find it</Text>
      {groups.length > 0 ? (
        groups.map((group) => (
          <View key={group.kind} style={styles.group}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            <View style={styles.chips}>
              {group.links.map((link) => (
                <Pressable
                  key={`${link.kind}:${link.label}`}
                  onPress={() => openLink(link.url)}
                  accessibilityRole="link"
                  accessibilityLabel={`${group.title} on ${link.label}`}
                  style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
                >
                  <Text style={styles.chipText}>{link.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))
      ) : (
        noLinksMessage(item) && <Text style={styles.meta}>{noLinksMessage(item)}</Text>
      )}
      {info && (
        <Pressable onPress={() => openLink(info.url)} accessibilityRole="link" style={styles.infoLink}>
          <Text style={styles.link}>{info.label}</Text>
        </Pressable>
      )}
      <GoogleCredit item={item} style={styles.googleCredit} />
      {fromJustWatch(item) && groups.length > 0 && (
        <Text style={styles.attribution}>{JUSTWATCH_CREDIT}</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingBottom: space.xxl },
  missing: { flex: 1, backgroundColor: colors.background, padding: space.lg },
  header: { flexDirection: "row", gap: space.md },
  poster: { width: POSTER_WIDTH, aspectRatio: 2 / 3, borderRadius: radius.sm },
  headerText: { flex: 1, gap: space.sm },
  title: { ...type.title, color: colors.text },
  meta: { ...type.label, color: colors.textSecondary },
  actions: { flexDirection: "row", gap: space.lg, marginVertical: space.lg },
  body: { ...type.body, color: colors.textSecondary },
  section: { ...type.heading, color: colors.text, marginTop: space.xl },
  group: { marginTop: space.md },
  groupTitle: { ...type.caption, color: colors.textMuted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.sm },
  chip: {
    backgroundColor: colors.glass,
    borderRadius: radius.full,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
  chipPressed: { backgroundColor: colors.glassPressed },
  chipText: { ...type.label, color: colors.text },
  infoLink: { marginTop: space.lg },
  link: { ...type.label, color: colors.link },
  googleCredit: { marginTop: space.md },
  attribution: { ...type.caption, color: colors.textMuted, marginTop: space.md },
});
