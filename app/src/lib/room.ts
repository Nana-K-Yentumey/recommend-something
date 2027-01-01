import { useWindowDimensions } from "react-native";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";

import { MAX_FONT_SCALE } from "@/lib/theme";

// About how much of the home screen's height is text, at its normal size.
const TEXT_HEIGHT = 230;

/** The height the home screen has: without the phone's own bars, or what larger text adds. */
export function useRoom(): number {
  const { height, fontScale } = useWindowDimensions();
  const frame = useSafeAreaFrame();
  const { top, bottom } = useSafeAreaInsets();
  // The window includes the phone's bars in a build, but not in Expo Go. The frame
  // always does, except on the web, which has no frame and no bars.
  const withBars = Math.max(height, frame.height);
  const addedByText = TEXT_HEIGHT * (Math.min(fontScale, MAX_FONT_SCALE) - 1);
  return withBars - top - bottom - addedByText;
}
