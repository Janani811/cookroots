CREATE TABLE "recipe_summaries" (
	"recipe_id" uuid PRIMARY KEY NOT NULL,
	"overview" text NOT NULL,
	"key_ingredients" jsonb NOT NULL,
	"quick_tips" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recipe_summaries" ADD CONSTRAINT "recipe_summaries_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;