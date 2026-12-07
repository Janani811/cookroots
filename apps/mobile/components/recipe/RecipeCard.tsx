import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { RecipeImage } from "@/components/recipe/RecipeImage";
import { RecipeMeta } from "@/components/recipe/RecipeMeta";
import { SaveRecipeButton } from "@/components/SaveRecipeButton";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { capitalize, difficultyLabel, formatCount, formatMinutes, formatRelative } from "@/lib/format";
import type { RecipeSummary } from "@/lib/types";

export type CardRecipe = Pick<RecipeSummary, "id" | "title" | "imageUrl"> &
  Partial<
    Pick<
      RecipeSummary,
      | "description"
      | "difficulty"
      | "cookingTimeMinutes"
      | "tags"
      | "visibility"
      | "averageRating"
      | "ratingsCount"
      | "likesCount"
      | "commentsCount"
      | "ingredients"
      | "author"
      | "createdAt"
    >
  >;

type Common = {
  recipe: CardRecipe;
  onPress: () => void;
  onLongPress?: () => void;
  showSave?: boolean;
  className?: string;
};

type Variant = "feature" | "tile" | "wide" | "row" | "community";

function a11yLabel(r: CardRecipe) {
  return [
    r.title,
    r.author?.name ? `by ${r.author.name}` : null,
    r.cookingTimeMinutes ? `${r.cookingTimeMinutes} minutes` : null,
    r.difficulty,
    r.ratingsCount && r.averageRating ? `rated ${r.averageRating.toFixed(1)}` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** "◉ Priya" line; tapping opens the cook's profile. */
export function AuthorLine({ author, light = false, className }: { author: CardRecipe["author"]; light?: boolean; className?: string }) {
  if (!author) return null;
  return (
    <Pressable
      onPress={() => router.push(`/users/${author.id}`)}
      hitSlop={6}
      accessibilityRole="link"
      accessibilityLabel={`${author.name ?? "Cook"}'s profile`}
      className={cn("flex-row items-center gap-1.5 self-start", className)}
    >
      <Avatar uri={author.profileImage} name={author.name} size="xxs" />
      <Text
        variant="caption"
        tone="none"
        numberOfLines={1}
        className={cn("font-sans-semibold", light ? "text-white/90" : "text-ink-soft")}
      >
        {author.name ?? "CookRoots cook"}
      </Text>
    </Pressable>
  );
}

/**
 * Recipe cards, photography first:
 * - `feature`: editorial hero for carousels: photo on top, information panel below
 * - `tile`: portrait card for two-column grids
 * - `wide`: landscape card for horizontal carousels
 * - `community`: author-led card that frames a recipe as something a person shared
 * - `row`: compact list row with thumbnail
 */
export function RecipeCard({
  variant = "tile",
  ...props
}: Common & { variant?: Variant; kicker?: string; width?: number }) {
  switch (variant) {
    case "feature":
      return <FeatureCard {...props} />;
    case "wide":
      return <WideCard {...props} />;
    case "community":
      return <CommunityCard {...props} />;
    case "row":
      return <RowCard {...props} />;
    default:
      return <TileCard {...props} />;
  }
}

/**
 * Editorial featured card: a full-bleed photo (about 62% of the card) with a
 * small category badge and the save button, then a separate information panel
 * with the title, description, time and difficulty. No overlays on the photo.
 */
function FeatureCard({ recipe, onPress, onLongPress, showSave = true, className, kicker }: Common & { kicker?: string }) {
  const tag = recipe.tags?.[0];
  const time = formatMinutes(recipe.cookingTimeMinutes);
  const level = difficultyLabel(recipe.difficulty);
  const rated = !!(recipe.ratingsCount && recipe.averageRating);
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel(recipe)}
      className={cn("overflow-hidden rounded-[22px] border border-line bg-surface", className)}
    >
      {/* Photo */}
      <View className="bg-primary-soft" style={{ aspectRatio: 1.5 }}>
        <RecipeImage
          id={recipe.id}
          title={recipe.title}
          imageUrl={recipe.imageUrl}
          preset="feature"
          fallback="sage"
          initialSize={52}
          className="h-full w-full"
        />
        <View className="absolute left-3 right-3 top-3 flex-row items-start justify-between">
          {tag ? (
            <View className="max-w-[70%] rounded-full bg-cream px-3 py-1.5">
              <Text variant="raw" tone="none" numberOfLines={1} className="font-sans-bold text-[10px] uppercase leading-[13px] tracking-[1.2px] text-forest">
                {tag}
              </Text>
            </View>
          ) : (
            <View />
          )}
          {showSave ? <SaveRecipeButton recipeId={recipe.id} /> : null}
        </View>
      </View>

      {/* Information panel */}
      <View className="flex-1 px-4 pb-4 pt-3.5" style={{ minHeight: 138 }}>
        {kicker ? (
          <Text variant="raw" tone="none" className="font-sans-bold text-[10px] uppercase leading-[13px] tracking-[1.4px] text-secondary">
            {kicker}
          </Text>
        ) : null}
        <Text variant="raw" tone="none" numberOfLines={1} className="mt-1 font-serif text-[24px] leading-[30px] text-primary">
          {recipe.title}
        </Text>
        {recipe.description ? (
          <Text variant="bodySm" tone="soft" className="mt-1" numberOfLines={2}>
            {recipe.description}
          </Text>
        ) : null}

        <View className="mt-auto flex-row items-center gap-4 pt-3">
          {time ? (
            <View className="flex-row items-center gap-1.5">
              <Icon name="time-outline" size={15} color="primary" />
              <Text variant="caption" tone="soft" className="font-sans-semibold">
                {time}
              </Text>
            </View>
          ) : null}
          {level ? (
            <View className="flex-row items-center gap-1.5">
              <Icon name="speedometer-outline" size={15} color="primary" />
              <Text variant="caption" tone="soft" className="font-sans-semibold">
                {level}
              </Text>
            </View>
          ) : null}
          {rated ? (
            <View className="flex-row items-center gap-1">
              <Icon name="star" size={13} color="#F2A51A" />
              <Text variant="caption" tone="soft" className="font-sans-semibold">
                {recipe.averageRating!.toFixed(1)}
              </Text>
            </View>
          ) : null}
          <View className="flex-1" />
          <AuthorLine author={recipe.author} />
        </View>
      </View>
    </PressableScale>
  );
}

