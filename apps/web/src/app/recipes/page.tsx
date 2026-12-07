"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { SiteHeader } from "@/components/site-header";
import { RecipeCard } from "@/components/recipe-card";
import { RecipeCardSkeleton, RecipeGridSkeleton } from "@/components/skeletons";
import { useTranslation } from "@/lib/i18n/i18n-provider";

const PAGE_SIZE = 24;
const GRID = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

export default function RecipesPage() {
  const { t } = useTranslation();
  const [recipes, setRecipes] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string>("");
  // Bumped whenever filters change, so a slow response for old filters is ignored.
  const requestId = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPage(1);
    }, 500);

    return () => clearTimeout(timer);
  }, [search, difficulty]);

  async function loadPage(nextPage: number) {
    const id = nextPage === 1 ? ++requestId.current : requestId.current;
    if (nextPage === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const data = await api.getRecipes({
        search: search || undefined,
        difficulty: difficulty || undefined,
        page: nextPage,
        limit: PAGE_SIZE,
      });
      if (id !== requestId.current) return;
      const rows = Array.isArray(data) ? data : [];
      setRecipes((prev) => {
        if (nextPage === 1) return rows;
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...rows.filter((r) => !seen.has(r.id))];
      });
      setPage(nextPage);
      setHasMore(rows.length === PAGE_SIZE);
      setError("");
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err instanceof Error ? err.message : t("recipesList.failedToLoad"));
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main className="mx-auto max-w-7xl px-6 py-8 lg:px-12">
        <div className="mb-8">
          <h1 className="mb-6 text-3xl font-bold">{t("recipesList.exploreRecipes")}</h1>

          <div className="flex flex-col gap-4 sm:flex-row">
            <input
              type="text"
              placeholder={t("recipesList.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            />

            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">{t("recipesList.allDifficulties")}</option>
              <option value="easy">{t("recipesList.easy")}</option>
              <option value="medium">{t("recipesList.medium")}</option>
              <option value="hard">{t("recipesList.hard")}</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <RecipeGridSkeleton className={GRID} />
        ) : recipes.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">{t("recipesList.noRecipesFound")}</p>
            <Link href="/recipes/new" className={cn(buttonVariants())}>
              {t("recipesList.createRecipe")}
            </Link>
          </div>
        ) : (
          <>
            <div className={GRID}>
              {recipes.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
              {loadingMore &&
                Array.from({ length: 4 }, (_, i) => <RecipeCardSkeleton key={`more-${i}`} />)}
            </div>

            <div className="mt-10 flex flex-col items-center gap-2">
              {hasMore ? (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => loadPage(page + 1)}
                  disabled={loadingMore}
                >
                  {loadingMore ? t("recipesList.loadingMore") : t("recipesList.loadMore")}
                </Button>
              ) : (
                recipes.length > PAGE_SIZE && (
                  <p className="text-sm text-muted-foreground">{t("recipesList.allLoaded")}</p>
                )
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
