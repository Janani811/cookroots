import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState, type ReactElement } from "react";
import { FlatList, RefreshControl, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Dialog } from "@/components/ui/Dialog";
import { AuthGate } from "@/components/AuthGate";
import { AllSavedCard, COLLECTION_CARD_WIDTH, CollectionCard, NewCollectionCard } from "@/components/saved/CollectionCard";
import { SavedRecipeCard } from "@/components/saved/SavedRecipeCard";
import { Button } from "@/components/ui/Button";
import { StatusBarScrim } from "@/components/ui/StatusBarScrim";
import { Chip } from "@/components/ui/Chip";
import { Icon, type IconName } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Modal";
import { SearchBar } from "@/components/ui/SearchBar";
import { Skeleton } from "@/components/ui/Skeleton";
import { Text } from "@/components/ui/Text";
import { api, type RecipeCollection } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { capitalize } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useSaved } from "@/lib/saved-context";
import { useColors } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";
import type { Difficulty, RecipeSummary } from "@/lib/types";

const ALL = "all";
const GUTTER = 20;
const COLUMN_GAP = 14;
const QUICK_MINUTES = 30;

type SavedFilters = { difficulty: "" | Difficulty; diet: "" | "vegetarian" | "vegan"; quick: boolean };
const NO_FILTERS: SavedFilters = { difficulty: "", diet: "", quick: false };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function matchesSavedQuery(recipe: RecipeSummary, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [
    recipe.title,
    recipe.description ?? "",
    recipe.author?.name ?? "",
    ...(recipe.tags ?? []),
    ...(recipe.ingredients?.map((i) => i.name) ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((w) => haystack.includes(w));
}

/** Small, centred message used for the empty / error states inside the list. */
function InlineState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: { label: string; icon: IconName; onPress: () => void };
}) {
  return (
    <View className="items-center rounded-card border border-line bg-surface px-6 py-8" accessibilityRole="summary">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
        <Icon name={icon} size={22} color="primary" />
      </View>
      <Text variant="heading" className="mt-3 text-center">
        {title}
      </Text>
      <Text variant="bodySm" tone="muted" className="mt-1 max-w-[260px] text-center">
        {description}
      </Text>
      {action ? (
        <Button size="sm" icon={action.icon} className="mt-4" onPress={action.onPress}>
          {action.label}
        </Button>
      ) : null}
    </View>
  );
}

function GridSkeleton({ width }: { width: number }) {
  return (
    <View className="flex-row flex-wrap" style={{ columnGap: COLUMN_GAP, rowGap: 22 }} accessibilityLabel="Loading recipes" accessibilityRole="progressbar">
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ width }}>
          <Skeleton className="w-full rounded-2xl" style={{ aspectRatio: 0.8 }} />
          <Skeleton className="mt-3 h-4" width="85%" />
          <Skeleton className="mt-2 h-3" width="55%" />
        </View>
      ))}
    </View>
  );
}

