/**
 * Delay before the next silent session restore after LINE could not be
 * reached. Early attempts are quick so a short Wi-Fi drop recovers before the
 * user has to do anything; later attempts back off to one minute and keep
 * going while the login screen is open, so the app signs itself back in when
 * the network returns. The final delay repeats forever.
 */
export const AUTH_RESTORE_RETRY_DELAYS_MS = [2_000, 5_000, 10_000, 20_000, 30_000, 60_000] as const;

export function authRestoreRetryDelay(attempt: number): number {
  const index = Math.min(
    Math.max(0, Math.floor(attempt) - 1),
    AUTH_RESTORE_RETRY_DELAYS_MS.length - 1,
  );
  return AUTH_RESTORE_RETRY_DELAYS_MS[index];
}
