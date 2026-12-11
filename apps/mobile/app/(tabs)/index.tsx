import { router, useFocusEffect, useIsFocused } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import {
  Extrapolation,
  FadeInDown,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NotificationBellButton } from "@/components/NotificationBellButton";
import { CategoryCard } from "@/components/recipe/CategoryTile";
import { HeroCarousel } from "@/components/recipe/HeroCarousel";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import { HomeSkeleton } from "@/components/Skeletons";
import { StatusView, isNetworkError } from "@/components/StatusView";
import { AnimatedScrollView, AnimatedView } from "@/components/ui/animated";
import { StatusBarScrim } from "@/components/ui/StatusBarScrim";
import { Avatar } from "@/components/ui/Avatar";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { SearchEntry } from "@/components/ui/SearchBar";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { categoriesFromStats, discoveryCategories, rankByEngagement } from "@/lib/categories";
import { useCreateRecipe } from "@/lib/create-recipe-context";
import { firstName, formatCount, greeting } from "@/lib/format";
import { readFeedCache, writeFeedCache } from "@/lib/feed-cache";
import { getRecentlyViewed, type RecentRecipe } from "@/lib/recently-viewed";
import { useColors } from "@/lib/theme-context";
import type { RecipeSummary, TagStat } from "@/lib/types";

/** Enough recipes to derive honest category counts and sections from one request. */
const FEED_SIZE = 60;
const HERO_COUNT = 5;
const BAR_HEIGHT = 56;

function openRecipe(id: string) {
  router.push(`/recipes/${id}`);
}

function exploreTag(tag: string) {
  router.push({ pathname: "/(tabs)/browse", params: { tag } });
}

/** Horizontal carousel that bleeds to the screen edges. */
function Carousel({ children, gap = 14 }: { children: ReactNode; gap?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="-mx-5 mt-4"
      contentContainerStyle={{ paddingHorizontal: 20, gap }}
      decelerationRate="fast"
    >
      {children}
    </ScrollView>
  );
}

function Section({ children, className = "mt-10" }: { children: ReactNode; className?: string }) {
  return <View className={className}>{children}</View>;
}

