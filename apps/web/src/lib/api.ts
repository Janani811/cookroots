import axios, { type AxiosRequestConfig } from "axios";

// Empty (the default) means "same origin" — requests go to `/api/…`, which the
// deployed web app's vercel.json rewrites to the API. Set NEXT_PUBLIC_API_URL
// only for local dev, where there's no rewrite proxy.
const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

const client = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

/** Nest's default error body: `message` is a string, or an array for validation errors. */
function errorMessage(data: unknown, fallback: string): string {
  const message = (data as { message?: string | string[] } | undefined)?.message;
  if (Array.isArray(message)) return message.join(", ") || fallback;
  return message || fallback;
}

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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
  /** Only present on `getGroceryList` (single-list fetch); absent on list summaries. */
  items?: GroceryItem[];
};

export type User = {
  id: string;
  name: string;
  email: string;
  profileImage: string | null;
  role: string;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  instagram?: string | null;
  dietaryPreferences?: string[] | null;
  /** False until the user clicks the link in their verification email. */
  emailVerified?: boolean;
};

/** What GET /auth/users/:id returns — like `User` but never includes `email` (that route is public/unauthenticated). */
export type PublicUser = Omit<User, "email">;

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

async function request<T>(path: string, config: AxiosRequestConfig = {}): Promise<T> {
  try {
    const res = await client.request<T>({ url: path, ...config });
    return res.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      throw new Error(
        errorMessage(err.response?.data, `Request failed (${err.response?.status ?? "network error"})`)
      );
    }
    throw err;
  }
}

