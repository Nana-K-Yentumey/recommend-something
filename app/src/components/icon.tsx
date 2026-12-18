import { SymbolView } from "expo-symbols";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";

import { colors, size as sizes } from "@/lib/theme";

type SymbolName = ComponentProps<typeof SymbolView>["name"];

// One name per icon the app uses, mapped to SF Symbols on iOS and Material
// Symbols on Android and web.
const ICONS = {
  details: { ios: "info.circle", android: "info", web: "info" },
  trailer: { ios: "play.fill", android: "play_arrow", web: "play_arrow" },
  save: { ios: "bookmark", android: "bookmark", web: "bookmark" },
  saved: { ios: "bookmark.fill", android: "bookmark_added", web: "bookmark_added" },
  next: { ios: "shuffle", android: "shuffle", web: "shuffle" },
  discover: { ios: "sparkles", android: "auto_awesome", web: "auto_awesome" },
  open: { ios: "arrow.up.right", android: "open_in_new", web: "open_in_new" },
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
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
