import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { MediaItem, MediaLink } from "@/lib/api";
import { JUSTWATCH_CREDIT } from "@/lib/credits";
import { typeLabel } from "@/lib/labels";
import { colors } from "@/lib/theme";

const GROUPS: { kind: MediaLink["kind"]; title: string }[] = [
  { kind: "stream", title: "Stream" },
  { kind: "rent", title: "Rent" },
  { kind: "buy", title: "Buy" },
];

function open(url: string) {
  WebBrowser.openBrowserAsync(url).catch((error: unknown) => {
    if (__DEV__) console.warn(`Couldn't open ${url}`, error);
  });
}

export function MediaCard({ item }: { item: MediaItem }) {
  const info = item.links.find((link) => link.kind === "info");
  const meta = [
    item.rating !== null ? `Rating ${item.rating} / 10` : null,
    item.length,
  ]
    .filter(Boolean)
    .join(" · ");
  // TMDB's provider data comes from JustWatch; AniList links do not, and
  // are not region-specific.
  const fromJustWatch = item.type === "movie" || item.type === "series";
  const groups = GROUPS.map((group) => ({
    ...group,
    title: group.kind === "stream" && item.type === "manga" ? "Read" : group.title,
    links: item.links.filter((link) => link.kind === group.kind),
  })).filter((group) => group.links.length > 0);

  return (
    <View style={styles.card}>
      {item.posterUrl && (
        <Image
          source={{ uri: item.posterUrl }}
          style={styles.poster}
          contentFit="cover"
          transition={200}
        />
      )}
      <Text style={styles.kind}>{typeLabel(item).toUpperCase()}</Text>
      <Text style={styles.title}>
        {item.title}
        {item.year ? ` (${item.year})` : ""}
      </Text>
      {meta !== "" && <Text style={styles.meta}>{meta}</Text>}
      {item.genres.length > 0 && (
        <Text style={styles.meta}>{item.genres.join(", ")}</Text>
      )}
      <Text style={styles.synopsis}>{item.synopsis}</Text>

      <Text style={styles.section}>Where to find it</Text>
      {groups.length > 0 ? (
        groups.map((group) => (
          <View key={group.kind} style={styles.group}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            <View style={styles.chips}>
              {group.links.map((link) => (
                <Pressable
                  key={`${link.kind}:${link.label}`}
                  onPress={() => open(link.url)}
                  accessibilityRole="link"
                  accessibilityLabel={`${group.title} on ${link.label}`}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <Text style={styles.chipText}>{link.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))
      ) : (
        <Text style={styles.meta}>
          {fromJustWatch
            ? "No streaming info for your region."
            : "No streaming links listed."}
        </Text>
      )}
      {info && (
        <Pressable onPress={() => open(info.url)} accessibilityRole="link">
          <Text style={styles.link}>{info.label}</Text>
        </Pressable>
      )}
      {fromJustWatch && groups.length > 0 && (
        <Text style={styles.attribution}>{JUSTWATCH_CREDIT}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 32,
    width: "100%",
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
  },
  poster: {
    width: "100%",
    aspectRatio: 2 / 3,
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: colors.surfaceRaised,
  },
  kind: { color: colors.accentSoft, fontSize: 12, fontWeight: "700", letterSpacing: 1 },
  title: { color: colors.text, fontSize: 24, fontWeight: "700", marginTop: 4 },
  meta: { color: colors.muted, fontSize: 14, marginTop: 6 },
  synopsis: { color: colors.body, fontSize: 15, lineHeight: 22, marginTop: 12 },
  section: { color: colors.text, fontSize: 16, fontWeight: "600", marginTop: 20 },
  group: { marginTop: 10 },
  groupTitle: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  chip: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipText: { color: colors.body, fontSize: 13 },
  pressed: { opacity: 0.7 },
  link: { color: colors.link, marginTop: 12, fontSize: 14 },
  attribution: { color: colors.faint, fontSize: 11, marginTop: 12 },
});
