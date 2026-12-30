import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";

// Down quick enough to feel like the finger did it, then back with a little spring.
const DOWN_MS = 110;
const UP_MS = 260;
const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
const SPRING_BACK = cubicBezier(0.34, 1.56, 0.64, 1);

/** The visible part of a button: it gives under the finger and springs back. */
export function PressSurface({
  pressed,
  give = 0.92,
  style,
  children,
}: {
  pressed: boolean;
  /** How small it gets. Closer to 1 for wide things, which move more per percent. */
  give?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const isStill = useReducedMotion();
  return (
    <Animated.View
      style={[
        style,
        {
          transform: [{ scale: pressed && !isStill ? give : 1 }],
          transitionProperty: ["transform", "backgroundColor"],
          transitionDuration: pressed ? DOWN_MS : UP_MS,
          // Only the size may overshoot: a colour has nowhere to go past its end.
          transitionTimingFunction: [pressed ? EASE_OUT : SPRING_BACK, EASE_OUT],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
