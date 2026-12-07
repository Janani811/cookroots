import type { Ingredient } from "@/lib/types";

export type DetectedTimer = { seconds: number; label: string };

const UNIT_SECONDS: [RegExp, number][] = [
  [/^h(ou)?rs?$|^h$/i, 3600],
  [/^min(ute)?s?$|^m$/i, 60],
  [/^sec(ond)?s?$|^s$/i, 1],
];

/**
 * Finds the first duration mentioned in a step ("simmer for 10–12 minutes",
 * "bake 1 hour", "rest 30 secs"). Ranges use the upper bound. Returns null if
 * nothing plausible (under 5 s or over 12 h) is found.
 */
export function detectTimer(text: string): DetectedTimer | null {
  const re = /(\d+(?:[.,]\d+)?)\s*(?:(?:-|–|to)\s*(\d+(?:[.,]\d+)?)\s*)?(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const value = parseFloat((match[2] ?? match[1]).replace(",", "."));
    const unit = UNIT_SECONDS.find(([u]) => u.test(match![3]))?.[1];
    if (!unit || !Number.isFinite(value)) continue;
    const seconds = Math.round(value * unit);
    if (seconds < 5 || seconds > 12 * 3600) continue;
    const label = match[2] ? `${match[1]}–${match[2]} ${match[3]}` : `${match[1]} ${match[3]}`;
    return { seconds, label };
  }
  return null;
}

/** Ingredients whose name (or its main word) appears in the step text. */
export function ingredientsInStep(text: string, ingredients: Ingredient[]): Ingredient[] {
  const lower = text.toLowerCase();
  return ingredients.filter((ing) => {
    const name = ing.name.toLowerCase().trim();
    if (name.length < 3) return false;
    if (lower.includes(name)) return true;
    // "2 large onions, sliced" → try the significant words.
    return name
      .split(/[\s,()/]+/)
      .filter((w) => w.length > 3)
      .some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(lower));
  });
}
