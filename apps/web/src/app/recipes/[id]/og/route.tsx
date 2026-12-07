import { ImageResponse } from "next/og";
import { getRecipePreview } from "@/lib/server-api";

/** Noto families for the Indic scripts CookRoots supports, keyed by Unicode block. */
const SCRIPT_FONTS: Array<[RegExp, string]> = [
  [/[஀-௿]/, "Noto Sans Tamil"],
  [/[ऀ-ॿ]/, "Noto Sans Devanagari"],
  [/[ఀ-౿]/, "Noto Sans Telugu"],
  [/[ಀ-೿]/, "Noto Sans Kannada"],
  [/[ഀ-ൿ]/, "Noto Sans Malayalam"],
];

/**
 * The built-in OG font only covers Latin, so Tamil/Hindi/etc. titles would
 * render as boxes. Fetch just the glyphs we need from Google Fonts.
 */
async function loadScriptFont(text: string) {
  const family = SCRIPT_FONTS.find(([re]) => re.test(text))?.[1];
  if (!family) return [];
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@700&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(cssUrl, { signal: AbortSignal.timeout(4000) })).text();
    const fontUrl = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!fontUrl) return [];
    const data = await (await fetch(fontUrl, { signal: AbortSignal.timeout(4000) })).arrayBuffer();
    return [{ name: family, data, weight: 700 as const, style: "normal" as const }];
  } catch {
    return []; // Fall back to the default font rather than failing the image.
  }
}

/** 1200×630 title card used as the share image for recipes without a photo. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const recipe = await getRecipePreview(id);
  const title = recipe?.title ?? "A recipe on CookRoots";
  const fonts = await loadScriptFont(title);
  const details = [
    recipe?.cookingTimeMinutes ? `⏱ ${recipe.cookingTimeMinutes} min` : null,
    recipe?.difficulty ? recipe.difficulty.charAt(0).toUpperCase() + recipe.difficulty.slice(1) : null,
    recipe?.author?.name ? `by ${recipe.author.name}` : null,
  ].filter(Boolean) as string[];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #FFF7ED 0%, #FED7AA 100%)",
          color: "#431407",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 34, fontWeight: 700 }}>
          <span style={{ fontSize: 52, marginRight: 18 }}>🍲</span>
          CookRoots
        </div>
        <div
          style={{
            display: "flex",
            fontSize: title.length > 40 ? 64 : 80,
            fontWeight: 800,
            lineHeight: 1.1,
            maxWidth: 1040,
          }}
        >
          <span style={fonts[0] ? { fontFamily: fonts[0].name } : undefined}>
            {title.length > 90 ? `${title.slice(0, 87)}…` : title}
          </span>
        </div>
        <div style={{ display: "flex", gap: 36, fontSize: 32, color: "#9A3412" }}>
          {details.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: fonts.length ? fonts : undefined,
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    }
  );
}
