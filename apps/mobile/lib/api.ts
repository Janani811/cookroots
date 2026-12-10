import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import type { HealthBadge, MatchResult, PublicUser, RecipeDetail, RecipeSummary, StructuredRecipe, TagStat, User } from './types';
import type { CommentData } from '@/components/CommentThread';

// Set in apps/mobile/.env (see .env.example). Expo inlines EXPO_PUBLIC_* at
// bundle time, so restart with `npx expo start -c` after changing it.
// No hard-coded fallback: a stale default IP fails silently as "login failed".
const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
if (!API_URL) {
  throw new Error(
    "EXPO_PUBLIC_API_URL is not set. Copy apps/mobile/.env.example to apps/mobile/.env, " +
      "set it to your API (e.g. http://<your-mac-lan-ip>:4000/api), then run `npx expo start -c`."
  );
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type LocalFile = { uri: string; name: string; type: string };

export type ReportTargetType = "recipe" | "comment" | "tried_post" | "user";
export type ReportReason = "spam" | "harassment" | "hate" | "sexual" | "violence" | "misinformation" | "other";
export type ContentReport = {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
};

export type BlockedUser = { id: string; name: string; profileImage: string | null; blockedAt: string };

/**
 * A multipart part for a file on the device. Expo's fetch (the global fetch
 * since SDK 57) rejects React Native's `{ uri, name, type }` parts with
 * "Unsupported FormData", but accepts anything with `bytes()`, and takes the
 * filename and Content-Type from `name` and `type`.
 */
function filePart(file: LocalFile): Blob {
  const part = {
    name: file.name,
    type: file.type,
    bytes: () => new File(file.uri).bytes(),
  };
  return part as unknown as Blob;
}

let cachedToken: string | null = null;

async function getToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    cachedToken = await AsyncStorage.getItem("cookroots_token");
    return cachedToken;
  } catch {
    return null;
  }
}

async function setToken(token: string): Promise<void> {
  cachedToken = token;
  try {
    await AsyncStorage.setItem("cookroots_token", token);
  } catch (err) {
    console.error("Failed to save token:", err);
  }
}

async function clearToken(): Promise<void> {
  cachedToken = null;
  try {
    await AsyncStorage.removeItem("cookroots_token");
  } catch (err) {
    console.error("Failed to clear token:", err);
  }
}

async function authHeaders(): Promise<HeadersInit> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    // Sign-in responses then include the token for our Bearer header (the web app gets a cookie instead).
    "X-Client-Platform": "mobile",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** An API error with a readable message (not the raw JSON body) and its status. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Nest errors look like {"message": "…" | ["…"], "statusCode": 400}. */
async function errorMessage(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try {
    const { message } = JSON.parse(text) as { message?: string | string[] };
    if (Array.isArray(message)) return message.join(", ");
    if (message) return message;
  } catch {
    // Not JSON — fall through to the raw text.
  }
  return text || `Request failed (${res.status})`;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    throw new ApiError(await errorMessage(res), res.status);
  }

  const text = await res.text();
  return text ? JSON.parse(text) : (undefined as T);
}

export type NotificationType = "like" | "comment" | "reply" | "rating" | "tried";

export type RecipeCollection = {
  id: string;
  name: string;
  createdAt: string;
  recipeCount: number;
  coverImageUrl: string | null;
};

export type SavedState = { saved: boolean; collectionIds: string[] };

export type TriedPost = {
  id: string;
  imageUrl: string | null;
  comment: string | null;
  rating: number | null;
  createdAt: string;
  user: { id: string; name: string | null; profileImage: string | null };
};

export type ReactionSummary = {
  emoji: string;
  count: number;
  reactedByViewer: boolean;
};

export type AppNotification = {
  id: string;
  type: NotificationType;
  recipeId: string | null;
  recipeTitle: string | null;
  data: string | null;
  isRead: boolean;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    profileImage: string | null;
  };
};

