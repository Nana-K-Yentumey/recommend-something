import type { ReactNode } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";

import { PressSurface } from "@/components/press-surface";

/** Anything that can be tapped, so that all of it answers a finger the same way. */
export function Tappable({
  style,
  pressedStyle,
  outerStyle,
  give,
  children,
  ...pressable
}: Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  /** Added to `style` while a finger is on it. */
  pressedStyle?: StyleProp<ViewStyle>;
  /** Its place in the layout around it, which doesn't move. */
  outerStyle?: StyleProp<ViewStyle>;
  give?: number;
  children: ReactNode;
}) {
  return (
    <Pressable {...pressable} style={outerStyle}>
      {({ pressed }) => (
        <PressSurface pressed={pressed} give={give} style={[style, pressed && pressedStyle]}>
          {children}
        </PressSurface>
      )}
    </Pressable>
  );
}

/** `give` for anything about as wide as the screen. */
export const WIDE_GIVE = 0.98;
