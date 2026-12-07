import { router, Stack } from "expo-router";
import { View } from "react-native";
import { StatusView } from "@/components/StatusView";

/** Shown for unknown routes, e.g. an old or mistyped deep link. */
export default function NotFoundScreen() {
  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "" }} />
      <StatusView
        icon="restaurant-outline"
        tone="secondary"
        title="This page isn't on the menu"
        description="The screen you're looking for doesn't exist or may have moved."
        actions={[{ label: "Go home", icon: "home-outline", onPress: () => router.replace("/") }]}
      />
    </View>
  );
}
