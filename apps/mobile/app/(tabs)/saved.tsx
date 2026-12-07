import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { RecipeListItem } from "@/components/RecipeListItem";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { api, type RecipeCollection } from "@/lib/api";
import { RecipeListSkeleton } from "@/components/Skeletons";
import { useAuth } from "@/lib/auth-context";
import { useSaved } from "@/lib/saved-context";

const ALL = "all";

export default function SavedScreen() {
  const { user, loading: authLoading } = useAuth();
  const { setTargetCollection } = useSaved();
  const [collections, setCollections] = useState<RecipeCollection[]>([]);
  const [allSaved, setAllSaved] = useState<any[]>([]);
  const [selected, setSelected] = useState(ALL);
  const [collectionRecipes, setCollectionRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCollection, setLoadingCollection] = useState(false);
  // One modal for both "new" and "rename" (null = closed).
  const [nameModal, setNameModal] = useState<{ mode: "create" | "rename"; value: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const selectedRef = useRef(selected);

  const load = useCallback(async () => {
    if (!user) return;
    // Back on Saved means "Add recipes" mode (if any) is finished.
    setTargetCollection(null);
    try {
      const [saved, cols] = await Promise.all([api.getSavedRecipes(), api.getCollections()]);
      setAllSaved(saved);
      setCollections(cols);
      const current = selectedRef.current;
      if (current !== ALL) {
        if (cols.some((c) => c.id === current)) {
          const data = await api.getCollection(current);
          if (selectedRef.current === current) setCollectionRecipes(data.recipes);
        } else {
          selectedRef.current = ALL;
          setSelected(ALL);
        }
      }
    } catch {
      // Keep whatever is on screen; pull again on next focus.
    } finally {
      setLoading(false);
    }
  }, [user, setTargetCollection]);

  // Refresh whenever the tab is shown (recipes may have been saved elsewhere).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function selectCollection(id: string) {
    selectedRef.current = id;
    setSelected(id);
    if (id === ALL) return;
    setLoadingCollection(true);
    try {
      const data = await api.getCollection(id);
      if (selectedRef.current === id) setCollectionRecipes(data.recipes);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't load the collection");
    } finally {
      if (selectedRef.current === id) setLoadingCollection(false);
    }
  }

  async function submitName() {
    if (!nameModal) return;
    const name = nameModal.value.trim();
    if (!name) return;
    setBusy(true);
    try {
      if (nameModal.mode === "create") {
        const created = await api.createCollection(name);
        setCollections((prev) => [created, ...prev]);
        setNameModal(null);
        selectCollection(created.id);
      } else {
        const updated = await api.renameCollection(selected, name);
        setCollections((prev) => prev.map((c) => (c.id === selected ? { ...c, name: updated.name } : c)));
        setNameModal(null);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't save the collection");
    } finally {
      setBusy(false);
    }
  }

  /** Enter "Add recipes" mode for a collection and go find recipes. */
  function startAddingRecipes(c: RecipeCollection) {
    setTargetCollection({ id: c.id, name: c.name });
    router.push("/(tabs)/browse");
  }

  function openCollectionMenu(c: RecipeCollection) {
    Alert.alert(c.name, undefined, [
      {
        text: "Rename",
        onPress: () => {
          selectCollection(c.id);
          setNameModal({ mode: "rename", value: c.name });
        },
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          Alert.alert("Delete collection", `Delete "${c.name}"? The recipes stay in your Saved list.`, [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: async () => {
                try {
                  await api.deleteCollection(c.id);
                  setCollections((prev) => prev.filter((x) => x.id !== c.id));
                  if (selectedRef.current === c.id) selectCollection(ALL);
                } catch (err) {
                  alert(err instanceof Error ? err.message : "Couldn't delete the collection");
                }
              },
            },
          ]),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  function confirmRemove(recipe: any) {
    const inCollection = selected !== ALL;
    Alert.alert(
      inCollection ? "Remove from collection" : "Unsave recipe",
      inCollection
        ? `Remove "${recipe.title}" from this collection? It stays in Saved.`
        : `Remove "${recipe.title}" from Saved? It's also removed from your collections.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              if (inCollection) {
                await api.removeFromCollection(selected, recipe.id);
                setCollectionRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
                setCollections((prev) =>
                  prev.map((c) => (c.id === selected ? { ...c, recipeCount: Math.max(0, c.recipeCount - 1) } : c))
                );
              } else {
                await api.unsaveRecipe(recipe.id);
                setAllSaved((prev) => prev.filter((r) => r.id !== recipe.id));
                api.getCollections().then(setCollections).catch(() => {});
              }
            } catch (err) {
              alert(err instanceof Error ? err.message : "Couldn't remove the recipe");
            }
          },
        },
      ]
    );
  }

  if (!authLoading && !user) {
    return (
      <ScreenContainer>
        <Text className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">Saved</Text>
        <Text className="mt-2 text-neutral-600 dark:text-neutral-400">
          Log in to save recipes and organise them into collections.
        </Text>
        <Button className="mt-6" onPress={() => router.push("/(auth)/login")}>
          Log in
        </Button>
      </ScreenContainer>
    );
  }

  const recipes = selected === ALL ? allSaved : collectionRecipes;
  const currentCollection = collections.find((c) => c.id === selected);
  const showSpinner = loading || authLoading || (selected !== ALL && loadingCollection);

  return (
    <ScreenContainer>
      <Text className="mb-4 text-2xl font-bold text-neutral-900 dark:text-neutral-50">Saved</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-6 mb-2" contentContainerStyle={{ gap: 8, paddingHorizontal: 24 }}>
        <CollectionChip
          label={`All saved · ${allSaved.length}`}
          active={selected === ALL}
          onPress={() => selectCollection(ALL)}
        />
        {collections.map((c) => (
          <CollectionChip
            key={c.id}
            label={`${c.name} · ${c.recipeCount}`}
            active={selected === c.id}
            onPress={() => selectCollection(c.id)}
            onLongPress={() => openCollectionMenu(c)}
          />
        ))}
        <CollectionChip label="+ New" active={false} dashed onPress={() => setNameModal({ mode: "create", value: "" })} />
      </ScrollView>
      {collections.length > 0 ? (
        <Text className="mb-4 text-xs text-neutral-400 dark:text-neutral-500">
          Long-press a collection to rename or delete it.
        </Text>
      ) : (
        <View className="mb-4" />
      )}

      {currentCollection ? (
        <View className="mb-4 flex-row items-center justify-between gap-3">
          <Text className="flex-1 text-lg font-semibold text-neutral-900 dark:text-neutral-50" numberOfLines={1}>
            {currentCollection.name}
          </Text>
          <Button size="sm" fullWidth={false} onPress={() => startAddingRecipes(currentCollection)}>
            + Add recipes
          </Button>
        </View>
      ) : null}

      {showSpinner ? (
        <RecipeListSkeleton />
      ) : recipes.length === 0 ? (
        <View className="mt-6 items-center rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 px-6 py-12">
          <Text className="text-4xl">🔖</Text>
          <Text className="mt-3 text-base font-semibold text-neutral-900 dark:text-neutral-50">
            {selected === ALL ? "Nothing saved yet" : "This collection is empty"}
          </Text>
          <Text className="mt-1 text-center text-sm text-neutral-500 dark:text-neutral-400">
            {selected === ALL
              ? "Tap Save on any recipe to keep it here for later."
              : "Tap Add recipes, then tap 🔖 on any recipe to add it here."}
          </Text>
          {currentCollection ? (
            <Button className="mt-5" size="sm" fullWidth={false} onPress={() => startAddingRecipes(currentCollection)}>
              + Add recipes
            </Button>
          ) : (
            <Button className="mt-5" size="sm" fullWidth={false} onPress={() => router.push("/(tabs)/browse")}>
              Browse recipes
            </Button>
          )}
        </View>
      ) : (
        recipes.map((recipe) => (
          <RecipeListItem
            key={recipe.id}
            recipe={recipe}
            onPress={() => router.push(`/recipes/${recipe.id}`)}
            onLongPress={() => confirmRemove(recipe)}
          />
        ))
      )}
      {!showSpinner && recipes.length > 0 ? (
        <Text className="mt-1 text-center text-xs text-neutral-400 dark:text-neutral-500">
          Long-press a recipe to remove it.
        </Text>
      ) : null}

      <Modal
        visible={!!nameModal}
        onClose={() => setNameModal(null)}
        title={nameModal?.mode === "rename" ? "Rename collection" : "New collection"}
      >
        <Input
          placeholder="e.g. Weeknight dinners"
          value={nameModal?.value ?? ""}
          onChangeText={(value) => setNameModal((m) => (m ? { ...m, value } : m))}
          maxLength={60}
          autoFocus
          onSubmitEditing={submitName}
          returnKeyType="done"
        />
        <Button className="mt-4" onPress={submitName} loading={busy} disabled={!nameModal?.value.trim()}>
          {nameModal?.mode === "rename" ? "Save" : "Create"}
        </Button>
      </Modal>
    </ScreenContainer>
  );
}

function CollectionChip({
  label,
  active,
  dashed,
  onPress,
  onLongPress,
}: {
  label: string;
  active: boolean;
  dashed?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`rounded-full px-4 py-2 ${
        active
          ? "bg-primary"
          : dashed
            ? "border border-dashed border-neutral-400 dark:border-neutral-600"
            : "bg-neutral-100 dark:bg-neutral-800"
      }`}
    >
      <Text
        numberOfLines={1}
        className={`text-sm font-medium ${active ? "text-white" : "text-neutral-700 dark:text-neutral-200"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
