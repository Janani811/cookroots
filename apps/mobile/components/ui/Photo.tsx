import { Image, type ImageContentFit, type ImageProps } from "expo-image";
import { cssInterop } from "nativewind";
import type { ComponentType } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { cn } from "@/lib/cn";
import { sizedImage, type ImagePreset } from "@/lib/images";

// Let NativeWind classes (h-full, rounded-2xl, bg-sunken…) style expo-image.
cssInterop(Image, { className: "style" });
const StyledImage = Image as ComponentType<ImageProps & { className?: string }>;

/**
 * The app's one remote-photo primitive (expo-image): memory + disk caching, a
 * short cross-fade as the photo arrives (none under reduced motion), and
 * Cloudinary sizing through the same presets as before. Local assets (the logo)
 * keep using React Native's Image.
 */
export function Photo({
  uri,
  preset,
  contentFit = "cover",
  className,
  style,
  accessibilityLabel,
  onError,
  priority = "normal",
}: {
  uri: string;
  /** Cloudinary transform; omit for URLs that are already sized. */
  preset?: ImagePreset;
  contentFit?: ImageContentFit;
  className?: string;
  style?: ImageProps["style"];
  /** Omit for decorative photos (the card's own label describes it). */
  accessibilityLabel?: string;
  onError?: () => void;
  priority?: ImageProps["priority"];
}) {
  const reduceMotion = useReducedMotion();
  return (
    <StyledImage
      source={{ uri: preset ? sizedImage(uri, preset) : uri }}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      transition={reduceMotion ? 0 : 180}
      // Recycled list cells must not flash the previous recipe's photo.
      recyclingKey={uri}
      priority={priority}
      onError={onError}
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      className={cn("bg-sunken", className)}
      style={style}
    />
  );
}
