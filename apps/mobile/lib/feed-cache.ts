import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RecipeSummary, TagStat } from "@/lib/types";

/**
 * Last successfully loaded Home feed, kept on the device so Home can show it
 * instantly on launch (and while offline) and refresh in the background.
 * Only card fields are stored; opening a recipe always loads it live.
 */
const KEY = "cookroots_home_feed_v1";

export type CachedFeed = { recipes: RecipeSummary[]; tagStats: TagStat[] | null; savedAt: number };

/** Drops the heavy per-recipe fields cards never show. */
function slim(r: RecipeSummary): RecipeSummary {
  const { ingredients: _ingredients, steps: _steps, nutrition: _nutrition, ...card } = r;
  return card;
}

export async function readFeedCache(): Promise<CachedFeed | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedFeed;
    return Array.isArray(parsed?.recipes) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeFeedCache(recipes: RecipeSummary[], tagStats: TagStat[] | null): Promise<void> {
  try {
    const value: CachedFeed = { recipes: recipes.map(slim), tagStats, savedAt: Date.now() };
    await AsyncStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // A cache is a nicety; never let it break loading.
  }
}

