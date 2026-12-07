import type { ReactNode } from "react";
import { Image, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { sizedImage } from "@/lib/images";

export const COLLECTION_CARD_WIDTH = 124;
const ART_HEIGHT = 96;

function countLabel(n: number) {
  return `${n} recipe${n === 1 ? "" : "s"}`;
}

/** Selected ring around the artwork (kept outside so the art never shifts). */
function Frame({ active, children, className }: { active: boolean; children: ReactNode; className?: string }) {
  return (
    <View className={cn("rounded-[18px] border-2 p-[2px]", active ? "border-primary" : "border-transparent")}>
      <View className={cn("overflow-hidden rounded-[14px]", className)} style={{ height: ART_HEIGHT }}>
        {children}
      </View>
    </View>
  );
}

function Caption({ name, count, active }: { name: string; count: number; active: boolean }) {
  return (
    <View className="mt-1.5 px-1">
      <Text variant="label" tone={active ? "primary" : "ink"} numberOfLines={1} className={active ? "font-sans-bold" : undefined}>
        {name}
      </Text>
      <Text variant="caption" tone="muted">
        {countLabel(count)}
      </Text>
    </View>
  );
}

/**
 * "All saved": forest card. When saved recipes have photos, up to three of
 * them sit as a small fanned stack; otherwise just the bookmark mark.
 */
export function AllSavedCard({ count, covers, active, onPress }: { count: number; covers: string[]; active: boolean; onPress: () => void }) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`All saved, ${countLabel(count)}`}
      style={{ width: COLLECTION_CARD_WIDTH }}
    >
      <Frame active={active} className="bg-forest">
        <View className="absolute left-2.5 top-2.5 h-7 w-7 items-center justify-center rounded-full bg-cream/15">
          <Icon name="bookmark" size={14} color="#FFF8ED" />
        </View>
        {covers.length ? (
          <View className="absolute bottom-2.5 right-2.5 flex-row">
            {covers.slice(0, 3).map((uri, i) => (
              <Image
                key={uri}
                source={{ uri: sizedImage(uri, "avatar") }}
                className={cn("h-9 w-9 rounded-lg border-2 border-forest bg-forest-deep", i > 0 && "-ml-3")}
                resizeMode="cover"
                accessible={false}
              />
            ))}
          </View>
        ) : (
          <Text variant="raw" tone="none" className="absolute bottom-2.5 left-2.5 font-serif text-[22px] leading-[26px] text-cream">
            {String(count)}
          </Text>
        )}
      </Frame>
      <Caption name="All saved" count={count} active={active} />
    </PressableScale>
  );
}

/** A user collection: its cover photo, or a calm sage tile with a small mark. */
export function CollectionCard({
  name,
  count,
  cover,
  active,
  onPress,
  onLongPress,
}: {
  name: string;
  count: number;
  cover: string | null | undefined;
  active: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${name}, ${countLabel(count)}`}
      accessibilityHint="Long-press to rename or delete"
      style={{ width: COLLECTION_CARD_WIDTH }}
    >
      <Frame active={active} className="bg-primary-soft">
        {cover ? (
          <Image source={{ uri: sizedImage(cover, "gallery") }} className="h-full w-full bg-sunken" resizeMode="cover" accessible={false} />
        ) : (
          <View className="flex-1 items-center justify-center">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-surface/80">
              <Icon name="albums-outline" size={17} color="primary" />
            </View>
          </View>
        )}
      </Frame>
      <Caption name={name} count={count} active={active} />
    </PressableScale>
  );
}

/** Dashed "New collection" tile, the same size as the others. */
export function NewCollectionCard({ onPress }: { onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.96} accessibilityRole="button" accessibilityLabel="New collection" style={{ width: COLLECTION_CARD_WIDTH }}>
      <View className="rounded-[18px] border-2 border-transparent p-[2px]">
        <View
          className="items-center justify-center rounded-[14px] border border-dashed border-line-strong bg-surface/60"
          style={{ height: ART_HEIGHT }}
        >
          <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
            <Icon name="add" size={19} color="primary" />
          </View>
        </View>
      </View>
      <View className="mt-1.5 px-1">
        <Text variant="label" tone="primary" numberOfLines={1}>
          New collection
        </Text>
        <Text variant="caption" tone="muted">
          Group recipes
        </Text>
      </View>
    </PressableScale>
  );
}