function TileCard({ recipe, onPress, onLongPress, showSave = true, className }: Common) {
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel(recipe)}
      className={cn("flex-1", className)}
    >
      <View className="overflow-hidden rounded-2xl bg-sunken" style={{ aspectRatio: 0.9 }}>
        <RecipeImage id={recipe.id} title={recipe.title} imageUrl={recipe.imageUrl} className="h-full w-full" initialSize={44} />
        {showSave ? (
          <View className="absolute right-2 top-2">
            <SaveRecipeButton recipeId={recipe.id} />
          </View>
        ) : null}
        {recipe.visibility === "private" ? (
          <View className="absolute left-2 top-2">
            <Badge tone="glass" icon="lock-closed">
              Private
            </Badge>
          </View>
        ) : null}
        {recipe.ratingsCount && recipe.averageRating ? (
          <View className="absolute bottom-2 left-2 flex-row items-center gap-1 rounded-full bg-black/50 px-2 py-1">
            <Icon name="star" size={11} color="#F2A51A" />
            <Text variant="raw" tone="white" className="font-sans-bold text-[11px] leading-[14px]">
              {recipe.averageRating.toFixed(1)}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="subheading" className="mt-2.5 text-[15px] leading-[20px]" numberOfLines={2}>
        {recipe.title}
      </Text>
      <RecipeMeta recipe={recipe} max={2} className="mt-1" />
      <AuthorLine author={recipe.author} className="mt-1.5" />
    </PressableScale>
  );
}

