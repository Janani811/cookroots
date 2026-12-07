import { useEffect, useRef } from "react";
import { Animated, type ViewStyle } from "react-native";

/** Gently pulsing placeholder block shown while content loads. */
export function Skeleton({ className, style }: { className?: string; style?: ViewStyle }) {
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`rounded-md bg-neutral-200 dark:bg-neutral-800 ${className ?? ""}`}
      style={[{ opacity }, style]}
    />
  );
}
