import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSaved } from "@/lib/saved-context";

/** Shown while "Add recipes" mode is on: saving any recipe files it into the collection. */
export function AddingToCollectionBanner({ className }: { className?: string }) {
  const { targetCollection, setTargetCollection } = useSaved();
  if (!targetCollection) return null;

  return (
    <View
      className={`flex-row items-center gap-2 rounded-xl bg-primary-50 dark:bg-primary-900/40 px-3 py-2.5 ${className ?? ""}`}
    >
      <MaterialCommunityIcons name="bookmark" size={18} color="#4C9A2A" />
      <Text className="flex-1 text-sm text-neutral-800 dark:text-neutral-100" numberOfLines={2}>
        Adding to <Text className="font-semibold">{targetCollection.name}</Text> — tap 🔖 on any recipe
      </Text>
      <Pressable
        onPress={() => router.push("/(tabs)/saved")}
        className="rounded-full bg-primary px-3 py-1.5"
        accessibilityRole="button"
      >
        <Text className="text-xs font-semibold text-white">Done</Text>
      </Pressable>
      <Pressable onPress={() => setTargetCollection(null)} hitSlop={8} accessibilityLabel="Stop adding">
        <MaterialCommunityIcons name="close" size={18} color="#9CA3AF" />
      </Pressable>
    </View>
  );
}
