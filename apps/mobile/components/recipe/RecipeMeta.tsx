import { View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { difficultyLabel, formatCount, formatMinutes } from "@/lib/format";
import type { RecipeSummary } from "@/lib/types";

type Item = { icon: IconName; label: string; key: string };

/** Picks the meta items worth showing for a recipe, most useful first. */
export function recipeMetaItems(
  recipe: Partial<Pick<RecipeSummary, "cookingTimeMinutes" | "difficulty" | "averageRating" | "ratingsCount" | "likesCount">>,
  { rating = true, likes = false }: { rating?: boolean; likes?: boolean } = {}
): Item[] {
  const items: Item[] = [];
  const time = formatMinutes(recipe.cookingTimeMinutes);
  if (time) items.push({ key: "time", icon: "time-outline", label: time });
  const diff = difficultyLabel(recipe.difficulty);
  if (diff) items.push({ key: "difficulty", icon: "speedometer-outline", label: diff });
  if (rating && recipe.ratingsCount && recipe.averageRating) {
    items.push({ key: "rating", icon: "star", label: `${recipe.averageRating.toFixed(1)}` });
  }
  if (likes && recipe.likesCount) items.push({ key: "likes", icon: "heart", label: formatCount(recipe.likesCount) });
  return items;
}

/** "⏱ 35 min · ◔ Easy · ★ 4.6" metadata line. `light` for use over photos. */
export function RecipeMeta({
  recipe,
  light = false,
  likes = false,
  max = 3,
  className,
}: {
  recipe: Parameters<typeof recipeMetaItems>[0];
  light?: boolean;
  likes?: boolean;
  max?: number;
  className?: string;
}) {
  const items = recipeMetaItems(recipe, { likes }).slice(0, max);
  if (items.length === 0) return null;
  return (
    <View className={cn("flex-row flex-wrap items-center gap-x-3 gap-y-1", className)}>
      {items.map((item) => (
        <View key={item.key} className="flex-row items-center gap-1">
          <Icon
            name={item.icon}
            size={13}
            color={item.key === "rating" ? "#F2A51A" : light ? "rgba(255,255,255,0.85)" : "muted"}
          />
          <Text variant="caption" tone={light ? "white" : "muted"} className={light ? "opacity-90" : undefined}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
