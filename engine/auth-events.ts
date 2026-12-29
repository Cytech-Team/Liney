import { resolveAccessToken, setAuthToken } from "./auth-token";
import { LineJsAdapter, type LineClient } from "./linejs/adapter";

export type AuthEventHooks = {
  /** False once this client has been logged out or replaced by a new login. */
  active: () => boolean;
  onToken: (token: string) => void;
  onSessionEnded: (reason: string) => void;
};

/**
 * LINEJS emits the rotated access token from `x-line-next-access` but never
 * assigns it back to `client.base.authToken`. Without this listener every
 * request after the first rotation keeps using an invalidated token, and the
 * credential persisted at that moment is already dead.
 *
 * LINEJS also emits `end` when LINE rejects the device or the session is
 * revoked. That event used to be dropped, leaving the UI on cached data with
 * no way to recover.
 */
export function attachAuthEvents(client: LineClient, hooks: AuthEventHooks): void {
  // LINEJS's token refresh assigns client.authToken before emitting, so compare
  // with the last token seen here, not with the client's current one.
  let last = LineJsAdapter.authToken(client);
  LineJsAdapter.on(client, "update:authtoken", (token: unknown) => {
    if (!hooks.active()) return;
    const next = resolveAccessToken(last, token);
    // LINE can repeat the same token on many responses. Writing the keyring on
    // every response is a synchronous native call, so only persist real changes.
    if (!next || next === last) return;
    last = next;
    setAuthToken(client, next);
    hooks.onToken(next);
  });
  LineJsAdapter.on(client, "end", () => {
    if (!hooks.active()) return;
    hooks.onSessionEnded("NOT_AUTHORIZED_DEVICE");
  });
}
