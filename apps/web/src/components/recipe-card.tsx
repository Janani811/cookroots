"use client";

import type { ReactNode } from "react";
import { sizedImage } from "@/lib/images";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SaveRecipeButton } from "@/components/save-recipe-button";
import { healthBadgeLabel } from "@/lib/health-badges";
import { useTranslation } from "@/lib/i18n/i18n-provider";

export type RecipeCardData = {
  id: string;
  title: string;
  description?: string | null;
  difficulty?: string | null;
  cookingTimeMinutes?: number | null;
  ingredients?: unknown[];
  steps?: unknown[];
  likesCount?: number;
  averageRating?: number | null;
  ratingsCount?: number;
  tags?: string[];
  badges?: string[];
  imageUrl?: string | null;
  visibility?: string | null;
};

const PLACEHOLDER_EMOJIS = ["🍲", "🥘", "🍛", "🥗", "🍜", "🍳", "🫕", "🥙"];

/** Stable pick per recipe so a card's placeholder doesn't change between renders. */
function placeholderEmoji(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return PLACEHOLDER_EMOJIS[Math.abs(hash) % PLACEHOLDER_EMOJIS.length];
}

export function RecipeCard({
  recipe,
  footer,
  topAction,
}: {
  recipe: RecipeCardData;
  /** Optional footer actions (e.g. View/Edit links). When omitted, the whole card links to the recipe. */
  footer?: ReactNode;
  /**
   * Button shown over the cover's top-right corner. Defaults to a bookmark
   * (save) toggle; pass `null` to hide it.
   */
  topAction?: ReactNode | null;
}) {
  const { t } = useTranslation();
  const action =
    topAction === undefined ? <SaveRecipeButton recipeId={recipe.id} variant="icon" /> : topAction;

  const content = (
    <>
      <div className="relative aspect-video w-full overflow-hidden">
        {recipe.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={sizedImage(recipe.imageUrl, "card")}
            alt={recipe.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover/card:scale-105"
          />
        ) : (
          <div
            aria-hidden
            className="flex size-full items-center justify-center bg-gradient-to-br from-primary/20 via-primary/10 to-accent/30"
          >
            <span className="text-5xl opacity-80 transition-transform duration-300 group-hover/card:scale-110">
              {placeholderEmoji(recipe.id)}
            </span>
          </div>
        )}
      </div>
      <CardHeader>
        <CardTitle className="line-clamp-2 transition-colors group-hover/card:text-primary">
          {recipe.title}
        </CardTitle>
        <CardDescription className="line-clamp-2">
          {recipe.description || t("common.noDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 space-y-3">
        <div className="flex flex-wrap gap-2">
          {recipe.difficulty && (
            <Badge
              variant={
                recipe.difficulty === "hard"
                  ? "destructive"
                  : recipe.difficulty === "medium"
                    ? "secondary"
                    : "outline"
              }
            >
              {recipe.difficulty}
            </Badge>
          )}
          {recipe.badges?.map((badge) => (
            <Badge key={badge} variant="secondary">
              {healthBadgeLabel(badge)}
            </Badge>
          ))}
          {recipe.visibility === "private" && (
            <Badge variant="outline">🔒 {t("common.private")}</Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {recipe.cookingTimeMinutes ? (
            <span>⏱️ {t("common.minsCount", { count: recipe.cookingTimeMinutes })}</span>
          ) : null}
          {recipe.ingredients && recipe.ingredients.length > 0 ? (
            <span>🥘 {t("common.ingredientsCount", { count: recipe.ingredients.length })}</span>
          ) : null}
          {recipe.steps && recipe.steps.length > 0 ? (
            <span>📋 {t("common.stepsCount", { count: recipe.steps.length })}</span>
          ) : null}
          {recipe.likesCount ? (
            <span>❤️ {t("common.likesCount", { count: recipe.likesCount })}</span>
          ) : null}
          {recipe.ratingsCount && recipe.averageRating ? (
            <span title={t("recipeDetail.ratingsCount", { count: recipe.ratingsCount })}>
              ⭐ {recipe.averageRating.toFixed(1)} ({recipe.ratingsCount})
            </span>
          ) : null}
        </div>

        {recipe.tags && recipe.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {recipe.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="text-xs bg-muted px-2 py-1 rounded">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </>
  );

  // The action sits outside the <Link> so clicking it never navigates.
  // Lifted above neighbouring cards while its save menu is open.
  const overlay = action ? (
    <div className="absolute right-3 top-3 z-10 has-[[aria-expanded=true]]:z-40">{action}</div>
  ) : null;

  if (footer) {
    return (
      <div className="relative h-full">
        <Card className="h-full overflow-hidden pt-0 transition-shadow hover:shadow-lg">
          {content}
          <CardFooter className="gap-2">{footer}</CardFooter>
        </Card>
        {overlay}
      </div>
    );
  }

  return (
    <div className="relative h-full">
      <Link href={`/recipes/${recipe.id}`} className="block h-full">
        <Card className="h-full cursor-pointer overflow-hidden pt-0 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl">
          {content}
        </Card>
      </Link>
      {overlay}
    </div>
  );
}
