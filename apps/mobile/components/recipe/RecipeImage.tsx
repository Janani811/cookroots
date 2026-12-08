import { useState } from "react";
import { View } from "react-native";
import { Photo } from "@/components/ui/Photo";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { hashString } from "@/lib/format";
import type { ImagePreset } from "@/lib/images";

const TONES: { box: string; dot: string; icon: "primary" | "secondary" | "onAccent" | "inkSoft" }[] = [
  { box: "bg-primary-soft", dot: "bg-surface", icon: "primary" },
  { box: "bg-secondary-soft", dot: "bg-surface", icon: "secondary" },
  { box: "bg-accent-soft", dot: "bg-surface", icon: "onAccent" },
  { box: "bg-sunken", dot: "bg-surface", icon: "inkSoft" },
];

/**
 * A recipe's photo, or (when it has none) a calm tonal surface with one small
 * icon, so cards without photos still look intentional rather than broken.
 */
export function RecipeImage({
  id,
  imageUrl,
  preset = "card",
  className,
  initialSize = 44,
  fallback = "varied",
}: {
  id: string;
  title: string;
  imageUrl: string | null | undefined;
  preset?: ImagePreset;
  className?: string;
  /** Scales the fallback icon with the card size. */
  initialSize?: number;
  /** "sage" always uses the calm sage fallback; "varied" picks a tone per recipe. */
  fallback?: "varied" | "sage";
}) {
  // A photo that fails to load (deleted, offline) falls back to the tonal tile.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (imageUrl && failedUrl !== imageUrl) {
    return <Photo uri={imageUrl} preset={preset} className={className} onError={() => setFailedUrl(imageUrl)} />;
  }
  const tone = fallback === "sage" ? TONES[0] : TONES[hashString(id) % TONES.length];
  const icon = Math.round(Math.min(30, Math.max(16, initialSize * 0.45)));
  return (
    <View className={cn("items-center justify-center", tone.box, className)} accessible={false}>
      <View className={cn("items-center justify-center rounded-full opacity-90", tone.dot)} style={{ width: icon * 2.1, height: icon * 2.1 }}>
        <Icon name="restaurant-outline" size={icon} color={tone.icon} />
      </View>
    </View>
  );
}
