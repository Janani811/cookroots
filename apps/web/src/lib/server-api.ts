import "server-only";

/**
 * Server-side API access (metadata, OG images). The browser client uses a
 * relative `/api` that Vercel rewrites, but server code needs an absolute URL.
 */
const SERVER_API_URL = (() => {
  if (process.env.API_URL) return process.env.API_URL;
  const publicUrl = process.env.NEXT_PUBLIC_API_URL;
  if (publicUrl?.startsWith("http")) return publicUrl;
  return "https://cookroots-api.vercel.app/api";
})().replace(/\/+$/, "");

export type RecipePreview = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  cookingTimeMinutes: number | null;
  difficulty: string | null;
  author: { name: string | null } | null;
};

export type UserProfilePreview = {
  id: string;
  name: string;
  bio: string | null;
  location: string | null;
  profileImage: string | null;
};

/**
 * Public user profile for link previews. Cached for 5 minutes.
 */
export async function getUserProfilePreview(id: string): Promise<UserProfilePreview | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const res = await fetch(`${SERVER_API_URL}/auth/users/${id}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return (await res.json()) as UserProfilePreview;
  } catch {
    return null;
  }
}

/**
 * Public recipe data for link previews. Fetched anonymously, so private
 * recipes return null and get a generic preview. Cached for 5 minutes.
 */
export async function getRecipePreview(id: string): Promise<RecipePreview | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const res = await fetch(`${SERVER_API_URL}/recipes/${id}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const recipe = (await res.json()) as RecipePreview & { visibility?: string };
    return recipe.visibility === "private" ? null : recipe;
  } catch {
    return null;
  }
}

/**
 * Social apps (WhatsApp especially) want a ~1200×630 JPEG well under 300 KB.
 * Cloudinary can produce that on the fly from the stored upload.
 */
export function socialImageUrl(url: string): string {
  const marker = "/image/upload/";
  if (!url.includes("res.cloudinary.com") || !url.includes(marker)) return url;
  return url.replace(marker, `${marker}c_fill,g_auto,w_1200,h_630,f_jpg,q_auto:good/`);
}

/** Absolute origin of the web app, for canonical/og:url. */
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}
