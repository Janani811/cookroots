import AsyncStorage from "@react-native-async-storage/async-storage";
import { cacheRecipe, clearRecipeCache, readCachedRecipe } from "@/lib/recipe-cache";
import type { RecipeDetail } from "@/lib/types";

const recipe = (id: string) => ({ id, title: `Recipe ${id}`, steps: [], ingredients: [] }) as unknown as RecipeDetail;

describe("offline recipe cache", () => {
  beforeEach(() => AsyncStorage.clear());

  it("returns a recipe saved earlier", async () => {
    await cacheRecipe(recipe("a"));
    expect((await readCachedRecipe("a"))?.title).toBe("Recipe a");
    expect(await readCachedRecipe("missing")).toBeNull();
  });

  it("keeps only the 15 most recently opened", async () => {
    for (let i = 0; i < 17; i++) await cacheRecipe(recipe(String(i)));
    expect(await readCachedRecipe("0")).toBeNull();
    expect(await readCachedRecipe("1")).toBeNull();
    expect(await readCachedRecipe("2")).not.toBeNull();
    expect(await readCachedRecipe("16")).not.toBeNull();
  });

  it("re-opening a recipe moves it to the front", async () => {
    for (let i = 0; i < 15; i++) await cacheRecipe(recipe(String(i)));
    await cacheRecipe(recipe("0")); // opened again
    await cacheRecipe(recipe("new"));
    expect(await readCachedRecipe("0")).not.toBeNull();
    expect(await readCachedRecipe("1")).toBeNull();
  });

  it("clears everything on sign-out", async () => {
    await cacheRecipe(recipe("a"));
    await clearRecipeCache();
    expect(await readCachedRecipe("a")).toBeNull();
  });
});
