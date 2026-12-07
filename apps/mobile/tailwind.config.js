/** @type {import('tailwindcss').Config} */

/** Semantic colours come from CSS variables set per theme in lib/theme/tokens.ts. */
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: token("background"),
        surface: token("surface"),
        sunken: token("sunken"),
        elevated: token("elevated"),
        line: { DEFAULT: token("line"), strong: token("line-strong") },
        ink: { DEFAULT: token("ink"), soft: token("ink-soft") },
        muted: token("muted"),
        primary: { DEFAULT: token("primary"), soft: token("primary-soft") },
        "on-primary": token("on-primary"),
        botanical: token("botanical"),
        sage: token("sage"),
        secondary: { DEFAULT: token("secondary"), soft: token("secondary-soft") },
        accent: { DEFAULT: token("accent"), soft: token("accent-soft") },
        "on-accent": token("on-accent"),
        success: { DEFAULT: token("success"), soft: token("success-soft") },
        warning: { DEFAULT: token("warning"), soft: token("warning-soft") },
        error: { DEFAULT: token("error"), soft: token("error-soft") },
        overlay: token("overlay"),
        // Theme-independent brand colours.
        forest: { DEFAULT: "#174D32", deep: "#103B28", night: "#0B1F15" },
        cream: "#FFF8ED",
        saffron: "#F2A51A",
        terracotta: "#C85A24",
      },
      fontFamily: {
        sans: ["Manrope_400Regular"],
        "sans-medium": ["Manrope_500Medium"],
        "sans-semibold": ["Manrope_600SemiBold"],
        "sans-bold": ["Manrope_700Bold"],
        "sans-extrabold": ["Manrope_800ExtraBold"],
        serif: ["Fraunces_600SemiBold"],
        "serif-bold": ["Fraunces_700Bold"],
        "serif-italic": ["Fraunces_500Medium_Italic"],
      },
      borderRadius: {
        // One radius scale for the whole app.
        control: "14px", // buttons, inputs
        card: "20px", // cards, sheets' inner blocks
        media: "24px", // large imagery
        sheet: "28px", // bottom sheets, hero overlap
      },
    },
  },
  plugins: [],
};
