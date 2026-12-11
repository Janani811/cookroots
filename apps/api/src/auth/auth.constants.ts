import type { Request } from 'express';

export const AUTH_COOKIE_NAME = 'cookroots_token';
export const AUTH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7d, matches JWT expiry

/**
 * The web app relies on the httpOnly auth cookie; the mobile app (no
 * cookie jar) sends a Bearer token instead. Guards accept either.
 */

/**
 * The mobile app sends `X-Client-Platform: mobile`. Sign-in responses then
 * carry the token in the body (for the Bearer header) and set no cookie; every
 * other client (the web app) gets only the httpOnly cookie, so page scripts
 * never see the token.
 */
export const CLIENT_PLATFORM_HEADER = 'x-client-platform';

export function isMobileClient(request: Request): boolean {
  return request.headers[CLIENT_PLATFORM_HEADER] === 'mobile';
}

/** Express request after one of the auth guards has run. */
export type AuthenticatedRequest = Request & {
  userId?: string;
  /** Set by JwtAuthGuard from the same query as the session check. */
  emailVerified?: boolean;
};

export function extractToken(request: Request): string | null {
  const authHeader = request.headers.authorization;
  if (authHeader) {
    const [scheme, token] = authHeader.split(' ');
    if (scheme === 'Bearer' && token) return token;
  }

  // cookie-parser types `cookies` as `any`; narrow it explicitly.
  const { cookies } = request as unknown as {
    cookies?: Record<string, string | undefined>;
  };
  return cookies?.[AUTH_COOKIE_NAME] ?? null;
}
