import { Image } from "expo-image";
import { ScrollView, StyleSheet, Text } from "react-native";

const CREDITS = [
  "This product uses the TMDB API but is not endorsed or certified by TMDB.",
  "Streaming availability data provided by JustWatch.",
  "Anime and manga data provided by AniList. This app is not affiliated with AniList.",
];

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
  screen: { flex: 1, backgroundColor: "#0f1115" },
  content: { padding: 24 },
  logo: { width: 96, height: 64, alignSelf: "flex-start", marginBottom: 20 },
  heading: { color: "#fff", fontSize: 24, fontWeight: "700", marginBottom: 16 },
  text: { color: "#dfe3ea", fontSize: 15, lineHeight: 22, marginBottom: 12 },
});