import { useEffect, useRef, useState } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { AnimatedView } from "@/components/ui/animated";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";

/** Shared thumb motion: a short ease-out glide, no bounce. */
export const SEGMENT_SLIDE = { duration: 200, easing: Easing.out(Easing.cubic) };

export type Segment<T extends string> = { value: T; label: string; icon?: IconName; count?: number };

/** Tabs with a sliding thumb (Ingredients | Method, All | Public | Private…). */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  className,
}: {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, segments.findIndex((s) => s.value === value));
  const segWidth = width / Math.max(segments.length, 1);
  const x = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (!segWidth) return;
    const to = index * segWidth;
    // Jump into place on first layout (no slide in from the left); glide afterwards.
    x.value = placed.current ? withTiming(to, SEGMENT_SLIDE) : to;
    placed.current = true;
  }, [index, segWidth, x]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: segWidth }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width - 8)}
      className={cn("h-12 flex-row rounded-full bg-sunken p-1", className)}
    >
      {width > 0 ? (
        <AnimatedView
          className="absolute bottom-1 left-1 top-1 rounded-full bg-surface shadow-sm shadow-black/10"
          style={thumbStyle}
        />
      ) : null}
      {segments.map((s) => {
        const active = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={s.count !== undefined ? `${s.label}, ${s.count}` : s.label}
            onPress={() => {
              if (!active) haptics.select();
              onChange(s.value);
            }}
            className="flex-1 flex-row items-center justify-center gap-1.5"
          >
            {s.icon ? <Icon name={s.icon} size={16} color={active ? colors.ink : colors.muted} /> : null}
            <Text
              variant="raw"
              tone="none"
              numberOfLines={1}
              className={cn("font-sans-bold text-[13px] leading-[17px]", active ? "text-ink" : "text-muted")}
            >
              {s.label}
            </Text>
            {s.count !== undefined ? (
              <Text variant="raw" tone="none" className="font-sans-semibold text-[12px] leading-[16px] text-muted">
                {String(s.count)}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
