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
  try {
    await base.talk.deleteSelfFromChat({
      request: { chatMid, reqSeq: await base.getReqseq() },
    });
  } catch (error) {
    // LINE answers EMPTY_GROUP when the group no longer has members (everyone else left, or we were removed):
    // there is nothing left to leave, so let the caller forget the stale local room (seen live).
    if (/EMPTY_GROUP|NOT_A_MEMBER/.test(String((error as Error)?.message ?? error))) return { left: true, alreadyGone: true };
    // Ghost groups can also answer a vague ILLEGAL_ARGUMENT, so ask LINE whether we are still in it.
    if (await isGoneGroup(base.talk, chatMid)) return { left: true, alreadyGone: true };
    throw error;
  }
  return { left: true };
}
// Only "c" groups: legacy "r" rooms are not known to appear in the membership list.
async function isGoneGroup(talk: any, chatMid: string): Promise<boolean> {
  if (!chatMid.startsWith("c")) return false;
  try {
    const res = await talk.getAllChatMids({ request: { withMemberChats: true, withInvitedChats: true }, syncReason: "UNSPECIFIED" });
    const { memberChatMids, invitedChatMids } = res ?? {};
    if (!Array.isArray(memberChatMids) || !Array.isArray(invitedChatMids)) return false;
    return !memberChatMids.includes(chatMid) && !invitedChatMids.includes(chatMid);
  } catch {
    return false;
  }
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

// ---- Features LINEJS exposes on its Talk service but has no high-level wrapper for ----
function talkOf(client: Client) {
  return (client as any).base.talk;
}
async function nextReqSeq(client: Client): Promise<number> {
  return (client as any).base.getReqseq();
}
/** Chats and friends use MIDs that start with u (user), c (group) or r (room). */
export function requireTalkMid(value: unknown): string {
  if (typeof value !== "string" || !/^[ucr][a-f0-9]{32}$/i.test(value)) {
    throw new TypeError("A LINE chat or user MID is required");
  }
  return value;
}

/** Hide/unhide a chat on LINE itself (SetChatHiddenStatus), so every device agrees. */
export async function setTalkChatHidden(client: Client, chatId: string, hidden: unknown, lastMessageId?: string) {
  if (typeof hidden !== "boolean") throw new TypeError("hidden must be boolean");
  const chatMid = requireTalkMid(chatId);
  let lastId = String(lastMessageId ?? "").trim();
  if (!lastId) {
    // LINE ties the hidden state to the newest message, so a newer one un-hides the chat.
    const recent = await talkOf(client).getRecentMessagesV2({ messageBoxId: chatMid, messagesCount: 1 });
    lastId = String(recent?.[0]?.id ?? "0");
  }
  await talkOf(client).setChatHiddenStatus({
    setChatHiddenStatusRequest: { reqSeq: await nextReqSeq(client), chatMid, lastMessageId: lastId, hidden },
  });
  return { hidden };
}

/** Group/room notification mute (the per-chat bell). 1:1 mute uses setFriendMuted. */
export async function setTalkChatMuted(client: Client, chatId: string, muted: unknown) {
  if (typeof muted !== "boolean") throw new TypeError("muted must be boolean");
  const chatMid = requireTalkChatMid(chatId);
  await talkOf(client).updateChat({
    request: {
      reqSeq: await nextReqSeq(client),
      chat: { chatMid, notificationDisabled: muted },
      updatedAttribute: "NOTIFICATION_SETTING",
    },
  });
  return { muted };
}

export async function blockFriend(client: Client, friendId: string) {
  await talkOf(client).blockContact({ reqSeq: await nextReqSeq(client), id: requireFriendMid(friendId) });
  return { blocked: true };
}
export async function unblockFriend(client: Client, friendId: string) {
  await talkOf(client).unblockContact({ reqSeq: await nextReqSeq(client), id: requireFriendMid(friendId), reference: "" });
  return { blocked: false };
}
export async function listBlockedFriendIds(client: Client): Promise<string[]> {
  const ids = await talkOf(client).getBlockedContactIds({ syncReason: "UNSPECIFIED" });
  return Array.isArray(ids) ? ids.filter((id: unknown) => typeof id === "string") : [];
}

export async function kickGroupMembers(client: Client, chatId: string, memberMids: unknown) {
  const chatMid = requireTalkGroupMid(chatId);
  const mids = [...new Set(Array.isArray(memberMids) ? memberMids.map(requireFriendMid) : [])];
  if (!mids.length) throw new TypeError("At least one member is required");
  await talkOf(client).deleteOtherFromChat({
    request: { reqSeq: await nextReqSeq(client), chatMid, targetUserMids: mids },
  });
  return { kicked: mids.length };
}
export async function cancelGroupInvitations(client: Client, chatId: string, memberMids: unknown) {
  const chatMid = requireTalkGroupMid(chatId);
  const mids = [...new Set(Array.isArray(memberMids) ? memberMids.map(requireFriendMid) : [])];
  if (!mids.length) throw new TypeError("At least one invitee is required");
  await talkOf(client).cancelChatInvitation({
    request: { reqSeq: await nextReqSeq(client), chatMid, targetUserMids: mids },
  });
  return { cancelled: mids.length };
}
export async function respondGroupInvitation(client: Client, chatId: string, accept: unknown) {
  if (typeof accept !== "boolean") throw new TypeError("accept must be boolean");
  const chatMid = requireTalkGroupMid(chatId);
  const request = { reqSeq: await nextReqSeq(client), chatMid };
  if (accept) await talkOf(client).acceptChatInvitation({ request });
  else await talkOf(client).rejectChatInvitation({ request });
  return { accepted: accept };
}

/** Creates (or re-issues) the group's invite link ticket. */
export async function issueGroupInviteLink(client: Client, chatId: string) {
  const groupMid = requireTalkGroupMid(chatId);
  const res = await talkOf(client).reissueChatTicket({ request: { reqSeq: await nextReqSeq(client), groupMid } });
  const ticketId = String(res?.ticketId ?? "");
  if (!ticketId) throw new Error("LINE did not return an invite link");
  return { ticketId, url: `https://line.me/R/ti/g/${ticketId}` };
}
/** Joins a group from an invite-link ticket id or a line.me/R/ti/g/<ticket> URL. */
export async function joinGroupByTicket(client: Client, ticketOrUrl: unknown) {
  const raw = String(ticketOrUrl ?? "").trim();
  const ticketId = (raw.match(/\/ti\/g2?\/([A-Za-z0-9_-]+)/)?.[1] ?? raw).trim();
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(ticketId)) throw new TypeError("A valid invite link is required");
  const found = await talkOf(client).findChatByTicket({ request: { ticketId } });
  const chatMid = String(found?.chat?.chatMid ?? "");
  if (!chatMid) throw new Error("Invite link not found");
  await talkOf(client).acceptChatInvitationByTicket({
    request: { reqSeq: await nextReqSeq(client), chatMid, ticketId },
  });
  return { chatId: chatMid, name: String(found?.chat?.chatName ?? "") };
}

