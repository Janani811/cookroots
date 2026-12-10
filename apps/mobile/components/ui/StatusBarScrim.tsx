import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Solid strip behind the status bar. Android draws apps edge-to-edge, so the
 * status bar itself is always transparent; without this, scrolled content shows
 * through behind the clock and icons. Render it last inside a screen's root
 * view so it sits above the scrolling content.
 */
export function StatusBarScrim() {
  const insets = useSafeAreaInsets();
  if (!insets.top) return null;
  return (
    <View
      pointerEvents="none"
      className="absolute left-0 right-0 top-0 bg-background"
      style={{ height: insets.top }}
    />
  );
}
