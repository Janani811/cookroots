import type { IconName } from "@/components/ui/Icon";
import type { RecipeSummary, TagStat } from "@/lib/types";

/**
 * Recipes have free-form tags rather than a cuisine field, so discovery
 * categories are the most-used tags in the recipes we've loaded. Each gets an
 * icon by keyword (falling back to a generic one).
 */
const ICON_RULES: [RegExp, IconName][] = [
  [/breakfast|brunch|morning|oat|pancake/, "cafe-outline"],
  [/dessert|sweet|cake|cookie|bake|baking|pastry|ice ?cream/, "ice-cream-outline"],
  [/vegan|vegetarian|plant|salad|veg|green/, "leaf-outline"],
  [/fish|seafood|prawn|shrimp|salmon/, "fish-outline"],
  [/chicken|meat|beef|lamb|mutton|pork|bbq|grill/, "flame-outline"],
  [/drink|smoothie|juice|tea|coffee|lassi/, "wine-outline"],
  [/egg/, "egg-outline"],
  [/pizza|italian|pasta/, "pizza-outline"],
  [/quick|easy|weeknight|fast|minute/, "flash-outline"],
  [/healthy|protein|light|low/, "heart-outline"],
  [/soup|stew|curry|dal|gravy|rasam|sambar/, "beaker-outline"],
  [/snack|street|chaat|fried/, "fast-food-outline"],
  [/festive|festival|party|holiday|traditional|family|heritage/, "sparkles-outline"],
];

export function categoryIcon(tag: string): IconName {
  const t = tag.toLowerCase();
  return ICON_RULES.find(([re]) => re.test(t))?.[1] ?? "restaurant-outline";
}

export type CategoryCover = Pick<RecipeSummary, "id" | "title" | "imageUrl">;
export type Category = { tag: string; count: number; icon: IconName; cover: CategoryCover | null };

/**
 * Most-used tags among the given recipes. Each category's cover is the first
 * recipe with that tag that has a photo (null when none do).
 */
export function topCategories(recipes: Pick<RecipeSummary, "id" | "title" | "imageUrl" | "tags">[], max = 10): Category[] {
  const counts = new Map<string, { tag: string; count: number; cover: CategoryCover | null }>();
  for (const r of recipes) {
    for (const raw of r.tags ?? []) {
      const tag = raw.trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      const entry = counts.get(key);
      const cover = r.imageUrl ? { id: r.id, title: r.title, imageUrl: r.imageUrl } : null;
      if (entry) {
        entry.count++;
        if (!entry.cover && cover) entry.cover = cover;
      } else counts.set(key, { tag, count: 1, cover });
    }
  }
  const ranked = [...counts.values()]
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, max);
  // Avoid showing the same photo on neighbouring tiles when another one is available.
  const used = new Set<string>();
  for (const c of ranked) {
    if (c.cover && used.has(c.cover.id)) {
      const alt = recipes.find(
        (r) => r.imageUrl && !used.has(r.id) && r.tags?.some((t) => t.trim().toLowerCase() === c.tag.toLowerCase())
      );
      if (alt) c.cover = { id: alt.id, title: alt.title, imageUrl: alt.imageUrl };
    }
    if (c.cover) used.add(c.cover.id);
  }
  return ranked.map((c) => ({ ...c, icon: categoryIcon(c.tag) }));
}

/** Recipes that are quick to make, by their real cooking time. */
export function quickRecipes<T extends Pick<RecipeSummary, "cookingTimeMinutes">>(recipes: T[], maxMinutes = 30): T[] {
  return recipes
    .filter((r) => r.cookingTimeMinutes != null && r.cookingTimeMinutes > 0 && r.cookingTimeMinutes <= maxMinutes)
    .sort((a, b) => (a.cookingTimeMinutes ?? 0) - (b.cookingTimeMinutes ?? 0));
}

/**
 * "Community favourites": ranks loaded recipes by real engagement (likes,
 * ratings, comments). Recipes with no engagement are left out.
 */
export function rankByEngagement<T extends Pick<RecipeSummary, "likesCount" | "averageRating" | "ratingsCount" | "commentsCount">>(
  recipes: T[]
): T[] {
  const score = (r: T) =>
    (r.likesCount ?? 0) * 2 + (r.averageRating ?? 0) * Math.min(r.ratingsCount ?? 0, 10) + (r.commentsCount ?? 0);
  return recipes.filter((r) => score(r) > 0).sort((a, b) => score(b) - score(a));
}

/**
 * A cook's "signature dish": their most-engaged recipe, preferring ones with a
 * photo. Null when they have no recipes.
 */
export function signatureRecipe<T extends Pick<RecipeSummary, "imageUrl" | "likesCount" | "averageRating" | "ratingsCount" | "commentsCount">>(
  recipes: T[]
): T | null {
  const ranked = rankByEngagement(recipes);
  return ranked.find((r) => r.imageUrl) ?? ranked[0] ?? recipes.find((r) => r.imageUrl) ?? recipes[0] ?? null;
}

/**
 * Recipes have no cuisine field, but many are tagged with one ("South Indian",
 * "Italian"…). These are the tags treated as cuisines for "Discover by cuisine".
 */
const CUISINE_RE =
  /\b(south indian|north indian|indian|tamil|kerala|chettinad|andhra|karnataka|bengali|punjabi|gujarati|maharashtrian|hyderabadi|goan|sri lankan|italian|chinese|indo[- ]chinese|thai|japanese|korean|vietnamese|mexican|mediterranean|middle eastern|lebanese|turkish|greek|french|spanish|american|british|african|ethiopian|moroccan|persian|caribbean|nepali|pakistani|indonesian|malaysian|filipino)\b/i;

export function isCuisineTag(tag: string) {
  return CUISINE_RE.test(tag);
}

/** Splits loaded recipes' top tags into cuisines and everything else ("cravings"). */
export function discoveryCategories(
  recipes: Pick<RecipeSummary, "id" | "title" | "imageUrl" | "tags">[],
  { cravings = 8, cuisines = 8 }: { cravings?: number; cuisines?: number } = {}
) {
  const all = topCategories(recipes, 60);
  return {
    cravings: all.filter((c) => !isCuisineTag(c.tag)).slice(0, cravings),
    cuisines: all.filter((c) => isCuisineTag(c.tag)).slice(0, cuisines),
  };
}

/**
 * Same split as `discoveryCategories`, but from exact catalogue-wide counts
 * (GET /recipes/tags). Covers repeat less often: when a cover recipe is already
 * used by an earlier tile, the tile falls back to its icon.
 */
export function categoriesFromStats(stats: TagStat[], { cravings = 8, cuisines = 8 }: { cravings?: number; cuisines?: number } = {}) {
  const used = new Set<string>();
  const all: Category[] = stats.map((s) => {
    const cover = s.cover && !used.has(s.cover.id) ? s.cover : null;
    if (cover) used.add(cover.id);
    return { tag: s.tag, count: s.count, icon: categoryIcon(s.tag), cover };
  });
  return {
    cravings: all.filter((c) => !isCuisineTag(c.tag)).slice(0, cravings),
    cuisines: all.filter((c) => isCuisineTag(c.tag)).slice(0, cuisines),
  };
}