/** Pinned "announcement" messages shown at the top of a group/room. */
export async function listChatAnnouncements(client: Client, chatId: string) {
  const list = await talkOf(client).getChatRoomAnnouncements({ chatRoomMid: requireTalkChatMid(chatId) });
  return (Array.isArray(list) ? list : []).map((item: any) => ({
    seq: String(item?.announcementSeq ?? ""),
    text: String(item?.contents?.text ?? ""),
    creatorMid: String(item?.creatorMid ?? ""),
    createdTime: Number(item?.createdTime ?? 0),
  }));
}
/**
 * LINE announcements pin an existing message ("Invalid message link" otherwise, seen live), so this pins
 * `messageId`, or the newest text message in the chat when none is given.
 */
export async function createChatAnnouncement(client: Client, chatId: string, messageId?: unknown, fallbackText?: unknown) {
  const chatMid = requireTalkChatMid(chatId);
  const talk = talkOf(client);
  let id = typeof messageId === "string" ? messageId.trim() : "";
  let text = "";
  if (id && !/^\d{1,20}$/.test(id)) throw new TypeError("A valid message id is required");
  const recent = await talk.getRecentMessagesV2({ messageBoxId: chatMid, messagesCount: 50 });
  const messages: any[] = Array.isArray(recent) ? recent : [];
  const target = id
    ? messages.find((message) => String(message?.id) === id)
    : messages.find((message) => typeof message?.text === "string" && message.text.trim()) ?? messages[0];
  if (!target && !id) throw new Error("There is no message to pin in this chat yet");
  id = String(target?.id ?? id);
  // E2EE messages carry no readable text here, so fall back to the caller's text (or a placeholder).
  text = typeof target?.text === "string" && target.text ? target.text : typeof fallbackText === "string" && fallbackText.trim() ? fallbackText.trim() : "\u200b";
  await talk.createChatRoomAnnouncement({
    reqSeq: await nextReqSeq(client),
    chatRoomMid: chatMid,
    type: "MESSAGE",
    contents: {
      displayFields: 5,
      text: text.slice(0, 500),
      link: `line://nv/chatMsg?chatId=${chatMid}&messageId=${id}`,
      thumbnail: "",
      contentMetadata: {},
    },
  });
  return { created: true, messageId: id };
}
export async function removeChatAnnouncement(client: Client, chatId: string, seq: unknown) {
  const announcementSeq = String(seq ?? "").trim();
  if (!/^\d{1,20}$/.test(announcementSeq)) throw new TypeError("A valid announcement id is required");
  await talkOf(client).removeChatRoomAnnouncement({
    reqSeq: await nextReqSeq(client),
    chatRoomMid: requireTalkChatMid(chatId),
    announcementSeq: Number(announcementSeq),
  });
  return { removed: true };
}

