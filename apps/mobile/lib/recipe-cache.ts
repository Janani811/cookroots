import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RecipeDetail } from "@/lib/types";

/**
 * The last few recipes opened, kept on the device so cooking mode still works
 * when the kitchen Wi-Fi drops. Written whenever a recipe loads; read only when
 * loading fails for lack of a connection.
 */
const PREFIX = "cookroots_recipe_v1:";
const INDEX_KEY = "cookroots_recipe_v1_index";
const MAX_RECIPES = 15;

export async function cacheRecipe(recipe: RecipeDetail): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(INDEX_KEY);
    const index: string[] = raw ? JSON.parse(raw) : [];
    const next = [recipe.id, ...index.filter((id) => id !== recipe.id)];
    const dropped = next.slice(MAX_RECIPES);
    await AsyncStorage.multiSet([
      [PREFIX + recipe.id, JSON.stringify(recipe)],
      [INDEX_KEY, JSON.stringify(next.slice(0, MAX_RECIPES))],
    ]);
    if (dropped.length) await AsyncStorage.multiRemove(dropped.map((id) => PREFIX + id));
  } catch {
    // A cache is a nicety; never let it break loading.
  }
}

export async function readCachedRecipe(id: string): Promise<RecipeDetail | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as RecipeDetail) : null;
  } catch {
    return null;
  }
}

/** Forget every cached recipe (sign-out, account deletion). */
export async function clearRecipeCache(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(INDEX_KEY);
    const index: string[] = raw ? JSON.parse(raw) : [];
    await AsyncStorage.multiRemove([INDEX_KEY, ...index.map((id) => PREFIX + id)]);
  } catch {
    // ignore
  }
}
