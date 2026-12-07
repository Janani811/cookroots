import { View } from "react-native";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";

type Action = { label: string; onPress: () => void; variant?: ButtonVariant; icon?: IconName };

/**
 * Friendly message for empty, "not found" and "couldn't load" states, with an
 * illustrated icon medallion and optional actions.
 */
export function StatusView({
  icon = "restaurant-outline",
  title,
  description,
  actions = [],
  compact = false,
  tone = "primary",
  className,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  actions?: Action[];
  /** Inline (inside a list) rather than filling the screen. */
  compact?: boolean;
  tone?: "primary" | "secondary" | "accent";
  className?: string;
}) {
  const medallion = { primary: "bg-primary-soft", secondary: "bg-secondary-soft", accent: "bg-accent-soft" }[tone];
  const iconColor = { primary: "primary", secondary: "secondary", accent: "onAccent" }[tone];

  return (
    <View
      className={cn("items-center justify-center px-8", compact ? "py-10" : "flex-1 py-16", className)}
      accessibilityRole="summary"
    >
      <View className={cn("mb-5 h-20 w-20 items-center justify-center rounded-full", medallion)}>
        <View className="absolute h-[104px] w-[104px] rounded-full border border-line" />
        <Icon name={icon} size={34} color={iconColor} />
      </View>
      <Text variant="heading" className="mb-2 text-center">
        {title}
      </Text>
      {description ? (
        <Text variant="body" tone="muted" className="mb-6 max-w-xs text-center">
          {description}
        </Text>
      ) : null}
      {actions.length > 0 ? (
        <View className="w-full max-w-xs items-stretch gap-2.5">
          {actions.map((a, i) => (
            <Button
              key={a.label}
              variant={a.variant ?? (i === 0 ? "primary" : "outline")}
              icon={a.icon}
              onPress={a.onPress}
              fullWidth
            >
              {a.label}
            </Button>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** True when fetch() itself failed (offline, wrong API URL) rather than the API answering. */
export function isNetworkError(err: unknown) {
  return err instanceof Error && /network request failed|failed to fetch/i.test(err.message);
}