// ---- Members, friend requests, Official Account follow, BGM, and the REST-backed LINE services ----
export async function listGroupMembers(client: Client, chatId: string) {
  const chatMid = requireTalkGroupMid(chatId);
  const chat = await talkOf(client).getChat({ chatMid, withInvitees: true, withMembers: true });
  const extra = chat?.extra?.groupExtra ?? {};
  const mids = (record: unknown) => Object.keys((record && typeof record === "object" ? record : {}) as Record<string, unknown>);
  return {
    creator: String(extra.creator ?? ""),
    members: mids(extra.memberMids),
    invitees: mids(extra.inviteeMids),
    inviteLinkEnabled: !extra.preventedJoinByTicket,
  };
}

export async function listFriendRequests(client: Client, direction: unknown) {
  const dir = direction === "OUTGOING" ? "OUTGOING" : "INCOMING";
  const list = await talkOf(client).getFriendRequests({ direction: dir, lastSeenSeqId: 0 });
  return (Array.isArray(list) ? list : []).map((item: any) => ({
    mid: String(item?.mid ?? ""),
    name: String(item?.displayName ?? ""),
    picturePath: String(item?.picturePath ?? ""),
    timestamp: Number(item?.timestamp ?? 0),
    direction: dir,
  }));
}

export async function followAccount(client: Client, mid: unknown, follow: unknown) {
  if (typeof follow !== "boolean") throw new TypeError("follow must be boolean");
  if (typeof mid !== "string" || !/^[ub][a-f0-9]{32}$/i.test(mid)) throw new TypeError("A LINE account MID is required");
  const talk = talkOf(client);
  if (follow) await talk.follow({ followRequest: { followMid: { mid, eMid: "" } } });
  else await talk.unfollow({ unfollowRequest: { followMid: { mid, eMid: "" } } });
  return { following: follow };
}

export async function getChatBgm(client: Client, chatId: string) {
  const chatMid = requireTalkChatMid(chatId);
  const res = await talkOf(client).getChatRoomBGMs({ chatRoomMids: [chatMid], syncReason: "UNSPECIFIED" });
  return { bgm: res?.[chatMid] ?? null };
}
export async function setChatBgm(client: Client, chatId: string, info: unknown) {
  if (info !== null && (typeof info !== "string" || info.length > 2000)) throw new TypeError("Invalid BGM info");
  const bgm = await talkOf(client).updateChatRoomBGM({
    reqSeq: await nextReqSeq(client),
    chatRoomMid: requireTalkChatMid(chatId),
    chatRoomBGMInfo: info ?? "",
  });
  return { bgm: bgm ?? null };
}

/** LINE's REST services answer `{ code, message, result }`; surface non-200 codes instead of showing an empty result. */
export function unwrapRestResponse<T = unknown>(response: any): T | null {
  // Voom answers 200; the birthday board answers 0 ("success") (seen live).
  const code = Number(response?.code ?? 200);
  if (code !== 200 && code !== 0) throw new Error(`LINE REST error ${code}${response?.message ? `: ${String(response.message).slice(0, 120)}` : ""}`);
  return (response?.result ?? null) as T | null;
}

