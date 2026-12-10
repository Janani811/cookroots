import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/cn";
import { StatusBarScrim } from "./StatusBarScrim";

/**
 * Standard screen body: warm background, 20px gutters, safe-area-aware bottom
 * padding, keyboard avoidance. `topInset` adds the status-bar inset for screens
 * without a native header (tabs). `tabBar` is for screens shown above the tab bar.
 */
export function ScreenContainer({
  children,
  scroll = true,
  topInset = false,
  tabBar = false,
  padded = true,
  avoidKeyboard = true,
  className,
  contentContainerStyle,
  ...props
}: {
  children: ReactNode;
  scroll?: boolean;
  topInset?: boolean;
  tabBar?: boolean;
  padded?: boolean;
  avoidKeyboard?: boolean;
  className?: string;
} & ScrollViewProps) {
  const insets = useSafeAreaInsets();
  const paddingTop = topInset ? insets.top + 12 : padded ? 16 : 0;
  // The tab bar already sits below the content and handles the home indicator.
  const paddingBottom = (tabBar ? 8 : insets.bottom) + 24;

  if (!scroll) {
    return (
      <View
        style={{ paddingTop, paddingBottom }}
        className={cn("flex-1 bg-background", padded && "px-5", className)}
      >
        {children}
      </View>
    );
  }

  const scrollView = (
    <ScrollView
      className={cn("flex-1 bg-background", className)}
      contentContainerStyle={[{ paddingTop, paddingBottom, paddingHorizontal: padded ? 20 : 0 }, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
      {...props}
    >
      {children}
    </ScrollView>
  );

  // Content scrolls under the transparent status bar; cover it when this screen owns the top inset.
  const scrim = topInset ? <StatusBarScrim /> : null;

  if (!avoidKeyboard) {
    return scrim ? (
      <View className="flex-1 bg-background">
        {scrollView}
        {scrim}
      </View>
    ) : (
      scrollView
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-background">
      {scrollView}
      {scrim}
    </KeyboardAvoidingView>
  );
}

/** Alias with a friendlier name for new code. */
export const Screen = ScreenContainer;