export default function HomeScreen() {
  // Entrance animations only when the screen is visible as it mounts. Content that
  // mounts behind another screen (e.g. right after signing in) can otherwise stay
  // stuck invisible on Android.
  const focused = useIsFocused();
  const { user, loading: authLoading } = useAuth();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { update: updateDraft } = useCreateRecipe();
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<"network" | "other" | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [myStats, setMyStats] = useState<{ recipes: number; likes: number } | null>(null);
  const [recent, setRecent] = useState<RecentRecipe[]>([]);
  // Exact catalogue-wide tag counts; null = unavailable (older API), so fall back to the feed sample.
  const [tagStats, setTagStats] = useState<TagStat[] | null>(null);
  // True while showing the feed saved from the last visit (before / instead of fresh data).
  const [fromCache, setFromCache] = useState(false);
  const freshLoaded = useRef(false);

  const loadFeed = useCallback(async () => {
    try {
      const [data, stats] = await Promise.all([
        api.getRecipes({ limit: FEED_SIZE }),
        api.getTagStats().catch(() => null),
      ]);
      const fresh = Array.isArray(data) ? data : [];
      const freshStats = Array.isArray(stats) ? stats : null;
      setRecipes(fresh);
      setTagStats(freshStats);
      freshLoaded.current = true;
      setFromCache(false);
      setLoadError(null);
      writeFeedCache(fresh, freshStats);
    } catch (err) {
      setLoadError(isNetworkError(err) ? "network" : "other");
    }
  }, []);

  const loadMine = useCallback(async () => {
    if (!user?.id) {
      setMyStats(null);
      return;
    }
    try {
      const mine = await api.getAllRecipes({ createdBy: user.id });
      setMyStats({ recipes: mine.length, likes: mine.reduce((sum, r) => sum + (r.likesCount || 0), 0) });
    } catch {
      setMyStats(null);
    }
  }, [user?.id]);

  // Show the last visit's feed straight away, then refresh it from the API.
  useEffect(() => {
    let live = true;
    readFeedCache().then((cached) => {
      // Fresh data won the race: nothing to do.
      if (!live || freshLoaded.current || !cached?.recipes.length) return;
      setRecipes(cached.recipes);
      setTagStats(cached.tagStats);
      setFromCache(true);
      setLoading(false);
    });
    loadFeed().finally(() => {
      if (live) setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [loadFeed]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  useFocusEffect(
    useCallback(() => {
      getRecentlyViewed().then(setRecent);
    }, [])
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([loadFeed(), loadMine(), getRecentlyViewed().then(setRecent)]);
    setRefreshing(false);
  }

  // Every section is derived from the real feed (newest first).
  const { featured, cravings, popular, fresh, latest } = useMemo(() => {
    const withPhotos = recipes.filter((r) => r.imageUrl);
    // Lead with the community's favourite photographed recipes, then the newest ones.
    const rankedPhotos = [...rankByEngagement(withPhotos), ...withPhotos].filter(
      (r, i, all) => all.findIndex((x) => x.id === r.id) === i
    );
    const featured = (rankedPhotos.length ? rankedPhotos : recipes).slice(0, rankedPhotos.length ? HERO_COUNT : 3);
    const featuredIds = new Set(featured.map((r) => r.id));
    const rest = recipes.filter((r) => !featuredIds.has(r.id));
    const fresh = rest.slice(0, 6);
    const freshIds = new Set(fresh.map((r) => r.id));
    return {
      featured,
      cravings: tagStats
        ? categoriesFromStats(tagStats, { cravings: 10 }).cravings
        : discoveryCategories(recipes, { cravings: 10 }).cravings,
      popular: rankByEngagement(rest).slice(0, 8),
      fresh,
      latest: rest.filter((r) => !freshIds.has(r.id)).slice(0, 6),
    };
  }, [recipes, tagStats]);

  function startCreate(method: "voice" | "text") {
    updateDraft({ inputMethod: method });
    router.push("/(tabs)/create");
  }

  // Compact bar that settles in once the welcome scrolls away.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const [barShown, setBarShown] = useState(false);
  useAnimatedReaction(
    () => scrollY.value > 120,
    (shown, prev) => {
      if (shown !== prev) runOnJS(setBarShown)(shown);
    }
  );
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [90, 140], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [90, 140], [-6, 0], Extrapolation.CLAMP) }],
  }));

  const name = firstName(user?.name);

  const headerActions = (
    <View className="flex-row items-center gap-2">
      <NotificationBellButton />
      {authLoading ? (
        // Session still being checked: a neutral placeholder, not "Sign in".
        <View className="h-8 w-8 items-center justify-center" accessibilityLabel="Checking your sign-in">
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : user ? (
        <Pressable onPress={() => router.push("/(tabs)/profile")} accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={6}>
          <Avatar uri={user.profileImage} name={user.name} size="sm" />
        </Pressable>
      ) : (
        <Button size="sm" variant="outline" onPress={() => router.push("/(auth)/login")}>
          Sign in
        </Button>
      )}
    </View>
  );

  const brand = (
    <View className="flex-row items-center gap-2" accessibilityRole="header" accessibilityLabel="CookRoots">
      <BrandMark size={30} wordmark={false} />
      <Text variant="raw" className="font-serif-bold text-[19px] leading-[24px] text-ink">
        CookRoots
      </Text>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <AnimatedScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32, paddingHorizontal: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressViewOffset={insets.top}
          />
        }
      >
        {/* A. Compact header */}
        <View className="h-12 flex-row items-center justify-between">
          {brand}
          {headerActions}
        </View>

        {/* B. Editorial welcome */}
        <AnimatedView entering={focused ? FadeInDown.duration(450) : undefined} className="mt-5">
          <Text variant="overline" tone="secondary">
            {name ? `${greeting()}, ${name}` : greeting()}
          </Text>
          <Text variant="raw" className="mt-1.5 font-serif text-[30px] leading-[36px] text-ink" accessibilityRole="header">
            Where every recipe has roots.
          </Text>
          <Text variant="body" tone="soft" className="mt-1.5">
            Discover something delicious today.
          </Text>
        </AnimatedView>

        {/* C. Search */}
        <View className="mt-5">
          <SearchEntry
            onPress={() => router.push({ pathname: "/(tabs)/browse", params: { focus: "1" } })}
            onFilterPress={() => router.push("/(tabs)/browse")}
          />
        </View>

        {loading ? (
          <View className="mt-8">
            <HomeSkeleton />
          </View>
        ) : loadError && recipes.length === 0 ? (
          <StatusView
            compact
            icon={loadError === "network" ? "cloud-offline-outline" : "alert-circle-outline"}
            title={loadError === "network" ? "Can't reach CookRoots" : "Couldn't load recipes"}
            description="Check your connection and pull down to try again."
            actions={[{ label: "Try again", icon: "refresh", onPress: onRefresh }]}
          />
        ) : recipes.length === 0 ? (
          <StatusView
            compact
            icon="book-outline"
            title="The cookbook is empty"
            description="Be the first to share a recipe with the community."
            actions={[{ label: "Share a recipe", icon: "add", onPress: () => router.push("/(tabs)/create") }]}
          />
        ) : (
          <>
            {fromCache && loadError ? (
              <View className="mt-6 flex-row items-center gap-2 rounded-control bg-sunken px-3.5 py-2.5" accessibilityLiveRegion="polite">
                <Icon name="cloud-offline-outline" size={15} color="muted" />
                <Text variant="caption" tone="soft" className="flex-1">
                  You're offline. Showing recipes from your last visit — pull down to refresh.
                </Text>
              </View>
            ) : null}
            {/* D. Featured */}
            <AnimatedView entering={focused ? FadeInDown.delay(80).duration(450) : undefined} className="mt-8">
              <HeroCarousel recipes={featured} kicker="Featured" onOpen={openRecipe} />
            </AnimatedView>

            {/* E. Browse by craving */}
            {cravings.length > 0 ? (
              <Section>
                <SectionHeader title="Browse by craving" actionLabel="Explore all" onAction={() => router.push("/(tabs)/browse")} />
                <Carousel gap={10}>
                  {cravings.map((c) => (
                    <CategoryCard key={c.tag} category={c} layout="stacked" width={118} onPress={() => exploreTag(c.tag)} />
                  ))}
                </Carousel>
              </Section>
            ) : null}

            {/* F. Popular (ranked by likes, ratings and comments; the API has no weekly trend data) */}
            {popular.length > 0 ? (
              <Section>
                <SectionHeader kicker="Most loved" title="Popular on CookRoots" />
                <Carousel>
                  {popular.map((r) => (
                    <RecipeCard key={r.id} variant="wide" width={232} recipe={r} onPress={() => openRecipe(r.id)} />
                  ))}
                </Carousel>
              </Section>
            ) : null}

            {/* G. Fresh from the community */}
            {fresh.length > 0 ? (
              <Section>
                <SectionHeader kicker="Community" title="Fresh from the community" subtitle="What cooks have shared lately" />
                <Carousel>
                  {fresh.map((r) => (
                    <RecipeCard key={r.id} variant="community" recipe={r} onPress={() => openRecipe(r.id)} />
                  ))}
                </Carousel>
              </Section>
            ) : null}
          </>
        )}

        {recent.length > 0 ? (
          <Section>
            <SectionHeader title="Pick up where you left off" />
            <Carousel>
              {recent.map((r) => (
                <RecipeCard key={r.id} variant="wide" width={180} recipe={r} onPress={() => openRecipe(r.id)} />
              ))}
            </Carousel>
          </Section>
        ) : null}

        {/* H. Latest recipes */}
        {!loading && latest.length > 0 ? (
          <Section>
            <SectionHeader kicker="Just added" title="Latest recipes" actionLabel="See all" onAction={() => router.push("/(tabs)/browse")} />
            <View className="mt-4 gap-4">
              {latest.map((r) => (
                <RecipeCard key={r.id} variant="row" recipe={r} onPress={() => openRecipe(r.id)} />
              ))}
            </View>
          </Section>
        ) : null}

        {/* Share invitation */}
        <View className="mt-10 overflow-hidden rounded-[22px] bg-forest p-6">
          <View className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/5" />
          <Text variant="overline" tone="none" className="text-saffron">
            From your kitchen
          </Text>
          <Text variant="raw" tone="cream" className="mt-2 font-serif text-[24px] leading-[30px]">
            Every family recipe deserves a home.
          </Text>
          <Text variant="body" tone="none" className="mt-2 text-cream/80">
            Say it out loud or jot it down. We'll shape it into a recipe you can share.
          </Text>
          <View className="mt-5 flex-row gap-2.5">
            <Button variant="inverse" icon="mic" onPress={() => startCreate("voice")}>
              Record
            </Button>
            <Button variant="glass" icon="create-outline" onPress={() => startCreate("text")}>
              Write
            </Button>
          </View>
        </View>

        {user && myStats && myStats.recipes > 0 ? (
          <PressableScale
            onPress={() => router.push("/my-recipes")}
            accessibilityRole="button"
            accessibilityLabel={`Your kitchen: ${myStats.recipes} recipes, ${myStats.likes} likes`}
            className="mt-3 flex-row items-center gap-4 rounded-2xl border border-line bg-surface p-4"
          >
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-secondary-soft">
              <Icon name="restaurant-outline" size={19} color="secondary" />
            </View>
            <View className="flex-1">
              <Text variant="subheading">Your kitchen</Text>
              <Text variant="bodySm" tone="muted">
                {`${myStats.recipes} recipe${myStats.recipes === 1 ? "" : "s"} · ${formatCount(myStats.likes)} like${myStats.likes === 1 ? "" : "s"}`}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color="muted" />
          </PressableScale>
        ) : null}
      </AnimatedScrollView>

      <StatusBarScrim />

      {/* Compact bar, shown once scrolled */}
      <AnimatedView
        className="absolute left-0 right-0 top-0 border-b border-line bg-background"
        style={[{ paddingTop: insets.top }, barStyle]}
        pointerEvents={barShown ? "box-none" : "none"}
        accessibilityElementsHidden={!barShown}
        importantForAccessibility={barShown ? "auto" : "no-hide-descendants"}
      >
        <View className="flex-row items-center justify-between px-5" style={{ height: BAR_HEIGHT }}>
          {brand}
          {headerActions}
        </View>
      </AnimatedView>
    </View>
  );
}
