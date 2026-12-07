import type { Metadata } from "next";
import { getRecipePreview, siteUrl, socialImageUrl } from "@/lib/server-api";
import { RecipeDetail } from "./recipe-detail";

type Props = { params: Promise<{ id: string }> };

const FALLBACK_DESCRIPTION = "A home recipe shared on CookRoots.";

/** Server-rendered tags so WhatsApp, iMessage, X, Slack, etc. show a rich preview. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const recipe = await getRecipePreview(id);
  if (!recipe) {
    return { title: "Recipe — CookRoots" };
  }

  const meta = [
    recipe.cookingTimeMinutes ? `${recipe.cookingTimeMinutes} min` : null,
    recipe.difficulty,
    recipe.author?.name ? `by ${recipe.author.name}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const base = recipe.description?.trim() || FALLBACK_DESCRIPTION;
  const description = (meta ? `${meta} — ${base}` : base).slice(0, 200);

  const url = `${siteUrl()}/recipes/${id}`;
  // Recipes with a photo use it (as a light JPEG); others get a generated title card.
  const image = recipe.imageUrl
    ? socialImageUrl(recipe.imageUrl)
    : `${siteUrl()}/recipes/${id}/og`;

  return {
    title: `${recipe.title} — CookRoots`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: "CookRoots",
      url,
      title: recipe.title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: recipe.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: recipe.title,
      description,
      images: [image],
    },
  };
}

export default function RecipePage() {
  return <RecipeDetail />;
}
