import { useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback } from "react";
import { useTheme } from "@/lib/theme-context";

/**
 * Sets the status bar style while this screen is focused and restores the
 * theme default on blur. Needed because tab and stack screens stay mounted, so
 * a `<StatusBar>` element would leak its style to other screens.
 */
export function useFocusedStatusBar(style: "light" | "dark") {
  const { theme } = useTheme();
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(style, true);
      return () => setStatusBarStyle(theme === "dark" ? "light" : "dark", true);
    }, [style, theme])
  );
}
