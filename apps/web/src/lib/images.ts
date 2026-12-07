/**
 * Sized Cloudinary URLs. Uploads are stored up to 1600px; asking Cloudinary
 * for the size each slot actually renders (2x for sharp screens) cuts image
 * bytes several-fold. f_auto/q_auto serve WebP/AVIF where supported.
 *
 * Non-Cloudinary URLs (local previews, external images) pass through as-is.
 */
const PRESETS = {
  /** Recipe card cover, 16:9. */
  card: "c_fill,g_auto,w_640,h_360",
  /** "Who tried it" photos, 4:3. */
  gallery: "c_fill,g_auto,w_600,h_450",
  /** Small round avatars (comments, header). */
  avatar: "c_fill,g_face,w_96,h_96",
  /** Profile page avatars. */
  avatarLarge: "c_fill,g_face,w_256,h_256",
  /** Recipe page header image. */
  hero: "c_limit,w_1400",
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
