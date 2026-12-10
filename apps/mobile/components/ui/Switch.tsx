import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Icon } from "@/components/ui/Icon";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";

const WIDTH = 52;
const HEIGHT = 32;
const PADDING = 4;
const KNOB = HEIGHT - PADDING * 2;
const TRAVEL = WIDTH - KNOB - PADDING * 2;
const DURATION = 200;

/**
 * Pill toggle (after Reanimated's Switch example): the track colour fades and
 * a round knob slides. Disabled switches dim and show a lock in the knob.
 * No Android elevation on the knob: it renders a square shadow behind a circle.
 */
export function Switch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  const colors = useColors();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, { duration: DURATION, easing: Easing.out(Easing.cubic) });
  }, [value, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.lineStrong, colors.primary]),
  }));
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * TRAVEL }] }));

  return (
    <Pressable
      onPress={() => {
        haptics.select();
        onValueChange(!value);
      }}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          {
            width: WIDTH,
            height: HEIGHT,
            borderRadius: HEIGHT / 2,
            padding: PADDING,
            justifyContent: "center",
            overflow: "hidden",
          },
          trackStyle,
        ]}
      >
        <Animated.View
          style={[
            {
              width: KNOB,
              height: KNOB,
              borderRadius: KNOB / 2,
              overflow: "hidden",
              backgroundColor: "#FFFFFF",
            },
            knobStyle,
          ]}
        >
          {disabled ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Icon name="lock-closed-outline" size={12} color={colors.muted} />
            </View>
          ) : null}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
