import { Image } from "expo-image";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { openDetails } from "@/lib/current";
import { metaLine, typeLabel } from "@/lib/labels";
import { toggleSaved, useSaved } from "@/lib/saved";
import { colors, radius, space, type } from "@/lib/theme";

const THUMBNAIL_WIDTH = 64;

export default function SavedScreen() {
  const saved = useSaved();
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Text style={styles.heading}>saved</Text>
      <FlatList
        data={saved}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Tap save on a card to keep it here for later.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Pressable
              onPress={() => openDetails(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, details`}
              style={({ pressed }) => [styles.details, pressed && styles.pressed]}
            >
              {item.posterUrl ? (
                <Image source={{ uri: item.posterUrl }} style={styles.thumbnail} contentFit="cover" />
              ) : (
                <View style={styles.thumbnail} />
              )}
              <View style={styles.rowText}>
                <Text style={styles.kind}>{typeLabel(item)}</Text>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.meta}>{metaLine(item)}</Text>
              </View>
            </Pressable>
            {/* Beside the row's button, not inside it: screen readers can't reach a nested one. */}
            <Pressable
              onPress={() => toggleSaved(item)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.title} from saved`}
              hitSlop={space.md}
            >
              <Icon name="saved" />
            </Pressable>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  heading: { ...type.title, color: colors.text, paddingHorizontal: space.lg, paddingTop: space.md },
  list: { padding: space.lg, gap: space.md },
  empty: { ...type.body, color: colors.textSecondary, marginTop: space.xl },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  details: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderRadius: radius.sm,
  },
  pressed: { backgroundColor: colors.glass },
  thumbnail: {
    width: THUMBNAIL_WIDTH,
    aspectRatio: 2 / 3,
    borderRadius: radius.sm,
    backgroundColor: colors.glass,
  },
  rowText: { flex: 1, gap: space.xs },
  kind: { ...type.caption, color: colors.textMuted },
  title: { ...type.heading, color: colors.text },
  meta: { ...type.caption, color: colors.textSecondary },
});
