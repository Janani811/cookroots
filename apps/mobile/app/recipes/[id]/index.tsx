import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal as RNModal, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import {
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Dialog } from "@/components/ui/Dialog";
import { AddingToCollectionBanner } from "@/components/AddingToCollectionBanner";
import { CommentComposer } from "@/components/CommentComposer";
import { CommentThread } from "@/components/CommentThread";
import { EmojiReactions } from "@/components/EmojiReactions";
import { ImagePickerField } from "@/components/ImagePickerField";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import {
  ActionButton,
  IngredientChecklist,
  LikeAction,
  MethodSteps,
  NutritionPanel,
  RecipeFacts,
} from "@/components/recipe/RecipeDetailParts";
import { RecipeImage } from "@/components/recipe/RecipeImage";
import { SaveRecipeButton } from "@/components/SaveRecipeButton";
import { RecipeDetailSkeleton } from "@/components/Skeletons";
import { StatusView } from "@/components/StatusView";
import { TriedGallery } from "@/components/TriedGallery";
import { AnimatedScrollView, AnimatedView } from "@/components/ui/animated";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { Photo } from "@/components/ui/Photo";
import { Input } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Modal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StarRating } from "@/components/ui/StarRating";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/cn";
import { capitalize, formatCount, formatMinutes } from "@/lib/format";
import { useRecipeDetail } from "@/lib/hooks/use-recipe-detail";
import { useFocusedStatusBar } from "@/lib/hooks/use-status-bar";
import { useModeration } from "@/lib/moderation-context";
import { RECIPE_LANGUAGES, type RecipeLanguageCode } from "@/lib/languages";
import { useColors, useTheme } from "@/lib/theme-context";

const HERO_HEIGHT = 400;
/** How far the content sheet overlaps the photo. */
const SHEET_OVERLAP = 32;
const BAR_ROW = 56;
const INITIAL_COMMENTS = 3;

