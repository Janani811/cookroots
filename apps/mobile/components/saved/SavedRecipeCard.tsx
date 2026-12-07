import { Pressable, View } from "react-native";
import { AuthorLine } from "@/components/recipe/RecipeCard";
import { RecipeImage } from "@/components/recipe/RecipeImage";
import { SaveRecipeButton } from "@/components/SaveRecipeButton";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { difficultyLabel, formatMinutes } from "@/lib/format";
import type { RecipeSummary } from "@/lib/types";

/**
 * Cookbook card for the Saved grid: photo first (4:5), the bookmark (opens the
 * collections sheet), then title, time · difficulty and the cook.
 * The ⋯ button and long-press both open the same remove/organise menu.
 */
export function SavedRecipeCard({
  recipe,
  width,
  onPress,
  onMore,
}: {
  recipe: RecipeSummary;
  width: number;
  onPress: () => void;
  onMore: () => void;
}) {
  const time = formatMinutes(recipe.cookingTimeMinutes);
  const level = difficultyLabel(recipe.difficulty);
  const rated = !!(recipe.ratingsCount && recipe.averageRating);

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onMore}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={[recipe.title, recipe.author?.name ? `by ${recipe.author.name}` : null, time, level]
        .filter(Boolean)
        .join(", ")}
      accessibilityHint="Long-press for more options"
      style={{ width }}
    >
      <View className="overflow-hidden rounded-2xl bg-sunken" style={{ aspectRatio: 0.8 }}>
        <RecipeImage id={recipe.id} title={recipe.title} imageUrl={recipe.imageUrl} preset="portrait" className="h-full w-full" initialSize={40} />
        <View className="absolute right-2 top-2">
          <SaveRecipeButton recipeId={recipe.id} />
        </View>
        {rated ? (
          <View className="absolute bottom-2 left-2 flex-row items-center gap-1 rounded-full bg-black/55 px-2 py-1">
            <Icon name="star" size={11} color="#F2A51A" />
            <Text variant="raw" tone="white" className="font-sans-bold text-[11px] leading-[14px]">
              {recipe.averageRating!.toFixed(1)}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="mt-2.5 flex-row items-start gap-1">
        <Text variant="subheading" className="flex-1 text-[15px] leading-[20px]" numberOfLines={2}>
          {recipe.title}
        </Text>
        <Pressable
          onPress={onMore}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`More options for ${recipe.title}`}
          className="-mr-1 h-6 w-6 items-center justify-center rounded-full active:bg-sunken"
        >
          <Icon name="ellipsis-vertical" size={15} color="muted" />
        </Pressable>
      </View>

      {time || level ? (
        <View className="mt-1 flex-row items-center gap-3">
          {time ? (
            <View className="flex-row items-center gap-1">
              <Icon name="time-outline" size={13} color="muted" />
              <Text variant="caption" tone="muted">
                {time}
              </Text>
            </View>
          ) : null}
          {level ? (
            <View className="flex-row items-center gap-1">
              <Icon name="speedometer-outline" size={13} color="muted" />
              <Text variant="caption" tone="muted">
                {level}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <AuthorLine author={recipe.author} className="mt-2" />
    </PressableScale>
  );
}
