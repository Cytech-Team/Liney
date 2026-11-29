const DEFINITIVE_AUTH_CODES = new Set([
  "NOT_AUTHORIZED_DEVICE",
  "AUTHENTICATION_FAILED",
  "INVALID_TOKEN",
]);

const CODE_IN_MESSAGE = /"code"\s*:\s*"([A-Za-z0-9_]+)"/;
const RETRYABLE_HTTP_STATUS = /\bstatus=(404|408|425|429|5\d\d)\b/;
const RETRYABLE_NETWORK = /ECONNRESET|ECONNREFUSED|ECONNABORTED|ETIMEDOUT|EPIPE|ENETUNREACH|EHOSTUNREACH|ENOTFOUND|EAI_AGAIN|socket hang up|fetch failed|network (?:error|unreachable)/i;

type ErrorLike = {
  code?: unknown;
  message?: unknown;
  data?: { code?: unknown; e?: { code?: unknown } };
};

export function authErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const value = error as ErrorLike;
  const direct = String(value.data?.code ?? value.data?.e?.code ?? value.code ?? "").trim();
  if (direct) return direct;
  // LINEJS wraps most Talk failures in an InternalError whose data payload may
  // be empty while the message still carries the LINE code
  // (e.g. `Request internal failed, getMessageReadRange(/S4) -> {"code":...}`).
  // Without this fallback a revoked token looks like a generic engine error.
  const message = typeof value.message === "string"
    ? value.message
    : error instanceof Error
      ? error.message
      : "";
  return CODE_IN_MESSAGE.exec(message)?.[1] ?? "";
}

/**
 * LINEJS embeds a header list and a hex body in some request errors. They can
 * carry rotated access tokens or server-side payload bytes, so neither logs nor
 * the UI may keep them. The status line stays for diagnosis.
 */
export function redactLineErrorPayloads(message: string): string {
  return message
    .replace(/body=<[\s\S]*?>/gi, "body=<redacted>")
    .replace(/headers=\[[\s\S]*?(?=\s+body=|\s*$)/gi, "headers=[redacted]");
}

/**
 * Diagnostics-safe summary of a QR/login failure. LINEJS can include response
 * headers and bodies in the message; keep the status and the shape, drop the
 * payload and any long opaque token.
 */
export function authErrorSummary(error: unknown): { code: string; status: string; message: string } {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const status = /status=(\d{3})\b/.exec(message)?.[1] ?? "";
  const safe = redactLineErrorPayloads(message)
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, "[redacted]")
    .slice(0, 300);
  return { code: authErrorCode(error) || "unknown", status, message: safe };
}

/**
 * Only a code that LINE itself returns may invalidate the stored credential.
 * Network errors and unknown failures must keep it so a temporary outage does
 * not force the user through a new QR login.
 */
export function isDefinitiveAuthFailure(error: unknown): boolean {
  return DEFINITIVE_AUTH_CODES.has(authErrorCode(error));
}

/**
 * A read failed for a reason that is safe to retry: LINE returned a transient
 * HTTP status or the request never reached the server. Never retries a
 * definitive rejection, because that would just repeat a failed request.
 */
export function isTransientAuthFailure(error: unknown): boolean {
  if (isDefinitiveAuthFailure(error)) return false;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return RETRYABLE_HTTP_STATUS.test(message) || RETRYABLE_NETWORK.test(message);
}