export const api = {
  // Auth
  async signup(name: string, email: string, password: string) {
    return request<{ user: User; token: string }>("/auth/signup", {
      method: "POST",
      data: { name, email, password },
    });
  },

  async login(email: string, password: string) {
    return request<{ user: User; token: string }>("/auth/login", {
      method: "POST",
      data: { email, password },
    });
  },

  async getMe() {
    return request<User>("/auth/me");
  },

  /** Permanently deletes the signed-in account and its data (clears the session cookie). */
  async deleteAccount() {
    return request<{ deleted: boolean }>("/auth/me", {
      method: "DELETE",
      data: { confirm: "DELETE" },
    });
  },

  async logout() {
    return request<{ message: string }>("/auth/logout", { method: "POST" });
  },

  async verifyEmail(token: string) {
    return request<{ message: string }>("/auth/verify-email", {
      method: "POST",
      data: { token },
    });
  },

  async resendVerification() {
    return request<{ message: string; alreadyVerified?: boolean; devVerifyUrl?: string }>(
      "/auth/resend-verification",
      { method: "POST" }
    );
  },

  async forgotPassword(email: string) {
    return request<{ message: string; devResetUrl?: string }>(
      "/auth/forgot-password",
      {
        method: "POST",
        data: { email },
      }
    );
  },

  async resetPassword(token: string, password: string) {
    return request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      data: { token, password },
    });
  },

  // Recipes
  async getRecipes(params?: {
    search?: string;
    difficulty?: string;
    createdBy?: string;
    page?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.search) query.append("search", params.search);
    if (params?.difficulty) query.append("difficulty", params.difficulty);
    if (params?.createdBy) query.append("createdBy", params.createdBy);
    if (params?.page) query.append("page", String(params.page));
    if (params?.limit) query.append("limit", String(params.limit));
    return request<any[]>(`/recipes?${query}`);
  },

  async getRecipe(id: string) {
    return request<any>(`/recipes/${id}`);
  },

  async createRecipe(data: Record<string, unknown>) {
    return request<any>("/recipes", {
      method: "POST",
      data,
    });
  },

  async updateRecipe(id: string, data: Record<string, unknown>) {
    return request<any>(`/recipes/${id}`, {
      method: "PATCH",
      data,
    });
  },

  async deleteRecipe(id: string) {
    return request<{ deleted: boolean }>(`/recipes/${id}`, {
      method: "DELETE",
    });
  },

  async matchIngredients(ingredients: string[]) {
    return request<any[]>("/recipes/match-ingredients", {
      method: "POST",
      data: { ingredients },
    });
  },

  // AI
  async structureRecipe(text: string, language?: string) {
    return request<any>("/ai/structure", {
      method: "POST",
      data: { text, language },
    });
  },

  async improveRecipe(recipeJson: string, language?: string) {
    return request<any>("/ai/improve", {
      method: "POST",
      data: { recipeJson, language },
    });
  },

  async normalizeIngredients(ingredients: string[]) {
    return request<any>("/ai/normalize-ingredients", {
      method: "POST",
      data: { ingredients },
    });
  },

  async polishStep(text: string, language?: string) {
    return request<{ text: string }>("/ai/polish-step", {
      method: "POST",
      data: { text, language },
    });
  },

  // Social
  async likeRecipe(recipeId: string) {
    return request<any>(`/recipes/${recipeId}/like`, { method: "POST" });
  },

  async unlikeRecipe(recipeId: string) {
    return request<void>(`/recipes/${recipeId}/like`, { method: "DELETE" });
  },

  async getComments(recipeId: string) {
    return request<any[]>(`/recipes/${recipeId}/comments`);
  },

  async updateComment(recipeId: string, commentId: string, content: string) {
    return request<{ id: string; content: string; updatedAt: string }>(
      `/recipes/${recipeId}/comments/${commentId}`,
      { method: "PATCH", data: { content } }
    );
  },

  async deleteComment(recipeId: string, commentId: string) {
    return request<{ success: boolean }>(`/recipes/${recipeId}/comments/${commentId}`, {
      method: "DELETE",
    });
  },

  async addComment(recipeId: string, text: string, parentCommentId?: string) {
    return request<any>(`/recipes/${recipeId}/comments`, {
      method: "POST",
      data: { content: text, parentCommentId },
    });
  },

  async likeComment(recipeId: string, commentId: string) {
    return request<any>(`/recipes/${recipeId}/comments/${commentId}/like`, {
      method: "POST",
    });
  },

  async unlikeComment(recipeId: string, commentId: string) {
    return request<void>(`/recipes/${recipeId}/comments/${commentId}/like`, {
      method: "DELETE",
    });
  },

  async getReactions(recipeId: string) {
    return request<ReactionSummary[]>(`/recipes/${recipeId}/reactions`);
  },

  async addReaction(
    recipeId: string,
    targetType: "comment" | "recipe_description",
    targetId: string,
    emoji: string
  ) {
    return request<any>(`/recipes/${recipeId}/reactions`, {
      method: "POST",
      data: { targetType, targetId, emoji },
    });
  },

  async removeReaction(
    recipeId: string,
    targetType: "comment" | "recipe_description",
    targetId: string,
    emoji: string
  ) {
    return request<void>(`/recipes/${recipeId}/reactions`, {
      method: "DELETE",
      data: { targetType, targetId, emoji },
    });
  },

  // Grocery
  async createGroceryList(recipeIds: string[], name?: string) {
    const lists = await Promise.all(
      recipeIds.map((id) =>
        request<GroceryList>(`/grocery/from-recipe/${id}`, {
          method: "POST",
          data: { name },
        })
      )
    );
    return lists;
  },

  async getGroceryListsForUser(userId: string) {
    return request<GroceryList[]>(`/grocery/users/${userId}`);
  },

  async getGroceryList(listId: string) {
    return request<GroceryList>(`/grocery/${listId}`);
  },

  async renameGroceryList(listId: string, name: string) {
    return request<GroceryList>(`/grocery/${listId}`, {
      method: "PATCH",
      data: { name },
    });
  },

  async deleteGroceryList(listId: string) {
    return request<{ deleted: boolean }>(`/grocery/${listId}`, {
      method: "DELETE",
    });
  },

  async addGroceryItem(listId: string, name: string, quantity?: string) {
    return request<GroceryItem>(`/grocery/${listId}/items`, {
      method: "POST",
      data: { name, quantity },
    });
  },

  async removeGroceryItem(itemId: string) {
    return request<{ deleted: boolean }>(`/grocery/items/${itemId}`, {
      method: "DELETE",
    });
  },

  async toggleGroceryItem(itemId: string, isChecked: boolean) {
    return request<GroceryItem>("/grocery/items/toggle", {
      method: "PATCH",
      data: { itemId, isChecked },
    });
  },

  // Uploads
  async uploadFile(file: File | Blob): Promise<{ url: string }> {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(
        `Image is too large (max ${MAX_IMAGE_BYTES / (1024 * 1024)}MB). Please choose a smaller photo.`
      );
    }

    const formData = new FormData();
    formData.append("file", file, file instanceof File ? file.name : "upload");

    return request<{ url: string }>("/upload", {
      method: "POST",
      data: formData,
    });
  },

  // Voice
  async transcribeAudio(blob: Blob, language?: string): Promise<{ text: string }> {
    const formData = new FormData();
    formData.append("audio", blob, "recording.webm");
    if (language) formData.append("language", language);

    return request<{ text: string }>("/ai/transcribe", {
      method: "POST",
      data: formData,
    });
  },

  // Notifications
  async getNotifications() {
    return request<AppNotification[]>("/notifications");
  },

  async getUnreadNotificationCount() {
    return request<{ count: number }>("/notifications/unread-count");
  },

  async markNotificationRead(id: string) {
    return request<{ success: boolean }>(`/notifications/${id}/read`, {
      method: "PATCH",
    });
  },

  async markAllNotificationsRead() {
    return request<{ success: boolean }>("/notifications/read-all", {
      method: "PATCH",
    });
  },

  // Translation
  async translateRecipe(recipeId: string, language: string) {
    return request<TranslatedRecipeContent>(`/recipes/${recipeId}/translate`, {
      method: "POST",
      data: { language },
    });
  },

  // Ratings & tried-it
  async rateRecipe(recipeId: string, rating: number) {
    return request<{ rating: number; averageRating: number; ratingsCount: number }>(
      `/recipes/${recipeId}/ratings`,
      { method: "POST", data: { rating } }
    );
  },

  async tryRecipe(
    recipeId: string,
    data: { comment?: string; rating?: number; imageUrl?: string }
  ) {
    return request<any>(`/recipes/${recipeId}/tried`, {
      method: "POST",
      data,
    });
  },

  // Saved recipes & collections
  async getSavedRecipes() {
    return request<any[]>("/saved");
  },

  async getSavedIds() {
    return request<string[]>("/saved/ids");
  },

  async getSavedState(recipeId: string) {
    return request<SavedState>(`/saved/${recipeId}`);
  },

  async saveRecipe(recipeId: string) {
    return request<{ saved: boolean }>(`/saved/${recipeId}`, { method: "POST" });
  },

  async unsaveRecipe(recipeId: string) {
    return request<{ saved: boolean }>(`/saved/${recipeId}`, { method: "DELETE" });
  },

  async getCollections() {
    return request<RecipeCollection[]>("/collections");
  },

  async getCollection(id: string) {
    return request<RecipeCollection & { recipes: any[] }>(`/collections/${id}`);
  },

  async createCollection(name: string) {
    return request<RecipeCollection>("/collections", { method: "POST", data: { name } });
  },

  async renameCollection(id: string, name: string) {
    return request<RecipeCollection>(`/collections/${id}`, { method: "PATCH", data: { name } });
  },

  async deleteCollection(id: string) {
    return request<{ success: boolean }>(`/collections/${id}`, { method: "DELETE" });
  },

  async addToCollection(id: string, recipeId: string) {
    return request<{ success: boolean }>(`/collections/${id}/recipes/${recipeId}`, {
      method: "PUT",
    });
  },

  async removeFromCollection(id: string, recipeId: string) {
    return request<{ success: boolean }>(`/collections/${id}/recipes/${recipeId}`, {
      method: "DELETE",
    });
  },

  async getTriedPosts(recipeId: string) {
    return request<TriedPost[]>(`/recipes/${recipeId}/tried`);
  },

  async deleteTriedPost(recipeId: string, postId: string) {
    return request<{ success: boolean }>(`/recipes/${recipeId}/tried/${postId}`, {
      method: "DELETE",
    });
  },

  async updateProfile(
    userId: string,
    data: Partial<Pick<User, "name" | "profileImage" | "bio" | "location" | "website" | "instagram" | "dietaryPreferences">>
  ) {
    return request<User>(`/auth/users/${userId}`, {
      method: "PATCH",
      data,
    });
  },

  /** Public profile view of any user (no email — see `PublicUser`). */
  async getUserProfile(userId: string) {
    return request<PublicUser>(`/auth/users/${userId}`);
  },

};

import type { RecipeLanguageCode } from "@/lib/languages";
import { TTS_LOCALES } from "@/lib/languages";

export function speakText(
  text: string,
  language?: string | null
): SpeechSynthesisUtterance | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;

  const code = language as RecipeLanguageCode | undefined;
  if (code && TTS_LOCALES[code]) {
    utterance.lang = TTS_LOCALES[code];
  }

  const voices = window.speechSynthesis.getVoices();
  if (utterance.lang) {
    const langPrefix = utterance.lang.split("-")[0] ?? utterance.lang;
    const preferred = voices.find((v) => v.lang.startsWith(langPrefix));
    if (preferred) utterance.voice = preferred;
  }

  window.speechSynthesis.speak(utterance);
  return utterance;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}
