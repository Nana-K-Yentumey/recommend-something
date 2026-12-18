import { Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { colors, radius, space, type } from "@/lib/theme";

// The route can be opened by a deep link, so the id is checked before it is
// put into a URL or page.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

// YouTube's own embedded player. It refuses to play without a referrer, so
// the page is loaded with a base URL that gives the iframe one.
const PLAYER_BASE_URL = "https://recommend-something.local";

function playerPage(videoId: string): string {
  return `<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style>
</head><body>
<iframe src="https://www.youtube-nocookie.com/embed/${videoId}?playsinline=1&autoplay=1&rel=0"
  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
  referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
</body></html>`;
}

export default function TrailerScreen() {
  const { videoId } = useLocalSearchParams<{ videoId?: string }>();
  const valid = typeof videoId === "string" && YOUTUBE_ID.test(videoId);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "trailer" }} />
      {valid ? (
        <>
          <WebView
            style={styles.player}
            source={{ html: playerPage(videoId), baseUrl: PLAYER_BASE_URL }}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
          />
          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${videoId}`)}
            accessibilityRole="link"
            style={({ pressed }) => [styles.fallback, pressed && styles.pressed]}
          >
            <Text style={styles.fallbackText}>{"won't play? open it on YouTube"}</Text>
          </Pressable>
        </>
      ) : (
        <Text style={styles.error}>{"This trailer can't be played."}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, justifyContent: "center" },
  player: { width: "100%", aspectRatio: 16 / 9, flexGrow: 0, backgroundColor: colors.background },
  fallback: {
    alignSelf: "center",
    marginTop: space.lg,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    backgroundColor: colors.glass,
  },
  pressed: { backgroundColor: colors.glassPressed },
  fallbackText: { ...type.label, color: colors.text },
  error: { ...type.body, color: colors.error, textAlign: "center", padding: space.lg },
});
