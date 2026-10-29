import { ScrollView, StyleSheet, Text } from "react-native";

const CREDITS = [
  "This product uses the TMDB API but is not endorsed or certified by TMDB.",
  "Streaming availability data provided by JustWatch.",
];

export default function AboutScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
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
  heading: { color: "#fff", fontSize: 24, fontWeight: "700", marginBottom: 16 },
  text: { color: "#dfe3ea", fontSize: 15, lineHeight: 22, marginBottom: 12 },
});