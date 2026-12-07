import { Image, View } from "react-native";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";

const LOGO = require("@/assets/brand/logo.png");

export const TAGLINE = "Where every recipe has roots.";

/** The CookRoots logo tile, optionally with the wordmark and tagline. */
export function BrandMark({
  size = 44,
  wordmark = true,
  tagline = false,
  light = false,
  compact = false,
  className,
}: {
  size?: number;
  wordmark?: boolean;
  tagline?: boolean;
  /** Cream text for use on forest backgrounds. */
  light?: boolean;
  /** Smaller wordmark for slim headers (auth screens). */
  compact?: boolean;
  className?: string;
}) {
  return (
    <View className={cn("flex-row items-center", compact ? "gap-2.5" : "gap-3", className)} accessibilityRole="header" accessibilityLabel="CookRoots">
      <Image source={LOGO} style={{ width: size, height: size, borderRadius: size * 0.24 }} />
      {wordmark ? (
        <View>
          <Text variant="raw" tone={light ? "cream" : "ink"} className={cn("font-serif-bold tracking-tight", compact ? "text-[19px] leading-[24px]" : "text-[24px] leading-[28px]")}>
            CookRoots
          </Text>
          {tagline ? (
            <Text variant="raw" tone="none" className={cn("font-serif-italic text-[14px] leading-[18px]", light ? "text-cream/80" : "text-ink-soft")}>
              {TAGLINE}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
