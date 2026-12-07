import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { api, type RecipeCollection } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useSaved } from "@/lib/saved-context";

/**
 * The one save control used everywhere. Tapping saves the recipe (straight
 * into the "Add recipes" target collection when one is active) and opens a
 * sheet to tick collections, create one, or unsave.
 *
 * - `variant="button"`: "🔖 Save / Saved" button (recipe screen)
 * - `variant="icon"`: round bookmark over a recipe card's cover
 */
export function SaveRecipeButton({
  recipeId,
  variant = "button",
  className,
}: {
  recipeId: string;
  variant?: "button" | "icon";
  className?: string;
}) {
  const { user } = useAuth();
  const { isSaved, markSaved, targetCollection } = useSaved();
  const saved = isSaved(recipeId);
  const [inCollections, setInCollections] = useState<Set<string>>(new Set());
  const [collections, setCollections] = useState<RecipeCollection[] | null>(null);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function handlePress() {
    if (!user) {
      router.push("/(auth)/login");
      return;
    }
    setNotice(null);
    setOpen(true);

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
        setNotice(`Added to ${target.name}`);
      } else if (!alreadySaved) {
        markSaved(recipeId, true);
        await api.saveRecipe(recipeId);
      } else {
        markSaved(recipeId, true);
      }
      setInCollections(memberOf);
    } catch (err) {
      markSaved(recipeId, alreadySaved);
      setOpen(false);
      alert(err instanceof Error ? err.message : "Couldn't save the recipe");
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
    } catch (err) {
      setInCollections(previous);
      alert(err instanceof Error ? err.message : "Couldn't update the collection");
    }
  }

  async function createCollection() {
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    try {
      const created = await api.createCollection(name);
      await api.addToCollection(created.id, recipeId);
      setCollections((prev) => [{ ...created, recipeCount: 1 }, ...(prev ?? [])]);
      setInCollections((prev) => new Set(prev).add(created.id));
      setNewName("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't create the collection");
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
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't remove the recipe");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {variant === "button" ? (
        <Button className={className} variant={saved ? "primary" : "outline"} size="sm" onPress={handlePress}>
          {saved ? "🔖 Saved" : "🔖 Save"}
        </Button>
      ) : (
        <Pressable
          onPress={handlePress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={saved ? "Saved — change collections" : "Save recipe"}
          accessibilityState={{ selected: saved }}
          className={`h-9 w-9 items-center justify-center rounded-full shadow-sm ${
            saved ? "bg-primary" : "bg-white/90 dark:bg-neutral-900/90"
          } ${className ?? ""}`}
        >
          <MaterialCommunityIcons
            name={saved ? "bookmark" : "bookmark-outline"}
            size={18}
            color={saved ? "#FFFFFF" : "#4C9A2A"}
          />
        </Pressable>
      )}

      <Modal visible={open} onClose={() => setOpen(false)} title="Saved ✓ — add to a collection">
        {notice ? (
          <View className="mb-3 flex-row items-center gap-2 rounded-lg bg-primary-50 dark:bg-primary-900/40 px-3 py-2">
            <MaterialCommunityIcons name="check-circle" size={16} color="#4C9A2A" />
            <Text className="text-sm font-medium text-primary-700 dark:text-primary-200">{notice}</Text>
          </View>
        ) : null}

        {collections === null ? (
          <ActivityIndicator className="my-4" color="#4C9A2A" />
        ) : collections.length === 0 ? (
          <Text className="mb-2 text-sm text-neutral-500 dark:text-neutral-400">
            No collections yet — create one below.
          </Text>
        ) : (
          <View className="mb-2">
            {collections.map((c) => {
              const checked = inCollections.has(c.id);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => toggleCollection(c)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  className="flex-row items-center gap-3 py-2.5"
                >
                  <MaterialCommunityIcons
                    name={checked ? "checkbox-marked" : "checkbox-blank-outline"}
                    size={22}
                    color={checked ? "#4C9A2A" : "#9CA3AF"}
                  />
                  <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100" numberOfLines={1}>
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <View className="mt-2 flex-row items-end gap-2">
          <View className="flex-1">
            <Input
              placeholder="New collection, e.g. Weeknight dinners"
              value={newName}
              onChangeText={setNewName}
              maxLength={60}
              onSubmitEditing={createCollection}
              returnKeyType="done"
            />
          </View>
          <Button size="sm" fullWidth={false} onPress={createCollection} loading={busy} disabled={!newName.trim()}>
            Create
          </Button>
        </View>

        <View className="mt-5 flex-row items-center justify-between">
          <Pressable
            onPress={() => {
              setOpen(false);
              router.push("/(tabs)/saved");
            }}
          >
            <Text className="font-medium text-primary-600 dark:text-primary-400">View all saved</Text>
          </Pressable>
          <Pressable onPress={unsave} disabled={busy}>
            <Text className="font-medium text-red-500">Unsave</Text>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}
