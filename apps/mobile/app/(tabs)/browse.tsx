import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, NativeScrollEvent, NativeSyntheticEvent, Text, View } from "react-native";
import { RecipeListItem } from "@/components/RecipeListItem";
import { AddingToCollectionBanner } from "@/components/AddingToCollectionBanner";
import { RecipeListSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";
import { ScreenContainer } from "@/components/ui/ScreenContainer";
import { api } from "@/lib/api";

const DIFFICULTIES = ["All", "easy", "medium", "hard"];

const SEARCH_DEBOUNCE_MS = 400;
const PAGE_SIZE = 20;
/** Start fetching the next page when this close (px) to the bottom. */
const LOAD_MORE_THRESHOLD = 600;

export default function BrowseScreen() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [recipes, setRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const pageRef = useRef(1);
  // Bumped whenever filters change, so a slow response for old filters is ignored.
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearchQuery(searchQuery), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [searchQuery]);

  function fetchPage(page: number) {
    return api.getRecipes({
      search: debouncedSearchQuery || undefined,
      difficulty: difficultyFilter || undefined,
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
        if (id === requestId.current) setLoading(false);
      });
  }, [debouncedSearchQuery, difficultyFilter, reloadKey]);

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

  function handleScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - LOAD_MORE_THRESHOLD) {
      loadMore();
    }
  }

  return (
    <ScreenContainer onScroll={handleScroll} scrollEventThrottle={200}>
      <AddingToCollectionBanner className="mb-4" />
      <Text className="mb-3 text-2xl font-bold text-neutral-900 dark:text-neutral-50">Recipes</Text>
      <Button
        className="mb-3"
        variant="outline"
        onPress={() => router.push("/recipes/match")}
      >
        🥘 What can I cook?
      </Button>
      <Input placeholder="Search recipes..." value={searchQuery} onChangeText={setSearchQuery} className="mb-3" />
      <View className="mb-4">
        <Text className="mb-2 text-sm font-medium text-neutral-700 dark:text-neutral-300">Difficulty</Text>
        <View className="flex-row gap-2">
          {DIFFICULTIES.map((d) => (
            <Chip
              key={d}
              label={d}
              active={difficultyFilter === (d === "All" ? "" : d)}
              onPress={() => setDifficultyFilter(d === "All" ? "" : d)}
            />
          ))}
        </View>
      </View>
      {loading ? (
        <RecipeListSkeleton />
      ) : loadError ? (
        <StatusView
          emoji="📡"
          title="Couldn&apos;t load recipes"
          description="Check your connection and try again."
          actions={[{ label: "Try again", onPress: () => setReloadKey((k) => k + 1) }]}
        />
      ) : recipes.length === 0 ? (
        <StatusView
          emoji="🔍"
          title="No recipes found"
          description={searchQuery || difficultyFilter ? "Try a different search or filter." : "Be the first to share one!"}
        />
      ) : (
        <>
          {recipes.map((item) => (
            <RecipeListItem key={item.id} recipe={item} onPress={() => router.push(`/recipes/${item.id}`)} />
          ))}
          {loadingMore ? (
            <ActivityIndicator className="my-6" color="#4C9A2A" />
          ) : !hasMore && recipes.length > PAGE_SIZE ? (
            <Text className="my-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
              You&apos;ve seen all the recipes 🎉
            </Text>
          ) : null}
        </>
      )}
    </ScreenContainer>
  );
}
