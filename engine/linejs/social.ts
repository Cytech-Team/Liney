import type { Client } from "@evex/linejs";

export function requireTalkGroupMid(value: unknown): string {
  if (typeof value !== "string" || !/^c[a-f0-9]{32}$/i.test(value)) {
    throw new TypeError("A LINE group MID is required");
  }
  return value;
}
/**
 * Legacy LINE rooms ("r…") are shown as groups in Liney and can be left with
 * the same Talk API, so leaving accepts both chat types.
 */
export function requireTalkChatMid(value: unknown): string {
  if (typeof value !== "string" || !/^[cr][a-f0-9]{32}$/i.test(value)) {
    throw new TypeError("A LINE group or room MID is required");
  }
  return value;
}
export function requireSquareChatMid(value: unknown): string {
  if (typeof value !== "string" || !/^m[a-f0-9]{32}$/i.test(value)) {
    throw new TypeError("A LINE OpenChat room MID is required");
  }
  return value;
}
export function requireFriendMid(value: unknown): string {
  if (typeof value !== "string" || !/^u[a-f0-9]{32}$/i.test(value)) {
    throw new TypeError("A LINE friend MID is required");
  }
  return value;
}
function displayName(value: unknown) {
  if (typeof value !== "string" || !value.trim() || value.length > 100) {
    throw new TypeError("Name must contain 1–100 characters");
  }
  return value.trim();
}
export async function renameGroup(client: Client, roomId: string, name: string) {
  const group = await client.getChat(requireTalkGroupMid(roomId));
  await group.updateName(displayName(name));
  return { id: roomId, name: name.trim() };
}
export async function inviteGroupFriends(client: Client, roomId: string, memberMids: unknown) {
  if (!Array.isArray(memberMids) || memberMids.length === 0 || memberMids.length > 20) {
    throw new TypeError("Select between 1 and 20 friends");
  }
  const mids = [...new Set(memberMids.map(requireFriendMid))];
  const group = await client.getChat(requireTalkGroupMid(roomId));
  await group.invite(mids);
  return { invited: mids.length };
}
export async function leaveGroup(client: Client, roomId: string) {
  const chatMid = requireTalkChatMid(roomId);
  const base = (client as any).base;
  if (typeof base?.talk?.deleteSelfFromChat !== "function" || typeof base?.getReqseq !== "function") {
    throw new Error("LINEJS group leave service is unavailable");
  }
  // LINEJS's high-level Chat.leave() omits reqSeq, which LINE rejects. The
  // official LINEJS CLI builds the same request with a fresh sequence number.
  await base.talk.deleteSelfFromChat({
    request: { chatMid, reqSeq: await base.getReqseq() },
  });
  return { left: true };
}
function squareMemberRevision(value: unknown): number | bigint {
  if (typeof value === "bigint" && value >= 0n) return value;
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) return parsed;
    if (value.length <= 20) return BigInt(value);
  }
  throw new Error("LINE did not return this OpenChat membership revision");
}

function isSquareRevisionMismatch(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /REVISION_MISMATCH/i.test(message);
}

export async function leaveSquareChat(client: Client, roomId: string) {
  const square = (client as any).base?.square;
  if (typeof square?.leaveSquareChat !== "function" || typeof square?.getSquareChat !== "function") {
    throw new Error("LINEJS OpenChat service is unavailable");
  }
  const squareChatMid = requireSquareChatMid(roomId);
  // LINE guards this mutation with the member's current revision. A stale or
  // guessed revision (previous builds sent 0) is rejected with
  // REVISION_MISMATCH, so read the membership first. The revision can still
  // move between the read and the write; re-read it once and retry.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const status = await square.getSquareChat({ squareChatMid });
    const revision = squareMemberRevision(status?.squareChatMember?.revision);
    try {
      await square.leaveSquareChat({
        request: { squareChatMid, sayGoodbye: false, squareChatMemberRevision: revision },
      });
      return { left: true };
    } catch (error) {
      if (attempt > 0 || !isSquareRevisionMismatch(error)) throw error;
    }
  }
  throw new Error("LINE did not accept the OpenChat membership revision");
}
/**
 * Contact settings are written with a single updateContactSetting call. We do
 * not look the contact up first: client.getUser() uses getContactsV3, which
 * LINE now rejects ("API method not capable"), and the MID is already validated.
 */
type ContactSettingFlag =
  | "CONTACT_SETTING_DISPLAY_NAME_OVERRIDE"
  | "CONTACT_SETTING_FAVORITE"
  | "CONTACT_SETTING_NOTIFICATION_DISABLE"
  | "CONTACT_SETTING_CONTACT_HIDE"
  | "CONTACT_SETTING_DELETE";
async function updateContactSetting(client: Client, mid: string, flag: ContactSettingFlag, value: string) {
  const base = (client as any).base;
  await base.talk.updateContactSetting({ reqSeq: await base.getReqseq(), mid, flag, value });
}
export async function renameFriend(client: Client, friendId: string, name: string | null) {
  if (name !== null && (typeof name !== "string" || name.length > 100)) throw new TypeError("Invalid friend display name");
  await updateContactSetting(client, requireFriendMid(friendId), "CONTACT_SETTING_DISPLAY_NAME_OVERRIDE", name === null ? "" : name.trim());
  return { renamed: true };
}
export async function setFriendFavorite(client: Client, friendId: string, favorite: unknown) {
  if (typeof favorite !== "boolean") throw new TypeError("favorite must be boolean");
  await updateContactSetting(client, requireFriendMid(friendId), "CONTACT_SETTING_FAVORITE", String(favorite));
  return { favorite };
}
export async function setFriendMuted(client: Client, friendId: string, muted: unknown) {
  if (typeof muted !== "boolean") throw new TypeError("muted must be boolean");
  await updateContactSetting(client, requireFriendMid(friendId), "CONTACT_SETTING_NOTIFICATION_DISABLE", String(muted));
  return { muted };
}
export async function setFriendHidden(client: Client, friendId: string, hidden: unknown) {
  if (typeof hidden !== "boolean") throw new TypeError("hidden must be boolean");
  await updateContactSetting(client, requireFriendMid(friendId), "CONTACT_SETTING_CONTACT_HIDE", String(hidden));
  return { hidden };
}
export async function removeFriend(client: Client, friendId: string) {
  await updateContactSetting(client, requireFriendMid(friendId), "CONTACT_SETTING_DELETE", "true");
  return { removed: true };
}
