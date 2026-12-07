/**
 * Sized Cloudinary URLs (mirror of apps/web/src/lib/images.ts). Uploads are
 * stored up to 1600px; requesting the size each slot renders (~2x) saves a lot
 * of mobile data. f_auto/q_auto serve WebP where supported.
 *
 * Non-Cloudinary URLs (local file:// picks, external images) pass through.
 */
const PRESETS = {
  /** Recipe card cover. */
  card: "c_fill,g_auto,w_720,h_400",
  /** Featured recipe card (3:2, rendered ~340pt wide). */
  feature: "c_fill,g_auto,w_960,h_640",
  /** "Who tried it" photos. */
  gallery: "c_fill,g_auto,w_480,h_360",
  /** Portrait grid card (4:5, Saved cookbook). */
  portrait: "c_fill,g_auto,w_480,h_600",
  /** Small round avatars (comments). */
  avatar: "c_fill,g_face,w_96,h_96",
  /** Profile avatars. */
  avatarLarge: "c_fill,g_face,w_256,h_256",
  /** Recipe screen header image. */
  hero: "c_limit,w_1200",
} as const;

export type ImagePreset = keyof typeof PRESETS;

const UPLOAD_MARKER = "/image/upload/";

export function sizedImage(url: string, preset: ImagePreset): string;
export function sizedImage(url: string | null | undefined, preset: ImagePreset): string | null;
export function sizedImage(url: string | null | undefined, preset: ImagePreset): string | null {
  if (!url) return null;
  if (!url.includes("res.cloudinary.com") || !url.includes(UPLOAD_MARKER)) return url;
  return url.replace(UPLOAD_MARKER, `${UPLOAD_MARKER}${PRESETS[preset]},f_auto,q_auto/`);
}
