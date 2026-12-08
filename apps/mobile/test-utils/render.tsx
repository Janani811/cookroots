import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { ThemeProvider } from "@/lib/theme-context";
import { ToastProvider } from "@/lib/toast-context";

/** Renders inside the same theme and toast providers the app uses. */
export function renderWithProviders(ui: ReactElement) {
  return render(
    <ThemeProvider>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>
  );
}
