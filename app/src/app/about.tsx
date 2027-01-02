import { Image } from "expo-image";
import { ScrollView, StyleSheet, Text } from "react-native";

import { ListLink } from "@/components/list-link";
import { CREDITS } from "@/lib/credits";
import { openLink } from "@/lib/links";
import { colors, space, type } from "@/lib/theme";

const LOGO = { width: 96, height: 64 };

// Every installed app keeps this address, so PRIVACY.md can't move.
const PRIVACY_POLICY_URL = "https://github.com/Nana-K-Yentumey/unbored/blob/main/PRIVACY.md";

export default function AboutScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Image
        source={require("../../assets/images/tmdb-logo.svg")}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="TMDB logo"
      />
      <Text style={styles.heading} accessibilityRole="header">
        Credits
      </Text>
      {CREDITS.map((line) => (
        <Text key={line} style={styles.text}>
          {line}
        </Text>
      ))}
      <Text style={styles.heading} accessibilityRole="header">
        Your data
      </Text>
      <Text style={styles.text}>
        There is no account. What you save, hide and choose is kept on this device. To find a pick,
        the app sends our server what you like, your country and which titles to skip, but nothing
        that says who you are.
      </Text>
      <ListLink label="Privacy policy" icon="open" onPress={() => openLink(PRIVACY_POLICY_URL)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingBottom: space.xxl },
  logo: { ...LOGO, alignSelf: "flex-start", marginBottom: space.lg },
  heading: { ...type.title, color: colors.text, marginTop: space.md, marginBottom: space.md },
  text: { ...type.body, color: colors.textSecondary, marginBottom: space.md },
});
