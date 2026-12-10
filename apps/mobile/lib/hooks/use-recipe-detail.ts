import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import type { CommentData } from "@/components/CommentThread";
import { isNetworkError } from "@/components/StatusView";
import { api, type ReactionSummary, type RecipeSummaryContent, type TranslatedRecipeContent, type TriedPost } from "@/lib/api";
import { cacheRecipe, readCachedRecipe } from "@/lib/recipe-cache";
import { useAuth } from "@/lib/auth-context";
import { haptics } from "@/lib/haptics";
import { addRecentlyViewed, removeRecentlyViewed } from "@/lib/recently-viewed";
import { useToast } from "@/lib/toast-context";
import type { RecipeDetail, RecipeSummary } from "@/lib/types";

function updateReactionList(reactions: ReactionSummary[], emoji: string, wasReacted: boolean): ReactionSummary[] {
  const existing = reactions.find((r) => r.emoji === emoji);
  if (!existing) {
    return wasReacted ? reactions : [...reactions, { emoji, count: 1, reactedByViewer: true }];
  }
  const nextCount = existing.count + (wasReacted ? -1 : 1);
  if (nextCount <= 0) return reactions.filter((r) => r.emoji !== emoji);
  return reactions.map((r) => (r.emoji === emoji ? { ...r, count: nextCount, reactedByViewer: !wasReacted } : r));
}

/**
 * Everything the recipe screen does — loading, likes, ratings, comments,
 * reactions, tried-it posts, grocery lists, translation — kept apart from the
 * layout so the screen file is presentation only.
 */
