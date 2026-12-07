import { useEffect } from "react";
import type { DimensionValue, ViewStyle } from "react-native";
import { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { cn } from "@/lib/cn";

/** Gently breathing placeholder block shown while content loads. */
export function Skeleton({
  className,
  style,
  width,
}: {
  className?: string;
  style?: ViewStyle;
  width?: DimensionValue;
}) {
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 850 }), -1, true);
  }, [opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <AnimatedView
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn("rounded-lg bg-sunken", className)}
      style={[width !== undefined ? { width } : null, style, animated]}
    />
  );
}
