import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { MediaItem, MediaLink } from "@/lib/api";

const JUSTWATCH_CREDIT = "Streaming availability data provided by JustWatch.";

const GROUPS: { kind: MediaLink["kind"]; title: string }[] = [
  { kind: "stream", title: "Stream" },
  { kind: "rent", title: "Rent" },
  { kind: "buy", title: "Buy" },
];

function open(url: string) {
  WebBrowser.openBrowserAsync(url).catch(() => {});
}

export function MediaCard({ item }: { item: MediaItem }) {
  const info = item.links.find((l) => l.kind === "info");
  const meta = [
    item.rating !== null ? `Rating ${item.rating} / 10` : null,
    item.length,
  ]
    .filter(Boolean)
    .join(" · ");
  // TMDB's provider data comes from JustWatch; AniList links do not, and
  // are not region-specific.
  const fromJustWatch = item.type === "movie" || item.type === "series";
  const groups = GROUPS.map((g) => ({
    ...g,
    title: g.kind === "stream" && item.type === "manga" ? "Read" : g.title,
    links: item.links.filter((l) => l.kind === g.kind),
  })).filter((g) => g.links.length > 0);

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
      <Text style={styles.kind}>{item.type.toUpperCase()}</Text>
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
        groups.map((g) => (
          <View key={g.kind} style={styles.group}>
            <Text style={styles.groupTitle}>{g.title}</Text>
            <View style={styles.chips}>
              {g.links.map((l) => (
                <Pressable
                  key={`${l.kind}:${l.label}`}
                  onPress={() => open(l.url)}
                  accessibilityRole="link"
                  accessibilityLabel={`${g.title} on ${l.label}`}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <Text style={styles.chipText}>{l.label}</Text>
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
    backgroundColor: "#1a1d24",
    borderRadius: 16,
    padding: 16,
  },
  poster: {
    width: "100%",
    aspectRatio: 2 / 3,
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: "#262a33",
  },
  kind: { color: "#a29bfe", fontSize: 12, fontWeight: "700", letterSpacing: 1 },
  title: { color: "#fff", fontSize: 24, fontWeight: "700", marginTop: 4 },
  meta: { color: "#b2b7c2", fontSize: 14, marginTop: 6 },
  synopsis: { color: "#dfe3ea", fontSize: 15, lineHeight: 22, marginTop: 12 },
  section: { color: "#fff", fontSize: 16, fontWeight: "600", marginTop: 20 },
  group: { marginTop: 10 },
  groupTitle: { color: "#b2b7c2", fontSize: 12, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  chip: {
    backgroundColor: "#262a33",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipText: { color: "#dfe3ea", fontSize: 13 },
  pressed: { opacity: 0.7 },
  link: { color: "#74b9ff", marginTop: 12, fontSize: 14 },
  attribution: { color: "#6b7280", fontSize: 11, marginTop: 12 },
});