import { categoriesFromStats, discoveryCategories, isCuisineTag, quickRecipes } from "@/lib/categories";
import { tagLabel } from "@/lib/format";
import type { RecipeSummary, TagStat } from "@/lib/types";

function recipe(partial: Partial<RecipeSummary> & { id: string }): RecipeSummary {
  return { title: partial.id, description: null, imageUrl: null, difficulty: null, cookingTimeMinutes: null, tags: [], ...partial };
}

describe("categoriesFromStats", () => {
  const stats: TagStat[] = [
    { tag: "vegan", count: 12, cover: { id: "r1", title: "Dal", imageUrl: "https://x/1.jpg" } },
    { tag: "South Indian", count: 9, cover: { id: "r2", title: "Rasam", imageUrl: "https://x/2.jpg" } },
    { tag: "breakfast", count: 7, cover: { id: "r1", title: "Dal", imageUrl: "https://x/1.jpg" } },
    { tag: "Italian", count: 3, cover: null },
  ];

  it("splits cuisines from cravings and keeps exact counts in order", () => {
    const { cravings, cuisines } = categoriesFromStats(stats);
    expect(cravings.map((c) => [c.tag, c.count])).toEqual([
      ["vegan", 12],
      ["breakfast", 7],
    ]);
    expect(cuisines.map((c) => c.tag)).toEqual(["South Indian", "Italian"]);
  });

  it("does not reuse the same cover photo on two tiles", () => {
    const { cravings } = categoriesFromStats(stats);
    expect(cravings[0].cover?.id).toBe("r1");
    expect(cravings[1].cover).toBeNull();
  });

  it("respects the requested limits", () => {
    const { cravings, cuisines } = categoriesFromStats(stats, { cravings: 1, cuisines: 1 });
    expect(cravings).toHaveLength(1);
    expect(cuisines).toHaveLength(1);
  });
});

describe("discoveryCategories (sampled fallback)", () => {
  it("counts tags case-insensitively across loaded recipes", () => {
    const { cravings } = discoveryCategories([
      recipe({ id: "a", tags: ["Vegan"] }),
      recipe({ id: "b", tags: ["vegan", "snack"] }),
    ]);
    expect(cravings[0]).toMatchObject({ tag: "Vegan", count: 2 });
  });
});

describe("helpers", () => {
  it("recognises cuisine tags", () => {
    expect(isCuisineTag("South Indian")).toBe(true);
    expect(isCuisineTag("breakfast")).toBe(false);
  });

  it("returns quick recipes fastest first and ignores unknown times", () => {
    const quick = quickRecipes([
      recipe({ id: "slow", cookingTimeMinutes: 90 }),
      recipe({ id: "b", cookingTimeMinutes: 25 }),
      recipe({ id: "a", cookingTimeMinutes: 10 }),
      recipe({ id: "unknown", cookingTimeMinutes: null }),
    ]);
    expect(quick.map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("tagLabel", () => {
  it("title-cases stored lowercase tags and leaves caseless scripts alone", () => {
    expect(tagLabel("south indian")).toBe("South Indian");
    expect(tagLabel("non-veg")).toBe("Non-veg");
    expect(tagLabel("காலை உணவு")).toBe("காலை உணவு");
  });
});
