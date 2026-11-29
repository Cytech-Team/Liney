export type RetryOptions = {
  /** Total attempts, including the first one. */
  attempts?: number;
  /** Delay before the second attempt; grows linearly per attempt. */
  baseDelayMs?: number;
  shouldRetry?: (error: unknown) => boolean;
  onRetry?: (error: unknown, attempt: number) => void;
  sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Run an idempotent async operation again only for failures the caller marked
 * as transient. Anything else propagates immediately so a real rejection is
 * never hidden behind retries.
 */
export async function retryTransient<T>(run: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const attempts = Math.max(1, Math.floor(options.attempts ?? 3));
  const baseDelayMs = Math.max(0, Math.floor(options.baseDelayMs ?? 300));
  const shouldRetry = options.shouldRetry ?? (() => false);
  const sleep = options.sleep ?? defaultSleep;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      if (attempt >= attempts || !shouldRetry(error)) throw error;
      options.onRetry?.(error, attempt);
      if (baseDelayMs > 0) await sleep(baseDelayMs * attempt);
    }
  }
  throw lastError;
}
