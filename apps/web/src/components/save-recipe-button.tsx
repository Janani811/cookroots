"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bookmark, Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, type RecipeCollection } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useSaved } from "@/lib/saved";
import { useTranslation } from "@/lib/i18n/i18n-provider";
import { cn } from "@/lib/utils";

/**
 * The one save control used everywhere. Clicking saves the recipe (straight
 * into the "Add recipes" target collection when one is active) and opens a
 * menu to tick collections, create one, or unsave.
 *
 * - `variant="button"`: full "Save / Saved" button (recipe page)
 * - `variant="icon"`: round bookmark that sits on a recipe card's cover
 */
export function SaveRecipeButton({
  recipeId,
  variant = "button",
  onChange,
}: {
  recipeId: string;
  variant?: "button" | "icon";
  /** Called after the saved state or collection membership changes. */
  onChange?: () => void;
}) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const { isSaved, markSaved, targetCollection } = useSaved();
  const saved = isSaved(recipeId);
  const [inCollections, setInCollections] = useState<Set<string>>(new Set());
  const [collections, setCollections] = useState<RecipeCollection[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newName, setNewName] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(e: MouseEvent | KeyboardEvent) {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function handleTrigger(e: React.MouseEvent) {
    // Cards wrap this in a link-adjacent overlay; never navigate.
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      router.push("/login");
      return;
    }
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);

    // Load which collections already hold it, plus the user's collections.
    const statePromise = api.getSavedState(recipeId).catch(() => null);
    api.getCollections().then(setCollections).catch(() => setCollections([]));

    const target = targetCollection;
    const state = await statePromise;
    const memberOf = new Set(state?.collectionIds ?? []);
    const alreadySaved = state?.saved ?? saved;

    try {
      if (target && !memberOf.has(target.id)) {
        // "Add recipes" mode: file it into the collection (this also saves it).
        markSaved(recipeId, true);
        await api.addToCollection(target.id, recipeId);
        memberOf.add(target.id);
        toast.success(t("saved.addedToNamedCollection", { name: target.name }));
        onChange?.();
      } else if (!alreadySaved) {
        markSaved(recipeId, true);
        await api.saveRecipe(recipeId);
        onChange?.();
      } else {
        markSaved(recipeId, true);
      }
      setInCollections(memberOf);
    } catch (err) {
      markSaved(recipeId, alreadySaved);
      setOpen(false);
      toast.error(err instanceof Error ? err.message : t("saved.saveFailed"));
    }
  }

  async function toggleCollection(c: RecipeCollection) {
    const has = inCollections.has(c.id);
    const previous = inCollections;
    const next = new Set(inCollections);
    if (has) next.delete(c.id);
    else next.add(c.id);
    setInCollections(next);
    try {
      if (has) await api.removeFromCollection(c.id, recipeId);
      else await api.addToCollection(c.id, recipeId);
      onChange?.();
    } catch (err) {
      setInCollections(previous);
      toast.error(err instanceof Error ? err.message : t("saved.saveFailed"));
    }
  }

  async function createCollection(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    try {
      const created = await api.createCollection(name);
      await api.addToCollection(created.id, recipeId);
      setCollections((prev) => [{ ...created, recipeCount: 1 }, ...(prev ?? [])]);
      setInCollections((prev) => new Set(prev).add(created.id));
      setNewName("");
      onChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saved.createFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function unsave() {
    setBusy(true);
    try {
      await api.unsaveRecipe(recipeId);
      markSaved(recipeId, false);
      setInCollections(new Set());
      setOpen(false);
      onChange?.();
      toast.success(t("saved.removedToast"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saved.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  const label = saved ? t("saved.saved") : t("saved.save");

  return (
    <div className={cn("relative", variant === "button" && "w-full sm:w-auto")} ref={ref}>
      {variant === "button" ? (
        <Button
          variant={saved ? "default" : "outline"}
          onClick={handleTrigger}
          aria-expanded={open}
          className="w-full sm:w-auto"
        >
          <Bookmark className={cn("size-4", saved && "fill-current")} />
          {label}
        </Button>
      ) : (
        <button
          type="button"
          onClick={handleTrigger}
          aria-expanded={open}
          aria-pressed={saved}
          aria-label={label}
          title={label}
          className={cn(
            "flex size-9 items-center justify-center rounded-full shadow-sm backdrop-blur transition-all hover:scale-110 active:scale-95",
            saved
              ? "bg-primary text-primary-foreground"
              : "bg-background/85 text-foreground hover:bg-background"
          )}
        >
          <Bookmark className={cn("size-4", saved && "fill-current")} />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={t("saved.addToCollection")}
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-full z-30 mt-2 w-72 rounded-lg border bg-popover p-3 text-left text-sm text-popover-foreground shadow-lg"
        >
          <p className="mb-1 flex items-center gap-1.5 font-medium">
            <Check className="size-4 text-primary" />
            {t("saved.savedHeading")}
          </p>
          <p className="mb-2 text-xs text-muted-foreground">{t("saved.addToCollection")}</p>
          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {collections === null ? (
              <p className="py-2 text-muted-foreground">{t("common.loading")}</p>
            ) : collections.length === 0 ? (
              <p className="py-2 text-muted-foreground">{t("saved.noCollectionsYet")}</p>
            ) : (
              collections.map((c) => {
                const checked = inCollections.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={checked}
                    onClick={() => toggleCollection(c)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted"
                  >
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border",
                        checked && "border-primary bg-primary text-primary-foreground"
                      )}
                    >
                      {checked && <Check className="size-3" />}
                    </span>
                    <span className="truncate">{c.name}</span>
                  </button>
                );
              })
            )}
          </div>

          <form onSubmit={createCollection} className="mt-2 flex gap-1.5 border-t pt-3">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t("saved.newCollectionPlaceholder")}
              maxLength={60}
              className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button
              type="submit"
              size="sm"
              disabled={busy || !newName.trim()}
              aria-label={t("saved.create")}
            >
              <Plus className="size-4" />
            </Button>
          </form>

          <div className="mt-3 flex items-center justify-between border-t pt-2">
            <Link href="/saved" className="text-primary hover:underline">
              {t("saved.viewSaved")}
            </Link>
            <button
              type="button"
              onClick={unsave}
              disabled={busy}
              className="text-muted-foreground hover:text-destructive disabled:opacity-50"
            >
              {t("saved.unsave")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
