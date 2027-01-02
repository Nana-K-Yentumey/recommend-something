import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";

import { colors } from "@/lib/theme";

// YouTube's own embedded player. It refuses to play without a referrer, so
// the page is loaded with a base URL that gives the iframe one. YouTube wants
// the app's store id there:
// https://developers.google.com/youtube/terms/required-minimum-functionality
const PLAYER_BASE_URL = "https://com.nanakyentumey.unbored";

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

/** Plays a YouTube video. The caller checks that `videoId` is one. */
export function Player({ videoId }: { videoId: string }) {
  return (
    // The shape is on a box around the WebView, because WebView adds flex: 1 to
    // its own style. Together with an aspect ratio that gave it no height, so
    // the trailer could be heard but not seen.
    <View style={styles.frame}>
      <WebView
        style={styles.page}
        source={{ html: playerPage(videoId), baseUrl: PLAYER_BASE_URL }}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", aspectRatio: 16 / 9 },
  page: { backgroundColor: colors.background },
});
