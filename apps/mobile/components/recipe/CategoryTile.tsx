import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { RecipeImage } from "@/components/recipe/RecipeImage";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import type { Category } from "@/lib/categories";
import { capitalize, hashString } from "@/lib/format";

/** Restrained tints so neighbouring cards differ without shouting. */
const TINTS: { box: string; dot: string; icon: "primary" | "secondary" | "onAccent" }[] = [
  { box: "bg-primary-soft", dot: "bg-surface", icon: "primary" },
  { box: "bg-surface", dot: "bg-primary-soft", icon: "primary" },
  { box: "bg-secondary-soft", dot: "bg-surface", icon: "secondary" },
  { box: "bg-accent-soft", dot: "bg-surface", icon: "onAccent" },
];

function countLabel(n: number) {
  return `${n} recipe${n === 1 ? "" : "s"}`;
}

/**
 * Compact "craving" card: small icon, name, recipe count. `stacked` (icon above
 * text) suits carousels; the default row layout suits two-column grids.
 */
export function CategoryCard({
  category,
  onPress,
  active,
  layout = "row",
  width,
  className,
}: {
  category: Category;
  onPress: () => void;
  active?: boolean;
  layout?: "row" | "stacked";
  width?: number;
  className?: string;
}) {
  const label = capitalize(category.tag);
  const tint = TINTS[hashString(category.tag) % TINTS.length];
  return (
    <PressableScale
      onPress={onPress}
      haptic
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={`${label}, ${countLabel(category.count)}`}
      className={cn(
        "rounded-2xl border",
        active ? "border-primary bg-primary-soft" : cn("border-line", tint.box),
        layout === "row" ? "flex-1 flex-row items-center gap-3 px-3.5 py-3.5" : "justify-between p-3.5",
        className
      )}
      style={width ? { width, height: 112 } : undefined}
    >
      <View className={cn("h-9 w-9 items-center justify-center rounded-xl", active ? "bg-primary" : tint.dot)}>
        <Icon name={category.icon} size={18} color={active ? "onPrimary" : tint.icon} />
      </View>
      <View className={layout === "row" ? "flex-1" : undefined}>
        <Text variant="label" className="text-[15px]" numberOfLines={1}>
          {label}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {countLabel(category.count)}
        </Text>
      </View>
    </PressableScale>
  );
}

/**
 * Photo-led cuisine card: a real recipe photo for that cuisine under a soft
 * scrim. Cuisines without a photo get a calm tonal card instead.
 */
export function CuisineCard({
  category,
  onPress,
  width = 150,
  height = 188,
}: {
  category: Category;
  onPress: () => void;
  width?: number;
  height?: number;
}) {
  const label = capitalize(category.tag);
  const photo = !!category.cover?.imageUrl;
  return (
    <PressableScale
      onPress={onPress}
      haptic
      accessibilityRole="button"
      accessibilityLabel={`${label} cuisine, ${countLabel(category.count)}`}
      className={cn("overflow-hidden rounded-2xl", photo ? "bg-sunken" : "bg-secondary-soft")}
      style={{ width, height }}
    >
      {photo ? (
        <>
          <RecipeImage
            id={category.cover!.id}
            title={category.cover!.title}
            imageUrl={category.cover!.imageUrl}
            className="absolute inset-0 h-full w-full"
          />
          <LinearGradient colors={["rgba(11,24,16,0)", "rgba(11,24,16,0.8)"]} locations={[0.4, 1]} style={StyleSheet.absoluteFill} />
        </>
      ) : (
        <View className="m-3.5 h-9 w-9 items-center justify-center rounded-xl bg-surface">
          <Icon name="earth-outline" size={18} color="secondary" />
        </View>
      )}
      <View className="mt-auto p-3.5">
        <Text variant="raw" tone="none" className={cn("font-serif text-[18px] leading-[22px]", photo ? "text-white" : "text-ink")} numberOfLines={2}>
          {label}
        </Text>
        <Text variant="caption" tone="none" className={photo ? "text-white/80" : "text-ink-soft"}>
          {countLabel(category.count)}
        </Text>
      </View>
    </PressableScale>
  );
}
