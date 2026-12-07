CREATE INDEX "ingredients_recipe_id_idx" ON "ingredients" USING btree ("recipe_id");--> statement-breakpoint
CREATE INDEX "media_recipe_id_type_idx" ON "media" USING btree ("recipe_id","type");--> statement-breakpoint
CREATE INDEX "recipes_feed_idx" ON "recipes" USING btree ("visibility","status","created_at");--> statement-breakpoint
CREATE INDEX "recipes_created_by_idx" ON "recipes" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "steps_recipe_id_step_idx" ON "steps" USING btree ("recipe_id","step_number");--> statement-breakpoint
CREATE INDEX "recipe_comments_recipe_created_idx" ON "recipe_comments" USING btree ("recipe_id","created_at");--> statement-breakpoint
CREATE INDEX "recipe_comments_parent_idx" ON "recipe_comments" USING btree ("parent_comment_id");--> statement-breakpoint
CREATE INDEX "tried_posts_recipe_created_idx" ON "tried_posts" USING btree ("recipe_id","created_at");--> statement-breakpoint
CREATE INDEX "grocery_items_list_id_idx" ON "grocery_items" USING btree ("list_id");--> statement-breakpoint
CREATE INDEX "grocery_lists_user_id_idx" ON "grocery_lists" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "recipe_badges_recipe_id_idx" ON "recipe_badges" USING btree ("recipe_id");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_user_unread_idx" ON "notifications" USING btree ("user_id","is_read");