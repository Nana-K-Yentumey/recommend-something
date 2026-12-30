import type { BottomTabBarButtonProps } from "expo-router/js-tabs";
import { PlatformPressable } from "expo-router/react-navigation";
import { useState } from "react";
import { StyleSheet } from "react-native";

import { PressSurface } from "@/components/press-surface";

/** A tab at the bottom, which gives when pressed like every other button. */
export function TabButton({ children, onPressIn, onPressOut, ...button }: BottomTabBarButtonProps) {
  const [pressed, setPressed] = useState(false);
  return (
    <PlatformPressable
      {...button}
      // The ripple would be a second answer to the same tap.
      pressColor="transparent"
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
    >
      <PressSurface pressed={pressed} style={styles.content}>
        {children}
      </PressSurface>
    </PlatformPressable>
  );
}

const styles = StyleSheet.create({ content: { alignItems: "center" } });
