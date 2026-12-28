type UnreadSnapshot = { unread?: number; lastMessageTime?: number };

/**
 * Merge a refreshed chat row with the one on screen. A snapshot at least as new
 * as the local row is authoritative, so the count can also go down (for example
 * after reading on the phone). An older snapshot must not erase live messages.
 */
export function reconcileUnread(remote: UnreadSnapshot, prior: UnreadSnapshot | undefined, readThrough = 0): number | undefined {
  const remoteTime = remote.lastMessageTime ?? 0;
  if (remoteTime <= readThrough) return undefined;
  const source = prior && remoteTime < (prior.lastMessageTime ?? 0) ? prior : remote;
  return source.unread || undefined;
}

/** Chats that stopped being unread; their desktop notifications can be withdrawn. */
export function readChatIds(previous: readonly string[], current: readonly string[]): string[] {
  const unread = new Set(current);
  return previous.filter((id) => !unread.has(id));
}
