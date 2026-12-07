import { View, type ViewProps } from "react-native";
import { cn } from "@/lib/cn";

type Variant = "surface" | "sunken" | "outline" | "primary" | "secondary" | "accent";

const VARIANTS: Record<Variant, string> = {
  /** White card with a soft shadow — the default container. */
  surface: "bg-surface shadow-sm shadow-black/5",
  /** Low-contrast tinted block, no shadow. */
  sunken: "bg-sunken",
  outline: "border border-line bg-surface",
  primary: "bg-primary-soft",
  secondary: "bg-secondary-soft",
  accent: "bg-accent-soft",
};

export function Card({
  variant = "surface",
  padded = true,
  className,
  ...props
}: ViewProps & { variant?: Variant; padded?: boolean; className?: string }) {
  return <View className={cn("rounded-card", padded && "p-4", VARIANTS[variant], className)} {...props} />;
}
