import { router } from "expo-router";
import { useState } from "react";
import { FlatList, StyleSheet, TextInput, View } from "react-native";

import { ListLink } from "@/components/list-link";
import { REGIONS } from "@/lib/regions";
import { activeRegion, updateTaste, useTaste } from "@/lib/taste";
import { colors, radius, size, space, type } from "@/lib/theme";

export default function RegionScreen() {
  const [query, setQuery] = useState("");
  const taste = useTaste();
  const region = activeRegion(taste);
  const wanted = query.trim().toLowerCase();
  const found = REGIONS.filter(({ name }) => name.toLowerCase().includes(wanted));

  return (
    <View style={styles.screen}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="search countries"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Search countries"
        autoCorrect={false}
        style={styles.search}
      />
      <FlatList
        data={found}
        keyExtractor={({ code }) => code}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <ListLink
            label={item.name}
            icon={item.code === region ? "check" : undefined}
            onPress={() => {
              updateTaste({ region: item.code });
              router.back();
            }}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  search: {
    ...type.body,
    lineHeight: undefined,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    minHeight: size.touch,
    marginHorizontal: space.md,
    paddingHorizontal: space.lg,
  },
  list: { padding: space.lg },
});
