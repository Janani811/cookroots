/**
 * Anti-spam rules for posting comments, checked per author against their own
 * recent comments (kept in the database, so they hold across serverless
 * instances, unlike the in-memory per-IP limiter).
 */
export const COMMENT_LIMITS = {
  perMinute: 5,
  perHour: 60,
  /** Same text on the same recipe within this window counts as a duplicate. */
  duplicateWindowMinutes: 10,
  maxLinks: 2,
} as const;

export type RecentCommentActivity = {
  lastMinute: number;
  lastHour: number;
  duplicate: boolean;
};

export type CommentLimitResult =
  | { ok: true }
  | { ok: false; status: 400 | 409 | 429; message: string };

const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;

export function countLinks(content: string) {
  return content.match(LINK)?.length ?? 0;
}

export function checkCommentLimits(
  content: string,
  recent: RecentCommentActivity,
): CommentLimitResult {
  if (countLinks(content) > COMMENT_LIMITS.maxLinks) {
    return {
      ok: false,
      status: 400,
      message: `Comments can include at most ${COMMENT_LIMITS.maxLinks} links.`,
    };
  }
  if (recent.duplicate) {
    return {
      ok: false,
      status: 409,
      message: 'You already posted this comment.',
    };
  }
  if (
    recent.lastMinute >= COMMENT_LIMITS.perMinute ||
    recent.lastHour >= COMMENT_LIMITS.perHour
  ) {
    return {
      ok: false,
      status: 429,
      message: "You're commenting very fast. Please wait a moment and try again.",
    };
  }
  return { ok: true };
}
