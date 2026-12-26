import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

function play(effect: Haptics.AndroidHaptics) {
  if (Platform.OS !== "android") return;
  // Some phones don't have every effect; the tap works without it.
  Haptics.performAndroidHapticsAsync(effect).catch((error: unknown) => console.warn("haptics: vibrating failed", error));
}

/** A card leaving the deck. */
export const feelNext = () => play(Haptics.AndroidHaptics.Gesture_End);

/** A choice being kept: saved, seen or not for me. */
export const feelChoice = () => play(Haptics.AndroidHaptics.Confirm);