/** Voom (timeline) feed. Read-only; the channel token is minted inside LINEJS. */
export async function readVoomFeed(client: Client, postLimit: unknown) {
  const limit = Math.max(1, Math.min(Number(postLimit ?? 10) || 10, 50));
  return unwrapRestResponse(await (client as any).voom.feed({ postLimit: limit }));
}
/** Voom timeline status (read-only); useful to tell "no Voom on this account" from a broken feed endpoint. */
export async function readVoomStatus(client: Client) {
  return unwrapRestResponse(await (client as any).voom.timelineStatus());
}
/** Birthday board for a home id: resolves the board id, then lists its cards. */
export async function readBirthdayBoard(client: Client, homeId: unknown) {
  const id = typeof homeId === "string" ? homeId.trim() : "";
  if (!id || id.length > 64) throw new TypeError("A home id is required");
  const board = (client as any).birthdayBoard;
  const boardInfo = unwrapRestResponse<any>(await board.getBoardId(id));
  const boardId = String(boardInfo?.boardId ?? "");
  const cards = boardId ? unwrapRestResponse(await board.listCards({ boardId })) : null;
  return { boardId, board: boardInfo, cards };
}
/** Issues a LIFF access token for a LIFF app (optionally scoped to a chat). */
export async function issueLiffToken(client: Client, liffId: unknown, chatMid?: unknown) {
  const id = typeof liffId === "string" ? liffId.trim() : "";
  if (!/^[0-9]{6,12}-[A-Za-z0-9]{6,16}$/.test(id)) throw new TypeError("A valid LIFF id is required");
  const token = await (client as any).liff.getToken({ liffId: id, chatMid: typeof chatMid === "string" ? chatMid : undefined });
  return { issued: Boolean(token) };
}

/** Group invitations waiting for this account to accept or reject. */
export async function listPendingGroupInvitations(client: Client) {
  const talk = talkOf(client);
  const res = await talk.getAllChatMids({ request: { withMemberChats: false, withInvitedChats: true }, syncReason: "UNSPECIFIED" });
  const mids: string[] = (Array.isArray(res?.invitedChatMids) ? res.invitedChatMids : []).filter((mid: unknown) => typeof mid === "string").slice(0, 100);
  if (!mids.length) return [];
  const chats = await talk.getChats({ chatMids: mids, withMembers: false, withInvitees: false });
  return (Array.isArray(chats?.chats) ? chats.chats : []).map((chat: any) => ({
    chatId: String(chat?.chatMid ?? ""),
    name: String(chat?.chatName ?? ""),
  })).filter((item: { chatId: string }) => item.chatId);
}

const BOARD_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Birthday-board write actions; every id is validated before it reaches LINE's REST API. */
export async function birthdayBoardAction(client: Client, action: unknown, params: Record<string, unknown> = {}) {
  return unwrapRestResponse(await birthdayBoardRequest(client, action, params));
}
async function birthdayBoardRequest(client: Client, action: unknown, params: Record<string, unknown>) {
  const board = (client as any).birthdayBoard;
  const id = (value: unknown, label: string) => {
    if (typeof value !== "string" || !BOARD_ID.test(value)) throw new TypeError(`A valid ${label} is required`);
    return value;
  };
  switch (action) {
    case "like": return board.createCardLike(id(params.boardId, "board id"), id(params.cardId, "card id"));
    case "unlike": return board.cancelCardLike(id(params.boardId, "board id"), id(params.cardId, "card id"));
    case "delete_card": return board.deleteCard(id(params.boardId, "board id"), id(params.cardId, "card id"));
    case "celebrate": return board.celebrate(id(params.boardId, "board id"));
    case "cancel_celebration": return board.cancelCelebration(id(params.boardId, "board id"));
    case "create_card": {
      const text = typeof params.text === "string" ? params.text.trim() : "";
      if (!text || text.length > 500) throw new TypeError("Card text must be 1-500 characters");
      return board.createCard({
        boardId: id(params.boardId, "board id"),
        cardStatus: "PUBLISHED",
        text,
        celebratorMid: requireFriendMid(params.celebratorMid),
      });
    }
    default: throw new TypeError("Unknown birthday board action");
  }
}
