import { Logger } from '@nestjs/common';
import { waitUntil } from '@vercel/functions';

const logger = new Logger('Background');

/**
 * Finish `work` after the response is sent. On Vercel the function would
 * otherwise be frozen once the response goes out, silently dropping the work
 * (push notifications, alert emails); waitUntil keeps it alive until done.
 * Elsewhere (local, tests) the promise simply runs on. Never throws.
 */
export function runInBackground(work: Promise<unknown>, label: string): void {
  const safe = work.catch((err) =>
    logger.error(
      `${label} failed: ${err instanceof Error ? err.message : String(err)}`,
    ),
  );
  waitUntil(safe);
}
