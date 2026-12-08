import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RecipeSummary } from "@/lib/types";

/**
 * Recipes this device opened recently, kept locally (there is no server-side
 * history). Stores a light snapshot so Home can show them instantly; tapping
 * one always loads the live recipe.
 */
const KEY = "cookroots_recently_viewed";
const MAX = 12;

export type RecentRecipe = Pick<
  RecipeSummary,
  "id" | "title" | "imageUrl" | "difficulty" | "cookingTimeMinutes"
>;

export async function getRecentlyViewed(): Promise<RecentRecipe[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as RecentRecipe[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function addRecentlyViewed(recipe: RecentRecipe): Promise<void> {
  const current = await getRecentlyViewed();
  const snapshot: RecentRecipe = {
    id: recipe.id,
    title: recipe.title,
    imageUrl: recipe.imageUrl ?? null,
    difficulty: recipe.difficulty ?? null,
    cookingTimeMinutes: recipe.cookingTimeMinutes ?? null,
  };
  const next = [snapshot, ...current.filter((r) => r.id !== recipe.id)].slice(0, MAX);
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

/** Drop entries that turned out to be deleted/private. */
/** Forget this device's history (after deleting the account). */
export async function clearRecentlyViewed(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

export async function removeRecentlyViewed(id: string): Promise<void> {
  const current = await getRecentlyViewed();
  await AsyncStorage.setItem(KEY, JSON.stringify(current.filter((r) => r.id !== id))).catch(() => {});
}
