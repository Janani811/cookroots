import type { Difficulty, HealthBadge } from "@/lib/types";

/** 45 → "45 min", 90 → "1 h 30", 120 → "2 h". */
export function formatMinutes(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Challenging",
};

export function difficultyLabel(d: Difficulty | string | null | undefined): string | null {
  if (!d) return null;
  return DIFFICULTY_LABEL[d as Difficulty] ?? capitalize(d);
}

export const HEALTH_BADGE_LABEL: Record<HealthBadge, string> = {
  healthy: "Wholesome",
  high_protein: "High protein",
  low_calorie: "Light",
  vegan: "Vegan",
  vegetarian: "Vegetarian",
};

export function capitalize(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/**
 * Display form of a tag. Tags are stored lowercase ("south indian"); shown in
 * title case ("South Indian"). Scripts without case (Tamil…) are unchanged.
 */
export function tagLabel(tag: string) {
  return tag
    .split(" ")
    .map((word) => capitalize(word))
    .join(" ");
}

/** "just now", "5m", "3h", "2d", then "26 Aug" (adds the year if not this year). */
export function formatRelative(iso: string): string {
  const date = new Date(iso);
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

/** Compact counts: 1234 → "1.2k". */
export function formatCount(n: number | null | undefined): string {
  const v = n ?? 0;
  if (v < 1000) return String(v);
  if (v < 10_000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${Math.round(v / 1000)}k`;
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return "Late-night cooking";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function firstName(name: string | null | undefined): string | null {
  const first = name?.trim().split(/\s+/)[0];
  return first || null;
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** mm:ss (or h:mm:ss) for timers and recordings. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Stable small hash, e.g. to pick a placeholder tone for a recipe without a photo. */
export function hashString(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash);
}
