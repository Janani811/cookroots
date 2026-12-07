/**
 * Shapes the API returns (see apps/api/src/recipes/recipes.service.ts and
 * apps/api/src/auth). Fields the server may omit are optional.
 */

export type Difficulty = "easy" | "medium" | "hard";
export type Visibility = "public" | "private";
export type HealthBadge = "healthy" | "high_protein" | "low_calorie" | "vegan" | "vegetarian";

export type Ingredient = { id?: string; name: string; quantity: string };
export type Step = { id?: string; stepNumber: number; instructionText: string };

export type Nutrition = {
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
};

/** A recipe as returned by list endpoints (GET /recipes, /saved, collections). */
export type RecipeSummary = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  difficulty: Difficulty | null;
  cookingTimeMinutes: number | null;
  tags: string[];
  visibility?: Visibility;
  status?: string;
  language?: string | null;
  createdBy?: string;
  createdAt?: string;
  ingredients?: Ingredient[];
  steps?: Step[];
  likesCount?: number;
  commentsCount?: number;
  averageRating?: number | null;
  ratingsCount?: number;
  nutrition?: Nutrition | null;
  badges?: HealthBadge[];
  /** Public author details (list endpoints include these since the cards show the cook). */
  author?: Author | null;
};

export type Author = { id: string; name: string | null; profileImage: string | null };

/** GET /recipes/tags: exact tag usage across all published public recipes. */
export type TagStat = {
  tag: string;
  count: number;
  /** Newest photographed recipe with this tag, if any. */
  cover: { id: string; title: string; imageUrl: string } | null;
};

/** GET /recipes/:id */
export type RecipeDetail = RecipeSummary & {
  createdBy: string;
  ingredients: Ingredient[];
  steps: Step[];
  author: Author | null;
  triedCount?: number;
  viewerRating?: number | null;
  likedByViewer?: boolean;
};

export type User = {
  id: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  profileImage?: string | null;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  instagram?: string | null;
  dietaryPreferences?: string[] | null;
};

/** GET /auth/users/:id (never includes email). */
export type PublicUser = Omit<User, "email" | "emailVerified">;

export type MatchResult = {
  recipeId: string;
  title: string;
  matchType: "exact" | "partial";
  matchedIngredients: string[];
  missingIngredients: string[];
};

/** What /ai/structure and /ai/improve return. */
export type StructuredRecipe = {
  title: string;
  description?: string | null;
  difficulty?: Difficulty | null;
  tags: string[];
  ingredients: Ingredient[];
  steps: Step[];
  cookingTimeMinutes?: number | null;
};