export default function SavedScreen() {
  const { user, loading: authLoading } = useAuth();
  const { setTargetCollection, isSaved } = useSaved();
  const colors = useColors();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.floor((screenWidth - GUTTER * 2 - COLUMN_GAP) / 2);

  const [collections, setCollections] = useState<RecipeCollection[]>([]);
  const [allSaved, setAllSaved] = useState<RecipeSummary[]>([]);
  const [selected, setSelected] = useState(ALL);
  const [collectionRecipes, setCollectionRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingCollection, setLoadingCollection] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<SavedFilters>(NO_FILTERS);
  // One sheet for both "new" and "rename" (null = closed).
  const [nameModal, setNameModal] = useState<{ mode: "create" | "rename"; value: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const selectedRef = useRef(selected);
  const loadedOnce = useRef(false);

  const load = useCallback(async () => {
    if (!user) return;
    // Back on Saved means "Add recipes" mode (if any) is finished.
    setTargetCollection(null);
    try {
      const [saved, cols] = await Promise.all([api.getSavedRecipes(), api.getCollections()]);
      setAllSaved(saved);
      setCollections(cols);
      setFailed(false);
      loadedOnce.current = true;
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
      // Keep whatever is on screen; only show the error state if nothing ever loaded.
      if (!loadedOnce.current) setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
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
      toast.fromError(err, "Couldn't load the collection");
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
        toast.success(`“${created.name}” created`);
      } else {
        const updated = await api.renameCollection(selected, name);
        setCollections((prev) => prev.map((c) => (c.id === selected ? { ...c, name: updated.name } : c)));
        setNameModal(null);
      }
    } catch (err) {
      toast.fromError(err, "Couldn't save the collection");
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
    Dialog.menu({
      title: c.name,
      items: [
        {
          label: "Rename",
          icon: "pencil-outline",
          onPress: () => {
            selectCollection(c.id);
            setNameModal({ mode: "rename", value: c.name });
          },
        },
        {
          label: "Delete",
          icon: "trash-outline",
          destructive: true,
          onPress: () =>
            Dialog.confirm({
              title: "Delete collection?",
              message: `Delete "${c.name}"? The recipes stay in your Saved list.`,
              confirmText: "Delete",
              destructive: true,
              onConfirm: async () => {
                try {
                  await api.deleteCollection(c.id);
                  setCollections((prev) => prev.filter((x) => x.id !== c.id));
                  if (selectedRef.current === c.id) selectCollection(ALL);
                } catch (err) {
                  toast.fromError(err, "Couldn't delete the collection");
                }
              },
            }),
        },
      ],
    });
  }

  async function removeFromCurrentCollection(recipe: RecipeSummary) {
    const id = selectedRef.current;
    try {
      await api.removeFromCollection(id, recipe.id);
      setCollectionRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
      setCollections((prev) => prev.map((c) => (c.id === id ? { ...c, recipeCount: Math.max(0, c.recipeCount - 1) } : c)));
      toast.show("Removed from the collection");
    } catch (err) {
      toast.fromError(err, "Couldn't remove the recipe");
    }
  }

  function confirmUnsave(recipe: RecipeSummary) {
    Dialog.confirm({
      title: "Remove from Saved?",
      message: `"${recipe.title}" will also leave your collections.`,
      confirmText: "Remove",
      destructive: true,
      onConfirm: async () => {
        try {
          await api.unsaveRecipe(recipe.id);
          setAllSaved((prev) => prev.filter((r) => r.id !== recipe.id));
          setCollectionRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
          api.getCollections().then(setCollections).catch(() => {});
        } catch (err) {
          toast.fromError(err, "Couldn't remove the recipe");
        }
      },
    });
  }

  /** ⋯ / long-press menu. */
  function openRecipeMenu(recipe: RecipeSummary) {
    const current = collections.find((c) => c.id === selectedRef.current);
    Dialog.menu({
      title: recipe.title,
      subtitle: "Tap the bookmark to file it into collections.",
      items: [
        ...(current ? [{ label: `Remove from ${current.name}`, icon: "remove-circle-outline" as const, onPress: () => removeFromCurrentCollection(recipe) }] : []),
        { label: "Remove from Saved", icon: "bookmark-outline", destructive: true, onPress: () => confirmUnsave(recipe) },
      ],
    });
  }

  // Recipes unsaved through the bookmark sheet disappear straight away.
  const visibleSaved = useMemo(() => allSaved.filter((r) => isSaved(r.id)), [allSaved, isSaved]);
  const covers = useMemo(
    () => visibleSaved.map((r) => r.imageUrl).filter((u): u is string => !!u),
    [visibleSaved]
  );

  const currentCollection = collections.find((c) => c.id === selected);
  const baseRecipes = useMemo(
    () => (currentCollection ? collectionRecipes.filter((r) => isSaved(r.id)) : visibleSaved),
    [currentCollection, collectionRecipes, visibleSaved, isSaved]
  );
  const anyFilter = !!(filters.difficulty || filters.diet || filters.quick);
  const filtering = !!searchQuery.trim() || anyFilter;
  const recipes = useMemo(() => {
    return baseRecipes.filter((r) => {
      if (!matchesSavedQuery(r, searchQuery)) return false;
      if (filters.difficulty && r.difficulty !== filters.difficulty) return false;
      if (filters.diet && !r.badges?.includes(filters.diet)) return false;
      if (filters.quick && (!r.cookingTimeMinutes || r.cookingTimeMinutes > QUICK_MINUTES)) return false;
      return true;
    });
  }, [baseRecipes, searchQuery, filters]);

  if (!authLoading && !user) {
    return (
      <AuthGate
        icon="bookmark-outline"
        title="Your personal cookbook."
        description="Save recipes you love and organise them into collections — weeknight dinners, festival menus, Grandma's classics."
        perks={[
          { icon: "bookmark-outline", text: "Save any recipe with one tap" },
          { icon: "albums-outline", text: "Group them into your own collections" },
        ]}
      />
    );
  }

  const showSkeleton = loading || authLoading || (!!currentCollection && loadingCollection);
  const ready = !loading && !failed;

  function setFilter(patch: Partial<SavedFilters>) {
    haptics.select();
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  function clearSearchAndFilters() {
    haptics.select();
    setSearchQuery("");
    setFilters(NO_FILTERS);
  }

  const header = (
    <View>
      {/* Editorial header */}
      <Text variant="overline" tone="secondary">
        Your cookbook
      </Text>
      <Text variant="title" className="mt-1.5">
        Saved
      </Text>
      <Text variant="bodySm" tone="soft" className="mt-1">
        Your favourite recipes, all in one place.
      </Text>
      {ready ? (
        <View className="mt-3 flex-row items-center gap-2">
          <View className="flex-row items-center gap-1.5 rounded-full bg-surface px-3 py-1.5">
            <Icon name="bookmark" size={12} color="primary" />
            <Text variant="caption" tone="soft">
              {plural(visibleSaved.length, "recipe")}
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5 rounded-full bg-surface px-3 py-1.5">
            <Icon name="albums-outline" size={12} color="primary" />
            <Text variant="caption" tone="soft">
              {plural(collections.length, "collection")}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Collections */}
      <View className="mt-7 flex-row items-baseline justify-between">
        <Text variant="heading">Your collections</Text>
        {collections.length ? (
          <Text variant="caption" tone="muted">
            Long-press to edit
          </Text>
        ) : null}
      </View>
      {loading ? (
        <View className="mt-3 flex-row gap-3">
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ width: COLLECTION_CARD_WIDTH }}>
              <Skeleton className="h-[100px] w-full rounded-[16px]" />
              <Skeleton className="mt-2 h-3.5" width="70%" />
            </View>
          ))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -GUTTER }}
          className="mt-2"
          contentContainerStyle={{ paddingHorizontal: GUTTER - 2, gap: 8 }}
        >
          <AllSavedCard count={visibleSaved.length} covers={covers} active={selected === ALL} onPress={() => selectCollection(ALL)} />
          {collections.map((c) => (
            <CollectionCard
              key={c.id}
              name={c.name}
              count={c.recipeCount}
              cover={c.coverImageUrl}
              active={selected === c.id}
              onPress={() => selectCollection(c.id)}
              onLongPress={() => openCollectionMenu(c)}
            />
          ))}
          <NewCollectionCard onPress={() => setNameModal({ mode: "create", value: "" })} />
        </ScrollView>
      )}

      {/* Section heading for the grid */}
      <View className="mb-4 mt-7 flex-row items-center gap-2">
        <View className="flex-1">
          <Text variant="heading" numberOfLines={1}>
            {currentCollection ? currentCollection.name : "All saved recipes"}
          </Text>
          {ready && !showSkeleton ? (
            <Text variant="caption" tone="muted" className="mt-0.5">
              {filtering
                ? `${plural(recipes.length, "match")} of ${baseRecipes.length}`
                : currentCollection
                  ? plural(recipes.length, "recipe")
                  : "Tap the ⋯ on a recipe to remove it"}
            </Text>
          ) : null}
        </View>
        {currentCollection ? (
          <>
            <Button size="sm" variant="secondary" icon="add" onPress={() => startAddingRecipes(currentCollection)}>
              Add
            </Button>
            <IconButton
              icon="ellipsis-horizontal"
              size="sm"
              variant="soft"
              onPress={() => openCollectionMenu(currentCollection)}
              accessibilityLabel="Collection options"
            />
          </>
        ) : null}
      </View>

      {ready && baseRecipes.length > 0 ? (
        <View className="mb-5">
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search saved recipes…"
            accessibilityLabel="Search saved recipes"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -GUTTER }}
            className="mt-3"
            contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8 }}
            keyboardShouldPersistTaps="handled"
            accessibilityLabel="Quick filters"
          >
            <Chip size="sm" label="All" active={!anyFilter} onPress={() => setFilter(NO_FILTERS)} />
            <Chip size="sm" icon="flash-outline" label="Quick meals" active={filters.quick} onPress={() => setFilter({ quick: !filters.quick })} />
            <Chip size="sm" label="Easy" active={filters.difficulty === "easy"} onPress={() => setFilter({ difficulty: filters.difficulty === "easy" ? "" : "easy" })} />
            {(["vegetarian", "vegan"] as const).map((diet) => (
              <Chip
                key={diet}
                size="sm"
                icon="leaf-outline"
                label={capitalize(diet)}
                active={filters.diet === diet}
                onPress={() => setFilter({ diet: filters.diet === diet ? "" : diet })}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );

  let empty: ReactElement;
  if (showSkeleton) {
    empty = <GridSkeleton width={cardWidth} />;
  } else if (failed) {
    empty = (
      <InlineState
        icon="cloud-offline-outline"
        title="Couldn't load your cookbook"
        description="Check your connection and try again."
        action={{
          label: "Try again",
          icon: "refresh",
          onPress: () => {
            setLoading(true);
            load();
          },
        }}
      />
    );
  } else if (filtering && baseRecipes.length > 0) {
    empty = (
      <InlineState
        icon="search-outline"
        title="No matching saved recipes"
        description="Try a different search or clear your quick filters."
        action={{ label: "Clear filters", icon: "close", onPress: clearSearchAndFilters }}
      />
    );
  } else if (currentCollection) {
    empty = (
      <InlineState
        icon="albums-outline"
        title={`Nothing in ${currentCollection.name} yet`}
        description="Tap Add, then the bookmark on any recipe to file it here."
        action={{ label: "Add recipes", icon: "add", onPress: () => startAddingRecipes(currentCollection) }}
      />
    );
  } else {
    empty = (
      <InlineState
        icon="bookmark-outline"
        title="Your cookbook is waiting."
        description="Save recipes you love and keep your favourites close."
        action={{ label: "Explore recipes", icon: "compass-outline", onPress: () => router.push("/(tabs)/browse") }}
      />
    );
  }

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={showSkeleton || failed ? [] : recipes}
        keyExtractor={(r) => r.id}
        numColumns={2}
        renderItem={({ item }) => (
          <SavedRecipeCard
            recipe={item}
            width={cardWidth}
            onPress={() => router.push(`/recipes/${item.id}`)}
            onMore={() => openRecipeMenu(item)}
          />
        )}
        columnWrapperStyle={{ gap: COLUMN_GAP }}
        ItemSeparatorComponent={() => <View style={{ height: 22 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 32, paddingHorizontal: GUTTER }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      />

      <Sheet
        visible={!!nameModal}
        onClose={() => setNameModal(null)}
        title={nameModal?.mode === "rename" ? "Rename collection" : "New collection"}
        subtitle={nameModal?.mode === "rename" ? undefined : "Group recipes however you cook — by mood, meal or memory."}
        footer={
          <Button size="lg" fullWidth onPress={submitName} loading={busy} disabled={!nameModal?.value.trim()}>
            {nameModal?.mode === "rename" ? "Save" : "Create collection"}
          </Button>
        }
      >
        <Input
          icon="albums-outline"
          placeholder="e.g. Weeknight dinners"
          value={nameModal?.value ?? ""}
          onChangeText={(value) => setNameModal((m) => (m ? { ...m, value } : m))}
          maxLength={60}
          autoFocus
          onSubmitEditing={submitName}
          returnKeyType="done"
        />
      </Sheet>
      <StatusBarScrim />
    </View>
  );
}
