import { View } from "react-native";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import type { ColorToken } from "@/lib/theme/tokens";

type Tone = "neutral" | "primary" | "secondary" | "accent" | "success" | "error" | "glass";

const TONES: Record<Tone, { box: string; text: string; icon: ColorToken | "#FFFFFF" }> = {
  neutral: { box: "bg-sunken", text: "text-ink-soft", icon: "inkSoft" },
  primary: { box: "bg-primary-soft", text: "text-primary", icon: "primary" },
  secondary: { box: "bg-secondary-soft", text: "text-secondary", icon: "secondary" },
  accent: { box: "bg-accent-soft", text: "text-on-accent", icon: "onAccent" },
  success: { box: "bg-success-soft", text: "text-success", icon: "success" },
  error: { box: "bg-error-soft", text: "text-error", icon: "error" },
  /** Translucent dark pill for use over photography. */
  glass: { box: "bg-black/40", text: "text-white", icon: "#FFFFFF" },
};

/** Small non-interactive label (difficulty, dietary badges, "Private"). */
export function Badge({
  children,
  tone = "neutral",
  icon,
  className,
}: {
  children: string;
  tone?: Tone;
  icon?: IconName;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <View className={cn("flex-row items-center gap-1 self-start rounded-full px-2.5 py-1", t.box, className)}>
      {icon ? <Icon name={icon} size={12} color={t.icon} /> : null}
      <Text variant="raw" className={cn("font-sans-bold text-[11px] leading-[14px]", t.text)} tone="none">
        {children}
      </Text>
    </View>
  );
}
