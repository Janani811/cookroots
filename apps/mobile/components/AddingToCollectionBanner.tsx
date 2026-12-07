import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useSaved } from "@/lib/saved-context";

/** Shown while "Add recipes" mode is on: saving any recipe files it into the collection. */
export function AddingToCollectionBanner({ className }: { className?: string }) {
  const { targetCollection, setTargetCollection } = useSaved();
  if (!targetCollection) return null;

  return (
    <View
      accessibilityLiveRegion="polite"
      className={cn("flex-row items-center gap-3 rounded-card bg-primary px-4 py-3", className)}
    >
      <Icon name="albums" size={18} color="onPrimary" />
      <Text variant="bodySm" tone="onPrimary" className="flex-1" numberOfLines={2}>
        Adding to <Text variant="label" tone="onPrimary">{targetCollection.name}</Text> — tap the bookmark on any recipe.
      </Text>
      <Pressable
        onPress={() => router.push("/(tabs)/saved")}
        className="rounded-full bg-on-primary px-3 py-1.5"
        accessibilityRole="button"
      >
        <Text variant="caption" tone="primary">
          Done
        </Text>
      </Pressable>
      <Pressable onPress={() => setTargetCollection(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Stop adding">
        <Icon name="close" size={18} color="onPrimary" />
      </Pressable>
    </View>
  );
}
