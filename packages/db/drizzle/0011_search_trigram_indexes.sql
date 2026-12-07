-- Trigram matching for recipe search (ILIKE '%term%'). Added by hand: drizzle-kit doesn't emit extensions.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE INDEX "ingredients_name_trgm_idx" ON "ingredients" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "recipes_title_trgm_idx" ON "recipes" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "recipes_description_trgm_idx" ON "recipes" USING gin ("description" gin_trgm_ops);