export default function RecipeDetailScreen() {
  // `focus=comments` (from a comment notification) opens the recipe at its comments.
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const insets = useSafeAreaInsets();
  const moderation = useModeration();
  const { theme } = useTheme();
  const colors = useColors();
  const r = useRecipeDetail(id);
  const { recipe, user, display } = r;

  const [tab, setTab] = useState<"ingredients" | "method">("ingredients");
  const [showAllComments, setShowAllComments] = useState(false);
  const [triedOpen, setTriedOpen] = useState(false);
  const [triedRating, setTriedRating] = useState(0);
  const [triedComment, setTriedComment] = useState("");
  const [triedImageUrl, setTriedImageUrl] = useState<string | null>(null);
  const [submittingTried, setSubmittingTried] = useState(false);
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [groceryListName, setGroceryListName] = useState("");
  const [addingToGrocery, setAddingToGrocery] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [barSolid, setBarSolid] = useState(false);
  const [tabsPinned, setTabsPinned] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  useFocusedStatusBar(barSolid && theme === "light" ? "dark" : "light");

  // Parallax hero + top bar that fills in once the hero scrolls away.
  const scrollRef = useAnimatedRef<ScrollView>();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // Where the Ingredients/Method switch and its section sit in the scroll content.
  const tabsY = useSharedValue(0);
  const sectionEnd = useSharedValue(0);
  const barHeight = insets.top + BAR_ROW;
  useAnimatedReaction(
    () => tabsY.value > 0 && scrollY.value > tabsY.value - barHeight && scrollY.value < sectionEnd.value - barHeight - 80,
    (pinned, prev) => {
      if (pinned !== prev) runOnJS(setTabsPinned)(pinned);
    }
  );
  useAnimatedReaction(
    () => scrollY.value > HERO_HEIGHT - 110,
    (solid, prev) => {
      if (solid !== prev) runOnJS(setBarSolid)(solid);
    }
  );
  const heroStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(scrollY.value, [-HERO_HEIGHT, 0, HERO_HEIGHT], [-HERO_HEIGHT / 2, 0, HERO_HEIGHT * 0.45], Extrapolation.CLAMP) },
      { scale: interpolate(scrollY.value, [-HERO_HEIGHT, 0], [2, 1], Extrapolation.CLAMP) },
    ],
  }));
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [HERO_HEIGHT - 150, HERO_HEIGHT - 90], [0, 1], Extrapolation.CLAMP),
  }));

  const [commentsY, setCommentsY] = useState(0);
  const focusedComments = useRef(false);
  useEffect(() => {
    if (focus !== "comments" || focusedComments.current || !commentsY) return;
    focusedComments.current = true;
    // Let the screen settle first, so the jump isn't undone by layout.
    const t = setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, commentsY - barHeight - 8), animated: true }), 300);
    return () => clearTimeout(t);
  }, [focus, commentsY, barHeight, scrollRef]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  if (!recipe && r.loadError) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="px-4 py-2">
          <IconButton icon="chevron-back" variant="soft" onPress={goBack} accessibilityLabel="Go back" />
        </View>
        {r.loadError === "network" ? (
          <StatusView
            icon="cloud-offline-outline"
            title="Can't reach CookRoots"
            description="Check your connection and try again."
            actions={[{ label: "Try again", icon: "refresh", onPress: r.loadRecipe }]}
          />
        ) : (
          <StatusView
            icon="restaurant-outline"
            title="Recipe not found"
            description="It may have been deleted or made private, or the link might be wrong."
            actions={[
              { label: "Explore recipes", onPress: () => router.replace("/(tabs)/browse") },
              { label: "Go back", variant: "outline", onPress: goBack },
            ]}
          />
        )}
      </View>
    );
  }

  if (!recipe) return <RecipeDetailSkeleton />;

  // Comments by people you blocked disappear straight away (the API filters them too).
  const comments = r.comments.filter((c) => !moderation.isBlocked(c.user?.id));
  const topLevel = comments.filter((c) => !c.parentCommentId);
  const authorBlocked = moderation.isBlocked(recipe.createdBy);

  function openMoreMenu() {
    if (!recipe) return;
    const authorName = recipe.author?.name || "this cook";
    Dialog.menu({
      title: recipe.title,
      items: [
        { label: "Report recipe", icon: "flag-outline", onPress: () => moderation.report({ type: "recipe", id: recipe.id }) },
        ...(recipe.createdBy
          ? [
              authorBlocked
                ? { label: `Unblock ${authorName}`, icon: "ban-outline" as const, onPress: () => moderation.unblock(recipe.createdBy!) }
                : {
                    label: `Block ${authorName}`,
                    icon: "ban-outline" as const,
                    destructive: true,
                    onPress: () => moderation.confirmBlock({ id: recipe.createdBy!, name: recipe.author?.name }),
                  },
            ]
          : []),
      ],
    });
  }
  const visibleThreads = showAllComments ? topLevel : topLevel.slice(0, INITIAL_COMMENTS);
  const time = formatMinutes(recipe.cookingTimeMinutes);

  function openTried() {
    if (!r.requireUser()) return;
    // Pre-fill with the viewer's existing post so saving edits it.
    setTriedRating(r.myTriedPost?.rating ?? 0);
    setTriedComment(r.myTriedPost?.comment ?? "");
    setTriedImageUrl(r.myTriedPost?.imageUrl ?? null);
    setTriedOpen(true);
  }

  async function submitTried() {
    setSubmittingTried(true);
    const ok = await r.saveTried({
      comment: triedComment.trim() || undefined,
      rating: triedRating || undefined,
      imageUrl: triedImageUrl ?? undefined,
    });
    setSubmittingTried(false);
    if (ok) setTriedOpen(false);
  }

  function openGrocery() {
    if (!r.requireUser()) return;
    setGroceryListName(`${recipe!.title} groceries`);
    setGroceryOpen(true);
  }

  async function addToGrocery() {
    setAddingToGrocery(true);
    const ok = await r.createGroceryList(groceryListName);
    setAddingToGrocery(false);
    if (ok) setGroceryOpen(false);
  }

  function share() {
    const lines = [
      display.title,
      display.description ?? "",
      "",
      "Ingredients:",
      ...display.ingredients.map((i) => `• ${[i.quantity, i.name].filter(Boolean).join(" ")}`),
      "",
      "Shared from CookRoots — where every recipe has roots.",
    ];
    Share.share({ title: display.title, message: lines.join("\n") }).catch(() => {});
  }

  function switchTab(next: "ingredients" | "method") {
    setTab(next);
    if (tabsPinned) scrollRef.current?.scrollTo({ y: tabsY.value - barHeight + 4, animated: true });
  }

  const tabSegments = [
    { value: "ingredients" as const, label: "Ingredients", count: display.ingredients.length },
    { value: "method" as const, label: "Method", count: display.steps.length },
  ];
  const madeCount = recipe.triedCount ?? r.triedPosts.length;

  const translatedName = r.translatedTo ? RECIPE_LANGUAGES[r.translatedTo as RecipeLanguageCode]?.name ?? r.translatedTo : null;

  return (
    <View className="flex-1 bg-background">

      {/* Hero */}
      <AnimatedView className="absolute left-0 right-0 top-0" style={[{ height: HERO_HEIGHT }, heroStyle]}>
        <RecipeImage id={recipe.id} title={recipe.title} imageUrl={recipe.imageUrl} preset="hero" className="h-full w-full" initialSize={140} />
        <LinearGradient colors={["rgba(14,25,18,0.55)", "rgba(14,25,18,0)", "rgba(14,25,18,0)"]} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
      </AnimatedView>

      <AnimatedScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Transparent window onto the photo: tap to view it full screen. */}
        <Pressable
          onPress={recipe.imageUrl ? () => setPhotoOpen(true) : undefined}
          disabled={!recipe.imageUrl}
          accessibilityRole={recipe.imageUrl ? "imagebutton" : undefined}
          accessibilityLabel={recipe.imageUrl ? `Photo of ${display.title}. Tap to view full screen` : undefined}
          style={{ height: HERO_HEIGHT - SHEET_OVERLAP }}
          className="justify-end px-5 pb-4"
        >
          <View className="flex-row items-center gap-2">
            {madeCount > 0 ? (
              <Badge tone="glass" icon="camera">
                {`${formatCount(madeCount)} made it`}
              </Badge>
            ) : null}
            <View className="flex-1" />
            {recipe.imageUrl ? (
              <View className="h-9 w-9 items-center justify-center rounded-full bg-black/40">
                <Icon name="expand-outline" size={17} color="#FFFFFF" />
              </View>
            ) : null}
          </View>
        </Pressable>

        <View className="rounded-t-sheet bg-background px-5 pt-7">
          <AddingToCollectionBanner className="mb-5" />

          {/* Title block */}
          <View className="flex-row flex-wrap items-center gap-2">
            {recipe.tags.slice(0, 2).map((tag) => (
              <Pressable key={tag} onPress={() => router.push({ pathname: "/(tabs)/browse", params: { tag } })} accessibilityRole="button">
                <Text variant="overline" tone="secondary">
                  {tag}
                </Text>
              </Pressable>
            ))}
            {recipe.visibility === "private" ? (
              <Badge tone="neutral" icon="lock-closed">
                Private
              </Badge>
            ) : null}
          </View>
          <Text variant="title" className="mt-2 text-[32px] leading-[38px]">
            {display.title}
          </Text>

          {recipe.author ? (
            <Pressable
              onPress={() => router.push(`/users/${recipe.author!.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`Recipe by ${recipe.author.name ?? "a cook"}`}
              className="mt-4 flex-row items-center gap-3 self-start"
            >
              <Avatar uri={recipe.author.profileImage} name={recipe.author.name} size="sm" />
              <View>
                <Text variant="caption" tone="muted">
                  Recipe by
                </Text>
                <Text variant="label">{r.isOwner ? "You" : recipe.author.name ?? "A CookRoots cook"}</Text>
              </View>
            </Pressable>
          ) : null}

          {recipe.ratingsCount ? (
            <View className="mt-4 flex-row items-center gap-1.5">
              <StarRating value={Math.round(recipe.averageRating ?? 0)} disabled size={15} />
              <Text variant="label">{(recipe.averageRating ?? 0).toFixed(1)}</Text>
              <Text variant="caption" tone="muted">
                {`(${recipe.ratingsCount} rating${recipe.ratingsCount === 1 ? "" : "s"}) · ${formatCount(recipe.commentsCount)} comments`}
              </Text>
            </View>
          ) : null}

          {display.description ? (
            <Text variant="bodyLg" tone="soft" className="mt-4">
              {display.description}
            </Text>
          ) : null}
          <EmojiReactions
            className="mt-3"
            reactions={r.descriptionReactions}
            onToggle={(emoji, reactedByViewer) => r.react("recipe_description", id, emoji, reactedByViewer)}
          />

          {r.translation ? (
            <View className="mt-4 flex-row items-center gap-3 rounded-card bg-accent-soft px-4 py-3">
              <Icon name="language-outline" size={18} color="onAccent" />
              <Text variant="bodySm" tone="none" className="flex-1 text-on-accent">
                {`Translated to ${translatedName}`}
              </Text>
              <Pressable onPress={r.showOriginal} hitSlop={8} accessibilityRole="button">
                <Text variant="label" tone="none" className="text-on-accent underline">
                  Show original
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View className="mt-6">
            <RecipeFacts
              minutes={recipe.cookingTimeMinutes}
              difficulty={recipe.difficulty}
              ingredients={display.ingredients.length}
              steps={display.steps.length}
            />
          </View>

          {/* Actions */}
          <View className="mt-6 flex-row">
            <LikeAction liked={r.liked} count={recipe.likesCount ?? 0} onPress={r.toggleLike} />
            <SaveRecipeButton recipeId={id} variant="action" />
            <ActionButton
              icon={r.myTriedPost ? "checkmark-done" : "camera-outline"}
              label={r.myTriedPost ? "Made it" : "I made it"}
              active={!!r.myTriedPost}
              onPress={openTried}
            />
            {r.isOwner ? (
              <ActionButton icon="create-outline" label="Edit" onPress={() => router.push(`/recipes/${id}/edit`)} />
            ) : (
              <ActionButton icon="cart-outline" label="Shop" accessibilityLabel="Add ingredients to a grocery list" onPress={openGrocery} />
            )}
            <ActionButton
              icon="sparkles-outline"
              label="Summary"
              active={!!r.summary}
              onPress={() => {
                setSummaryOpen(true);
                r.summarize();
              }}
            />
            <ActionButton
              icon="language-outline"
              label={r.translating ? "…" : "Translate"}
              active={!!r.translation}
              disabled={r.translating}
              onPress={() => (r.translation ? r.showOriginal() : setTranslateOpen(true))}
            />
          </View>

          {/* Ingredients / Method */}
          <View
            className="mt-8"
            onLayout={(e) => {
              tabsY.value = HERO_HEIGHT - SHEET_OVERLAP + e.nativeEvent.layout.y;
            }}
          >
            <SegmentedControl value={tab} onChange={switchTab} segments={tabSegments} />
          </View>
          <View
            className="mt-5"
            onLayout={(e) => {
              sectionEnd.value = HERO_HEIGHT - SHEET_OVERLAP + e.nativeEvent.layout.y + e.nativeEvent.layout.height;
            }}
          >
            {tab === "ingredients" ? (
              <>
                <IngredientChecklist ingredients={display.ingredients} />
                {!r.isOwner && display.ingredients.length > 0 ? (
                  <Button variant="secondary" icon="cart-outline" fullWidth className="mt-4" onPress={openGrocery}>
                    Add all to a grocery list
                  </Button>
                ) : null}
              </>
            ) : (
              <MethodSteps steps={display.steps} showTimers />
            )}
          </View>

          <View className="mt-8">
            <NutritionPanel nutrition={recipe.nutrition} badges={recipe.badges} />
          </View>

          {!r.isOwner ? (
            <View className="mt-4 items-center rounded-card bg-surface px-5 py-6">
              <Text variant="heading">{r.myRating > 0 ? "Your rating" : "How was it?"}</Text>
              <Text variant="bodySm" tone="muted" className="mb-4 mt-1">
                {r.myRating > 0 ? "Tap to change it any time." : "Rate it to help other cooks."}
              </Text>
              <StarRating value={r.myRating} onChange={r.rate} size={34} />
            </View>
          ) : null}

          <View className="mt-10">
            <TriedGallery
              posts={r.triedPosts}
              currentUserId={user?.id}
              onDelete={r.deleteTriedPost}
              onAdd={openTried}
              hasOwnPost={!!r.myTriedPost}
            />
          </View>

          {/* Comments */}
          <View className="mt-10" onLayout={(e) => setCommentsY(HERO_HEIGHT - SHEET_OVERLAP + e.nativeEvent.layout.y)}>
            <SectionHeader kicker="Conversation" title={`Comments${recipe.commentsCount ? ` · ${recipe.commentsCount}` : ""}`} />
            <View className="mt-4">
              <CommentComposer avatar={user ? { uri: user.profileImage, name: user.name } : undefined} onSubmit={r.addComment} />
            </View>
            {topLevel.length > 0 ? (
              <View className="mt-2">
                {visibleThreads.map((comment) => (
                  <CommentThread
                    key={comment.id}
                    comment={comment}
                    replies={comments.filter((c) => c.parentCommentId === comment.id)}
                    onLike={r.likeComment}
                    onReact={(commentId, emoji, reactedByViewer) => r.react("comment", commentId, emoji, reactedByViewer)}
                    onSubmitReply={r.submitReply}
                    manage={{
                      currentUserId: user?.id,
                      recipeOwnerId: recipe.createdBy,
                      onEdit: r.editComment,
                      onDelete: r.deleteComment,
                    }}
                  />
                ))}
                {topLevel.length > INITIAL_COMMENTS ? (
                  <Button variant="ghost" className="mt-3 self-center" onPress={() => setShowAllComments((v) => !v)}>
                    {showAllComments ? "Show fewer comments" : `Show all ${topLevel.length} comments`}
                  </Button>
                ) : null}
              </View>
            ) : (
              <View className="mt-5 items-center rounded-card bg-sunken px-6 py-7">
                <Icon name="chatbubbles-outline" size={26} color="muted" />
                <Text variant="bodySm" tone="muted" className="mt-2 text-center">
                  No comments yet. Share a tip, a swap, or a memory.
                </Text>
              </View>
            )}
          </View>

          {r.related.length > 0 ? (
            <View className="mt-12">
              <SectionHeader kicker="Keep cooking" title="More like this" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 mt-4" contentContainerStyle={{ paddingHorizontal: 20, gap: 16 }}>
                {r.related.map((rel) => (
                  <RecipeCard key={rel.id} variant="wide" width={220} recipe={rel} onPress={() => router.push(`/recipes/${rel.id}`)} />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </AnimatedScrollView>

      {/* Top bar */}
      <View className="absolute left-0 right-0 top-0" style={{ paddingTop: insets.top }} pointerEvents="box-none">
        <AnimatedView className="absolute inset-0 border-b border-line bg-background" style={barStyle} />
        <View className="h-14 flex-row items-center gap-3 px-4" pointerEvents="box-none">
          <IconButton
            icon="chevron-back"
            variant={barSolid ? "soft" : "overlay"}
            onPress={goBack}
            accessibilityLabel="Go back"
          />
          <AnimatedView className="flex-1" style={barStyle}>
            <Text variant="subheading" numberOfLines={1} className="text-center">
              {display.title}
            </Text>
          </AnimatedView>
          <IconButton icon="share-outline" variant={barSolid ? "soft" : "overlay"} onPress={share} accessibilityLabel="Share recipe" />
          {!r.isOwner ? (
            <IconButton
              icon="ellipsis-vertical"
              variant={barSolid ? "soft" : "overlay"}
              onPress={openMoreMenu}
              accessibilityLabel="More options: report or block"
            />
          ) : null}
        </View>
        {tabsPinned ? (
          <AnimatedView entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} className="border-b border-line bg-background px-5 pb-3">
            <SegmentedControl value={tab} onChange={switchTab} segments={tabSegments} />
          </AnimatedView>
        ) : null}
      </View>

      {/* Sticky cook bar */}
      <View
        className="absolute bottom-0 left-0 right-0 flex-row items-center gap-4 border-t border-line bg-background px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 14) }}
      >
        <View className="flex-1">
          <Text variant="label" numberOfLines={1}>
            Ready to cook?
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {[`${display.steps.length} step${display.steps.length === 1 ? "" : "s"}`, time, "hands-free"].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Button
          size="lg"
          icon="play"
          disabled={display.steps.length === 0}
          onPress={() => router.push(`/recipes/${id}/cook`)}
        >
          Start cooking
        </Button>
      </View>

      {/* Full-screen photo */}
      {recipe.imageUrl ? (
        <RNModal visible={photoOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setPhotoOpen(false)}>
          <Pressable
            className="flex-1 items-center justify-center bg-black"
            onPress={() => setPhotoOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close photo"
          >
            <Photo
              uri={recipe.imageUrl}
              preset="hero"
              contentFit="contain"
              className="bg-transparent"
              style={{ width: "100%", height: "80%" }}
              accessibilityLabel={`Photo of ${display.title}`}
              priority="high"
            />
            <View className="absolute right-4" style={{ top: insets.top + 8 }}>
              <IconButton icon="close" variant="overlay" onPress={() => setPhotoOpen(false)} accessibilityLabel="Close photo" />
            </View>
            <Text variant="subheading" tone="white" className="absolute left-5 right-5 text-center" style={{ bottom: insets.bottom + 24 }} numberOfLines={2}>
              {display.title}
            </Text>
          </Pressable>
        </RNModal>
      ) : null}

      {/* Sheets */}
      <Sheet
        visible={triedOpen}
        onClose={() => setTriedOpen(false)}
        title={r.myTriedPost ? "Edit your post" : "You made it!"}
        subtitle="Share how it turned out with the community."
        footer={
          <Button size="lg" fullWidth onPress={submitTried} loading={submittingTried}>
            {r.myTriedPost ? "Save changes" : "Share"}
          </Button>
        }
      >
        <Text variant="label" tone="soft" className="mb-3">
          How did it turn out?
        </Text>
        <StarRating value={triedRating} onChange={setTriedRating} size={32} />
        <Input className="mt-5" label="Notes" placeholder="Any swaps or tips? (optional)" multiline value={triedComment} onChangeText={setTriedComment} />
        <View className="mt-5">
          <ImagePickerField label="Photo" imageUrl={triedImageUrl} onChange={setTriedImageUrl} />
        </View>
      </Sheet>

      <Sheet
        visible={groceryOpen}
        onClose={() => setGroceryOpen(false)}
        title="Add to grocery list"
        subtitle={`${display.ingredients.length} ingredients will be added to a new list.`}
        footer={
          <Button size="lg" icon="cart-outline" fullWidth onPress={addToGrocery} loading={addingToGrocery}>
            Create list
          </Button>
        }
      >
        <Input label="List name" icon="list-outline" value={groceryListName} onChangeText={setGroceryListName} />
      </Sheet>

      <Sheet
        visible={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        title="Recipe summary"
        subtitle={display.title}
        footer={
          <Button size="lg" fullWidth onPress={() => setSummaryOpen(false)}>
            Done
          </Button>
        }
      >
        {r.summarizing && !r.summary ? (
          <View className="items-center py-8" accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} />
            <Text variant="bodySm" tone="muted" className="mt-3">
              Summarizing this recipe…
            </Text>
          </View>
        ) : r.summary ? (
          <View className="gap-5 pb-2">
            <Text variant="bodyLg">{r.summary.overview}</Text>
            {r.summary.keyIngredients.length > 0 ? (
              <View>
                <Text variant="overline" tone="muted" className="mb-2">
                  Key ingredients
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {r.summary.keyIngredients.map((item) => (
                    <Badge key={item} tone="neutral">
                      {item}
                    </Badge>
                  ))}
                </View>
              </View>
            ) : null}
            {r.summary.quickTips.length > 0 ? (
              <View>
                <Text variant="overline" tone="muted" className="mb-2">
                  Quick tips
                </Text>
                <View className="gap-2">
                  {r.summary.quickTips.map((tip, idx) => (
                    <View key={idx} className="flex-row items-start gap-2.5">
                      <Icon name="checkmark-circle" size={16} color="primary" />
                      <Text variant="bodySm" tone="soft" className="flex-1">
                        {tip}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            {r.summary.source === "fallback" ? (
              <Text variant="caption" tone="muted">
                Quick offline summary — AI service was unavailable.
              </Text>
            ) : null}
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={translateOpen} onClose={() => setTranslateOpen(false)} title="Translate recipe" subtitle="Read it in another language. The original stays untouched.">
        <View className="flex-row flex-wrap gap-2.5 pb-2">
          {Object.values(RECIPE_LANGUAGES)
            .filter((l) => l.code !== recipe.language)
            .map((lang) => (
              <Pressable
                key={lang.code}
                accessibilityRole="button"
                accessibilityLabel={`Translate to ${lang.name}`}
                onPress={() => {
                  setTranslateOpen(false);
                  r.translate(lang.code);
                }}
                className={cn("w-[47.5%] rounded-2xl border border-line bg-surface px-4 py-3 active:bg-sunken")}
              >
                <Text variant="subheading">{lang.nativeName}</Text>
                <Text variant="caption" tone="muted">
                  {capitalize(lang.name)}
                </Text>
              </Pressable>
            ))}
        </View>
      </Sheet>
    </View>
  );
}
