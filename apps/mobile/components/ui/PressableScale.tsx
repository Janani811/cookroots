import type { ReactNode } from "react";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { AnimatedPressable } from "@/components/ui/animated";
import { haptics } from "@/lib/haptics";

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

/**
 * Pressable with a gentle spring "give" on press — the app's standard touch
 * feedback for cards and buttons. Optional haptic tap.
 */
export function PressableScale({
  children,
  scaleTo = 0.97,
  haptic = false,
  style,
  className,
  onPressIn,
  onPressOut,
  onPress,
  ...props
}: Omit<PressableProps, "style" | "children"> & {
  children: ReactNode;
  scaleTo?: number;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
}) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...props}
      className={className}
      style={[style, animatedStyle]}
      onPressIn={(e) => {
        scale.value = withSpring(scaleTo, SPRING);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, SPRING);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) haptics.tap();
        onPress?.(e);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}
