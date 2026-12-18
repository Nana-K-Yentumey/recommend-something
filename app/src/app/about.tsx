import { Image } from "expo-image";
import { ScrollView, StyleSheet, Text } from "react-native";

import { CREDITS } from "@/lib/credits";
import { colors, space, type } from "@/lib/theme";

const LOGO = { width: 96, height: 64 };

export default function AboutScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Image
        source={require("../../assets/images/tmdb-logo.svg")}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="TMDB logo"
      />
      <Text style={styles.heading}>credits</Text>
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
  content: { padding: space.lg },
  logo: { ...LOGO, alignSelf: "flex-start", marginBottom: space.lg },
  heading: { ...type.title, color: colors.text, marginBottom: space.md },
  text: { ...type.body, color: colors.textSecondary, marginBottom: space.md },
});
