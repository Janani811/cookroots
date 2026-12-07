import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { cn } from "@/lib/cn";

/**
 * The type scale. Editorial levels (display/title/heading) use Fraunces;
 * everything interactive or data-like uses Manrope.
 */
const VARIANTS = {
  /** Screen hero lines ("Good evening, Ana"). */
  display: "font-serif text-[34px] leading-[40px] tracking-tight",
  /** Screen titles, recipe titles. */
  title: "font-serif text-[28px] leading-[34px] tracking-tight",
  /** Section headings. */
  heading: "font-serif text-[21px] leading-[27px]",
  /** Card titles, list item titles. */
  subheading: "font-sans-bold text-[16px] leading-[21px]",
  /** Comfortable reading size (recipe steps, descriptions). */
  bodyLg: "font-sans text-[17px] leading-[27px]",
  body: "font-sans text-[15px] leading-[23px]",
  bodySm: "font-sans text-[13px] leading-[19px]",
  /** Buttons, form labels, emphasised UI text. */
  label: "font-sans-semibold text-[14px] leading-[18px]",
  /** Metadata (time, counts). */
  caption: "font-sans-medium text-[12px] leading-[16px]",
  /** Small uppercase kicker above headings. */
  overline: "font-sans-bold text-[11px] leading-[14px] uppercase tracking-[1.4px]",
  /** No preset — the caller gives font family and size in className. */
  raw: "",
} as const;

const TONES = {
  ink: "text-ink",
  soft: "text-ink-soft",
  muted: "text-muted",
  primary: "text-primary",
  secondary: "text-secondary",
  accent: "text-accent",
  error: "text-error",
  success: "text-success",
  onPrimary: "text-on-primary",
  cream: "text-cream",
  white: "text-white",
  /** No colour class — the caller sets one via className. */
  none: "",
} as const;

export type TextVariant = keyof typeof VARIANTS;
export type TextTone = keyof typeof TONES;

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  className?: string;
};

const HEADING_VARIANTS: TextVariant[] = ["display", "title", "heading"];

/**
 * NativeWind doesn't resolve conflicting utilities by order, so when the
 * caller's className sets a font family, size, line height, tracking or colour,
 * the matching preset class is dropped instead of competing with it.
 */
const GROUPS: { test: RegExp }[] = [
  { test: /^font-(sans|serif)/ },
  { test: /^text-(\[\d|xs$|sm$|base$|lg$|xl$|\dxl$)/ },
  { test: /^leading-/ },
  { test: /^tracking-/ },
  { test: /^uppercase$|^normal-case$/ },
];
const isColor = (c: string) => c.startsWith("text-") && !GROUPS[1].test.test(c) && !/^text-(left|center|right|justify)$/.test(c);

function merge(preset: string, tone: string, className?: string) {
  if (!className) return cn(preset, tone);
  const own = className.split(/\s+/).filter(Boolean);
  const kept = preset
    .split(/\s+/)
    .filter(Boolean)
    .filter((p) => !GROUPS.some((g) => g.test.test(p) && own.some((o) => g.test.test(o))));
  const keepTone = tone && !own.some(isColor);
  return cn(kept.join(" "), keepTone && tone, className);
}

export function Text({ variant = "body", tone = "ink", className, maxFontSizeMultiplier, ...props }: TextProps) {
  const isHeading = HEADING_VARIANTS.includes(variant);
  return (
    <RNText
      accessibilityRole={isHeading ? "header" : undefined}
      // Respect Dynamic Type, but stop huge headings from breaking layouts.
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? (isHeading ? 1.35 : 1.6)}
      className={merge(VARIANTS[variant], TONES[tone], className)}
      {...props}
    />
  );
}
