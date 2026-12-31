import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, Share, StyleSheet, Text, View } from "react-native";

import { GoogleCredit } from "@/components/google-credit";
import { ListLink } from "@/components/list-link";
import { RoundButton } from "@/components/round-button";
import { Tappable } from "@/components/tappable";
import { TypePill } from "@/components/type-pill";
import type { MediaItem, MediaLink } from "@/lib/api";
import { coverCache } from "@/lib/covers";
import { JUSTWATCH_CREDIT } from "@/lib/credits";
import { findCurrent } from "@/lib/current";
import { useHistory } from "@/lib/history";
import { metaLine, typeLabel } from "@/lib/labels";
import { openLink, openService } from "@/lib/links";
import { toggleSaved, useSaved } from "@/lib/saved";
import { useTaste } from "@/lib/taste";
import { colors, radius, size, space, type } from "@/lib/theme";

const GROUPS: { kind: MediaLink["kind"]; title: string }[] = [
  { kind: "stream", title: "Stream" },
  { kind: "rent", title: "Rent" },
  { kind: "buy", title: "Buy" },
];

const POSTER_WIDTH = 120;

// TMDB's provider data comes from JustWatch; AniList links do not, and are
// not region-specific.
const fromJustWatch = (item: MediaItem) => item.type === "movie" || item.type === "series";

const isReadable = (item: MediaItem) =>
  item.type === "manga" || item.type === "comic" || item.type === "book";

// Said when there are no stream, rent or buy links. Things to read often have
// none, and their source link is enough.
function noLinksMessage(item: MediaItem): string | null {
  if (isReadable(item)) return null;
  return fromJustWatch(item) ? "No streaming info for your region." : "No streaming links listed.";
}

function linkGroups(item: MediaItem) {
  const readable = isReadable(item);
  return GROUPS.map((group) => ({
    ...group,
    title: group.kind === "stream" && readable ? "Read" : group.title,
    links: item.links.filter((link) => link.kind === group.kind),
  })).filter((group) => group.links.length > 0);
}

/** "Picked because you like mystery and drama.", when that is why. */
function reason(item: MediaItem, favourites: string[]): string | null {
  const shared = item.genres.filter((genre) => favourites.includes(genre));
  if (shared.length === 0) return null;
  return `Picked because you like ${shared.join(" and ").toLowerCase()}.`;
}

function share(item: MediaItem): void {
  const link = item.links.find(({ kind }) => kind === "info");
  Share.share({ message: link ? `${item.title}\n${link.url}` : item.title }).catch(
    // Closing the web's share sheet lands here too, and needs no message.
    (error: unknown) => {
      if (__DEV__) console.warn("Couldn't share", error);
    }
  );
}

export default function DetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const savedItems = useSaved();
  const history = useHistory();
  const { genres: favourites } = useTaste();
  const savedItem = savedItems.find((entry) => entry.id === id);
  const item = 
    (typeof id === "string" ? findCurrent(id) : undefined) ??
    savedItem ??
    history.find((entry) => entry.item.id === id)?.item;

  if (!item) {
    return (
      <View style={styles.missing}>
        <Stack.Screen options={{ title: "Details" }} />
        <Text style={styles.body}>{"This title isn't available any more. Pick another one."}</Text>
      </View>
    );
  }

  const groups = linkGroups(item);
  const pages = item.links.filter((link) => link.kind === "info");
  const why = reason(item, favourites);
  const saved = savedItem !== undefined;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: "Details" }} />
      <View style={styles.header}>
        {item.posterUrl && (
          <Image 
            source={{ uri: item.posterUrl }}
            cachePolicy={coverCache(item)}
            style={styles.poster}
            contentFit="cover"
          />
        )}
        <View style={styles.headerText}>
          <TypePill label={typeLabel(item)} />
          <Text style={styles.title} accessibilityRole="header">
            {item.title}
          </Text>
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
            label="Trailer"
            onPress={() =>
              item.trailer &&
              router.push({ pathname: "/trailer", params: { videoId: item.trailer.videoId } })
            }
          />
        )}
        <RoundButton
          icon={saved ? "saved" : "save"}
          label={saved ? "Saved" : "Save"}
          onPress={() => toggleSaved(item)}
          active={saved}
        />
        <RoundButton icon="share" label="Share" onPress={() => share(item)} />
      </View>

      {why && <Text style={styles.why}>{why}</Text>}
      {item.synopsis !== "" && <Text style={styles.body}>{item.synopsis}</Text>}

      <Text style={styles.section} accessibilityRole="header">
        Where to find it
      </Text>
      {groups.length > 0 ? (
        groups.map((group) => (
          <View key={group.kind} style={styles.group}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            <View style={styles.chips}>
              {group.links.map((link) => (
                <Tappable
                  key={`${link.kind}:${link.label}`}
                  onPress={() => openService(link.url)}
                  accessibilityRole="link"
                  accessibilityLabel={`${group.title} on ${link.label}`}
                  style={styles.chip}
                  pressedStyle={styles.chipPressed}
                >
                  <Text style={styles.chipText}>{link.label}</Text>
                </Tappable>
              ))}
            </View>
          </View>
        ))
      ) : (
        noLinksMessage(item) && <Text style={styles.meta}>{noLinksMessage(item)}</Text>
      )}
      <View style={styles.pages}>
        {pages.map((page) => (
          <ListLink
            key={page.url}
            label={page.label}
            icon="open"
            onPress={() => openLink(page.url)}
          />
        ))}
      </View>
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
  why: { ...type.body, color: colors.text, marginBottom: space.md },
  body: { ...type.body, color: colors.textSecondary },
  section: { ...type.heading, color: colors.text, marginTop: space.xl },
  group: { marginTop: space.md },
  groupTitle: { ...type.label, color: colors.textSecondary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.sm },
  chip: {
    backgroundColor: colors.glass,
    borderRadius: radius.full,
    minHeight: size.touch,
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  chipPressed: { backgroundColor: colors.glassPressed },
  chipText: { ...type.label, color: colors.text },
  pages: { marginTop: space.md },
  googleCredit: { marginTop: space.md },
  attribution: { ...type.caption, color: colors.textMuted, marginTop: space.md },
});
