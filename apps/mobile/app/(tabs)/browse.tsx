import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, View, type TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AddingToCollectionBanner } from "@/components/AddingToCollectionBanner";
import { CategoryCard, CuisineCard } from "@/components/recipe/CategoryTile";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import { RecipeGridSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { SearchBar } from "@/components/ui/SearchBar";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { categoriesFromStats, discoveryCategories, type Category } from "@/lib/categories";
import { cn } from "@/lib/cn";
import { capitalize, DIFFICULTY_LABEL, tagLabel } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";
import type { Difficulty, RecipeSummary } from "@/lib/types";

const SEARCH_DEBOUNCE_MS = 400;
const PAGE_SIZE = 20;
/** Recipes sampled for discovery (category and cuisine counts). The API caps a page at 100. */
const DISCOVERY_SAMPLE = 100;
const QUICK_MINUTES = 30;

type Diet = "" | "vegetarian" | "vegan";
type Filters = { difficulty: "" | Difficulty; diet: Diet; quick: boolean; tag: string };
const NO_FILTERS: Filters = { difficulty: "", diet: "", quick: false, tag: "" };

function pairs<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 2) out.push(items.slice(i, i + 2));
  return out;
}

export default function ExploreScreen() {
  const params = useLocalSearchParams<{ q?: string; tag?: string; focus?: string }>();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const searchRef = useRef<TextInput>(null);
  const [searchQuery, setSearchQuery] = useState(params.q ?? "");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(params.q ?? "");
  const [filters, setFilters] = useState<Filters>({ ...NO_FILTERS, tag: params.tag ?? "" });
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [cravings, setCravings] = useState<Category[]>([]);
  const [cuisines, setCuisines] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const listRef = useRef<FlatList<RecipeSummary[]>>(null);
  const pageRef = useRef(1);
  // Bumped whenever filters change, so a slow response for old filters is ignored.
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);

  // Arriving from Home (a category, the search pill) or a recipe's tag link.
  useEffect(() => {
    if (params.q !== undefined) {
      setSearchQuery(params.q);
      setDebouncedSearchQuery(params.q);
    }
  }, [params.q]);

  useEffect(() => {
    if (params.tag !== undefined) {
      setFilters({ ...NO_FILTERS, tag: params.tag });
      setSearchQuery("");
      setDebouncedSearchQuery("");
    }
  }, [params.tag]);

  useEffect(() => {
    if (params.focus === "1") {
      const t = setTimeout(() => searchRef.current?.focus(), 350);
      router.setParams({ focus: undefined });
      return () => clearTimeout(t);
    }
  }, [params.focus]);

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearchQuery(searchQuery), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [searchQuery]);

  // Discovery sections come from a broad, unfiltered sample so they stay put while filtering.
  const loadDiscovery = useCallback(() => {
    // Exact counts from GET /recipes/tags; if that's unavailable (older API), sample recipes instead.
    api
      .getTagStats()
      .then((stats) => categoriesFromStats(stats, { cravings: 8, cuisines: 8 }))
      .catch(() =>
        api
          .getRecipes({ limit: DISCOVERY_SAMPLE })
          .then((rows) => discoveryCategories(Array.isArray(rows) ? rows : [], { cravings: 8, cuisines: 8 }))
      )
      .then(({ cravings, cuisines }) => {
        setCravings(cravings);
        setCuisines(cuisines);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadDiscovery();
  }, [loadDiscovery, reloadKey]);

  function fetchPage(page: number) {
    return api.getRecipes({
      search: debouncedSearchQuery.trim() || undefined,
      difficulty: filters.difficulty || undefined,
      badge: filters.diet || undefined,
      maxMinutes: filters.quick ? QUICK_MINUTES : undefined,
      tag: filters.tag || undefined,
      page,
      limit: PAGE_SIZE,
    });
  }

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    setLoadError(false);
    fetchPage(1)
      .then((data) => {
        if (id !== requestId.current) return;
        const rows = Array.isArray(data) ? data : [];
        setRecipes(rows);
        setHasMore(rows.length === PAGE_SIZE);
        pageRef.current = 1;
      })
      .catch(() => {
        if (id === requestId.current) {
          setRecipes([]);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchQuery, filters, reloadKey]);

  async function loadMore() {
    if (loadingMoreRef.current || loading || !hasMore) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const id = requestId.current;
    try {
      const nextPage = pageRef.current + 1;
      const data = await fetchPage(nextPage);
      if (id !== requestId.current) return;
      const rows = Array.isArray(data) ? data : [];
      setRecipes((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...rows.filter((r) => !seen.has(r.id))];
      });
      setHasMore(rows.length === PAGE_SIZE);
      pageRef.current = nextPage;
    } catch {
      // Leave hasMore as-is so scrolling again retries.
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }

  function onRefresh() {
    setRefreshing(true);
    setReloadKey((k) => k + 1);
  }

  const query = searchQuery.trim();
  const anyFilter = !!(filters.difficulty || filters.diet || filters.quick || filters.tag);
  const filtering = !!query || anyFilter;

  function setFilter(patch: Partial<Filters>) {
    haptics.select();
    setFilters((f) => ({ ...f, ...patch }));
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }

  function pickTag(tag: string) {
    setFilter({ tag: filters.tag === tag ? "" : tag });
  }

  function clearAll() {
    haptics.select();
    setSearchQuery("");
    setDebouncedSearchQuery("");
    setFilters(NO_FILTERS);
  }

  /** The active filters in words, for the results heading. */
  const summary = [
    filters.tag ? tagLabel(filters.tag) : null,
    filters.diet ? capitalize(filters.diet) : null,
    filters.quick ? `Under ${QUICK_MINUTES} min` : null,
    filters.difficulty ? DIFFICULTY_LABEL[filters.difficulty] : null,
  ].filter(Boolean) as string[];

  const chipCuisines = cuisines.slice(0, 3);
  const tagIsChip = !filters.tag || chipCuisines.some((c) => c.tag === filters.tag);

  const pinned = (
    <View className={cn("bg-background pb-3", scrolled && "border-b border-line")} style={{ paddingTop: insets.top + 10 }}>
      <View className="px-5">
        <Text variant="raw" className="font-serif text-[28px] leading-[34px] text-ink" accessibilityRole="header">
          Explore
        </Text>
        <Text variant="bodySm" tone="soft">
          Find something wonderful to cook.
        </Text>
        <SearchBar ref={searchRef} className="mt-3.5" value={searchQuery} onChangeText={setSearchQuery} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-3"
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        keyboardShouldPersistTaps="handled"
        accessibilityLabel="Filters"
      >
        <Chip size="sm" label="All" active={!anyFilter} onPress={() => setFilter(NO_FILTERS)} />
        {/* A tag picked from a category card shows here so it can be removed. */}
        {!tagIsChip ? <Chip size="sm" icon="pricetag-outline" label={tagLabel(filters.tag)} active onRemove={() => setFilter({ tag: "" })} onPress={() => setFilter({ tag: "" })} /> : null}
        {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
          <Chip
            key={d}
            size="sm"
            label={DIFFICULTY_LABEL[d]}
            active={filters.difficulty === d}
            onPress={() => setFilter({ difficulty: filters.difficulty === d ? "" : d })}
          />
        ))}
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
        <Chip size="sm" icon="flash-outline" label="Quick meals" active={filters.quick} onPress={() => setFilter({ quick: !filters.quick })} />
        {chipCuisines.map((c) => (
          <Chip key={c.tag} size="sm" label={tagLabel(c.tag)} active={filters.tag === c.tag} onPress={() => pickTag(c.tag)} />
        ))}
      </ScrollView>
    </View>
  );

  const discovery = (
    <>
      {cravings.length > 0 ? (
        <View>
          <SectionHeader title="Browse by craving" subtitle="Tap one to filter the feed" />
          <View className="mt-4 gap-2.5">
            {pairs(cravings).map((pair) => (
              <View key={pair[0].tag} className="flex-row gap-2.5">
                {pair.map((c) => (
                  <CategoryCard key={c.tag} category={c} active={filters.tag === c.tag} onPress={() => pickTag(c.tag)} />
                ))}
                {pair.length === 1 ? <View className="flex-1" /> : null}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Cook with what you have: the ingredient-matching feature */}
      <View className="mt-8 overflow-hidden rounded-[20px] bg-primary-soft p-5">
        <View className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-surface opacity-40" />
        <View className="flex-row items-start gap-4">
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-surface">
            <Icon name="basket-outline" size={22} color="primary" />
          </View>
          <View className="flex-1">
            <Text variant="raw" className="font-serif text-[20px] leading-[25px] text-ink">
              Cook with what you have
            </Text>
            <Text variant="bodySm" tone="soft" className="mt-1">
              Find recipes using ingredients in your kitchen.
            </Text>
          </View>
        </View>
        <Button size="sm" icon="sparkles-outline" className="ml-16 mt-4 self-start" onPress={() => router.push("/recipes/match")}>
          Find recipes
        </Button>
      </View>

      {cuisines.length >= 2 ? (
        <View className="mt-9">
          <SectionHeader kicker="Around the world" title="Discover by cuisine" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 mt-4" contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
            {cuisines.map((c) => (
              <CuisineCard key={c.tag} category={c} onPress={() => pickTag(c.tag)} />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </>
  );

  const header = (
    <View className="pt-4">
      <AddingToCollectionBanner className="mb-5" />
      {!filtering ? discovery : null}

      <View className={cn("mb-4 flex-row items-end justify-between gap-3", filtering ? "mt-1" : "mt-9")}>
        <View className="flex-1">
          <Text variant="heading" numberOfLines={1}>
            {query ? `Results for “${query}”` : filtering ? "Filtered recipes" : "Latest recipes"}
          </Text>
          {filtering ? (
            <Text variant="caption" tone="muted" className="mt-0.5" numberOfLines={1}>
              {[loading ? "Searching…" : `${recipes.length}${hasMore ? "+" : ""} recipe${recipes.length === 1 ? "" : "s"}`, ...summary].join(" · ")}
            </Text>
          ) : null}
        </View>
        {filtering ? (
          <Pressable onPress={clearAll} hitSlop={8} accessibilityRole="button" className="flex-row items-center gap-1 rounded-full bg-sunken px-3 py-1.5">
            <Icon name="close" size={14} color="inkSoft" />
            <Text variant="label" tone="soft" className="text-[13px]">
              Clear
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  const rows = pairs(loading ? [] : recipes);

  return (
    <View className="flex-1 bg-background">
      {pinned}
      <FlatList
        ref={listRef}
        className="flex-1"
        data={rows}
        keyExtractor={(row) => row[0].id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        ItemSeparatorComponent={() => <View className="h-6" />}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        onScroll={(e) => {
          const next = e.nativeEvent.contentOffset.y > 4;
          if (next !== scrolled) setScrolled(next);
        }}
        scrollEventThrottle={32}
        renderItem={({ item: row }) => (
          <View className="flex-row gap-4">
            {row.map((recipe) => (
              <RecipeCard key={recipe.id} variant="tile" recipe={recipe} onPress={() => router.push(`/recipes/${recipe.id}`)} />
            ))}
            {row.length === 1 ? <View className="flex-1" /> : null}
          </View>
        )}
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
        ListEmptyComponent={
          loading ? (
            <RecipeGridSkeleton rows={2} />
          ) : loadError ? (
            <StatusView
              compact
              icon="cloud-offline-outline"
              title="Couldn't load recipes"
              description="Check your connection and try again."
              actions={[{ label: "Try again", icon: "refresh", onPress: () => setReloadKey((k) => k + 1) }]}
            />
          ) : (
            <StatusView
              compact
              icon="search-outline"
              title="Nothing on the menu"
              description={filtering ? "Try a different search or fewer filters." : "Be the first to share a recipe."}
              actions={
                filtering
                  ? [{ label: "Clear filters", variant: "outline", onPress: clearAll }]
                  : [{ label: "Share a recipe", icon: "add", onPress: () => router.push("/(tabs)/create") }]
              }
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator className="my-8" color={colors.primary} />
          ) : !hasMore && recipes.length > PAGE_SIZE ? (
            <View className="mt-10 items-center">
              <Icon name="leaf-outline" size={18} color="sage" />
              <Text variant="bodySm" tone="muted" className="mt-1.5">
                You've seen every recipe.
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}
