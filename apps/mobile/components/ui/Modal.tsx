import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Modal as RNModal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton } from "@/components/ui/IconButton";
import { Text } from "@/components/ui/Text";

/**
 * Bottom sheet: slides up over a dimmed backdrop, with a grab handle, title,
 * optional subtitle, keyboard avoidance and scrollable content.
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Pinned below the scrollable content (e.g. a primary action). */
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <RNModal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        <Pressable
          className="flex-1 bg-black/45"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View
          className="max-h-[88%] rounded-t-sheet bg-elevated"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          accessibilityViewIsModal
        >
          <View className="items-center pb-1 pt-2.5">
            <View className="h-1 w-10 rounded-full bg-line-strong" />
          </View>
          <View className="flex-row items-start gap-3 px-6 pb-3 pt-2">
            <View className="flex-1">
              <Text variant="heading">{title}</Text>
              {subtitle ? (
                <Text variant="bodySm" tone="muted" className="mt-1">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <IconButton icon="close" size="sm" variant="soft" onPress={onClose} accessibilityLabel="Close" />
          </View>
          <ScrollView
            className="px-6"
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {children}
          </ScrollView>
          {footer ? <View className="px-6 pt-3">{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

/** @deprecated Use `Sheet`. Kept so older imports keep working. */
export const Modal = Sheet;