function WideCard({ recipe, onPress, onLongPress, showSave = true, className, width = 248 }: Common & { width?: number }) {
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel(recipe)}
      className={className}
      style={{ width }}
    >
      <View className="overflow-hidden rounded-2xl bg-sunken" style={{ aspectRatio: 1.3 }}>
        <RecipeImage id={recipe.id} title={recipe.title} imageUrl={recipe.imageUrl} className="h-full w-full" initialSize={48} />
        {showSave ? (
          <View className="absolute right-2 top-2">
            <SaveRecipeButton recipeId={recipe.id} />
          </View>
        ) : null}
      </View>
      <Text variant="subheading" className="mt-2.5" numberOfLines={1}>
        {recipe.title}
      </Text>
      <RecipeMeta recipe={recipe} className="mt-1" />
      <AuthorLine author={recipe.author} className="mt-1.5" />
    </PressableScale>
  );
}

function CommunityCard({ recipe, onPress, onLongPress, showSave = true, className, width = 272 }: Common & { width?: number }) {
  const author = recipe.author;
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${author?.name ? `${author.name} shared ` : ""}${a11yLabel(recipe)}`}
      className={cn("overflow-hidden rounded-[20px] bg-surface", className)}
      style={{ width }}
    >
      <View className="flex-row items-center gap-2.5 px-3.5 py-3">
        <Avatar uri={author?.profileImage} name={author?.name ?? recipe.title} size="sm" />
        <View className="flex-1">
          <Text variant="label" numberOfLines={1}>
            {author?.name ?? "A CookRoots cook"}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {recipe.createdAt ? `Shared ${formatRelative(recipe.createdAt)}` : "Shared a recipe"}
          </Text>
        </View>
        {showSave ? <SaveRecipeButton recipeId={recipe.id} /> : null}
      </View>
      <View className="bg-sunken" style={{ aspectRatio: 1.45 }}>
        <RecipeImage id={recipe.id} title={recipe.title} imageUrl={recipe.imageUrl} className="h-full w-full" initialSize={56} />
      </View>
      <View className="px-3.5 pb-4 pt-3">
        <Text variant="raw" className="font-serif text-[19px] leading-[24px] text-ink" numberOfLines={1}>
          {recipe.title}
        </Text>
        {recipe.description ? (
          <Text variant="bodySm" tone="soft" className="mt-1" numberOfLines={2}>
            {recipe.description}
          </Text>
        ) : null}
        <View className="mt-3 flex-row items-center gap-4">
          <View className="flex-row items-center gap-1">
            <Icon name="heart-outline" size={14} color="muted" />
            <Text variant="caption" tone="muted">
              {formatCount(recipe.likesCount ?? 0)}
            </Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Icon name="chatbubble-outline" size={13} color="muted" />
            <Text variant="caption" tone="muted">
              {formatCount(recipe.commentsCount ?? 0)}
            </Text>
          </View>
          <RecipeMeta recipe={recipe} max={1} />
        </View>
      </View>
    </PressableScale>
  );
}

function RowCard({ recipe, onPress, onLongPress, className }: Common) {
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel(recipe)}
      className={cn("flex-row items-center gap-3.5", className)}
    >
      <View className="h-[88px] w-[88px] overflow-hidden rounded-2xl bg-sunken">
        <RecipeImage id={recipe.id} title={recipe.title} imageUrl={recipe.imageUrl} className="h-full w-full" initialSize={34} />
      </View>
      <View className="flex-1 py-0.5">
        <View className="flex-row items-center gap-2">
          {recipe.tags?.[0] ? (
            <Text variant="overline" tone="secondary" className="text-[10px]" numberOfLines={1}>
              {capitalize(recipe.tags[0])}
            </Text>
          ) : null}
          {recipe.visibility === "private" ? <Icon name="lock-closed" size={11} color="muted" /> : null}
        </View>
        <Text variant="subheading" numberOfLines={2} className="mt-0.5">
          {recipe.title}
        </Text>
        <RecipeMeta recipe={recipe} likes max={3} className="mt-1.5" />
        <AuthorLine author={recipe.author} className="mt-1.5" />
      </View>
      <Icon name="chevron-forward" size={16} color="muted" />
    </PressableScale>
  );
}
