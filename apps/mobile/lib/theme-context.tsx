import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColorScheme, vars } from "nativewind";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { palettes, themeVars, type Palette, type ThemeName } from "@/lib/theme/tokens";

const STORAGE_KEY = "cookroots_theme";

export type ThemePreference = ThemeName | "system";

type ThemeContextValue = {
  /** The theme actually shown. */
  theme: ThemeName;
  /** What the user picked in Profile → Appearance. */
  preference: ThemePreference;
  setTheme: (preference: ThemePreference) => void;
  toggleTheme: () => void;
  colors: Palette;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const VARS = { light: vars(themeVars("light")), dark: vars(themeVars("dark")) };

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved === "light" || saved === "dark" || saved === "system") {
        setPreference(saved);
        setColorScheme(saved);
      }
    });
  }, [setColorScheme]);

  const theme: ThemeName = colorScheme === "dark" ? "dark" : "light";

  const value = useMemo<ThemeContextValue>(() => {
    function setTheme(next: ThemePreference) {
      setPreference(next);
      setColorScheme(next);
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
    }
    return {
      theme,
      preference,
      setTheme,
      toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
      colors: palettes[theme],
    };
  }, [theme, preference, setColorScheme]);

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, VARS[theme]]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

/** Raw hex colours for the current theme (icons, native props). */
export function useColors(): Palette {
  return useTheme().colors;
}
