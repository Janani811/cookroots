import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export const recipeDifficultyEnum = pgEnum("recipe_difficulty", [
  "easy",
  "medium",
  "hard",
]);

export const recipeStatusEnum = pgEnum("recipe_status", ["draft", "published"]);

export const recipeVisibilityEnum = pgEnum("recipe_visibility", [
  "private",
  "public",
]);

export const recipes = pgTable("recipes", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  rawInput: text("raw_input"),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  cookingTimeMinutes: integer("cooking_time_minutes"),
  difficulty: recipeDifficultyEnum("difficulty"),
  status: recipeStatusEnum("status").notNull().default("draft"),
  visibility: recipeVisibilityEnum("visibility").notNull().default("public"),
  tags: text("tags").array().notNull().default([]),
  language: text("language"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [
  // Browse feed: public + published, newest first (and paging).
  index("recipes_feed_idx").on(table.visibility, table.status, table.createdAt),
  // A user's own recipes (dashboard, profile).
  index("recipes_created_by_idx").on(table.createdBy),
  // Trigram indexes for search (ILIKE '%term%'); need the pg_trgm extension.
  index("recipes_title_trgm_idx").using("gin", table.title.op("gin_trgm_ops")),
  index("recipes_description_trgm_idx").using("gin", table.description.op("gin_trgm_ops")),
]);

export const ingredients = pgTable("ingredients", {
  id: uuid("id").defaultRandom().primaryKey(),
  recipeId: uuid("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  quantity: text("quantity").notNull(),
  normalizedName: text("normalized_name"),
}, (table) => [
  index("ingredients_recipe_id_idx").on(table.recipeId),
  // Search by ingredient ("paneer" finds recipes that only list it here).
  index("ingredients_name_trgm_idx").using("gin", table.name.op("gin_trgm_ops")),
]);

export const steps = pgTable("steps", {
  id: uuid("id").defaultRandom().primaryKey(),
  recipeId: uuid("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  stepNumber: integer("step_number").notNull(),
  instructionText: text("instruction_text").notNull(),
  audioUrl: text("audio_url"),
}, (table) => [index("steps_recipe_id_step_idx").on(table.recipeId, table.stepNumber)]);

export const mediaTypeEnum = pgEnum("media_type", ["audio", "image", "video"]);

export const media = pgTable("media", {
  id: uuid("id").defaultRandom().primaryKey(),
  recipeId: uuid("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  type: mediaTypeEnum("type").notNull(),
  url: text("url").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [index("media_recipe_id_type_idx").on(table.recipeId, table.type)]);
