import { Stack, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Player } from "@/components/player";
import { Tappable } from "@/components/tappable";
import { openLink } from "@/lib/links";
import { colors, radius, size, space, type } from "@/lib/theme";

// The route can be opened by a deep link, so the id is checked before it is
// put into a URL or page.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export default function TrailerScreen() {
  const { videoId } = useLocalSearchParams<{ videoId?: string }>();
  const valid = typeof videoId === "string" && YOUTUBE_ID.test(videoId);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "Trailer" }} />
      {valid ? (
        <>
          <Player videoId={videoId} />
          <Tappable
            onPress={() => openLink(`https://www.youtube.com/watch?v=${videoId}`)}
            accessibilityRole="link"
            outerStyle={styles.fallbackPlace}
            style={styles.fallback}
            pressedStyle={styles.pressed}
          >
            <Text style={styles.fallbackText}>{"Won't play? Open it on YouTube"}</Text>
          </Tappable>
        </>
      ) : (
        <Text style={styles.error}>{"This trailer can't be played."}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, justifyContent: "center" },
  fallbackPlace: { alignSelf: "center", marginTop: space.lg },
  fallback: {
    minHeight: size.touch,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
    backgroundColor: colors.glass,
  },
  pressed: { backgroundColor: colors.glassPressed },
  fallbackText: { ...type.label, color: colors.text },
  error: { ...type.body, color: colors.error, textAlign: "center", padding: space.lg },
});
