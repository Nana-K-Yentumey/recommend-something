import { SymbolView } from "expo-symbols";
import type { ComponentProps } from "react";
import { Platform, useWindowDimensions, type ColorValue } from "react-native";

import { colors, size as sizes } from "@/lib/theme";

type SymbolName = ComponentProps<typeof SymbolView>["name"];

// One name per icon the app uses, mapped to SF Symbols on iOS and Material
// Symbols on Android and web.
const ICONS = {
  details: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  trailer: { ios: "play.fill", android: "play_arrow", web: "play_arrow" },
  save: { ios: "bookmark", android: "bookmark", web: "bookmark" },
  saved: { ios: "bookmark.fill", android: "bookmark_added", web: "bookmark_added" },
  seen: { ios: "eye", android: "visibility", web: "visibility" },
  hide: { ios: "hand.thumbsdown", android: "thumb_down", web: "thumb_down" },
  undo: { ios: "arrow.uturn.backward", android: "undo", web: "undo" },
  next: { ios: "shuffle", android: "shuffle", web: "shuffle" },
  discover: { ios: "sparkles", android: "playing_cards", web: "playing_cards" },
  taste: { ios: "slider.horizontal.3", android: "tune", web: "tune" },
  open: { ios: "arrow.up.right", android: "open_in_new", web: "open_in_new" },
  share: { ios: "square.and.arrow.up", android: "share", web: "share" },
  check: { ios: "checkmark", android: "check", web: "check" },
} satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = sizes.icon,
  color = colors.text,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
}) {
  const { fontScale } = useWindowDimensions();
  // On Android the icon is a letter of a font, so it would grow with the text
  // size setting and out of its box.
  const drawnSize = Platform.OS === "android" ? size / fontScale : size;
  return (
    <SymbolView
      name={ICONS[name]}
      size={drawnSize}
      tintColor={color}
      style={{ width: size, height: size }}
    />
  );
}
