import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export type TargetCollection = { id: string; name: string };

type SavedContextValue = {
  isSaved: (recipeId: string) => boolean;
  /** How many recipes the user has saved (from /saved/ids, kept in step with every toggle). */
  savedCount: number;
  /** Saves/unsaves via the API with an optimistic update. Resolves to the new state. */
  toggleSaved: (recipeId: string) => Promise<boolean>;
  /** Update local state only (when another component already called the API). */
  markSaved: (recipeId: string, saved: boolean) => void;
  /** "Add recipes" mode: while set, saving any recipe also files it into this collection. */
  targetCollection: TargetCollection | null;
  setTargetCollection: (c: TargetCollection | null) => void;
};

const SavedContext = createContext<SavedContextValue | null>(null);

/** The logged-in user's saved recipe IDs, shared by every bookmark in the app. */
export function SavedProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [targetCollection, setTargetCollection] = useState<TargetCollection | null>(null);

  useEffect(() => {
    setTargetCollection(null);
    if (!user) {
      setIds(new Set());
      return;
    }
    api
      .getSavedIds()
      .then((list) => setIds(new Set(list)))
      .catch(() => {});
  }, [user]);

  const markSaved = useCallback((recipeId: string, saved: boolean) => {
    setIds((prev) => {
      if (prev.has(recipeId) === saved) return prev;
      const next = new Set(prev);
      if (saved) next.add(recipeId);
      else next.delete(recipeId);
      return next;
    });
  }, []);

  const toggleSaved = useCallback(
    async (recipeId: string) => {
      const wasSaved = ids.has(recipeId);
      markSaved(recipeId, !wasSaved);
      try {
        if (wasSaved) await api.unsaveRecipe(recipeId);
        else await api.saveRecipe(recipeId);
        return !wasSaved;
      } catch (err) {
        markSaved(recipeId, wasSaved);
        throw err;
      }
    },
    [ids, markSaved]
  );

  const value = useMemo(
    () => ({
      isSaved: (id: string) => ids.has(id),
      savedCount: ids.size,
      toggleSaved,
      markSaved,
      targetCollection,
      setTargetCollection,
    }),
    [ids, toggleSaved, markSaved, targetCollection]
  );

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved() {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error("useSaved must be used inside <SavedProvider>");
  return ctx;
}
