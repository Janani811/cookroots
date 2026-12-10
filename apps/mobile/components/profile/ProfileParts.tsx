import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SEGMENT_SLIDE } from "@/components/ui/SegmentedControl";
import { AnimatedView } from "@/components/ui/animated";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";
import type { ThemePreference } from "@/lib/theme-context";
import { canCircularReveal, isRevealing, type RevealOrigin } from "@/lib/theme/circular-reveal";

/** Serif section title with an optional quiet text action on the right. */
export function SectionTitle({
  title,
  actionLabel,
  onAction,
  className,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  return (
    <View className={cn("mb-3 flex-row items-baseline justify-between", className)}>
      <Text variant="heading">{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" className="active:opacity-60">
          <Text variant="label" tone="primary">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Number over label; tappable when it leads somewhere. `value` null = loading. */
export function Stat({
  value,
  label,
  onPress,
  icon,
  className,
}: {
  value: string | null;
  label: string;
  onPress?: () => void;
  icon?: IconName;
  className?: string;
}) {
  const body = (
    <>
      {value === null ? (
        <Skeleton className="h-6 w-8 rounded-md" />
      ) : (
        <View className="flex-row items-center gap-1">
          {icon ? <Icon name={icon} size={14} color="#F2A51A" /> : null}
          <Text variant="raw" className="font-serif text-[22px] leading-[28px] text-ink">
            {value}
          </Text>
        </View>
      )}
      <Text variant="caption" tone="muted" numberOfLines={1} className="mt-0.5">
        {label}
      </Text>
    </>
  );
  const a11y = `${label}: ${value ?? "loading"}`;
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      className={cn("min-h-[44px] items-center justify-center rounded-xl active:bg-sunken", className)}
    >
      {body}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={a11y} className={cn("min-h-[44px] items-center justify-center", className)}>
      {body}
    </View>
  );
}

type Tone = "primary" | "secondary" | "accent";
const TONE: Record<Tone, { box: string; icon: "primary" | "secondary" | "onAccent" }> = {
  primary: { box: "bg-primary-soft", icon: "primary" },
  secondary: { box: "bg-secondary-soft", icon: "secondary" },
  accent: { box: "bg-accent-soft", icon: "onAccent" },
};

/** Compact kitchen-tool card: tinted icon, title, one-line purpose, optional badge. */
export function ToolCard({
  icon,
  title,
  description,
  tone = "primary",
  badge,
  onPress,
}: {
  icon: IconName;
  title: string;
  description: string;
  tone?: Tone;
  badge?: number;
  onPress: () => void;
}) {
  const t = TONE[tone];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}${badge ? `, ${badge} new` : ""}. ${description}`}
      className="flex-1 rounded-2xl border border-line bg-surface p-3.5 active:bg-sunken"
    >
      <View className="flex-row items-center justify-between">
        <View className={cn("h-9 w-9 items-center justify-center rounded-xl", t.box)}>
          <Icon name={icon} size={18} color={t.icon} />
        </View>
        {badge ? (
          <View className="min-w-[22px] items-center rounded-full bg-secondary px-1.5 py-0.5">
            <Text variant="raw" tone="white" className="font-sans-bold text-[11px] leading-[14px]">
              {badge > 99 ? "99+" : String(badge)}
            </Text>
          </View>
        ) : (
          <Icon name="chevron-forward" size={14} color="muted" />
        )}
      </View>
      <Text variant="label" className="mt-3" numberOfLines={1}>
        {title}
      </Text>
      <Text variant="caption" tone="muted" className="mt-0.5" numberOfLines={2}>
        {description}
      </Text>
    </Pressable>
  );
}

const APPEARANCE: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: "light", label: "Light", icon: "sunny-outline" },
  { value: "dark", label: "Dark", icon: "moon-outline" },
  { value: "system", label: "Auto", icon: "phone-portrait-outline" },
];

const SELECTOR_PAD = 4;

/** Three small segments (Light · Dark · Auto) — about 40pt tall, with a pill that slides to the choice. */
export function AppearanceSelector({
  value,
  onChange,
}: {
  value: ThemePreference;
  /** `origin` is the tap point on screen, where the theme reveal starts. */
  onChange: (v: ThemePreference, origin?: RevealOrigin) => void;
}) {
  const [width, setWidth] = useState(0);
  // Show the tap at once; the theme change itself re-renders every open screen,
  // so it runs a couple of frames later while the pill glides on the UI thread.
  const [selected, setSelected] = useState(value);
  useEffect(() => setSelected(value), [value]);
  const index = Math.max(0, APPEARANCE.findIndex((o) => o.value === selected));
  const segment = width > 0 ? (width - SELECTOR_PAD * 2) / APPEARANCE.length : 0;
  const x = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (!segment) return;
    const to = index * segment;
    // Jump into place on first layout, and during a theme reveal (it's hidden
    // under the snapshot, which would otherwise catch it mid-glide). Glide otherwise.
    x.value = placed.current && !isRevealing() ? withTiming(to, SEGMENT_SLIDE) : to;
    placed.current = true;
  }, [index, segment, x]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      accessibilityRole="radiogroup"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="flex-row rounded-xl bg-sunken"
      style={{ padding: SELECTOR_PAD }}
    >
      {segment ? (
        <AnimatedView
          pointerEvents="none"
          className="absolute rounded-lg border border-line bg-surface"
          style={[{ top: SELECTOR_PAD, bottom: SELECTOR_PAD, left: SELECTOR_PAD, width: segment }, pill]}
        />
      ) : null}
      {APPEARANCE.map((o) => {
        const active = o.value === selected;
        return (
          <Pressable
            key={o.value}
            onPress={(e) => {
              if (active) return;
              haptics.select();
              const origin = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
              if (canCircularReveal()) {
                // Snapshot first: the pill moves under the cover and the circle reveals it.
                onChange(o.value, origin);
                return;
              }
              // No reveal: show the tap at once, then let the theme re-render a frame or two later.
              setSelected(o.value);
              requestAnimationFrame(() => requestAnimationFrame(() => onChange(o.value, origin)));
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={o.value === "system" ? "Auto, match your phone" : o.label}
            className={cn(
              "min-h-[36px] flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border border-transparent",
              // Before the first layout there's no pill, so mark the choice directly.
              !segment && active && "border-line bg-surface"
            )}
          >
            <Icon name={o.icon} size={15} color={active ? "primary" : "muted"} />
            <Text variant="caption" tone={active ? "primary" : "muted"} className={active ? "font-sans-bold" : undefined}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Bordered surface used by the profile's grouped blocks. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn("overflow-hidden rounded-2xl border border-line bg-surface", className)}>{children}</View>;
}
