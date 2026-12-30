import { Tabs } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { TabButton } from "@/components/tab-button";
import { colors, font } from "@/lib/theme";

// Room for an icon and its label; the default clips this font's.
const BAR_HEIGHT = 60;

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: (props) => <TabButton {...props} />,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopWidth: 0,
          height: BAR_HEIGHT + bottom,
        },
        tabBarLabelStyle: { fontFamily: font.regular, fontSize: 13 },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Discover",
          tabBarIcon: ({ color, size }) => <Icon name="discover" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: "Saved",
          tabBarIcon: ({ color, size }) => <Icon name="saved" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="taste"
        options={{
          title: "Taste",
          tabBarIcon: ({ color, size }) => <Icon name="taste" color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
