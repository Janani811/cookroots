import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState, type ReactElement } from "react";
import {
  ActionSheetIOS,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthGate } from "@/components/AuthGate";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import { RecipeListSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon, type IconName } from "@/components/ui/Icon";
import { SearchBar } from "@/components/ui/SearchBar";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatCount } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { useColors } from "@/lib/theme-context";
import type { RecipeSummary } from "@/lib/types";

type VisibilityTab = "all" | "public" | "private";
type SortOption = "newest" | "likes" | "rating" | "quickest" | "az";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "likes", label: "Most liked" },
  { value: "rating", label: "Top rated" },
  { value: "quickest", label: "Quickest" },
  { value: "az", label: "A–Z" },
];

function matchesQuery(recipe: RecipeSummary, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [
    recipe.title,
    recipe.description ?? "",
    ...(recipe.tags ?? []),
    ...(recipe.ingredients?.map((i) => i.name) ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((w) => haystack.includes(w));
}

function Stat({
  icon,
  value,
  label,
}: {
  icon: IconName;
  value: string;
  label: string;
}) {
  return (
    <View
      className="flex-1 rounded-card bg-surface p-4"
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <Icon name={icon} size={18} color="secondary" />
      <Text
        variant="raw"
        className="mt-3 font-serif text-[28px] leading-[32px]"
      >
        {value}
      </Text>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

/** The cook's own recipes: engagement at a glance plus public/private management. */
export default function MyRecipesScreen() {
  const { user } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Profile → "My cooking" can open this screen on a tab (?tab=public|private).
  const params = useLocalSearchParams<{ tab?: string }>();
  const [visibilityTab, setVisibilityTab] = useState<VisibilityTab>(
    params.tab === "public" || params.tab === "private" ? params.tab : "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  const load = useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await api.getAllRecipes({ createdBy: user.id });
      setRecipes(Array.isArray(data) ? data : []);
    } catch {
      // Keep what's on screen.
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  // Refresh on focus so edits and new recipes show up.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const stats = useMemo(() => {
    const rated = recipes.filter((r) => r.ratingsCount && r.averageRating);
    const avg = rated.length
      ? rated.reduce((s, r) => s + (r.averageRating ?? 0), 0) / rated.length
      : null;
    return {
      likes: recipes.reduce((sum, r) => sum + (r.likesCount || 0), 0),
      comments: recipes.reduce((sum, r) => sum + (r.commentsCount || 0), 0),
      rating: avg,
      publicCount: recipes.filter((r) => r.visibility !== "private").length,
      privateCount: recipes.filter((r) => r.visibility === "private").length,
    };
  }, [recipes]);

  const visibilityFiltered = useMemo(
    () =>
      visibilityTab === "all"
        ? recipes
        : recipes.filter((r) => (r.visibility ?? "public") === visibilityTab),
    [recipes, visibilityTab],
  );

  const filtered = useMemo(() => {
    const matched = visibilityFiltered.filter((r) =>
      matchesQuery(r, searchQuery),
    );
    if (sortBy === "newest") return matched;
    return [...matched].sort((a, b) => {
      if (sortBy === "likes") return (b.likesCount ?? 0) - (a.likesCount ?? 0);
      if (sortBy === "rating")
        return (b.averageRating ?? 0) - (a.averageRating ?? 0);
      if (sortBy === "quickest") {
        const at =
          a.cookingTimeMinutes && a.cookingTimeMinutes > 0
            ? a.cookingTimeMinutes
            : Number.MAX_SAFE_INTEGER;
        const bt =
          b.cookingTimeMinutes && b.cookingTimeMinutes > 0
            ? b.cookingTimeMinutes
            : Number.MAX_SAFE_INTEGER;
        return at - bt;
      }
      return a.title.localeCompare(b.title);
    });
  }, [visibilityFiltered, searchQuery, sortBy]);

  if (!user) {
    return (
      <AuthGate
        icon="restaurant-outline"
        title="Your kitchen, organised."
        description="Sign in to manage your recipes and see how the community is enjoying them."
      />
    );
  }

  function openActions(recipe: RecipeSummary) {
    const go = (i: number) => {
      if (i === 0) router.push(`/recipes/${recipe.id}`);
      if (i === 1) router.push(`/recipes/${recipe.id}/edit`);
      if (i === 2) router.push(`/recipes/${recipe.id}/cook`);
    };
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: recipe.title,
          options: ["View", "Edit", "Cook", "Cancel"],
          cancelButtonIndex: 3,
        },
        go,
      );
    } else {
      Alert.alert(recipe.title, undefined, [
        { text: "View", onPress: () => go(0) },
        { text: "Edit", onPress: () => go(1) },
        { text: "Cook", onPress: () => go(2) },
        { text: "Cancel", style: "cancel" },
      ]);
    }
  }

  const header = (
    <View className="pb-6">
      <Text variant="overline" tone="secondary">
        Your kitchen
      </Text>
      <View className="mt-2 flex-row items-end justify-between gap-3">
        <Text variant="display" className="flex-1">
          My recipes
        </Text>
        <Button
          size="sm"
          icon="add"
          onPress={() => router.push("/(tabs)/create")}
        >
          New
        </Button>
      </View>

      <View className="mt-6 flex-row gap-3">
        <Stat
          icon="book-outline"
          value={String(recipes.length)}
          label="Recipes"
        />
        <Stat
          icon="heart-outline"
          value={formatCount(stats.likes)}
          label="Likes"
        />
        <Stat
          icon={stats.rating ? "star-outline" : "chatbubble-outline"}
          value={
            stats.rating ? stats.rating.toFixed(1) : formatCount(stats.comments)
          }
          label={stats.rating ? "Avg rating" : "Comments"}
        />
      </View>

      {recipes.length > 0 ? (
        <View className="mt-7">
          <SegmentedControl
            value={visibilityTab}
            onChange={setVisibilityTab}
            segments={[
              { value: "all", label: "All", count: recipes.length },
              { value: "public", label: "Public", count: stats.publicCount },
              { value: "private", label: "Private", count: stats.privateCount },
            ]}
          />
          <SearchBar
            className="mt-4"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search your recipes…"
            accessibilityLabel="Search your recipes"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-5 mt-3"
            contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            keyboardShouldPersistTaps="handled"
            accessibilityLabel="Sort recipes"
          >
            {SORT_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                size="sm"
                label={opt.label}
                active={sortBy === opt.value}
                onPress={() => {
                  haptics.select();
                  setSortBy(opt.value);
                }}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );

  let empty: ReactElement;
  if (loading) {
    empty = <RecipeListSkeleton count={4} />;
  } else if (recipes.length === 0) {
    empty = (
      <StatusView
        compact
        icon="leaf-outline"
        title="Your first recipe is waiting"
        description="That dish everyone asks you to make? Start there."
        actions={[
          {
            label: "Create a recipe",
            icon: "add",
            onPress: () => router.push("/(tabs)/create"),
          },
        ]}
      />
    );
  } else if (visibilityFiltered.length === 0) {
    empty = (
      <StatusView
        compact
        icon={
          visibilityTab === "private" ? "lock-closed-outline" : "earth-outline"
        }
        title={`No ${visibilityTab} recipes`}
        description={
          visibilityTab === "private"
            ? "Make a recipe private from Edit to keep it just for you."
            : "Publish a recipe to share it with everyone."
        }
      />
    );
  } else {
    empty = (
      <StatusView
        compact
        icon="search-outline"
        title="No matching recipes"
        description="Try a different search term."
        actions={[
          {
            label: "Clear search",
            variant: "outline",
            onPress: () => setSearchQuery(""),
          },
        ]}
      />
    );
  }

  // Virtualised: only the rows near the screen are rendered, however many recipes a cook has.
  return (
    <FlatList
      className="flex-1 bg-background"
      data={loading ? [] : filtered}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => (
        <RecipeCard
          variant="row"
          recipe={item}
          onPress={() => router.push(`/recipes/${item.id}`)}
          onLongPress={() => openActions(item)}
        />
      )}
      ItemSeparatorComponent={() => <View style={{ height: 20 }} />}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={
        !loading && filtered.length > 0 ? (
          <Text variant="caption" tone="muted" className="mt-6 text-center">
            Long-press a recipe for quick actions.
          </Text>
        ) : null
      }
      contentContainerStyle={{
        paddingTop: 16,
        paddingBottom: insets.bottom + 24,
        paddingHorizontal: 20,
      }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      initialNumToRender={10}
      windowSize={9}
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
  );
}
