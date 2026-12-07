import { GoogleGenerativeAIFetchError } from "@google/generative-ai";

/** HTTP statuses worth retrying: rate limiting and transient server-side issues. */
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

/**
 * True for exactly the kind of error this session hit in practice: Gemini
 * returning 503 "This model is currently experiencing high demand... try
 * again later." Google's own message implies a short retry is likely to
 * succeed, so we act on that instead of failing the whole request on the
 * first transient blip.
 */
export function isRetryableAiError(err: unknown): boolean {
  return (
    err instanceof GoogleGenerativeAIFetchError &&
    err.status !== undefined &&
    RETRYABLE_STATUSES.has(err.status)
  );
}

export interface RetryOptions {
  /** Extra attempts after the first — so 2 means "try up to 3 times total". */
  retries?: number;
  /** Base delay before the first retry; doubles (plus jitter) each subsequent attempt. */
  baseDelayMs?: number;
}

/**
 * Retries `fn` with exponential backoff, but only for errors that look
 * transient (see `isRetryableAiError`). Anything else — bad input, a JSON
 * parse failure on the model's response, auth errors — fails immediately
 * rather than wasting time retrying something that will never succeed.
 *
 * Kept deliberately small (2 retries, short delays): this runs inside an API
 * request, including on serverless (Vercel), where there's a hard wall-clock
 * budget per invocation — a long backoff would just trade a fast, clear
 * failure for a slow one.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  { retries = 2, baseDelayMs = 400 }: RetryOptions = {},
): Promise<T> {
  let lastErr: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === retries || !isRetryableAiError(err)) throw err;

      const jitter = Math.random() * 200;
      const delayMs = baseDelayMs * 2 ** attempt + jitter;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  // Unreachable — the loop above always either returns or throws — but
  // keeps the return type honest without a non-null assertion.
  throw lastErr;
}
