import { ActivityIndicator, View, type PressableProps } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";

type Variant = "plain" | "soft" | "outline" | "solid" | "overlay";

const BOX: Record<Variant, string> = {
  plain: "",
  soft: "bg-sunken",
  outline: "border border-line bg-surface",
  solid: "bg-primary",
  /** Frosted circle over photography. */
  overlay: "bg-black/35",
};

const SIZES = { sm: { box: "h-9 w-9", icon: 18 }, md: { box: "h-11 w-11", icon: 21 }, lg: { box: "h-14 w-14", icon: 26 } };

/** Round icon-only button. Always give it an accessibilityLabel. */
export function IconButton({
  icon,
  variant = "soft",
  size = "md",
  color,
  badge,
  loading,
  className,
  accessibilityLabel,
  ...props
}: Omit<PressableProps, "children" | "style"> & {
  icon: IconName;
  variant?: Variant;
  size?: keyof typeof SIZES;
  /** Override the icon colour (token or raw). */
  color?: string;
  /** Small count badge (e.g. unread notifications). */
  badge?: number;
  loading?: boolean;
  className?: string;
  accessibilityLabel: string;
}) {
  const colors = useColors();
  const s = SIZES[size];
  const iconColor =
    color ?? (variant === "solid" ? colors.onPrimary : variant === "overlay" ? "#FFFFFF" : colors.ink);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={badge ? `${accessibilityLabel}, ${badge} new` : accessibilityLabel}
      hitSlop={6}
      scaleTo={0.9}
      className={cn("items-center justify-center rounded-full", s.box, BOX[variant], className)}
      {...props}
    >
      {loading ? <ActivityIndicator size="small" color={iconColor} /> : <Icon name={icon} size={s.icon} color={iconColor} />}
      {badge ? (
        <View className="absolute -right-0.5 -top-0.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-secondary px-1">
          <Text variant="raw" tone="white" className="font-sans-bold text-[10px] leading-[12px]">
            {badge > 9 ? "9+" : String(badge)}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}
