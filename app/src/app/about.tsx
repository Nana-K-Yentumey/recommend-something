import { Image } from "expo-image";
import { ScrollView, StyleSheet, Text } from "react-native";

import { CREDITS } from "@/lib/credits";
import { colors } from "@/lib/theme";

export default function AboutScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Image
        source={require("../../assets/images/tmdb-logo.svg")}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="TMDB logo"
      />
      <Text style={styles.heading}>Credits</Text>
      {CREDITS.map((line) => (
        <Text key={line} style={styles.text}>
          {line}
        </Text>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 24 },
  logo: { width: 96, height: 64, alignSelf: "flex-start", marginBottom: 20 },
  heading: { color: colors.text, fontSize: 24, fontWeight: "700", marginBottom: 16 },
  text: { color: colors.body, fontSize: 15, lineHeight: 22, marginBottom: 12 },
});
