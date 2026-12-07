import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";

/** Settings-style row: icon tile, title, optional detail, chevron. */
export function ListRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
  destructive,
  trailing,
  last,
  iconTone = "primary",
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
  trailing?: ReactNode;
  /** Hides the divider under the last row of a group. */
  last?: boolean;
  iconTone?: "primary" | "secondary" | "accent";
}) {
  const tile = destructive
    ? "bg-error-soft"
    : { primary: "bg-primary-soft", secondary: "bg-secondary-soft", accent: "bg-accent-soft" }[iconTone];
  const iconColor = destructive ? "error" : { primary: "primary", secondary: "secondary", accent: "onAccent" }[iconTone];

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      className="flex-row items-center gap-3.5 px-4 active:bg-sunken"
    >
      <View className={cn("h-9 w-9 items-center justify-center rounded-xl", tile)}>
        <Icon name={icon} size={18} color={iconColor} />
      </View>
      <View className={cn("flex-1 flex-row items-center gap-3 py-3.5", !last && "border-b border-line")}>
        <View className="flex-1">
          <Text variant="label" tone={destructive ? "error" : "ink"} className="text-[15px]">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" tone="muted" className="mt-0.5" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {value ? (
          <Text variant="bodySm" tone="muted">
            {value}
          </Text>
        ) : null}
        {trailing}
        {onPress && !destructive ? <Icon name="chevron-forward" size={16} color="muted" /> : null}
      </View>
    </Pressable>
  );
}

/** Rounded group wrapping several ListRows. */
export function ListGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn("overflow-hidden rounded-card bg-surface", className)}>{children}</View>;
}
