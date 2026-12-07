import { useEffect } from "react";
import { View } from "react-native";
import { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { cn } from "@/lib/cn";

/** Animated progress track. `value` is 0..1. */
export function ProgressBar({
  value,
  className,
  trackClassName = "bg-sunken",
  fillClassName = "bg-primary",
  accessibilityLabel,
}: {
  value: number;
  className?: string;
  trackClassName?: string;
  fillClassName?: string;
  accessibilityLabel?: string;
}) {
  const progress = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, value || 0));

  useEffect(() => {
    progress.value = withTiming(clamped, { duration: 380 });
  }, [clamped, progress]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      className={cn("h-1.5 overflow-hidden rounded-full", trackClassName, className)}
    >
      <AnimatedView className={cn("h-full rounded-full", fillClassName)} style={fill} />
    </View>
  );
}
