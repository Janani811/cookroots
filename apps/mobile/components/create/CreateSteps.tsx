import { View } from "react-native";
import { Icon } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { useColors } from "@/lib/theme-context";

const STEPS = ["Capture", "Review", "Publish"];

/** 1 Capture — 2 Review — 3 Publish progress indicator for the create flow. */
export function CreateSteps({ current }: { current: 1 | 2 | 3 }) {
  const colors = useColors();
  return (
    <View className="flex-row items-center" accessibilityRole="progressbar" accessibilityLabel={`Step ${current} of 3: ${STEPS[current - 1]}`}>
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <View key={label} className={cn("flex-row items-center", i < STEPS.length - 1 && "flex-1")}>
            <View className="flex-row items-center gap-2">
              <View
                className={cn(
                  "h-6 w-6 items-center justify-center rounded-full",
                  done ? "bg-primary" : active ? "border-2 border-primary bg-surface" : "border border-line-strong"
                )}
              >
                {done ? (
                  <Icon name="checkmark" size={14} color={colors.onPrimary} />
                ) : (
                  <Text variant="raw" tone="none" className={cn("font-sans-bold text-[11px] leading-[14px]", active ? "text-primary" : "text-muted")}>
                    {String(n)}
                  </Text>
                )}
              </View>
              <Text variant="caption" tone={active ? "ink" : done ? "primary" : "muted"} className={active ? "font-sans-bold" : undefined}>
                {label}
              </Text>
            </View>
            {i < STEPS.length - 1 ? <View className={cn("mx-2.5 h-px flex-1", done ? "bg-primary" : "bg-line")} /> : null}
          </View>
        );
      })}
    </View>
  );
}
