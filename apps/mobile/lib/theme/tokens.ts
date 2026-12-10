/**
 * CookRoots design tokens — the single source of truth for colour.
 *
 * Every colour exists in a light and a dark palette (dark is designed, not
 * inverted: warm charcoal surfaces, sage-lit greens). NativeWind reads them as
 * CSS variables (see `themeVars` + tailwind.config.js), so `bg-surface` or
 * `text-ink` switch automatically. Components that need a raw colour string
 * (icons, RefreshControl, placeholderTextColor…) use `useColors()`.
 */

export type ThemeName = "light" | "dark";

export const palettes = {
  light: {
    background: "#FFF8ED",
    surface: "#FFFFFF",
    sunken: "#F5EFE3",
    elevated: "#FFFFFF",
    line: "#ECE4D5",
    lineStrong: "#DBD1BE",
    ink: "#272A25",
    inkSoft: "#5A5D55",
    muted: "#85877E",
    primary: "#174D32",
    primarySoft: "#E8EFE7",
    onPrimary: "#FFF8ED",
    botanical: "#4C7A52",
    sage: "#A8B99A",
    secondary: "#C85A24",
    secondarySoft: "#F9E5D9",
    accent: "#F2A51A",
    accentSoft: "#FDF1D6",
    onAccent: "#3B2804",
    success: "#3B7A4C",
    successSoft: "#E3F0E5",
    warning: "#A86C17",
    warningSoft: "#FBF0DA",
    error: "#B3473A",
    errorSoft: "#F8E3DF",
    overlay: "#141612",
  },
  dark: {
    // Layers step up clearly from the page (cards, inputs, chips), and borders
    // and muted text are bright enough to find things at a glance.
    background: "#0E120E",
    surface: "#1E251D",
    sunken: "#29312A",
    elevated: "#2E382D",
    line: "#3D493C",
    lineStrong: "#5A6853",
    ink: "#F3EEE4",
    inkSoft: "#D4CFC3",
    muted: "#A9A89C",
    primary: "#8CC59E",
    primarySoft: "#244530",
    onPrimary: "#0B1A10",
    botanical: "#7FAE86",
    sage: "#7F9273",
    secondary: "#EA8A5C",
    secondarySoft: "#4A2C1C",
    accent: "#F4B84A",
    accentSoft: "#45341A",
    onAccent: "#2A1C04",
    success: "#7DC08E",
    successSoft: "#23402B",
    warning: "#E5B35A",
    warningSoft: "#463A1E",
    error: "#EC8E7F",
    errorSoft: "#4C2722",
    overlay: "#000000",
  },
} as const;

export type ColorToken = keyof (typeof palettes)["light"];
export type Palette = Record<ColorToken, string>;

/** Theme-independent brand colours (cooking mode, brand bands, image scrims). */
export const brand = {
  forest: "#174D32",
  forestDeep: "#103B28",
  forestNight: "#0B1F15",
  cream: "#FFF8ED",
  saffron: "#F2A51A",
  terracotta: "#C85A24",
  sage: "#A8B99A",
} as const;

/**
 * Bottom navigation ("Editorial Active Capsule"). Raw strings rather than CSS
 * variables because the tab bar interpolates them in Reanimated worklets.
 * Dark is its own palette (green-black bar, botanical capsule), not an inversion.
 */
export const navPalettes = {
  light: {
    background: "#FFFDF8",
    border: "#EAE6DC",
    capsule: "#E5EFE6",
    capsuleEdge: "#D3E2D5",
    activeIcon: "#174D32",
    activeLabel: "#174D32",
    inactiveIcon: "#92958E",
    inactiveLabel: "#85877E",
    // Raised Create button: forest, deepening a shade while Create is the open tab.
    createButton: "#174D32",
    createButtonActive: "#103B28",
    createIcon: "#FFFFFF",
    createShadow: "#103B28",
  },
  dark: {
    background: "#161D16",
    border: "#323C32",
    capsule: "#293D30",
    capsuleEdge: "#34503D",
    activeIcon: "#C3D9C6",
    activeLabel: "#E9F0E8",
    inactiveIcon: "#929B91",
    inactiveLabel: "#A0A69D",
    // A lifted forest so the button still reads against the green-black bar.
    createButton: "#2D6A47",
    createButtonActive: "#3A7D57",
    createIcon: "#F4F8F2",
    createShadow: "#000000",
  },
} as const satisfies Record<ThemeName, Record<string, string>>;

export type NavPalette = (typeof navPalettes)[ThemeName];

const CSS_VAR_NAMES: Record<ColorToken, string> = {
  background: "--c-background",
  surface: "--c-surface",
  sunken: "--c-sunken",
  elevated: "--c-elevated",
  line: "--c-line",
  lineStrong: "--c-line-strong",
  ink: "--c-ink",
  inkSoft: "--c-ink-soft",
  muted: "--c-muted",
  primary: "--c-primary",
  primarySoft: "--c-primary-soft",
  onPrimary: "--c-on-primary",
  botanical: "--c-botanical",
  sage: "--c-sage",
  secondary: "--c-secondary",
  secondarySoft: "--c-secondary-soft",
  accent: "--c-accent",
  accentSoft: "--c-accent-soft",
  onAccent: "--c-on-accent",
  success: "--c-success",
  successSoft: "--c-success-soft",
  warning: "--c-warning",
  warningSoft: "--c-warning-soft",
  error: "--c-error",
  errorSoft: "--c-error-soft",
  overlay: "--c-overlay",
};

function hexToTriplet(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** `{ "--c-ink": "35 38 31", … }` for NativeWind's `vars()`. */
export function themeVars(theme: ThemeName): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(CSS_VAR_NAMES) as ColorToken[]) {
    out[CSS_VAR_NAMES[key]] = hexToTriplet(palettes[theme][key]);
  }
  return out;
}

/** Hex colour with alpha, e.g. `withAlpha("#244B36", 0.5)`. */
export function withAlpha(hex: string, alpha: number) {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex}${a}`;
}
