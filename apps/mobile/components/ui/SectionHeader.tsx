import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";

/** Editorial section heading with optional kicker and "See all" action. */
export function SectionHeader({
  title,
  kicker,
  subtitle,
  actionLabel,
  onAction,
  className,
}: {
  title: string;
  kicker?: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  return (
    <View className={cn("flex-row items-end justify-between gap-3", className)}>
      <View className="flex-1">
        {kicker ? (
          <Text variant="overline" tone="secondary" className="mb-1">
            {kicker}
          </Text>
        ) : null}
        <Text variant="heading">{title}</Text>
        {subtitle ? (
          <Text variant="bodySm" tone="muted" className="mt-0.5">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={10}
          accessibilityRole="button"
          className="flex-row items-center gap-0.5 pb-0.5 active:opacity-60"
        >
          <Text variant="label" tone="primary">
            {actionLabel}
          </Text>
          <Icon name="chevron-forward" size={15} color="primary" />
        </Pressable>
      ) : null}
    </View>
  );
}
