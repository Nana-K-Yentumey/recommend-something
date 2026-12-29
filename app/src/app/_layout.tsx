import { Gabarito_400Regular } from "@expo-google-fonts/gabarito/400Regular";
import { Gabarito_600SemiBold } from "@expo-google-fonts/gabarito/600SemiBold";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Platform, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { COLUMN_WIDTH } from "@/lib/column";
import { keepPicksReady } from "@/lib/ready-picks";
import { loadSaved } from "@/lib/saved";
import { colors, font } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

const headerOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: font.bold },
  headerShadowVisible: false,
};

// Dark-only, to match app.json's userInterfaceStyle.
export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({ Gabarito_400Regular, Gabarito_600SemiBold });
  // Without the fonts the app still works in the phone's own, so an error
  // must not leave the splash screen up.
  const ready = fontsLoaded || fontsError !== null;

  useEffect(() => {
    void loadSaved();
    return keepPicksReady();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.background } }}>
        <Stack screenOptions={headerOptions}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="details" options={{ title: "details" }} />
          <Stack.Screen name="trailer" options={{ title: "trailer", presentation: "modal" }} />
          <Stack.Screen name="region" options={{ title: "region" }} />
          <Stack.Screen name="about" options={{ title: "about" }} />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    // Clipped, so a card that is swiped away leaves at the column's edge.
    ...(Platform.OS === "web" && {
      width: "100%",
      maxWidth: COLUMN_WIDTH,
      marginHorizontal: "auto",
      overflow: "hidden",
    }),
  },
});
