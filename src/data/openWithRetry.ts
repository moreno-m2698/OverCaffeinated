import { classifyStorageError } from '@/data/errors';

/**
 * Waits between attempts, in ms. Found in the 003c browser test: on a full page load, the old
 * page's storage worker sometimes hasn't released its file handles when the new page opens the
 * database, so the first open fails as `storage-unavailable` even in a single tab. A short
 * retry covers that race. A real second tab still fails after the last attempt, about 2.25 s
 * later, and shows the storage error screen (003a A2).
 */
export const OPEN_RETRY_DELAYS_MS: readonly number[] = [150, 300, 600, 1200];

/**
 * Calls `open`, retrying only `storage-unavailable` failures after each delay. Stops early,
 * rethrowing the last error, if `shouldContinue` returns false (for example, the provider
 * unmounted or a newer attempt started).
 */
export async function openWithRetry<T>(
  open: () => Promise<T>,
  shouldContinue: () => boolean = () => true,
  delays: readonly number[] = OPEN_RETRY_DELAYS_MS,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await open();
    } catch (error) {
      const retryable = classifyStorageError(error) === 'storage-unavailable';
      if (!retryable || attempt >= delays.length || !shouldContinue()) {
        throw error;
      }
      await wait(delays[attempt]);
    }
  }
}
