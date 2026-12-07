import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/cn";

/** Action bar pinned to the bottom of a screen (Continue, Publish, Save…). */
export function StickyFooter({ children, tabBar = false, className }: { children: ReactNode; tabBar?: boolean; className?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className={cn("flex-row items-center gap-3 border-t border-line bg-background px-5 pt-3", className)}
      style={{ paddingBottom: tabBar ? 12 : Math.max(insets.bottom, 14) }}
    >
      {children}
    </View>
  );
}