export function useRecipeDetail(id: string) {
  const { user } = useAuth();
  const toast = useToast();
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [comments, setComments] = useState<CommentData[]>([]);
  const [loadError, setLoadError] = useState<"network" | "notFound" | null>(null);
  const [liked, setLiked] = useState(false);
  const [myRating, setMyRating] = useState(0);
  const [triedPosts, setTriedPosts] = useState<TriedPost[]>([]);
  const [translation, setTranslation] = useState<TranslatedRecipeContent | null>(null);
  const [translatedTo, setTranslatedTo] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const [summary, setSummary] = useState<RecipeSummaryContent | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [descriptionReactions, setDescriptionReactions] = useState<ReactionSummary[]>([]);
  const [related, setRelated] = useState<RecipeSummary[]>([]);

  const isOwner = Boolean(user && recipe?.createdBy === user.id);
  const myTriedPost = user ? triedPosts.find((p) => p.user.id === user.id) : undefined;

  const requireUser = useCallback(() => {
    if (!user) {
      router.push("/(auth)/login");
      return false;
    }
    return true;
  }, [user]);

  const loadRecipe = useCallback(() => {
    setLoadError(null);
    return api
      .getRecipe(id)
      .then((data) => {
        setRecipe(data);
        setLiked(!!data.likedByViewer);
        setMyRating(data.viewerRating ?? 0);
        addRecentlyViewed(data);
        cacheRecipe(data);
      })
      .catch(async (err) => {
        // A failed background refresh keeps showing the recipe we already have.
        const network = isNetworkError(err);
        if (network) {
          // Offline: fall back to the copy saved when it was last opened.
          const cached = await readCachedRecipe(id);
          if (cached) setRecipe((prev) => prev ?? cached);
        }
        setLoadError(network ? "network" : "notFound");
        if (!network) removeRecentlyViewed(id);
      });
  }, [id]);

  const loadComments = useCallback(
    () =>
      api
        .getComments(id)
        .then((data) => setComments(Array.isArray(data) ? data : []))
        .catch(() => {}),
    [id]
  );

  const loadTriedPosts = useCallback(
    () =>
      api
        .getTriedPosts(id)
        .then((data) => setTriedPosts(Array.isArray(data) ? data : []))
        .catch(() => {}),
    [id]
  );

  useEffect(() => {
    if (!id) return;
    loadRecipe();
    loadComments();
    loadTriedPosts();
    api
      .getReactions(id)
      .then((data) => setDescriptionReactions(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [id, loadRecipe, loadComments, loadTriedPosts]);

  // "More like this": other recipes sharing this one's first tag.
  const firstTag = recipe?.tags?.[0];
  useEffect(() => {
    if (!firstTag) return;
    let cancelled = false;
    api
      .getRecipes({ search: firstTag, limit: 10 })
      .then((rows) => {
        if (!cancelled) setRelated(rows.filter((r) => r.id !== id).slice(0, 8));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [firstTag, id]);

  async function toggleLike() {
    if (!requireUser()) return;
    if (isOwner) {
      toast.show("You can't like your own recipe");
      return;
    }
    const wasLiked = liked;
    // Optimistic, so the heart animates instantly.
    setLiked(!wasLiked);
    setRecipe((prev) => (prev ? { ...prev, likesCount: Math.max(0, (prev.likesCount || 0) + (wasLiked ? -1 : 1)) } : prev));
    if (!wasLiked) haptics.impact();
    try {
      if (wasLiked) await api.unlikeRecipe(id);
      else await api.likeRecipe(id);
    } catch (err) {
      setLiked(wasLiked);
      setRecipe((prev) => (prev ? { ...prev, likesCount: Math.max(0, (prev.likesCount || 0) + (wasLiked ? 1 : -1)) } : prev));
      toast.fromError(err, "Couldn't update your like");
    }
  }

  async function rate(rating: number) {
    if (!requireUser()) return;
    if (isOwner) {
      toast.show("You can't rate your own recipe");
      return;
    }
    const previous = myRating;
    setMyRating(rating);
    try {
      const stats = await api.rateRecipe(id, rating);
      setRecipe((prev) => (prev ? { ...prev, averageRating: stats.averageRating, ratingsCount: stats.ratingsCount } : prev));
      toast.success("Thanks for rating!");
    } catch (err) {
      setMyRating(previous);
      toast.fromError(err, "Couldn't submit your rating");
    }
  }

  async function addComment(text: string) {
    if (!text.trim()) return false;
    if (!requireUser()) return false;
    try {
      const newComment = await api.addComment(id, text);
      setComments((prev) => [newComment, ...prev]);
      setRecipe((prev) => (prev ? { ...prev, commentsCount: (prev.commentsCount || 0) + 1 } : prev));
      return true;
    } catch (err) {
      toast.fromError(err, "Couldn't post your comment");
      return false;
    }
  }

  async function submitReply(parentCommentId: string, text: string) {
    if (!requireUser()) return;
    try {
      const newReply = await api.addComment(id, text, parentCommentId);
      setComments((prev) => [newReply, ...prev]);
    } catch (err) {
      toast.fromError(err, "Couldn't post your reply");
    }
  }

  async function editComment(commentId: string, content: string) {
    try {
      const updated = await api.updateComment(id, commentId, content);
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, text: updated.content, content: updated.content, updatedAt: updated.updatedAt } : c
        )
      );
    } catch (err) {
      toast.fromError(err, "Couldn't update the comment");
      throw err;
    }
  }

  async function deleteComment(commentId: string) {
    try {
      await api.deleteComment(id, commentId);
      // Replies are deleted server-side with their parent, so drop them too.
      const removed = comments.filter((c) => c.id === commentId || c.parentCommentId === commentId).length;
      setComments((prev) => prev.filter((c) => c.id !== commentId && c.parentCommentId !== commentId));
      setRecipe((prev) => (prev ? { ...prev, commentsCount: Math.max(0, (prev.commentsCount || 0) - removed) } : prev));
    } catch (err) {
      toast.fromError(err, "Couldn't delete the comment");
    }
  }

  async function likeComment(commentId: string, wasLiked: boolean) {
    if (!requireUser()) return;
    try {
      if (wasLiked) await api.unlikeComment(id, commentId);
      else await api.likeComment(id, commentId);
      if (!wasLiked) haptics.tap();
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, likedByViewer: !wasLiked, likesCount: Math.max(0, (c.likesCount || 0) + (wasLiked ? -1 : 1)) }
            : c
        )
      );
    } catch (err) {
      toast.fromError(err, "Couldn't like the comment");
    }
  }

  async function react(
    targetType: "comment" | "recipe_description",
    targetId: string,
    emoji: string,
    reactedByViewer: boolean
  ) {
    if (!requireUser()) return;
    try {
      if (reactedByViewer) await api.removeReaction(id, targetType, targetId, emoji);
      else await api.addReaction(id, targetType, targetId, emoji);
      haptics.select();
      if (targetType === "recipe_description") {
        setDescriptionReactions((prev) => updateReactionList(prev, emoji, reactedByViewer));
      } else {
        setComments((prev) =>
          prev.map((c) =>
            c.id === targetId ? { ...c, reactions: updateReactionList(c.reactions ?? [], emoji, reactedByViewer) } : c
          )
        );
      }
    } catch (err) {
      toast.fromError(err, "Couldn't add your reaction");
    }
  }

  async function saveTried(data: { comment?: string; rating?: number; imageUrl?: string }) {
    try {
      await api.tryRecipe(id, data);
      loadRecipe();
      loadTriedPosts();
      toast.success(myTriedPost ? "Your post was updated" : "Shared with the community");
      return true;
    } catch (err) {
      toast.fromError(err, "Couldn't save your post");
      return false;
    }
  }

  async function deleteTriedPost(postId: string) {
    try {
      await api.deleteTriedPost(id, postId);
      setTriedPosts((prev) => prev.filter((p) => p.id !== postId));
      setRecipe((prev) => (prev ? { ...prev, triedCount: Math.max(0, (prev.triedCount || 0) - 1) } : prev));
    } catch (err) {
      toast.fromError(err, "Couldn't delete the post");
    }
  }

  async function createGroceryList(name: string) {
    try {
      const [list] = await api.createGroceryList([id], name.trim() || undefined);
      if (list) {
        toast.success("Grocery list ready");
        router.push(`/grocery/${list.id}`);
      }
      return true;
    } catch (err) {
      toast.fromError(err, "Couldn't create the grocery list");
      return false;
    }
  }

  async function translate(lang: string) {
    setTranslating(true);
    try {
      const result = await api.translateRecipe(id, lang);
      setTranslation(result);
      setTranslatedTo(lang);
    } catch (err) {
      toast.fromError(err, "Couldn't translate the recipe");
    } finally {
      setTranslating(false);
    }
  }

  function showOriginal() {
    setTranslation(null);
    setTranslatedTo(null);
  }

  async function summarize() {
    if (summary || !recipe) return;
    setSummarizing(true);
    try {
      const result = await api.summarizeRecipe(id);
      setSummary(result);
    } catch {
      const timePart = recipe.cookingTimeMinutes
        ? `Ready in about ${recipe.cookingTimeMinutes} minutes`
        : "A homemade dish";
      const diffPart = recipe.difficulty ? ` (${recipe.difficulty})` : "";
      const overview = recipe.description?.trim()
        ? `${recipe.description.trim()} ${timePart}${diffPart} with ${recipe.ingredients.length} ingredients across ${recipe.steps.length} steps.`
        : `${recipe.title}: ${timePart.toLowerCase()}${diffPart} using ${recipe.ingredients.length} ingredients across ${recipe.steps.length} steps.`;
      setSummary({
        overview,
        keyIngredients: recipe.ingredients.slice(0, 5).map((i) => i.name),
        quickTips: recipe.steps
          .slice(0, 3)
          .map((s) => s.instructionText.split(/(?<=[.!?])\s+/)[0])
          .filter(Boolean),
        source: "fallback",
      });
    } finally {
      setSummarizing(false);
    }
  }

  return {
    user,
    recipe,
    loadError,
    loadRecipe,
    isOwner,
    requireUser,
    // Displayed content (translated when a translation is active).
    display: {
      title: translation?.title ?? recipe?.title ?? "",
      description: translation?.description ?? recipe?.description ?? null,
      ingredients: translation?.ingredients ?? recipe?.ingredients ?? [],
      steps: translation?.steps ?? recipe?.steps ?? [],
    },
    liked,
    toggleLike,
    myRating,
    rate,
    comments,
    addComment,
    submitReply,
    editComment,
    deleteComment,
    likeComment,
    react,
    descriptionReactions,
    triedPosts,
    myTriedPost,
    saveTried,
    deleteTriedPost,
    createGroceryList,
    translation,
    translatedTo,
    translating,
    translate,
    showOriginal,
    summary,
    summarizing,
    summarize,
    related,
  };
}
