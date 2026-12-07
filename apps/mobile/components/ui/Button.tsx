import { ActivityIndicator, View, type PressableProps } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";
import type { ColorToken } from "@/lib/theme/tokens";

export type ButtonVariant = "primary" | "secondary" | "accent" | "outline" | "ghost" | "danger" | "inverse" | "glass";
type Size = "sm" | "md" | "lg";

const CONTAINER: Record<ButtonVariant, string> = {
  primary: "bg-primary",
  secondary: "bg-primary-soft",
  accent: "bg-secondary",
  outline: "border border-line-strong bg-surface",
  ghost: "bg-transparent",
  danger: "bg-error-soft",
  inverse: "bg-cream",
  /** Translucent, for dark brand surfaces and photography. */
  glass: "bg-white/15",
};

/** Text/icon colour per variant, as tokens (inverse sits on brand forest, so it is fixed). */
const FOREGROUND: Record<ButtonVariant, ColorToken | "forest" | "cream"> = {
  primary: "onPrimary",
  secondary: "primary",
  accent: "onPrimary",
  outline: "ink",
  ghost: "primary",
  danger: "error",
  inverse: "forest",
  glass: "cream",
};

const TEXT_CLASS: Record<ButtonVariant, string> = {
  primary: "text-on-primary",
  secondary: "text-primary",
  accent: "text-white",
  outline: "text-ink",
  ghost: "text-primary",
  danger: "text-error",
  inverse: "text-forest",
  glass: "text-cream",
};

const SIZE: Record<Size, { box: string; text: string; icon: number }> = {
  sm: { box: "h-9 px-4 gap-1.5", text: "font-sans-bold text-[13px] leading-[17px]", icon: 16 },
  md: { box: "h-12 px-5 gap-2", text: "font-sans-bold text-[15px] leading-[20px]", icon: 18 },
  lg: { box: "h-14 px-6 gap-2.5", text: "font-sans-bold text-[16px] leading-[21px]", icon: 20 },
};

export type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  children: string;
  variant?: ButtonVariant;
  size?: Size;
  loading?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  className?: string;
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  icon,
  iconRight,
  className,
  ...props
}: ButtonProps) {
  const colors = useColors();
  const isDisabled = disabled || loading;
  const fg = FOREGROUND[variant];
  const fgColor =
    fg === "forest" ? "#174D32" : fg === "cream" ? "#FFF8ED" : variant === "accent" ? "#FFFFFF" : colors[fg];
  const s = SIZE[size];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      accessibilityLabel={props.accessibilityLabel ?? children}
      disabled={isDisabled}
      haptic={variant === "primary" || variant === "accent"}
      className={cn(
        "flex-row items-center justify-center rounded-full",
        s.box,
        CONTAINER[variant],
        fullWidth ? "self-stretch" : "self-start",
        // Disabled reads as muted; loading keeps its colour (it is busy, not unavailable).
        disabled && !loading && "opacity-45",
        loading && "opacity-90",
        className
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fgColor} />
      ) : icon ? (
        <Icon name={icon} size={s.icon} color={fgColor} />
      ) : null}
      <Text variant="raw" className={cn(s.text, TEXT_CLASS[variant])} tone="none" numberOfLines={1}>
        {children}
      </Text>
      {iconRight && !loading ? <Icon name={iconRight} size={s.icon} color={fgColor} /> : null}
      {/* Keeps label centred when only a leading icon/spinner is present. */}
      {(icon || loading) && !iconRight && fullWidth ? <View style={{ width: s.icon }} /> : null}
    </PressableScale>
  );
}
