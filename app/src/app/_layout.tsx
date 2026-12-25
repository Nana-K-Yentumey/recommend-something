import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { keepPicksReady } from "@/lib/ready-picks";
import { loadSaved } from "@/lib/saved";
import { colors } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

const headerOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerShadowVisible: false,
};

// Dark-only, to match app.json's userInterfaceStyle.
export default function RootLayout() {
  useEffect(() => {
    void loadSaved();
    return keepPicksReady();
  }, []);

  return (
    <ThemeProvider value={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.background } }}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={headerOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="details" options={{ title: "details" }} />
        <Stack.Screen name="trailer" options={{ title: "trailer", presentation: "modal" }} />
        <Stack.Screen name="about" options={{ title: "about" }} />
      </Stack>
    </ThemeProvider>
  );
}
