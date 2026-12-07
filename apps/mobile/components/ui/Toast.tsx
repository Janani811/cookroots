import { Pressable, View } from "react-native";
import { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AnimatedView } from "@/components/ui/animated";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Text } from "@/components/ui/Text";

export type ToastTone = "neutral" | "success" | "error";
export type ToastData = { id: number; message: string; tone: ToastTone };

const ICONS: Record<ToastTone, { name: IconName; color: string }> = {
  neutral: { name: "information-circle", color: "#F2A51A" },
  success: { name: "checkmark-circle", color: "#A8D5B0" },
  error: { name: "alert-circle", color: "#F2A497" },
};

/** Rendered by ToastProvider; slides in from the top over everything. */
export function Toast({ toast, onDismiss }: { toast: ToastData | null; onDismiss: () => void }) {
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  const icon = ICONS[toast.tone];

  return (
    <View pointerEvents="box-none" className="absolute left-0 right-0 items-center px-4" style={{ top: insets.top + 8 }}>
      <AnimatedView key={toast.id} entering={FadeInUp.springify().damping(18)} exiting={FadeOutUp.duration(180)} className="w-full max-w-md">
        <Pressable
          onPress={onDismiss}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="flex-row items-center gap-3 rounded-card bg-forest-deep px-4 py-3.5 shadow-lg shadow-black/25"
        >
          <Icon name={icon.name} size={20} color={icon.color} />
          <Text variant="label" tone="cream" className="flex-1">
            {toast.message}
          </Text>
        </Pressable>
      </AnimatedView>
    </View>
  );
}
