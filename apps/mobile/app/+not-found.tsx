import { router, Stack } from "expo-router";
import { View } from "react-native";
import { StatusView } from "@/components/StatusView";

/** Shown for unknown routes, e.g. an old or mistyped deep link. */
export default function NotFoundScreen() {
  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <Stack.Screen options={{ title: "Not found" }} />
      <StatusView
        emoji="🍳"
        title="This page isn't on the menu"
        description="The screen you're looking for doesn't exist or may have moved."
        actions={[{ label: "Go home", onPress: () => router.replace("/") }]}
      />
    </View>
  );
}
