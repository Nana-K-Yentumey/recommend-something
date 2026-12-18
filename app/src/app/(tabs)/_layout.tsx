import { Tabs } from "expo-router/js-tabs";

import { Icon } from "@/components/icon";
import { colors } from "@/lib/theme";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.background, borderTopWidth: 0 },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "discover",
          tabBarIcon: ({ color, size }) => <Icon name="discover" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: "saved",
          tabBarIcon: ({ color, size }) => <Icon name="saved" color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
