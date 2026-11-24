import type { NextFunction, Request, Response } from 'express';

interface RateLimitOptions {
  /** Length of each fixed window, in milliseconds. */
  windowMs: number;
  /** Max requests a single client (by IP) may make within one window. */
  max: number;
  /** Message returned in the 429 body once the limit is exceeded. */
  message?: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Minimal in-memory, per-IP fixed-window rate limiter. Deliberately
 * dependency-free (no express-rate-limit/Redis) so it needs no new infra
 * to add a real backstop against a single client hammering an endpoint.
 *
 * Caveat: state lives in this process's memory. It resets on cold start
 * and isn't shared across concurrent serverless instances (this API
 * deploys to Vercel — see apps/api/vercel.json), so under multi-instance
 * production traffic each warm instance enforces its own window rather
 * than one global one. That's still a meaningful backstop against a
 * single abusive client hitting a single warm instance; for a hard
 * multi-instance guarantee, swap this for a shared store (Redis) later.
 */
export function createRateLimiter({
  windowMs,
  max,
  message,
}: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();

  // Periodically drop expired buckets so this map doesn't grow forever.
  // unref() so this timer never keeps the process alive on its own.
  setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, windowMs).unref();

  return function rateLimit(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const key = req.ip ?? 'unknown';
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, max - bucket.count)),
    );

    if (bucket.count > max) {
      res.setHeader(
        'Retry-After',
        String(Math.ceil((bucket.resetAt - now) / 1000)),
      );
      res.status(429).json({
        statusCode: 429,
        message: message ?? 'Too many requests, please try again later.',
      });
      return;
    }

    next();
  };
}
