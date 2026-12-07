import { Pressable, View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";

/**
 * Selectable pill used for filters, languages, tags and collections.
 * `onRemove` turns it into an input chip with a close affordance.
 */
export function Chip({
  label,
  active = false,
  onPress,
  onLongPress,
  onRemove,
  icon,
  count,
  dashed,
  size = "md",
  className,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  onRemove?: () => void;
  icon?: IconName;
  count?: number;
  dashed?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const colors = useColors();
  const fg = active ? colors.onPrimary : colors.ink;

  return (
    <Pressable
      onPress={
        onPress
          ? () => {
              haptics.select();
              onPress();
            }
          : undefined
      }
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityState={onPress ? { selected: active } : undefined}
      className={cn(
        "flex-row items-center rounded-full active:opacity-80",
        size === "sm" ? "h-8 gap-1 px-3" : "h-10 gap-1.5 px-4",
        active
          ? "bg-primary"
          : dashed
            ? "border border-dashed border-line-strong"
            : "border border-line bg-surface",
        className
      )}
    >
      {icon ? <Icon name={icon} size={size === "sm" ? 14 : 16} color={active ? fg : colors.inkSoft} /> : null}
      <Text
        variant="raw"
        numberOfLines={1}
        className={cn(
          "font-sans-semibold",
          size === "sm" ? "text-[12px] leading-[16px]" : "text-[13px] leading-[17px]",
          active ? "text-on-primary" : "text-ink"
        )}
        tone="none"
      >
        {label}
      </Text>
      {count !== undefined ? (
        <View className={cn("rounded-full px-1.5", active ? "bg-white/20" : "bg-sunken")}>
          <Text variant="raw" className={cn("font-sans-bold text-[11px] leading-[15px]", active ? "text-on-primary" : "text-muted")} tone="none">
            {String(count)}
          </Text>
        </View>
      ) : null}
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={10} accessibilityLabel={`Remove ${label}`} className="-mr-1 ml-0.5">
          <Icon name="close" size={15} color={active ? fg : colors.muted} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
