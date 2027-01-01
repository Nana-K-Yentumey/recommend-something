import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MAX_FONT_SCALE } from "@/lib/theme";

// About how much of the home screen's height is text, at its normal size.
const TEXT_HEIGHT = 230;

/** The height the home screen has: without the phone's own bars, or what larger text adds. */
export function useRoom(): number {
  const { height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const addedByText = TEXT_HEIGHT * (Math.min(fontScale, MAX_FONT_SCALE) - 1);
  return height - top - bottom - addedByText;
}
