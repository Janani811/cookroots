import { Image, Pressable, Text, View } from "react-native";
import { Badge } from "@/components/ui/Badge";
import { SaveRecipeButton } from "@/components/SaveRecipeButton";

const PLACEHOLDER_EMOJIS = ["🍲", "🥘", "🍛", "🥗", "🍜", "🍳", "🫕", "🥙"];

/** Stable pick per recipe so a card's placeholder doesn't change between renders. */
function placeholderEmoji(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return PLACEHOLDER_EMOJIS[Math.abs(hash) % PLACEHOLDER_EMOJIS.length];
}

export function RecipeListItem({
  recipe,
  onPress,
  onLongPress,
  showSave = true,
}: {
  recipe: any;
  onPress: () => void;
  onLongPress?: () => void;
  /** Show the bookmark toggle over the cover (default true). */
  showSave?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      className="mb-3 overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm active:opacity-70"
    >
      <View>
        {recipe.imageUrl ? (
          <Image source={{ uri: recipe.imageUrl }} className="h-36 w-full" resizeMode="cover" />
        ) : (
          <View className="h-28 w-full items-center justify-center bg-primary-50 dark:bg-primary-900/30">
            <Text className="text-4xl">{placeholderEmoji(recipe.id)}</Text>
          </View>
        )}
        {showSave ? (
          <View className="absolute right-3 top-3">
            <SaveRecipeButton recipeId={recipe.id} variant="icon" />
          </View>
        ) : null}
      </View>
      <View className="p-4">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 text-lg font-semibold text-neutral-900 dark:text-neutral-50">{recipe.title}</Text>
          {recipe.visibility === "private" ? <Badge>🔒 Private</Badge> : null}
        </View>
        {recipe.description ? (
          <Text className="mt-1 text-sm text-neutral-600 dark:text-neutral-400" numberOfLines={2}>
            {recipe.description}
          </Text>
        ) : null}
        <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-500">
          {recipe.difficulty || "medium"} • {recipe.ingredients?.length || 0} ingredients
        </Text>
        <View className="mt-3 flex-row gap-4">
          <Text className="text-xs text-neutral-500 dark:text-neutral-500">❤️ {recipe.likesCount || 0}</Text>
          <Text className="text-xs text-neutral-500 dark:text-neutral-500">💬 {recipe.commentsCount || 0}</Text>
          <Text className="text-xs text-neutral-500 dark:text-neutral-500">
            ⭐ {recipe.averageRating?.toFixed(1) || "N/A"}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
