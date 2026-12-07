import { Tabs } from "expo-router";
import { CustomTabBar } from "@/components/CustomTabBar";

/**
 * Five destinations. Every tab draws its own editorial header, so the native
 * header is off. "My recipes" (the old Dashboard tab) now lives under Profile.
 */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <CustomTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="browse" options={{ title: "Explore" }} />
      <Tabs.Screen name="create" options={{ title: "Create" }} />
      <Tabs.Screen name="saved" options={{ title: "Saved" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
