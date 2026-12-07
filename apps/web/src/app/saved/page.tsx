"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bookmark, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { RecipeCard } from "@/components/recipe-card";
import { SaveRecipeButton } from "@/components/save-recipe-button";
import { PageSkeleton, RecipeGridSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type RecipeCollection } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useSaved } from "@/lib/saved";
import { useTranslation } from "@/lib/i18n/i18n-provider";
import { cn } from "@/lib/utils";

const GRID = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
const ALL = "all";

export default function SavedPage() {
  const { user, loading: authLoading } = useAuth();
  const { isSaved, targetCollection, setTargetCollection } = useSaved();
  const { t } = useTranslation();
  const router = useRouter();

  const [collections, setCollections] = useState<RecipeCollection[]>([]);
  const [allSaved, setAllSaved] = useState<any[]>([]);
  const [selected, setSelected] = useState<string>(ALL);
  const [collectionRecipes, setCollectionRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCollection, setLoadingCollection] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const latestSelection = useRef(selected);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    Promise.all([api.getSavedRecipes(), api.getCollections()])
      .then(([saved, cols]) => {
        setAllSaved(saved);
        setCollections(cols);
        // Coming back from "Add recipes" mode: reopen that collection.
        if (targetCollection && cols.some((c) => c.id === targetCollection.id)) {
          selectCollection(targetCollection.id);
        }
        setTargetCollection(null);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : t("saved.loadFailed")))
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  /** Enter "Add recipes" mode for a collection and go find recipes. */
  function startAddingRecipes(c: RecipeCollection) {
    setTargetCollection({ id: c.id, name: c.name });
    router.push("/recipes");
  }

  function refreshCollections() {
    api.getCollections().then(setCollections).catch(() => {});
  }

  async function selectCollection(id: string) {
    setSelected(id);
    setRenaming(false);
    latestSelection.current = id;
    if (id === ALL) return;
    setLoadingCollection(true);
    try {
      const data = await api.getCollection(id);
      if (latestSelection.current === id) setCollectionRecipes(data.recipes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saved.loadFailed"));
    } finally {
      if (latestSelection.current === id) setLoadingCollection(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    try {
      const created = await api.createCollection(name);
      setCollections((prev) => [created, ...prev]);
      setNewName("");
      setCreating(false);
      selectCollection(created.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saved.createFailed"));
    }
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    const name = renameValue.trim();
    if (!name) return;
    try {
      const updated = await api.renameCollection(selected, name);
      setCollections((prev) =>
        prev.map((c) => (c.id === selected ? { ...c, name: updated.name } : c))
      );
      setRenaming(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saved.createFailed"));
    }
  }

  async function handleDelete() {
    const col = collections.find((c) => c.id === selected);
    if (!col || !window.confirm(t("saved.deleteCollectionConfirm", { name: col.name }))) return;
    try {
      await api.deleteCollection(col.id);
      setCollections((prev) => prev.filter((c) => c.id !== col.id));
      selectCollection(ALL);
      toast.success(t("saved.collectionDeleted"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saved.deleteFailed"));
    }
  }

  async function removeFromCollection(recipeId: string) {
    try {
      await api.removeFromCollection(selected, recipeId);
      setCollectionRecipes((prev) => prev.filter((r) => r.id !== recipeId));
      setCollections((prev) =>
        prev.map((c) =>
          c.id === selected ? { ...c, recipeCount: Math.max(0, c.recipeCount - 1) } : c
        )
      );
      toast.success(t("saved.removedFromCollection"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saved.deleteFailed"));
    }
  }

  if (authLoading || !user) return <PageSkeleton />;

  const current = collections.find((c) => c.id === selected);
  // In "All saved", a card un-bookmarked on this page fades out but stays until
  // reload, so the Undo in the toast can bring it straight back.
  const recipes = selected === ALL ? allSaved : collectionRecipes;
  const savedCount = allSaved.filter((r) => isSaved(r.id)).length;
  const showSkeleton = loading || (selected !== ALL && loadingCollection);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main className="mx-auto max-w-7xl px-6 py-8 lg:px-12">
        <header className="mb-6 flex items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Bookmark className="size-6" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t("saved.title")}</h1>
            {!loading && (
              <p className="text-sm text-muted-foreground">
                {t("saved.summary", { recipes: savedCount, collections: collections.length })}
              </p>
            )}
          </div>
        </header>

        {/* Collection tabs — wrap rather than scroll, so nothing gets clipped. */}
        <nav aria-label={t("saved.collectionsLabel")} className="mb-8 flex flex-wrap items-center gap-2">
          {loading ? (
            Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-28 rounded-full" />
            ))
          ) : (
            <>
              <CollectionPill
                label={t("saved.allSaved")}
                count={savedCount}
                active={selected === ALL}
                onClick={() => selectCollection(ALL)}
              />
              {collections.map((c) => (
                <CollectionPill
                  key={c.id}
                  label={c.name}
                  count={c.recipeCount}
                  active={selected === c.id}
                  onClick={() => selectCollection(c.id)}
                />
              ))}
              {creating ? (
                <form onSubmit={handleCreate} className="flex items-center gap-1">
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setCreating(false)}
                    placeholder={t("saved.newCollectionPlaceholder")}
                    maxLength={60}
                    className="h-9 w-52 rounded-full border border-input bg-background px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    className="size-9 rounded-full"
                    disabled={!newName.trim()}
                    aria-label={t("saved.create")}
                  >
                    <Check className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-9 rounded-full"
                    onClick={() => setCreating(false)}
                    aria-label={t("common.cancel")}
                  >
                    <X className="size-4" />
                  </Button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed px-4 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  <Plus className="size-4" />
                  {t("saved.newCollection")}
                </button>
              )}
            </>
          )}
        </nav>

        {current && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            {renaming ? (
              <form onSubmit={handleRename} className="flex items-center gap-2">
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
                  maxLength={60}
                  className="h-10 rounded-md border border-input bg-background px-3 text-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <Button type="submit" size="sm" disabled={!renameValue.trim()}>
                  {t("common.save")}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setRenaming(false)}>
                  {t("common.cancel")}
                </Button>
              </form>
            ) : (
              <div>
                <h2 className="text-xl font-semibold">{current.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("saved.recipeCount", { count: current.recipeCount })}
                </p>
              </div>
            )}
            {!renaming && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => startAddingRecipes(current)}>
                  <Plus className="size-3.5" /> {t("saved.addRecipes")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRenameValue(current.name);
                    setRenaming(true);
                  }}
                >
                  <Pencil className="size-3.5" /> {t("saved.rename")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleDelete}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" /> {t("saved.deleteCollection")}
                </Button>
              </div>
            )}
          </div>
        )}

        {showSkeleton ? (
          <RecipeGridSkeleton count={4} className={GRID} />
        ) : recipes.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-16 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-primary/10 text-3xl">
              🔖
            </div>
            <p className="mb-1 text-lg font-semibold">
              {selected === ALL ? t("saved.emptyTitle") : t("saved.emptyCollectionTitle")}
            </p>
            <p className="mb-6 max-w-sm text-sm text-muted-foreground">
              {selected === ALL
                ? t("saved.emptyDescription")
                : t("saved.emptyCollectionDescription")}
            </p>
            {current ? (
              <Button onClick={() => startAddingRecipes(current)}>
                <Plus className="size-4" /> {t("saved.addRecipes")}
              </Button>
            ) : (
              <Link href="/recipes" className={cn(buttonVariants())}>
                {t("status.browseRecipes")}
              </Link>
            )}
          </div>
        ) : (
          <div className={GRID}>
            {recipes.map((recipe) => (
              <div
                key={recipe.id}
                className={cn(
                  "transition-opacity",
                  selected === ALL && !isSaved(recipe.id) && "opacity-50"
                )}
              >
                <RecipeCard
                  recipe={recipe}
                  topAction={
                    selected === ALL ? (
                      <SaveRecipeButton
                        recipeId={recipe.id}
                        variant="icon"
                        onChange={refreshCollections}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => removeFromCollection(recipe.id)}
                        aria-label={t("saved.removeFromCollection")}
                        title={t("saved.removeFromCollection")}
                        className="flex size-9 items-center justify-center rounded-full bg-background/85 shadow-sm backdrop-blur transition-all hover:scale-110 hover:text-destructive"
                      >
                        <X className="size-4" />
                      </button>
                    )
                  }
                />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function CollectionPill({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 max-w-64 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background hover:border-primary/50 hover:bg-primary/5"
      )}
    >
      <span className="truncate">{label}</span>
      <span
        className={cn(
          "rounded-full px-1.5 text-xs tabular-nums",
          active ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground"
        )}
      >
        {count}
      </span>
    </button>
  );
}
