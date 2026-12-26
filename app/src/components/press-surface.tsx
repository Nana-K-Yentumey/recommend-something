import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";

// Quick enough to feel like the finger did it.
const PRESS_MS = 120;
const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

/** The visible part of a round button: it gives a little under the finger. */
export function PressSurface({
  pressed,
  style,
  children,
}: {
  pressed: boolean;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const isStill = useReducedMotion();
  return (
    <Animated.View
      style={[
        style,
        {
          transform: [{ scale: pressed && !isStill ? 0.95 : 1 }],
          transitionProperty: ["transform", "backgroundColor"],
          transitionDuration: PRESS_MS,
          transitionTimingFunction: EASE_OUT,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
