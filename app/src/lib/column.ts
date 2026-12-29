import { Platform, useWindowDimensions } from "react-native";

/** The app is drawn for a phone, so a wider browser window shows a column this wide. */
export const COLUMN_WIDTH = 480;

/** How wide the app is: the whole window, except in a wide browser window. */
export function useColumnWidth(): number {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" ? Math.min(width, COLUMN_WIDTH) : width;
}
