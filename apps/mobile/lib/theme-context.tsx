import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColorScheme, vars } from "nativewind";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Appearance, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { canCircularReveal, useCircularReveal, type RevealOrigin } from "@/lib/theme/circular-reveal";
import { palettes, themeVars, type Palette, type ThemeName } from "@/lib/theme/tokens";

const STORAGE_KEY = "cookroots_theme";

export type ThemePreference = ThemeName | "system";

type ThemeContextValue = {
  /** The theme actually shown. */
  theme: ThemeName;
  /** What the user picked in Profile → Appearance. */
  preference: ThemePreference;
  /** `origin` (a screen point, e.g. the tap) starts a circular reveal of the new theme. */
  setTheme: (preference: ThemePreference, origin?: RevealOrigin) => void;
  toggleTheme: () => void;
  colors: Palette;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const VARS = { light: vars(themeVars("light")), dark: vars(themeVars("dark")) };

function resolveTheme(preference: ThemePreference): ThemeName {
  if (preference !== "system") return preference;
  return Appearance.getColorScheme() === "dark" ? "dark" : "light";
}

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

  const reduceMotion = useReducedMotion();
  const contentRef = useRef<View>(null);
  const switching = useRef(false);
  const reveal = useCircularReveal(contentRef);
  const runReveal = reveal.run;

  const value = useMemo<ThemeContextValue>(() => {
    function apply(next: ThemePreference) {
      setPreference(next);
      setColorScheme(next);
    }

    function setTheme(next: ThemePreference, origin?: RevealOrigin) {
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
      const animate =
        origin && !reduceMotion && !switching.current && resolveTheme(next) !== theme && canCircularReveal();
      if (!animate) {
        apply(next);
        return;
      }
      switching.current = true;
      runReveal(origin, () => apply(next)).finally(() => {
        switching.current = false;
      });
    }
    return {
      theme,
      preference,
      setTheme,
      toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
      colors: palettes[theme],
    };
  }, [theme, preference, setColorScheme, reduceMotion, runReveal]);

  return (
    <ThemeContext.Provider value={value}>
      <View
        style={[{ flex: 1 }, VARS[theme]]}
        onLayout={(e) => reveal.onLayout({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      >
        {/* Snapshotted for the reveal; the overlay sits outside it so it isn't captured. */}
        <View ref={contentRef} collapsable={false} style={{ flex: 1 }}>
          {children}
        </View>
        {reveal.overlay}
      </View>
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