export type TranslatedRecipeContent = {
  title: string;
  description: string | null;
  ingredients: { name: string; quantity: string }[];
  steps: { stepNumber: number; instructionText: string }[];
};

export type RecipeSummaryContent = {
  overview: string;
  keyIngredients: string[];
  quickTips: string[];
  source?: "ai" | "cached" | "fallback";
};

export type GroceryItem = {
  id: string;
  listId: string;
  name: string;
  quantity: string | null;
  isChecked: boolean;
};

export type GroceryList = {
  id: string;
  userId: string;
  recipeId: string | null;
  name: string;
  createdAt: string;
  items?: GroceryItem[];
};

/** Filters for GET /recipes. */
export type RecipeQuery = {
  search?: string;
  difficulty?: string;
  createdBy?: string;
  /** Exact tag match. */
  tag?: string;
  /** Health badge, e.g. "vegan". */
  badge?: HealthBadge;
  /** At most this many minutes to cook. */
  maxMinutes?: number;
  page?: number;
  /** Page size; the API accepts at most 100. */
  limit?: number;
};

export const api = {
  // Auth
  signup(name: string, email: string, password: string) {
    return request<{ user: User; token: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
  },

  login(email: string, password: string) {
    return request<{ user: User; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  /** Confirms an emailed verification token (the link from the signup email). */
  verifyEmail(token: string) {
    return request<{ message: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  },

  /** Passwordless step 1: email a 6-digit code. Pass `name` to create an account. */
  requestLoginCode(email: string, name?: string) {
    return request<{ message: string; expiresInMinutes: number; devCode?: string }>("/auth/code/request", {
      method: "POST",
      body: JSON.stringify(name ? { email, name } : { email }),
    });
  },

  /** Passwordless step 2: exchange the code for a session. */
  verifyLoginCode(email: string, code: string) {
    return request<{ user: User; token: string }>("/auth/code/verify", {
      method: "POST",
      body: JSON.stringify({ email, code }),
    });
  },

  /** Permanently deletes the signed-in account and all its data. */
  deleteAccount() {
    return request<{ deleted: boolean }>("/auth/me", {
      method: "DELETE",
      body: JSON.stringify({ confirm: "DELETE" }),
    });
  },

  /** Registers this device's Expo push token for the signed-in user. */
  registerPushToken(token: string) {
    return request<{ success: boolean }>("/notifications/push-tokens", {
      method: "POST",
      body: JSON.stringify({ token, platform: "android" }),
    });
  },

  /** Stops pushes to this device for the signed-in user (call before signing out). */
  unregisterPushToken(token: string) {
    return request<{ success: boolean }>("/notifications/push-tokens", {
      method: "DELETE",
      body: JSON.stringify({ token }),
    });
  },

  resendVerification() {
    return request<{ message: string; alreadyVerified?: boolean; devVerifyUrl?: string }>(
      "/auth/resend-verification",
      { method: "POST" }
    );
  },

  /** Ends this device's session on the server (the token stops working). */
  logout() {
    return request<{ message: string }>("/auth/logout", { method: "POST" });
  },

  getMe() {
    return request<User>("/auth/me");
  },

  forgotPassword(email: string) {
    // expiresInMinutes: the reset link's lifetime (absent on older API versions).
    return request<{ message: string; expiresInMinutes?: number; devResetUrl?: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(token: string, password: string) {
    return request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  },

  updateProfile(userId: string, data: Partial<Omit<User, "id" | "email">>) {
    return request<User>(`/auth/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  /** Public profile view of any user (server never includes `email` on this route). */
  getUserProfile(userId: string) {
    return request<PublicUser>(`/auth/users/${userId}`);
  },

  // Recipe CRUD
  getRecipes(params?: RecipeQuery) {
    const query = new URLSearchParams();
    if (params?.search) query.append("search", params.search);
    if (params?.difficulty) query.append("difficulty", params.difficulty);
    if (params?.createdBy) query.append("createdBy", params.createdBy);
    if (params?.tag) query.append("tag", params.tag);
    if (params?.badge) query.append("badge", params.badge);
    if (params?.maxMinutes) query.append("maxMinutes", String(params.maxMinutes));
    if (params?.page) query.append("page", String(params.page));
    if (params?.limit) query.append("limit", String(params.limit));
    return request<RecipeSummary[]>(`/recipes?${query}`);
  },

  /**
   * Every recipe matching the filters, fetched page by page (the API caps a
   * page at 100). For lists the app searches, sorts and totals on the device,
   * such as a cook's own recipes. Stops at `maxPages` as a safety net.
   */
  async getAllRecipes(params: Omit<RecipeQuery, "page" | "limit">, maxPages = 20): Promise<RecipeSummary[]> {
    const PAGE = 100;
    const all: RecipeSummary[] = [];
    for (let page = 1; page <= maxPages; page++) {
      const rows = await api.getRecipes({ ...params, page, limit: PAGE });
      all.push(...rows);
      if (rows.length < PAGE) break;
    }
    return all;
  },

  /** Exact tag counts across the whole catalogue (discovery categories). */
  getTagStats(limit = 60) {
    return request<TagStat[]>(`/recipes/tags?limit=${limit}`);
  },

  getRecipe(id: string) {
    return request<RecipeDetail>(`/recipes/${id}`);
  },

  createRecipe(data: {
    title: string;
    description?: string;
    ingredients?: Array<{ name: string; quantity: string }>;
    steps?: Array<{ stepNumber: number; instructionText: string }>;
    cookingTimeMinutes?: number | null;
    difficulty?: string;
    tags?: string[];
  }) {
    return request<RecipeDetail>("/recipes", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  updateRecipe(id: string, data: Record<string, unknown>) {
    return request<RecipeDetail>(`/recipes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  deleteRecipe(id: string) {
    return request<{ deleted: boolean }>(`/recipes/${id}`, {
      method: "DELETE",
    });
  },

  matchIngredients(ingredients: string[]) {
    return request<MatchResult[]>("/recipes/match-ingredients", {
      method: "POST",
      body: JSON.stringify({ ingredients }),
    });
  },

  // AI Features
  structureRecipe(text: string, language: string = "auto") {
    return request<Partial<StructuredRecipe>>("/ai/structure", {
      method: "POST",
      body: JSON.stringify({ text, language }),
    });
  },

  improveRecipe(recipeJson: string, language?: string) {
    return request<{ improved: StructuredRecipe }>("/ai/improve", {
      method: "POST",
      body: JSON.stringify({ recipeJson, language }),
    });
  },

  polishStep(text: string, language?: string) {
    return request<{ text: string }>("/ai/polish-step", {
      method: "POST",
      body: JSON.stringify({ text, language }),
    });
  },

  // Comments
  getComments(recipeId: string) {
    return request<CommentData[]>(`/recipes/${recipeId}/comments`);
  },

  updateComment(recipeId: string, commentId: string, content: string) {
    return request<{ id: string; content: string; updatedAt: string }>(
      `/recipes/${recipeId}/comments/${commentId}`,
      { method: "PATCH", body: JSON.stringify({ content }) }
    );
  },

  deleteComment(recipeId: string, commentId: string) {
    return request<{ success: boolean }>(`/recipes/${recipeId}/comments/${commentId}`, {
      method: "DELETE",
    });
  },

  addComment(recipeId: string, text: string, parentCommentId?: string) {
    return request<CommentData>(`/recipes/${recipeId}/comments`, {
      method: "POST",
      body: JSON.stringify({ content: text, parentCommentId }),
    });
  },

  likeComment(recipeId: string, commentId: string) {
    return request<any>(`/recipes/${recipeId}/comments/${commentId}/like`, {
      method: "POST",
    });
  },

  unlikeComment(recipeId: string, commentId: string) {
    return request<void>(`/recipes/${recipeId}/comments/${commentId}/like`, {
      method: "DELETE",
    });
  },

  // Reactions
  getReactions(recipeId: string) {
    return request<ReactionSummary[]>(`/recipes/${recipeId}/reactions`);
  },

  addReaction(
    recipeId: string,
    targetType: "comment" | "recipe_description",
    targetId: string,
    emoji: string
  ) {
    return request<any>(`/recipes/${recipeId}/reactions`, {
      method: "POST",
      body: JSON.stringify({ targetType, targetId, emoji }),
    });
  },

  removeReaction(
    recipeId: string,
    targetType: "comment" | "recipe_description",
    targetId: string,
    emoji: string
  ) {
    return request<void>(`/recipes/${recipeId}/reactions`, {
      method: "DELETE",
      body: JSON.stringify({ targetType, targetId, emoji }),
    });
  },

  // Social Features
  likeRecipe(recipeId: string) {
    return request<any>(`/recipes/${recipeId}/like`, {
      method: "POST",
    });
  },

  unlikeRecipe(recipeId: string) {
    return request<void>(`/recipes/${recipeId}/like`, {
      method: "DELETE",
    });
  },

  rateRecipe(recipeId: string, rating: number) {
    return request<{ rating: number; averageRating: number; ratingsCount: number }>(`/recipes/${recipeId}/ratings`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    });
  },

  tryRecipe(recipeId: string, data: { comment?: string; rating?: number; imageUrl?: string }) {
    return request<any>(`/recipes/${recipeId}/tried`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Saved recipes & collections
  getSavedRecipes() {
    return request<RecipeSummary[]>("/saved");
  },

  getSavedIds() {
    return request<string[]>("/saved/ids");
  },

  getSavedState(recipeId: string) {
    return request<SavedState>(`/saved/${recipeId}`);
  },

  saveRecipe(recipeId: string) {
    return request<{ saved: boolean }>(`/saved/${recipeId}`, { method: "POST" });
  },

  unsaveRecipe(recipeId: string) {
    return request<{ saved: boolean }>(`/saved/${recipeId}`, { method: "DELETE" });
  },

  getCollections() {
    return request<RecipeCollection[]>("/collections");
  },

  getCollection(id: string) {
    return request<RecipeCollection & { recipes: RecipeSummary[] }>(`/collections/${id}`);
  },

  createCollection(name: string) {
    return request<RecipeCollection>("/collections", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
  },

  renameCollection(id: string, name: string) {
    return request<RecipeCollection>(`/collections/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
  },

  deleteCollection(id: string) {
    return request<{ success: boolean }>(`/collections/${id}`, { method: "DELETE" });
  },

  addToCollection(id: string, recipeId: string) {
    return request<{ success: boolean }>(`/collections/${id}/recipes/${recipeId}`, { method: "PUT" });
  },

  removeFromCollection(id: string, recipeId: string) {
    return request<{ success: boolean }>(`/collections/${id}/recipes/${recipeId}`, { method: "DELETE" });
  },

  getTriedPosts(recipeId: string) {
    return request<TriedPost[]>(`/recipes/${recipeId}/tried`);
  },

  deleteTriedPost(recipeId: string, postId: string) {
    return request<{ success: boolean }>(`/recipes/${recipeId}/tried/${postId}`, {
      method: "DELETE",
    });
  },

  // Grocery
  async createGroceryList(recipeIds: string[], name?: string) {
    const lists = await Promise.all(
      recipeIds.map((id) =>
        request<GroceryList>(`/grocery/from-recipe/${id}`, {
          method: "POST",
          body: JSON.stringify({ name }),
        })
      )
    );
    return lists;
  },

  getGroceryListsForUser(userId: string) {
    return request<GroceryList[]>(`/grocery/users/${userId}`);
  },

  getGroceryList(listId: string) {
    return request<GroceryList>(`/grocery/${listId}`);
  },

  renameGroceryList(listId: string, name: string) {
    return request<GroceryList>(`/grocery/${listId}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
  },

  deleteGroceryList(listId: string) {
    return request<{ deleted: boolean }>(`/grocery/${listId}`, {
      method: "DELETE",
    });
  },

  addGroceryItem(listId: string, name: string, quantity?: string) {
    return request<GroceryItem>(`/grocery/${listId}/items`, {
      method: "POST",
      body: JSON.stringify({ name, quantity }),
    });
  },

  removeGroceryItem(itemId: string) {
    return request<{ deleted: boolean }>(`/grocery/items/${itemId}`, {
      method: "DELETE",
    });
  },

  toggleGroceryItem(itemId: string, isChecked: boolean) {
    return request<GroceryItem>("/grocery/items/toggle", {
      method: "PATCH",
      body: JSON.stringify({ itemId, isChecked }),
    });
  },

  // Uploads: pass a local file ({ uri, name, type }), e.g. from expo-image-picker
  async uploadFile(file: LocalFile): Promise<{ url: string }> {
    const token = await getToken();
    const formData = new FormData();
    formData.append("file", filePart(file));

    const res = await fetch(`${API_URL}/upload`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });

    if (!res.ok) {
      throw new ApiError(await errorMessage(res), res.status);
    }

    return res.json();
  },

  // Voice
  async transcribeAudio(file: LocalFile, language?: string): Promise<{ text: string }> {
    const token = await getToken();
    const formData = new FormData();
    formData.append("audio", filePart(file));
    if (language) formData.append("language", language);

    const res = await fetch(`${API_URL}/ai/transcribe`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });

    if (!res.ok) {
      throw new ApiError(await errorMessage(res), res.status);
    }

    return res.json();
  },

  // Moderation: reports and blocks
  reportContent(report: ContentReport) {
    return request<{ reported: boolean }>("/reports", {
      method: "POST",
      body: JSON.stringify(report),
    });
  },

  getBlockedUsers() {
    return request<BlockedUser[]>("/blocks");
  },

  blockUser(userId: string) {
    return request<{ blocked: boolean }>(`/blocks/${userId}`, { method: "POST" });
  },

  unblockUser(userId: string) {
    return request<{ blocked: boolean }>(`/blocks/${userId}`, { method: "DELETE" });
  },

  // Notification preferences: types muted on the phone (still listed in the app)
  getNotificationPreferences() {
    return request<{ mutedTypes: NotificationType[] }>("/notifications/preferences");
  },

  setNotificationPreferences(mutedTypes: NotificationType[]) {
    return request<{ mutedTypes: NotificationType[] }>("/notifications/preferences", {
      method: "PATCH",
      body: JSON.stringify({ mutedTypes }),
    });
  },

  // Notifications
  getNotifications() {
    return request<AppNotification[]>("/notifications");
  },

  getUnreadNotificationCount() {
    return request<{ count: number }>("/notifications/unread-count");
  },

  markNotificationRead(id: string) {
    return request<{ success: boolean }>(`/notifications/${id}/read`, {
      method: "PATCH",
    });
  },

  markAllNotificationsRead() {
    return request<{ success: boolean }>("/notifications/read-all", {
      method: "PATCH",
    });
  },

  // Translation
  translateRecipe(recipeId: string, language: string) {
    return request<TranslatedRecipeContent>(`/recipes/${recipeId}/translate`, {
      method: "POST",
      body: JSON.stringify({ language }),
    });
  },

  summarizeRecipe(recipeId: string) {
    return request<RecipeSummaryContent>(`/recipes/${recipeId}/summarize`, {
      method: "POST",
    });
  },
};

// Token management exports
export { getToken, setToken, clearToken };
