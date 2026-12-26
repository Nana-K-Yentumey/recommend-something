import { StyleSheet, View } from "react-native";

import { Chip } from "@/components/chip";
import { space } from "@/lib/theme";

/** A row of chips where exactly one is on. */
export function TabRow<Value extends string>({
  values,
  selected,
  onSelect,
}: {
  values: readonly Value[];
  selected: Value;
  onSelect: (value: Value) => void;
}) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {values.map((value) => (
        <Chip
          key={value}
          role="tab"
          label={value}
          selected={value === selected}
          onPress={() => onSelect(value)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.sm },
});
