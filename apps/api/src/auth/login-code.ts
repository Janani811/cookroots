import { createHmac, randomInt, timingSafeEqual } from 'crypto';

/** Lifetime of an emailed sign-in code. */
export const LOGIN_CODE_TTL_MS = 10 * 60 * 1000;
/** Wrong guesses allowed per code before it is burned. */
export const LOGIN_CODE_MAX_ATTEMPTS = 5;
/** Minimum gap between two codes for the same email (stops email spam). */
export const LOGIN_CODE_RESEND_MS = 30 * 1000;

/** Uniformly random 6-digit code, zero-padded ("042913"). */
export function generateLoginCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * Keyed hash of a code. Keyed (HMAC with a server secret) rather than a plain
 * hash, because a leaked table of hashes of 6-digit codes would otherwise be
 * reversible in a million tries. Bound to the email so a hash can't be replayed
 * for another address.
 */
export function hashLoginCode(
  code: string,
  email: string,
  secret: string,
): string {
  return createHmac('sha256', secret).update(`${email}\n${code}`).digest('hex');
}

/** Constant-time comparison of a submitted code against the stored hash. */
export function loginCodeMatches(
  code: string,
  email: string,
  storedHash: string,
  secret: string,
): boolean {
  const candidate = Buffer.from(hashLoginCode(code, email, secret), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return (
    candidate.length === stored.length && timingSafeEqual(candidate, stored)
  );
}

/** Canonical form for email lookups: emails are compared case-insensitively. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
