import { useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { IconButton } from "@/components/icon-button";
import { TabRow } from "@/components/tab-row";
import { TitleRow } from "@/components/title-row";
import { setMark, useHistory, type HistoryEntry } from "@/lib/history";
import { toggleSaved, useSaved } from "@/lib/saved";
import { colors, space, type } from "@/lib/theme";

const LISTS = ["saved", "history"] as const;

const EMPTY = {
  saved: "Tap save on a card to keep it here for later.",
  history: "Every pick you're shown is listed here, so you can go back to one.",
};

export default function SavedScreen() {
  const [list, setList] = useState<(typeof LISTS)[number]>("saved");
  const saved = useSaved();
  const history = useHistory();
  const entries: HistoryEntry[] =
    list === "history" ? history : saved.map((item) => ({ item, mark: null, at: 0 }));

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.bar}>
        <TabRow values={LISTS} selected={list} onSelect={setList} />
      </View>
      <FlatList
        // A new list starts at its own top, not where the other was scrolled to.
        key={list}
        data={entries}
        keyExtractor={({ item }) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>{EMPTY[list]}</Text>}
        renderItem={({ item: { item, mark } }) =>
          list === "saved" ? (
            <TitleRow
              item={item}
              action={
                <IconButton
                  icon="saved"
                  label={`Remove ${item.title} from saved`}
                  onPress={() => toggleSaved(item)}
                />
              }
            />
          ) : (
            <TitleRow
              item={item}
              note={mark === "seen" ? "seen it" : mark === "hidden" ? "not for me" : undefined}
              action={
                mark && (
                  <IconButton
                    icon="undo"
                    label={`Let ${item.title} be picked again`}
                    onPress={() => setMark(item, null)}
                  />
                )
              }
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  bar: { paddingHorizontal: space.md, paddingVertical: space.sm },
  list: { padding: space.md, paddingBottom: space.xxl, gap: space.md },
  empty: { ...type.body, color: colors.textSecondary, padding: space.sm },
});
