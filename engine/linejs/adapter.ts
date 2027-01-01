/**
 * LineJsAdapter — isolates @evex/linejs behind a stable boundary.
 * UI/engine must not import "@evex/linejs" directly (AGENTS.md:4).
 * Future LINEJS API changes or replacements require changes only here.
 */
import { Buffer } from "node:buffer";
import { isTransientAuthFailure } from "../auth-errors";
import { retryTransient } from "../retry";
import { listLineAlbums, listLineAlbumPhotos, previewLineAlbumCover, previewLineAlbumPhoto } from "./albums";
import { listNotes, getNote, createNote, updateNote, deleteNote, likeNote, commentNote } from "./notes";
import { renameGroup, inviteGroupFriends, leaveGroup, leaveSquareChat, renameFriend, setFriendFavorite, setFriendMuted, setFriendHidden, removeFriend, setTalkChatHidden, setTalkChatMuted, blockFriend, unblockFriend, listBlockedFriendIds, kickGroupMembers, cancelGroupInvitations, respondGroupInvitation, issueGroupInviteLink, joinGroupByTicket, listChatAnnouncements, createChatAnnouncement, removeChatAnnouncement, listGroupMembers, listFriendRequests, followAccount, getChatBgm, setChatBgm, readVoomFeed, readBirthdayBoard, issueLiffToken, listPendingGroupInvitations, birthdayBoardAction, readVoomStatus } from "./social";
import { uploadProfileAvatar } from "./profile-media";
import { loginWithAuthToken, loginWithPassword, loginWithQR, Client as LineJsRuntimeClient, SquareMessage, TalkMessage, User as LineJsUser, type Client } from "@evex/linejs";
import { BaseClient } from "@evex/linejs/base";
import { LINEStruct } from "@evex/linejs/thrift";
import { MemoryStorage } from "@evex/linejs/storage";
import { parseCancelCall, parseIncomingCall } from "@evex/linejs/call";

// All LINEJS runtime values and types used by the engine are re-exported from
// this module. Other engine modules should depend on this boundary rather than
// importing the replaceable protocol implementation directly.
export { SquareMessage, TalkMessage };
export { parseCancelCall, parseIncomingCall };
export {
  BaseStorage,
  type Storage,
} from "@evex/linejs/storage";
export {
  type CallSession,
  AndromedaTransport,
  PlanetTransport,
  opusCodecFactory,
  type CallTransport,
  type CodecFactory,
  type CallSessionState,
} from "@evex/linejs/call";

export const LINEJS_VERSION = "3.6.15";
export type LineClient = Client;

/**
 * LINE's LEGY encrypted gateway (/enc) returns empty 404s (see
 * evex-dev/linejs#280). The plain transport still accepts the same V3 tokens.
 * Every client that will send authenticated requests must opt out; a client
 * created without this option only fails later, on its first /S4 call.
 */
export function lineyTransportOptions(): { legy?: { encrypted: false } } {
  return process.env.LINEY_ENABLE_LEGY_ENCRYPTION === "1" ? {} : { legy: { encrypted: false } };
}

/** One shared login init so no QR/password/token path can omit the transport. */
export function lineyQrLoginInit(
  device: Parameters<typeof loginWithQR>[1]["device"],
  storage: unknown,
) {
  return { device, storage, ...lineyTransportOptions() };
}

export const LineJsAdapter = {
  listLineAlbums,
  listLineAlbumPhotos,
  previewLineAlbumCover,
  previewLineAlbumPhoto,
  listNotes,
  getNote,
  createNote,
  updateNote,
  deleteNote,
  likeNote,
  commentNote,
  renameGroup,
  inviteGroupFriends,
  leaveGroup,
  leaveSquareChat,
  renameFriend,
  setFriendFavorite,
  setFriendMuted,
  setFriendHidden,
  removeFriend,
  setTalkChatHidden,
  setTalkChatMuted,
  blockFriend,
  unblockFriend,
  listBlockedFriendIds,
  kickGroupMembers,
  cancelGroupInvitations,
  respondGroupInvitation,
  issueGroupInviteLink,
  joinGroupByTicket,
  listChatAnnouncements,
  createChatAnnouncement,
  removeChatAnnouncement,
  listGroupMembers,
  listFriendRequests,
  followAccount,
  getChatBgm,
  setChatBgm,
  readVoomFeed,
  readBirthdayBoard,
  issueLiffToken,
  listPendingGroupInvitations,
  birthdayBoardAction,
  readVoomStatus,
  uploadProfileAvatar,
  loginWithQR,
  loginWithBrandedQR,
  transportOptions: lineyTransportOptions,
  qrLoginInit: lineyQrLoginInit,
  loginWithPassword,
  loginWithAuthToken,
  createTalkMessage,
  fromRawTalk,
  createSquareMessage,
  parseIncomingCall,
  parseIncomingCallForClient,
  parseCancelCall,
  getMyProfile,
  fetchJoinedChats,
  fetchJoinedSquareChats,
  getUser,
  getChat,
  getChatMetadataBatch,
  findContactBySearchIdOrTicketV3,
  addFriendByUserIdResolved,
  findContactByPhoneV3,
  addFriendByPhoneResolved,
  addFriendByMid,
  createTalkChat,
  createSquare,
  getSquareChat,
  getTargetProfiles,
  renameThrift,
  request,
  fetch,
  fetchMessageAsset,
  authToken,
  systemType,
  getMessageDataUrl,
  downloadMediaByE2EE,
  downloadMessageData,
  isE2EEFileMessage,
  getContactsV2,
  getContacts,
  getAllContactIds,
  fetchUsers,
  getFriendSyncDiagnostics,
  retryMissingFriendProfiles,
  getSquareMember,
  getMessageBoxes,
  getTalkMessageReadRanges,
  talkMessageEditState,
  replyTargetMessageId,
  isForwardedMessage,
  sendTalkForward,
  sendSquareForward,
  getUserFriendIds,
  getSquareChatStatus,
  fetchSquareChatEvents,
  getPreviousMessages,
  getRecentMessages,
  profileMid,
  decryptE2EEMessage,
  missingE2EEReceiverKeyId,
  missingE2EESenderKeyId,
  isMissingE2EEKeyError,
  updateOwnProfile,
  createPollingSession,
  push,
  renewPushStream,
  renewPushStreams,
  pushStream,
  closePushStream,
  closePushConnections,
  setPushListening,
  initializePushConnection,
  readPush,
  waitForPushTransport,
  observePushTalkSyncResponse,
  observePushHeartbeat,
  talkSyncCursor,
  restoreTalkSyncCursor,
  resetTalkSyncCursor,
  isExpiredTalkSyncCursorError,
  on,
  sendTalkMessage,
  uploadObjTalk,
  sendTalkMediaE2EE,
  getReqseq,
  reactToSquareMessage,
  cancelTalkReaction,
  reactToTalkMessage,
  unsendSquareMessage,
  unsendTalkMessage,
  markSquareMessageRead,
  markSquareChatsRead,
  sendTalkChecked,
  markTalkMessageRead,
  startCallSession,
  answerIncomingCall,
  setCallCodecFactory,
  // Re-export version for RPC capabilities
  version: LINEJS_VERSION,
};


export type LineyLoginBrand = {
  modelName: string;
  systemName: string;
};

/** Isolated, in-memory storage used for a same-account QR keychain refresh. */
export function createTemporaryQrStorage(initialData: Record<string, unknown>) {
  const storage = new MemoryStorage(initialData as any);
  return {
    storage,
    snapshot: () => storage.getAll() as Record<string, unknown>,
    clear: () => storage.clear(),
  };
}

export function parseE2EEKeyData(value: unknown): Record<string, unknown> | null {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

/** Rebind a QR-authenticated client to Liney's durable, protected storage. */
export function bindClientStorage(client: LineClient, storage: unknown): void {
  const base = (client as any).base;
  if (!base || !("storage" in base)) throw new Error("LINEJS client storage is unavailable");
  base.storage = storage;
  if (base.storage !== storage) throw new Error("LINEJS client storage could not be rebound");
}

export async function loginWithBrandedQR(
  opts: Parameters<typeof loginWithQR>[0],
  init: Parameters<typeof loginWithQR>[1],
  brand: LineyLoginBrand,
): Promise<Client> {
  const base = new BaseClient(init as any);
  const loginProcess = (base as any).loginProcess;
  const modelName = String(brand.modelName || "Liney-Linux").slice(0, 48);
  const systemName = String(brand.systemName || "Liney-Linux").slice(0, 48);

  if (typeof loginProcess?.qrCodeLoginV2 === "function") {
    const original = loginProcess.qrCodeLoginV2.bind(loginProcess);
    loginProcess.qrCodeLoginV2 = (authSessionId: string, rawModelName?: string, rawSystemName?: string, autoLoginIsRequired = true) =>
      original(authSessionId, rawModelName || modelName, rawSystemName || systemName, autoLoginIsRequired);
  }

  if (typeof loginProcess?.qrCodeLoginV2ForSecure === "function") {
    const original = loginProcess.qrCodeLoginV2ForSecure.bind(loginProcess);
    loginProcess.qrCodeLoginV2ForSecure = (authSessionId: string, nonce: string, rawModelName?: string, rawSystemName?: string, autoLoginIsRequired = true) =>
      original(authSessionId, nonce, rawModelName || modelName, rawSystemName || systemName, autoLoginIsRequired);
  }

  // LINE's QR response carries the key the phone chose for this device, but
  // LINEJS only stores the generations and leaves the existing alias alone.
  // On a keychain import the alias is the old key, so sends keep using a
  // generation the server no longer accepts while the correct private key sits
  // unused in storage. Capture the phone's choice before verifyLoginKey()
  // clears it; the alias can only be written after ready() fills profile.mid.
  let phoneSelectedKeyId: string | number | undefined;
  for (const method of ["requestSQR", "requestSQR2"] as const) {
    if (typeof (loginProcess as any)?.[method] !== "function") continue;
    const original = (loginProcess as any)[method].bind(loginProcess);
    (loginProcess as any)[method] = async (...args: unknown[]) => {
      const token = await original(...args);
      const chosen = (base as any).e2ee?.loginKey;
      if (chosen && chosen.keyId !== undefined && chosen.privKey) phoneSelectedKeyId = chosen.keyId;
      return token;
    };
  }

  base.on("qrcall", opts.onReceiveQRUrl);
  base.on("pincall", opts.onPincodeRequest);
  await loginProcess.withQrCode({});
  // withQrCode already installed the new V3 token, which means LINE has
  // replaced this device's previous session. One flaky profile read must not
  // abort the login and strand the app on the revoked token.
  await retryTransient(() => loginProcess.ready(), {
    attempts: 3,
    baseDelayMs: 400,
    shouldRetry: isTransientAuthFailure,
  });
  if (phoneSelectedKeyId !== undefined) {
    const e2ee = (base as any).e2ee;
    const stored = await e2ee?.getE2EESelfKeyDataByKeyId?.(phoneSelectedKeyId).catch(() => undefined);
    if (stored && typeof stored === "object" && stored.privKey && stored.pubKey) {
      await e2ee.saveE2EESelfKeyData?.(stored);
    }
  }
  return new LineJsRuntimeClient(base as any) as Client;
}

// Thin helpers to avoid spreading LINEJS types throughout engine
export async function getMyProfile(client: Client) {
  return client.getMyProfile();
}
export async function fetchJoinedChats(client: Client) {
  return client.fetchJoinedChats();
}
export async function fetchJoinedSquareChats(client: Client) {
  return client.fetchJoinedSquareChats();
}
export async function getUser(client: Client, mid: string) {
  return client.getUser(mid);
}
export async function getChat(client: Client, chatId: string) {
  return client.getChat(chatId);
}

/** Read names/images for unresolved groups without downloading member lists. */
export async function getChatMetadataBatch(client: Client, chatMids: string[]): Promise<Array<{ mid: string; name: string; raw: Record<string, unknown> }>> {
  if (!chatMids.length) return [];
  const result = await (client as any).base.talk.getChats({ chatMids, withInvitees: false, withMembers: false });
  return (Array.isArray(result?.chats) ? result.chats : []).map((raw: any) => ({
    mid: String(raw?.chatMid ?? ""),
    name: String(raw?.chatName ?? ""),
    raw,
  }));
}

/** Same "API method not capable" answer as the phone search below, so fall back to the older Talk lookup. */
export async function findContactBySearchIdOrTicketV3(client: LineClient, searchId: string) {
  const base = (client as any).base;
  try {
    return await base.relation.findContactBySearchIdOrTicketV3({ searchId });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/API method not capable/i.test(message)) throw error;
  }
  return base.talk.findContactByUserid({ searchId });
}

/**
 * LINE now answers "API method not capable" for findContactByPhoneV3 (seen live), so fall back to the
 * older Talk findContactsByPhone, which returns contacts keyed by the phone number.
 */
export async function findContactByPhoneV3(client: LineClient, phone: string) {
  const base = (client as any).base;
  try {
    return await base.relation.findContactByPhoneV3({ phone });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/API method not capable/i.test(message)) throw error;
  }
  const found = await base.talk.findContactsByPhone({ phones: [phone] });
  const contacts = Object.values(found ?? {}) as unknown[];
  return contacts[0] ?? null;
}

/** Adds a contact that was already resolved from a phone number, with the official client's tracking metadata. */
export function addFriendByPhoneResolved(client: LineClient, mid: string, phone: string) {
  return (client as any).base.relation.addFriendByMid({
    mid,
    reference: '{"screen":"friendAdd:phoneSearch","spec":"native"}',
    trackingMetaType: 2,
    trackingMetaHint: phone,
  });
}

/**
 * Adds a contact that was already resolved from a LINE ID. LINEJS addFriendByUserId is not used
 * because it repeats the V3 search, which some sessions are not allowed to call.
 */
export function addFriendByUserIdResolved(client: LineClient, mid: string, userId: string) {
  return (client as any).base.relation.addFriendByMid({
    mid,
    reference: '{"screen":"friendAdd:idSearch","spec":"native"}',
    trackingMetaType: 3,
    trackingMetaHint: userId,
  });
}

export function addFriendByMid(client: LineClient, mid: string) {
  return (client as any).base.relation.addFriendByMid({ mid });
}

export async function createTalkChat(client: LineClient, name: string, targetUserMids: string[]) {
  const reqSeq = await (client as any).base.getReqseq();
  return (client as any).base.talk.createChat({
    request: {
      reqSeq,
      type: "GROUP",
      name,
      targetUserMids,
      picturePath: "",
    },
  });
}

export function createSquare(client: LineClient, options: { squareName: string; displayName: string; description?: string; searchable?: boolean }) {
  return (client as any).base.square.createSquare({
    squareName: options.squareName,
    displayName: options.displayName,
    description: options.description,
    searchable: options.searchable ?? true,
    squareJoinMethodType: "NONE",
  });
}

export function createTalkMessage(client: LineClient, raw: unknown): TalkMessage {
  return new TalkMessage({ client, raw: raw as any });
}

export async function fromRawTalk(client: LineClient, raw: unknown): Promise<TalkMessage> {
  return TalkMessage.fromRawTalk(raw as any, client);
}

export function createSquareMessage(client: LineClient, raw: unknown): SquareMessage {
  return new SquareMessage({ client, raw: raw as any });
}

export async function getSquareChat(client: LineClient, chatId: string) {
  return (client as any).getSquareChat(chatId);
}

export function renameThrift(client: LineClient, schema: string, value: unknown): unknown {
  return (client as any).base.thrift.rename_thrift(schema, value);
}

export function request(
  client: LineClient,
  fields: unknown[],
  method: string,
  version: number,
  parse: boolean,
  endpoint: string,
) {
  return (client as any).base.request.request(fields, method, version, parse, endpoint);
}

export function fetch(client: LineClient, url: string, init?: RequestInit): Promise<Response> {
  return (client as any).base.fetch(url, init);
}

export async function fetchMessageAsset(client: LineClient, url: string, init?: RequestInit): Promise<Blob> {
  const response = await fetch(client, url, init);
  if (!response.ok) throw new Error(`LINE asset request failed (${response.status})`);
  return response.blob();
}

export function authToken(client: LineClient): string | undefined {
  return (client as any).base.authToken;
}

export function systemType(client: LineClient): string {
  return String((client as any).base.request.systemType ?? "");
}

export function getMessageDataUrl(client: LineClient, messageId: string, isPreview: boolean, isSquare: boolean): string {
  return (client as any).base.obs.getMessageDataUrl(messageId, isPreview, isSquare);
}

export function downloadMediaByE2EE(client: LineClient, raw: unknown): Promise<Blob> {
  return (client as any).base.obs.downloadMediaByE2EE(raw);
}

/**
 * File messages are encrypted to the recipient/group in the same way as
 * images. LINE sends the envelope with no plaintext FILE_NAME, so the name
 * only exists after decrypting the data payload; the bubble must not depend
 * on it and the download must use the E2EE path.
 */
export function isE2EEFileMessage(message: unknown): boolean {
  const raw = message && typeof message === "object" && !Array.isArray(message)
    ? message as Record<string, unknown>
    : null;
  if (!raw) return false;
  const contentType = String(raw.contentType ?? "").trim().toUpperCase();
  if (contentType !== "14" && contentType !== "FILE") return false;
  const metadata = raw.contentMetadata && typeof raw.contentMetadata === "object"
    ? raw.contentMetadata as Record<string, unknown>
    : null;
  return Boolean(metadata?.e2eeVersion) && Array.isArray(raw.chunks) && raw.chunks.length > 0;
}

export function downloadMessageData(client: LineClient, params: Record<string, unknown>): Promise<Blob> {
  return (client as any).base.obs.downloadMessageData(params);
}

export function getContactsV2(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.getContactsV2(params);
}

export function getContacts(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.getContacts(params);
}

/**
 * Fetches friends using LINEJS's supported V3 → V2 → getUser fallback path.
 * Keep this compatibility policy behind the adapter boundary.
 */
const FRIEND_CONTACT_BATCH_SIZE = 50;

function isInvalidContactLength(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /INVALID_LENGTH|invalid length/i.test(message);
}

function hasUsefulContactName(user: any): boolean {
  const raw = user?.raw && typeof user.raw === "object" ? user.raw : {};
  const records = [
    raw,
    raw?.contact,
    raw?.targetProfileDetail,
    raw?.profile,
    raw?.contact?.targetProfileDetail,
    raw?.contact?.profile,
  ].filter((value) => value && typeof value === "object");
  return records.some((record) => [
    record.displayNameOverridden,
    record.profileName,
    record.displayName,
    record.name,
  ].some((value) => {
    if (typeof value !== "string") return false;
    const name = value.trim();
    return Boolean(name) && !["line user", "line chat"].includes(name.toLowerCase());
  }));
}

export type FriendSyncDiagnostics = {
  phase: "idle" | "running" | "complete" | "partial" | "error";
  startedAt: number;
  finishedAt: number;
  discovered: number;
  resolved: number;
  unresolved: number;
  viaV3: number;
  viaV2: number;
  viaSingle: number;
  batches: number;
  splitBatches: number;
  errors: Array<{ category: string; source: string; count: number }>;
  unavailableEndpoints: string[];
  retryAfter: number;
  retryRunning: boolean;
  mode: "scan" | "retry";
};

const emptyFriendSync = (): FriendSyncDiagnostics => ({
  phase: "idle", startedAt: 0, finishedAt: 0, discovered: 0, resolved: 0,
  unresolved: 0, viaV3: 0, viaV2: 0, viaSingle: 0,
  batches: 0, splitBatches: 0, errors: [], unavailableEndpoints: [], retryAfter: 0,
  retryRunning: false, mode: "scan",
});
let friendSyncOwner: LineClient | null = null;
let friendSyncReport = emptyFriendSync();
let friendSyncKnown = new Map<string, any>();
let friendSyncUnresolved: string[] = [];
const FRIEND_PROBE_BACKOFF_MS = 30 * 60_000;
const FRIEND_PROBE_CAP = 40;
const friendProbeFailedAt = new Map<string, number>();
let friendSyncInFlight: Promise<any[]> | null = null;

function ensureFriendSyncOwner(client: LineClient): void {
  if (friendSyncOwner === client) return;
  friendSyncOwner = client;
  friendSyncReport = emptyFriendSync();
  friendSyncKnown = new Map();
  friendSyncUnresolved = [];
  friendSyncInFlight = null;
}

function reportFriendSyncFailure(error: unknown, source: string): void {
  const message = error instanceof Error ? error.message : String(error);
  const category = /INVALID_LENGTH|invalid length/i.test(message) ? "BATCH_TOO_LARGE"
    : /429|rate.limit|too many requests/i.test(message) ? "RATE_LIMIT"
    : /401|403|unauthoriz|forbidden|permission/i.test(message) ? "PERMISSION"
    : /timeout|network|connect|ECONN|ETIMEDOUT|socket/i.test(message) ? "NETWORK"
    : "OTHER";
  const record = friendSyncReport.errors.find((entry) => entry.category === category && entry.source === source);
  if (record) record.count++;
  else friendSyncReport.errors.push({ category, source, count: 1 });
}

function isApiNotCapable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /API method not capable/i.test(message);
}

export function getFriendSyncDiagnostics(client: LineClient): FriendSyncDiagnostics {
  ensureFriendSyncOwner(client);
  // Return only aggregate metadata. MID lists and tokens stay in the adapter.
  return { ...friendSyncReport, errors: friendSyncReport.errors.map((error) => ({ ...error })), unavailableEndpoints: [...friendSyncReport.unavailableEndpoints] };
}

async function fetchContactUsers(
  mids: string[],
  fetchBatch: (batch: string[]) => Promise<any>,
  mapResponse: (response: any) => any[],
  source: "Contacts V3" | "Contacts V2",
): Promise<{ users: any[]; failedMids: string[] }> {
  const users: any[] = [];
  const failedMids: string[] = [];
  const pending: string[][] = [];
  for (let start = 0; start < mids.length; start += FRIEND_CONTACT_BATCH_SIZE) {
    pending.push(mids.slice(start, start + FRIEND_CONTACT_BATCH_SIZE));
  }

  while (pending.length) {
    const batch = pending.shift()!;
    try {
      friendSyncReport.batches++;
      const response = await fetchBatch(batch);
      const mapped = mapResponse(response);
      users.push(...mapped);
      const resolved = new Set(mapped
        .filter(hasUsefulContactName)
        .map((user) => String(user?.mid ?? user?.raw?.targetUserMid ?? "").trim())
        .filter(Boolean));
      failedMids.push(...batch.filter((mid) => !resolved.has(mid)));
    } catch (error) {
      if (isApiNotCapable(error)) {
        if (!friendSyncReport.unavailableEndpoints.includes(source)) {
          friendSyncReport.unavailableEndpoints.push(source);
        }
        // Stop querying the same unsupported endpoint for each batch.
        // Pass the rest to V2 / getUser without losing previously resolved names.
        return { users, failedMids: [...failedMids, ...batch, ...pending.flat()] };
      }
      reportFriendSyncFailure(error, source);
      // Some LINE endpoints impose a smaller server-side limit than the
      // advertised limit. Split only the rejected batch and retain all other
      // successful batches instead of discarding the complete friend refresh.
      if (isInvalidContactLength(error) && batch.length > 1) {
        friendSyncReport.splitBatches++;
        const middle = Math.ceil(batch.length / 2);
        pending.unshift(batch.slice(middle));
        pending.unshift(batch.slice(0, middle));
      } else {
        failedMids.push(...batch);
      }
    }
  }
  return { users, failedMids };
}

/**
 * Fetch profiles in bounded, adaptive batches. An endpoint error for one batch
 * is isolated so cached and successfully refreshed contacts remain available.
 */
/**
 * A single session-scoped worker owns both full scans and missing-profile
 * retries. Manual retries never re-enumerate friend IDs or duplicate a
 * concurrent Full Sync request.
 */
async function runFriendProfileScan(client: LineClient, retry: boolean): Promise<any[]> {
  ensureFriendSyncOwner(client);
  if (friendSyncInFlight) {
    if (retry) throw new Error("FRIEND_SYNC_BUSY");
    // A full scan must not treat a concurrent partial retry as a full list.
    if (friendSyncReport.mode === "retry") {
      await friendSyncInFlight.catch(() => undefined);
      return runFriendProfileScan(client, false);
    }
    return friendSyncInFlight;
  }
  if (retry && friendSyncReport.retryAfter > Date.now()) throw new Error("FRIEND_SYNC_COOLDOWN");
  if (retry && !friendSyncReport.finishedAt) throw new Error("FRIEND_SYNC_SCAN_REQUIRED");
  const job = (async () => {
    const runtime = client as any;
    const relation = runtime.base?.relation;
    const talk = runtime.base?.talk;
    if (!relation?.getUserFriendIds && !retry) throw new Error("LINEJS friend list fetch is unavailable");
    friendSyncReport = {
      ...friendSyncReport, phase: "running", startedAt: Date.now(), finishedAt: 0,
      viaV3: 0, viaV2: 0, viaSingle: 0, batches: 0, splitBatches: 0,
      errors: [], unavailableEndpoints: [], retryRunning: retry, mode: retry ? "retry" : "scan",
    };
    let mids: string[];
    if (retry) {
      // Bound each retry to 100 profiles to avoid flooding a broken API.
      mids = friendSyncUnresolved.slice(0, 100);
      // Rotate attempted MIDs so repeated partial retries progress through
      // the whole backlog instead of hammering the same first 100 forever.
      friendSyncUnresolved = [...friendSyncUnresolved.slice(100), ...mids];
      friendSyncReport.retryAfter = Date.now() + 60_000;
    } else {
      // ALL also returns blocked contacts, which have no usable profile and
      // showed up as anonymous "LINE User" rows (#61). Keep them out of friends.
      const result = await relation.getUserFriendIds({ request: { blockStatus: "NOT_BLOCK" } });
      const rawMids = Array.isArray(result?.userFriendMids) ? result.userFriendMids : [];
      mids = [...new Set(rawMids.map((mid: unknown) => String(mid ?? "").trim()).filter(Boolean))];
      friendSyncKnown.clear();
      friendSyncUnresolved = mids;
      friendSyncReport.discovered = mids.length;
      friendSyncReport.resolved = 0;
      friendSyncReport.unresolved = mids.length;
    }
    const resolvedBefore = new Set(friendSyncKnown.keys());
    const accept = (users: any[], via: "viaV3" | "viaV2" | "viaSingle") => {
      for (const user of users) {
        const mid = String(user?.mid ?? user?.raw?.targetUserMid ?? "").trim();
        if (!mid || !hasUsefulContactName(user)) continue;
        if (!friendSyncKnown.has(mid)) friendSyncReport[via]++;
        friendSyncKnown.set(mid, user);
      }
    };

    let unresolved = mids;
    if (unresolved.length && typeof relation?.getContactsV3 === "function") {
      const result = await fetchContactUsers(unresolved,
        (batch) => relation.getContactsV3({ mids: batch }),
        (response) => (response?.responses ?? []).map((raw: any) => new LineJsUser({ client, raw })),
        "Contacts V3");
      accept(result.users, "viaV3");
      unresolved = result.failedMids;
    }
    if (unresolved.length && typeof talk?.getContactsV2 === "function") {
      const result = await fetchContactUsers(unresolved,
        (batch) => talk.getContactsV2({ mids: batch }),
        (response) => Object.entries(response?.contacts ?? {}).map(([mid, entry]) =>
          new LineJsUser({ client, raw: { ...(entry as object), targetUserMid: mid } as never })),
        "Contacts V2");
      accept(result.users, "viaV2");
      unresolved = result.failedMids;
    }
    if (unresolved.length && typeof runtime.getUser === "function") {
      // Contacts that failed every path (blocked, deleted) would otherwise be
      // probed one request each on every scan. Back off and cap the burst.
      const now = Date.now();
      const probe = unresolved
        .filter((mid) => now - (friendProbeFailedAt.get(mid) ?? 0) > FRIEND_PROBE_BACKOFF_MS)
        .slice(0, FRIEND_PROBE_CAP);
      let cursor = 0;
      const recovered: any[] = [];
      const workers = Array.from({ length: Math.min(4, probe.length) }, async () => {
        while (cursor < probe.length) {
          const mid = probe[cursor++];
          try { recovered.push(await runtime.getUser(mid)); }
          catch (error) { reportFriendSyncFailure(error, "getUser"); }
        }
      });
      await Promise.all(workers);
      accept(recovered, "viaSingle");
      for (const mid of probe) {
        if (friendSyncKnown.has(mid)) friendProbeFailedAt.delete(mid);
        else friendProbeFailedAt.set(mid, now);
      }
    }

    if (retry) {
      const recovered = [...friendSyncKnown.entries()]
        .filter(([mid]) => !resolvedBefore.has(mid))
        .map(([, user]) => user);
      friendSyncUnresolved = friendSyncUnresolved.filter((mid) => !friendSyncKnown.has(mid));
      friendSyncReport.resolved = friendSyncKnown.size;
      friendSyncReport.unresolved = friendSyncUnresolved.length;
      friendSyncReport.phase = friendSyncUnresolved.length ? "partial" : "complete";
      friendSyncReport.finishedAt = Date.now();
      return recovered;
    }
    friendSyncUnresolved = mids.filter((mid) => !friendSyncKnown.has(mid));
    friendSyncReport.resolved = friendSyncKnown.size;
    friendSyncReport.unresolved = friendSyncUnresolved.length;
    friendSyncReport.phase = friendSyncUnresolved.length ? "partial" : "complete";
    friendSyncReport.finishedAt = Date.now();
    return [...friendSyncKnown.values()];
  })();
  friendSyncInFlight = job;
  try { return await job; }
  catch (error) {
    reportFriendSyncFailure(error, "Sync");
    friendSyncReport.phase = "error";
    friendSyncReport.finishedAt = Date.now();
    throw error;
  } finally {
    if (friendSyncInFlight === job) friendSyncInFlight = null;
    friendSyncReport.retryRunning = false;
  }
}

export async function fetchUsers(client: LineClient): Promise<any[]> {
  return runFriendProfileScan(client, false);
}

export async function retryMissingFriendProfiles(client: LineClient): Promise<any[]> {
  return runFriendProfileScan(client, true);
}

export function getSquareMember(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.square.getSquareMember(params);
}

/**
 * Match LINEJS getReplyTarget(): relatedMessageId is only a reply when the
 * relation type is REPLY (wire value 3). FORWARD/AUTO_REPLY/SUBORDINATE also
 * use relatedMessageId but must not be rendered as quoted replies.
 */
export function replyTargetMessageId(value: unknown): string | undefined {
  const wrapper = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const nested = wrapper.message && typeof wrapper.message === "object"
    ? wrapper.message as Record<string, unknown>
    : wrapper;
  const relation = nested.messageRelationType;
  if (relation !== 3 && String(relation ?? "").trim().toUpperCase() !== "REPLY") return undefined;
  const id = String(nested.relatedMessageId ?? "").trim();
  return id || undefined;
}

/**
 * Forwarded messages use relatedMessageId too, but LINE's clients mark them
 * with a FORWARD relation (wire value 0) and/or the "forward" code in
 * contentMetadata. Both shapes appear in real history; accept either.
 */
export function isForwardedMessage(value: unknown): boolean {
  const wrapper = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const nested = wrapper.message && typeof wrapper.message === "object"
    ? wrapper.message as Record<string, unknown>
    : wrapper;
  const metadata = nested.contentMetadata && typeof nested.contentMetadata === "object"
    ? nested.contentMetadata as Record<string, unknown>
    : {};
  if (String(metadata.message_relation_type_code ?? "").trim().toLowerCase() === "forward") return true;
  const relation = nested.messageRelationType;
  const forwarded = relation === 0 || (typeof relation === "string" && relation.trim().toUpperCase() === "FORWARD");
  return forwarded && Boolean(String(nested.relatedMessageId ?? "").trim());
}

export type TalkMessageEditState = {
  edited: boolean;
  updatedTime?: number;
};

/** Normalize LINEJS's edit markers from both live operations and history. */
export function talkMessageEditState(message: unknown): TalkMessageEditState {
  const wrapper = message && typeof message === "object" ? message as Record<string, unknown> : {};
  const rawValue = wrapper.raw && typeof wrapper.raw === "object" ? wrapper.raw : message;
  const raw = rawValue && typeof rawValue === "object" ? rawValue as Record<string, unknown> : {};
  const metadata = raw.contentMetadata && typeof raw.contentMetadata === "object"
    ? raw.contentMetadata as Record<string, unknown>
    : {};

  let wrapperEdited = false;
  let wrapperUpdated: unknown;
  try { wrapperEdited = Boolean((message as any)?.isEdited); } catch { /* raw fallback below */ }
  try { wrapperUpdated = (message as any)?.updatedTime; } catch { /* raw fallback below */ }

  const candidate = wrapperUpdated ?? metadata.UPDATED_TIME ?? raw.updatedTime;
  const hasUpdatedMarker = candidate !== undefined && candidate !== null && String(candidate).trim() !== "";
  const numeric = typeof candidate === "bigint" ? Number(candidate) : Number(candidate);
  const updatedTime = hasUpdatedMarker && Number.isFinite(numeric) ? numeric : undefined;
  const edited = wrapperEdited || metadata.EDITED === "true" || hasUpdatedMarker;
  return updatedTime === undefined ? { edited } : { edited, updatedTime };
}

export type TalkMessageReadRangeEntry = {
  startMessageId: string;
  endMessageId: string;
  startTime: number;
  endTime: number;
};

export type TalkMessageReadRange = {
  chatId: string;
  ranges: Record<string, TalkMessageReadRangeEntry[]>;
};

function objectRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function int64String(value: unknown): string {
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value) && Number.isInteger(value)) return String(value);
  if (value && typeof value === "object") {
    try {
      const text = String(value).trim();
      if (/^-?\d+$/.test(text)) return text;
    } catch { /* ignore malformed int64 wrappers */ }
  }
  return "";
}

function int64Time(value: unknown): number {
  if (typeof value === "bigint") {
    const numeric = Number(value);
    return Number.isSafeInteger(numeric) ? numeric : 0;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function readRangeEntries(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const record = objectRecord(value);
  if (!Object.keys(record).length) return [];
  if ("startMessageId" in record || "endMessageId" in record || "1" in record || "2" in record) return [record];
  return Object.entries(record)
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([, entry]) => entry);
}

/**
 * Normalize LINEJS's getMessageReadRange response. In 3.4.2 the generated
 * Thrift schema names the map value as the unresolved type `th`, so each
 * reader's list can arrive as an object with numeric keys and each entry can
 * still use raw field ids (1..4). Keep that quirk inside the adapter.
 */
export function normalizeTalkMessageReadRanges(value: unknown): TalkMessageReadRange[] {
  const rows = Array.isArray(value) ? value : [];
  return rows.flatMap((row): TalkMessageReadRange[] => {
    const raw = objectRecord(row);
    const chatId = String(raw.chatId ?? raw["1"] ?? "").trim();
    if (!chatId) return [];
    const rawRanges = objectRecord(raw.ranges ?? raw["2"]);
    const ranges: Record<string, TalkMessageReadRangeEntry[]> = {};
    for (const [readerMid, rawEntries] of Object.entries(rawRanges)) {
      const mid = String(readerMid).trim();
      if (!mid) continue;
      const entries = readRangeEntries(rawEntries).flatMap((entry): TalkMessageReadRangeEntry[] => {
        const item = objectRecord(entry);
        const startMessageId = int64String(item.startMessageId ?? item["1"]);
        const endMessageId = int64String(item.endMessageId ?? item["2"]);
        if (!startMessageId || !endMessageId) return [];
        return [{
          startMessageId,
          endMessageId,
          startTime: int64Time(item.startTime ?? item["3"]),
          endTime: int64Time(item.endTime ?? item["4"]),
        }];
      });
      if (entries.length) ranges[mid] = entries;
    }
    return [{ chatId, ranges }];
  });
}

export async function getTalkMessageReadRanges(
  client: LineClient,
  chatIds: string[],
): Promise<TalkMessageReadRange[]> {
  const uniqueChatIds = [...new Set(chatIds.map((chatId) => String(chatId).trim()).filter(Boolean))];
  if (!uniqueChatIds.length) return [];
  const result = await (client as any).base.talk.getMessageReadRange({
    chatIds: uniqueChatIds,
    syncReason: "INTERNAL",
  });
  return normalizeTalkMessageReadRanges(result);
}

export function getMessageBoxes(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.getMessageBoxes(params);
}

export function getUserFriendIds(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.relation.getUserFriendIds(params);
}

export function getSquareChatStatus(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.square.getSquareChatStatus(params);
}

export function fetchSquareChatEvents(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.square.fetchSquareChatEvents(params);
}

export function getPreviousMessages(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.getPreviousMessagesV2WithRequest(params);
}

export function getRecentMessages(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.getRecentMessagesV2(params);
}

export function profileMid(client: LineClient): unknown {
  return (client as any).base.profile?.mid;
}

export function updateOwnProfile(client: LineClient, values: Record<string, unknown>) {
  const allowed = ["displayName", "statusMessage", "phoneticName", "musicProfile", "allowSearchByUserid", "allowSearchByEmail", "hiddenFromList"] as const;
  const update: Record<string, string | boolean> = {};
  for (const field of allowed) {
    if (!(field in values)) continue;
    const value = values[field];
    if (typeof value !== (field.startsWith("allow") || field === "hiddenFromList" ? "boolean" : "string")) {
      throw new TypeError(`Invalid profile field: ${field}`);
    }
    update[field] = value as string | boolean;
  }
  if (!Object.keys(update).length) throw new Error("No supported profile fields supplied");
  return (client as any).updateMyProfile(update);
}

export function decryptE2EEMessage(client: LineClient, encrypted: unknown) {
  return (client as any).base.e2ee.decryptE2EEMessage(encrypted);
}

/**
 * Name the actual cause when a direct message cannot be decrypted.
 * LINEJS falls back to the active self key when the envelope's receiver key
 * ID is absent, so the GCM failure looks like a corrupt message. In practice
 * the keychain is stale because another device registered a newer key after
 * this one; no local private key can open the message until those keys are
 * imported.
 */
function e2eeChunkKeyId(chunk: unknown): number | undefined {
  const bytes = Buffer.isBuffer(chunk)
    ? chunk
    : chunk instanceof Uint8Array
      ? Buffer.from(chunk)
      : undefined;
  return bytes && bytes.length === 4 ? bytes.readUInt32BE(0) : undefined;
}

async function missingSelfKeyId(client: LineClient, keyId: number | undefined): Promise<number | undefined> {
  if (keyId === undefined) return undefined;
  const e2ee = (client as any).base?.e2ee;
  if (typeof e2ee?.getE2EESelfKeyDataByKeyId !== "function") return undefined;
  const stored = await e2ee.getE2EESelfKeyDataByKeyId(keyId);
  return stored && typeof stored === "object" ? undefined : keyId;
}

function directMessageEnvelope(client: LineClient, message: unknown): { raw: Record<string, unknown>; selfMid: string } | null {
  const raw = message && typeof message === "object" && !Array.isArray(message)
    ? message as Record<string, unknown>
    : null;
  if (!raw) return null;
  const toType = String(raw.toType ?? "").trim().toUpperCase();
  // Only 1:1 USER envelopes carry a device key. Group and room envelopes use
  // a shared group key and are resolved elsewhere.
  if (toType !== "USER" && toType !== "0") return null;
  const base = (client as any).base;
  const selfMid = String(base?.profile?.mid ?? "").trim();
  return selfMid ? { raw, selfMid } : null;
}

/** Key ID this device must hold to open an incoming direct message. */
export async function missingE2EEReceiverKeyId(client: LineClient, message: unknown): Promise<number | undefined> {
  const envelope = directMessageEnvelope(client, message);
  if (!envelope) return undefined;
  const { raw, selfMid } = envelope;
  const from = String(raw.from ?? "").trim();
  const to = String(raw.to ?? "").trim();
  if (!from || from === selfMid || to !== selfMid) return undefined;
  const chunks = Array.isArray(raw.chunks) ? raw.chunks : [];
  if (chunks.length < 5) return undefined;
  return missingSelfKeyId(client, e2eeChunkKeyId(chunks[4]));
}

/**
 * Sender key ID of an own message written by another one of this account's
 * devices (normally the phone). LINEJS silently falls back to this device's
 * active key when the ID is absent from the keychain, so the GCM failure looks
 * like a corrupt message. The private key only arrives with a QR keychain
 * import, and no local retry can recover it.
 */
export async function missingE2EESenderKeyId(client: LineClient, message: unknown): Promise<number | undefined> {
  const envelope = directMessageEnvelope(client, message);
  if (!envelope) return undefined;
  const { raw, selfMid } = envelope;
  const from = String(raw.from ?? "").trim();
  if (!from || from !== selfMid) return undefined;
  const chunks = Array.isArray(raw.chunks) ? raw.chunks : [];
  if (chunks.length < 5) return undefined;
  return missingSelfKeyId(client, e2eeChunkKeyId(chunks[3]));
}

/**
 * LINEJS unwraps a group's shared key with the device key named by the server
 * (`receiverKeyId`). When another device registered a newer key, this device's
 * keychain has no such entry and LINEJS fails with a bare
 * "Cannot read properties of undefined (reading 'privKey')". Recognise that
 * failure so it is reported as a missing key, not as a corrupt message.
 */
export function isMissingE2EEKeyError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error instanceof TypeError
    ? /reading 'privKey'|reading "privKey"/.test(error.message)
    : /NoE2EEKey|E2EE Key has not been saved/i.test(`${error.name} ${error.message}`);
}

/** User-facing explanation for {@link isMissingE2EEKeyError} failures. */
export const MISSING_E2EE_KEY_MESSAGE =
  "เครื่องนี้ไม่มีกุญแจเข้ารหัส (E2EE) ของข้อความนี้ — นำเข้า keychain หรือเข้าสู่ระบบด้วย QR ใหม่";

/**
 * LINE only accepts an E2EE sender key that belongs to the account keychain
 * shared with the phone. Registering a fresh key pair on the desktop makes the
 * message readable by its recipient but never by the user's own phone, and it
 * does not bring the phone's newer private keys here. The QR keychain import is
 * the only exchange that updates both sides, so a rejected sender key must
 * require that import instead of silently rotating to a key the phone lacks.
 */
export const E2EE_KEYCHAIN_REFRESH_MESSAGE =
  "ต้องซิงก์คีย์ E2EE กับมือถือก่อนส่ง — กด “รับคีย์ E2EE จากมือถือ” แล้วสแกน QR ด้วย LINE บัญชีเดียวกัน";

/** The active sender key is stale; only a phone-mediated keychain import repairs it. */
export function e2eeKeychainRefreshRequired(cause?: unknown): Error {
  const error = new Error(E2EE_KEYCHAIN_REFRESH_MESSAGE, cause === undefined ? undefined : { cause });
  error.name = "E2EEKeychainRefreshRequired";
  return error;
}

/**
 * LINE accepts only the newest key registered for the account as a sender key.
 * The keychain can hold that key (the phone shared it during QR login) while
 * the local alias still points at an older generation, and then every send is
 * refused with E2EE_UPDATE_SENDER_KEY even though the private key is present.
 * Switch to the newest registered key that this device can actually verify,
 * without registering anything: the phone already has every key here, so both
 * the recipients and the user's phone can still read the message.
 */
export async function activateNewestRegisteredSelfKey(client: LineClient): Promise<boolean> {
  const base = (client as any).base;
  const e2ee = base?.e2ee;
  const selfMid = String(base?.profile?.mid ?? "").trim();
  if (!selfMid || typeof e2ee?.getE2EESelfKeyData !== "function") return false;
  if (typeof e2ee?.getE2EESelfKeyDataByKeyId !== "function" || typeof e2ee?.saveE2EESelfKeyData !== "function") return false;
  if (typeof base?.talk?.getE2EEPublicKeys !== "function") return false;

  const current = await e2ee.getE2EESelfKeyData(selfMid).catch(() => undefined);
  const currentKeyId = Number(current?.keyId);
  const registered = await base.talk.getE2EEPublicKeys().catch(() => undefined);
  if (!Array.isArray(registered)) return false;
  const candidates = registered
    .map((entry: any) => ({
      keyId: Number(entry?.keyId ?? entry?.[2]),
      keyData: entry?.keyData ?? entry?.[4],
    }))
    .filter((entry: any) => Number.isFinite(entry.keyId) && entry.keyId > 0)
    .sort((left: any, right: any) => right.keyId - left.keyId);

  for (const candidate of candidates) {
    // Only move forward. LINE asks for an update because a newer generation
    // exists; falling back to an older key cannot satisfy that and would make
    // the message unreadable for recipients that no longer cache it.
    if (Number.isFinite(currentKeyId) && candidate.keyId <= currentKeyId) continue;
    const stored = await e2ee.getE2EESelfKeyDataByKeyId(candidate.keyId).catch(() => undefined);
    if (!stored || typeof stored !== "object") continue;
    const privateKey = Buffer.from(String((stored as any).privKey ?? ""), "base64");
    const publicKey = Buffer.from(String((stored as any).pubKey ?? ""), "base64");
    if (privateKey.length !== 32 || publicKey.length !== 32) continue;
    if (typeof e2ee.verifyE2EEKeyPair === "function" && !e2ee.verifyE2EEKeyPair(privateKey, publicKey)) continue;
    if (typeof e2ee.verifyStoredKeyAgainstServer !== "function") continue;
    const verified = await e2ee.verifyStoredKeyAgainstServer(candidate.keyId, privateKey).catch(() => undefined);
    if (verified !== true) continue;
    await e2ee.saveE2EESelfKeyData({
      keyId: candidate.keyId,
      privKey: (stored as any).privKey,
      pubKey: (stored as any).pubKey,
      e2eeVersion: (stored as any).e2eeVersion,
    });
    return true;
  }
  return false;
}

export type LineyPollingOptions = {
  signal?: AbortSignal;
  onError?: (error: unknown) => void;
  pollingInterval?: number;
};

export type LineyPollingSession = {
  talk(options?: LineyPollingOptions): AsyncIterable<unknown>;
  square(options?: LineyPollingOptions): AsyncIterable<unknown>;
};

export function createPollingSession(client: LineClient): LineyPollingSession {
  const base = (client as any).base;
  const polling = base.createPolling();
  const square = base.square;
  const fetchMyEvents = square.fetchMyEvents;

  // PUSH and REST share LINEJS's Square syncToken. Serialize every fetch and
  // keep a REST pagination cycle exclusive until all continuation pages have
  // been yielded. Otherwise PUSH can commit the page-level syncToken while
  // REST still has an outstanding continuationToken.
  let fetchLock: Promise<void> = Promise.resolve();
  const acquireFetchLock = async (): Promise<() => void> => {
    const previous = fetchLock;
    let release!: () => void;
    fetchLock = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    return release;
  };

  // A PUSH response owns the shared lock through LINEJS's cursor commit,
  // which happens after its await of fetchMyEvents.
  let pushResponseOwnsFetchLock = false;
  square.fetchMyEvents = async function (...args: unknown[]) {
    if (pushResponseOwnsFetchLock) {
      return await fetchMyEvents.apply(this, args as never);
    }
    const release = await acquireFetchLock();
    try {
      return await fetchMyEvents.apply(this, args as never);
    } finally {
      release();
    }
  };

  // The initial PUSH sign-on response also commits poll.sync.square directly
  // (without calling square.fetchMyEvents), so put that callback behind the
  // same lock. Conn invokes it without awaiting; the original handler already
  // owns its internal error handling.
  const push = base.push;
  const onPushResponse = push?.onPushResponse;
  if (typeof onPushResponse === "function") {
    push.onPushResponse = (...args: unknown[]) => acquireFetchLock().then(async (release) => {
      try {
        let result: unknown;
        try {
          pushResponseOwnsFetchLock = true;
          result = onPushResponse.apply(push, args);
        } finally {
          pushResponseOwnsFetchLock = false;
        }
        return await result;
      } catch (error) {
        try { base.log?.("PUSH response failed", { error }); } catch { /* best effort */ }
      } finally {
        // Release even if LINEJS throws synchronously before returning a Promise.
        release();
      }
    });
  }

  const onSignOnResponse = push?.onSignOnResponse;
  if (typeof onSignOnResponse === "function") {
    push.onSignOnResponse = (...args: unknown[]) => acquireFetchLock().then(async (release) => {
      try {
        return await onSignOnResponse(...args);
      } finally {
        release();
      }
    }).catch((error: unknown) => {
      try { base.log?.("PUSH sign-on response failed", { error }); } catch { /* best effort */ }
    });
  }

  const squareStream = async function* (options: LineyPollingOptions = {}) {
    const pollingInterval = options.pollingInterval ?? 1000;
    const wait = (ms: number) => new Promise<void>((resolve) => {
      if (options.signal?.aborted) return resolve();
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", done);
        resolve();
      }
      options.signal?.addEventListener("abort", done, { once: true });
    });

    while (!options.signal?.aborted) {
      let release: (() => void) | undefined;
      try {
        release = await acquireFetchLock();
        if (options.signal?.aborted) break;
        let continuationToken: string | undefined;
        let syncToken = polling.sync.square;

        do {
          const response = await fetchMyEvents.call(square, {
            syncToken,
            continuationToken,
            limit: 100,
          });
          syncToken = response.syncToken ?? syncToken;
          continuationToken = response.continuationToken;

          // Keep the lock while yielding the entire response/page chain. If
          // the primary transport recovers, the fallback supervisor drains
          // this cycle before PUSH is allowed to advance the shared cursor.
          for (const event of response.events ?? []) yield event;
        } while (continuationToken);

        polling.sync.square = syncToken;
      } catch (error) {
        options.onError?.(error);
      } finally {
        release?.();
      }

      await wait(pollingInterval);
      if (options.signal?.aborted) break;
    }
  };

  return {
    talk: (options = {}) => polling._listenTalkEvents(options),
    square: (options = {}) => squareStream(options),
  };
}

export function push(client: LineClient) {
  return (client as any).base.push;
}

export function renewPushStreams(pushClient: any): void {
  pushClient.opStream.renew();
  pushClient.sqStream.renew();
}

export function renewPushStream(pushClient: any, stream: "op" | "sq"): void {
  (stream === "op" ? pushClient.opStream : pushClient.sqStream).renew();
}

export function pushStream(pushClient: any, stream: "op" | "sq"): AsyncIterable<unknown> {
  return (stream === "op" ? pushClient.opStream : pushClient.sqStream).stream;
}

export function closePushStream(pushClient: any, stream: "op" | "sq"): void {
  try { (stream === "op" ? pushClient.opStream : pushClient.sqStream).close(); } catch { /* best effort */ }
}

export async function closePushConnections(pushClient: any): Promise<void> {
  const connections = Array.isArray(pushClient?.conns) ? [...pushClient.conns] : [];
  await Promise.all(connections.map(async (connection: any) => {
    try { await connection?.close?.(); } catch { /* best effort */ }
  }));
  if (Array.isArray(pushClient?.conns)) pushClient.conns.length = 0;
}

export function setPushListening(pushClient: any, listening: boolean): void {
  pushClient.islisten = listening;
}

export function initializePushConnection(pushClient: any, revision: number, operations: number[]) {
  return pushClient.initializeConn(revision, operations);
}

export function readPush(pushClient: any, operations: number[]) {
  return pushClient.InitAndRead(operations);
}

/**
 * LINEJS resolves `Conn.new()` after 300ms even when the HTTP/2 response has
 * not arrived yet, and `read()` gives it only another 500ms before throwing.
 * A cold start routinely needs longer than that, which used to burn the first
 * handshake attempt and hand the session to REST polling.
 */
export function waitForPushTransport(pushClient: any, timeoutMs = 10_000): Promise<boolean> {
  const ready = () => Boolean(pushClient?.conns?.[0]?.resStream);
  if (ready()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const tick = () => {
      if (ready()) return resolve(true);
      if (Date.now() - startedAt >= timeoutMs) return resolve(false);
      setTimeout(tick, 100);
    };
    tick();
  });
}

/**
 * Observe the first complete Talk sync response from the LEGY PUSH stream.
 * A successful HTTP/2 connection alone does not prove that Talk events are
 * subscribed and syncing. Keep this LINEJS-internal hook inside the adapter.
 */
export function observePushTalkSyncResponse(
  pushClient: any,
  onResponse: () => void,
  onFrame?: (frame: { requestId: number; isFin: boolean; service: number | null; method: string | null; bytes: number }) => void,
): () => void {
  const original = pushClient?.onSignOnResponse;
  if (typeof original !== "function") throw new Error("LINEJS PUSH sign-on response handler is unavailable");

  const wrapped = async (requestId: number, isFin: boolean, data: Uint8Array) => {
    const request = pushClient.signOnRequests?.[requestId];
    const isTalkSyncResponse = isFin
      && Array.isArray(request)
      && Number(request[0]) === 8
      && request[1] === "sync";
    if (onFrame) {
      try {
        onFrame({
          requestId,
          isFin,
          service: Array.isArray(request) ? Number(request[0]) : null,
          method: Array.isArray(request) ? String(request[1]) : null,
          bytes: data?.length ?? 0,
        });
      } catch { /* frame observers must not break LINEJS frame handling */ }
    }
    const result = await original.call(pushClient, requestId, isFin, data);
    // LINEJS returns false when it cannot parse or accept a sign-on response.
    // Do not promote a rejected Talk sync handshake to a healthy transport.
    if (isTalkSyncResponse && result !== false) {
      try { onResponse(); } catch { /* readiness observers must not break LINEJS frame handling */ }
    }
    return result;
  };

  pushClient.onSignOnResponse = wrapped;
  return () => {
    if (pushClient.onSignOnResponse === wrapped) pushClient.onSignOnResponse = original;
  };
}

/** Observe LINEJS LEGY PUSH heartbeat acknowledgements without replacing its behavior. */
export function observePushHeartbeat(pushClient: any, onHeartbeat: (pingId: number) => void): () => void {
  const original = pushClient?.onPingCallback;
  if (typeof original !== "function") throw new Error("LINEJS PUSH heartbeat handler is unavailable");

  const wrapped = function (this: unknown, pingId: number) {
    const result = original.call(this, pingId);
    try { onHeartbeat(pingId); } catch { /* observers must not break LINEJS heartbeat handling */ }
    return result;
  };
  pushClient.onPingCallback = wrapped;
  return () => {
    if (pushClient.onPingCallback === wrapped) pushClient.onPingCallback = original;
  };
}

export function on(client: LineClient, event: string, listener: (...args: any[]) => void): void {
  (client as any).base.on(event, listener);
}

export type TalkSyncCursor = {
  revision: number;
  globalRev: number;
  individualRev: number;
};

const EMPTY_TALK_SYNC_CURSOR: TalkSyncCursor = { revision: 0, globalRev: 0, individualRev: 0 };

const finiteCursorPart = (value: unknown): number => {
  const next = Number(value);
  return Number.isFinite(next) && next > 0 ? Math.trunc(next) : 0;
};

/**
 * Read the Talk sync cursor LINEJS keeps in memory.
 *
 * PUSH and fallback polling share `base.poll.sync.talk`, and it only lives in
 * memory. Without persisting it, every app start requests a full account sync
 * from revision zero; on a large account that routinely outlives the PUSH
 * readiness window and delays realtime delivery.
 */
export function talkSyncCursor(client: LineClient): TalkSyncCursor {
  const talk = (client as any)?.base?.poll?.sync?.talk ?? {};
  return {
    revision: finiteCursorPart(talk.revision),
    globalRev: finiteCursorPart(talk.globalRev),
    individualRev: finiteCursorPart(talk.individualRev),
  };
}

/** Restore a cursor captured by `talkSyncCursor` before attaching transports. */
export function restoreTalkSyncCursor(client: LineClient, cursor: TalkSyncCursor | null | undefined): void {
  const talk = (client as any)?.base?.poll?.sync?.talk;
  if (!talk) return;
  talk.revision = finiteCursorPart(cursor?.revision);
  talk.globalRev = finiteCursorPart(cursor?.globalRev);
  talk.individualRev = finiteCursorPart(cursor?.individualRev);
}

/**
 * LINE answers a Talk sync with `410 Gone` when the cursor is no longer
 * accepted (expired, or advanced by another device). The only recovery is a
 * fresh full sync, which starts again from revision zero.
 */
export function isExpiredTalkSyncCursorError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /status=410\b/.test(message);
}

/** Drop the cursor after an expired-sync response so the next attempt resyncs. */
export function resetTalkSyncCursor(client: LineClient): void {
  restoreTalkSyncCursor(client, EMPTY_TALK_SYNC_CURSOR);
}

function codeFromTalkErrorMessage(message: string): string {
  const marker = message.indexOf('"code"');
  if (marker < 0) return "";
  const colon = message.indexOf(":", marker + 6);
  if (colon < 0) return "";
  const quoteStart = message.indexOf('"', colon + 1);
  if (quoteStart < 0) return "";
  const quoteEnd = message.indexOf('"', quoteStart + 1);
  return quoteEnd > quoteStart ? message.slice(quoteStart + 1, quoteEnd) : "";
}

function talkSendErrorCode(error: unknown): string {
  if (typeof error === "string") return codeFromTalkErrorMessage(error);
  if (!error || typeof error !== "object") return "";
  const value = error as {
    code?: unknown;
    data?: { code?: unknown; e?: { code?: unknown }; error?: { code?: unknown } };
    message?: unknown;
    cause?: unknown;
  };
  const code = value.data?.code ?? value.data?.e?.code ?? value.data?.error?.code ?? value.code;
  if (code !== undefined && code !== null) return String(code);
  const message = typeof value.message === "string" ? value.message : String(error);
  const parsedCode = codeFromTalkErrorMessage(message);
  if (parsedCode) return parsedCode;
  return value.cause && value.cause !== error ? talkSendErrorCode(value.cause) : "";
}
function isTalkSenderKeyError(error: unknown): boolean {
  const code = talkSendErrorCode(error);
  if (code === "E2EE_UPDATE_SENDER_KEY" || code === "83") return true;
  const message = error instanceof Error ? error.message : String(error);
  return message.toLowerCase().includes("invalid sender key");
}

/** LINE asks for plaintext when a chat has a member with Letter Sealing off. */
export function isE2EEPlainRetryError(error: unknown): boolean {
  const code = talkSendErrorCode(error);
  if (code === "E2EE_RETRY_PLAIN" || code === "98") return true;
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("E2EE_RETRY_PLAIN");
}

export async function sendTalkMessage(
  client: LineClient,
  params: Record<string, unknown>,
  rebuildAfterSenderKeyUpdate?: () => Promise<Record<string, unknown>>,
) {
  const talk = (client as any).base.talk;
  try {
    return await talk.sendMessage(params);
  } catch (error) {
    if (!isTalkSenderKeyError(error) || params.e2ee === false) throw error;
    // Never register a fresh sender key here. LINE would accept the message,
    // but the phone's keychain would never learn that private key, so the
    // user's own phone could not read anything sent from this device. If the
    // keychain already holds the newest registered key (normal after a QR
    // import), switch to it and retry; otherwise require a fresh import.
    if (await activateNewestRegisteredSelfKey(client)) {
      try {
        const retryParams = rebuildAfterSenderKeyUpdate
          ? await rebuildAfterSenderKeyUpdate()
          : { ...params, e2ee: true };
        return await talk.sendMessage(retryParams);
      } catch (retryError) {
        if (!isTalkSenderKeyError(retryError)) throw retryError;
      }
    }
    throw e2eeKeychainRefreshRequired(error);
  }
}
export function uploadObjTalk(client: LineClient, ...args: any[]) {
  return (client as any).base.obs.uploadObjTalk(...args);
}

export type TalkMediaObjectType = "image" | "video" | "audio" | "file" | "gif";

export type TalkMediaOptions = {
  to: string;
  oType: TalkMediaObjectType;
  data: Blob;
  filename?: string;
  preview?: Blob;
  durationMs?: number;
  relatedMessageId?: string;
  relation?: ForwardSendRelation;
};

const TALK_MEDIA_TYPES: Record<TalkMediaObjectType, [string, number]> = {
  image: ["emi", 1],
  video: ["emv", 2],
  audio: ["ema", 3],
  file: ["emf", 14],
  gif: ["emi", 1],
};

const TALK_MEDIA_CONTENT_NAMES: Record<TalkMediaObjectType, string> = {
  image: "IMAGE",
  video: "VIDEO",
  audio: "AUDIO",
  file: "FILE",
  gif: "IMAGE",
};

async function sendTalkMediaPlain(client: LineClient, options: TalkMediaOptions): Promise<unknown> {
  const { to, oType, data, filename, durationMs, relatedMessageId, relation } = options;
  // LINE's plaintext media flow reserves the Talk message first, then attaches
  // the OBS object using the reserved message id. Keep the reply/forward
  // relation on the reservation; LINE reads it before the upload lands.
  const reserved = relation
    ? await sendTalkForward(client, {
        to,
        text: "",
        contentType: TALK_MEDIA_TYPES[oType][1],
        relatedMessageId: relation.relatedMessageId,
        relatedMessageServiceCode: relation.relatedMessageServiceCode,
        e2ee: false,
      })
    : await sendTalkMessage(client, {
        to,
        contentType: TALK_MEDIA_CONTENT_NAMES[oType],
        text: "",
        e2ee: false,
        ...(relatedMessageId ? { relatedMessageId } : {}),
      });
  const messageId = String((reserved as { id?: unknown } | null)?.id ?? "").trim();
  if (!messageId) throw new Error("LINE did not return a media message id");
  await uploadObjTalk(client, to, oType, data, messageId, filename, durationMs);
  return reserved;
}

function registeredE2EEPublicKey(value: unknown): Buffer | undefined {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    const key = Buffer.from(value);
    return key.length === 32 ? key : undefined;
  }
  if (typeof value !== "string") return undefined;

  // LINEJS types expose keyData as Buffer | string. Thrift normally returns
  // Buffer, while some compatible clients serialize binary as base64 or a
  // Latin-1 byte string. Normalize all supported representations.
  const base64 = Buffer.from(value, "base64");
  if (base64.length === 32) return base64;
  if (value.length === 32 && Array.from(value).every((char) => (char.codePointAt(0) ?? 256) <= 255)) {
    const binary = Buffer.from(value, "latin1");
    if (binary.length === 32) return binary;
  }
  return undefined;
}

/**
 * LINE accepts an E2EE envelope without being able to prove that the sender's
 * local private key matches the public key registered for that key ID. A
 * stale keychain can therefore produce a successfully uploaded message that
 * every recipient is unable to decrypt. Check the active key before uploading
 * any encrypted media; never rotate keys automatically on this path.
 */
async function assertActiveE2EESenderKeyMatchesServer(client: LineClient): Promise<void> {
  const base = (client as any).base;
  const e2ee = base?.e2ee;
  const selfMid = String(base?.profile?.mid ?? "").trim();
  if (!selfMid || typeof e2ee?.getE2EESelfKeyData !== "function") {
    throw new Error("LINE E2EE sender key is unavailable. Reconnect this account with QR before sending files.");
  }
  if (typeof e2ee.verifyE2EEKeyPair !== "function" || typeof base?.talk?.getE2EEPublicKeys !== "function") {
    throw new Error("LINE cannot verify the active E2EE sender key. Reconnect this account with QR before sending files.");
  }

  const activeKey = await e2ee.getE2EESelfKeyData(selfMid);
  const keyId = String(activeKey?.keyId ?? "").trim();
  const privateKey = Buffer.from(String(activeKey?.privKey ?? ""), "base64");
  const localPublicKey = Buffer.from(String(activeKey?.pubKey ?? ""), "base64");
  if (!keyId || privateKey.length !== 32 || localPublicKey.length !== 32
    || !e2ee.verifyE2EEKeyPair(privateKey, localPublicKey)) {
    throw new Error("The active LINE E2EE keypair is invalid. Reconnect this account with QR before sending files.");
  }

  const registeredKeys = await base.talk.getE2EEPublicKeys();
  if (!Array.isArray(registeredKeys)) {
    throw new Error("LINE did not return the registered E2EE sender keys. File upload was stopped.");
  }
  const registeredKey = registeredKeys.find((entry: any) =>
    String(entry?.keyId ?? entry?.[2] ?? "") === keyId);
  const registeredPublicKeyData = registeredKey?.keyData ?? registeredKey?.[4];
  const registeredPublicKey = registeredE2EEPublicKey(registeredPublicKeyData);
  if (!registeredPublicKey) {
    throw new Error("The active LINE E2EE sender key is not registered on LINE. Refresh the keychain with QR before sending files.");
  }
  if (registeredPublicKey.length !== 32
    || !registeredPublicKey.equals(localPublicKey)
    || !e2ee.verifyE2EEKeyPair(privateKey, registeredPublicKey)) {
    throw new Error("The active LINE E2EE sender key does not match LINE's registered public key. Refresh the keychain with QR before sending files.");
  }
}

/**
 * LINEJS 3.5.0 can upload Talk media with E2EE, but its public helper does
 * not expose relatedMessageId. Keep the upstream wire sequence here at the
 * adapter boundary and add the reply relation only to the final Talk message.
 * When LINE answers E2EE_RETRY_PLAIN (at least one group member has Letter
 * Sealing off), use the plaintext media flow so the upload still succeeds.
 */
export async function sendTalkMediaE2EE(client: LineClient, options: TalkMediaOptions): Promise<unknown> {
  const { to } = options;
  if (!(to.startsWith("u") || to.startsWith("c"))) throw new Error("invalid Talk MID");
  try {
    return await sendTalkMediaEncrypted(client, options);
  } catch (error) {
    if (!isE2EEPlainRetryError(error)) throw error;
    return sendTalkMediaPlain(client, options);
  }
}

async function sendTalkMediaEncrypted(client: LineClient, options: TalkMediaOptions): Promise<unknown> {
  const { to, oType, data, filename, preview, durationMs, relatedMessageId, relation } = options;
  const [obsNamespace, contentType] = TALK_MEDIA_TYPES[oType];
  await assertActiveE2EESenderKeyMatchesServer(client);
  const ext = filename?.split(".").at(-1)?.trim() || "bin";
  const mediaName = filename || "line." + ext;
  const params: Record<string, string> = { type: "file" };
  if (oType === "gif") params.cat = "original";

  const base = (client as any).base;
  const encrypted = await base.e2ee.encryptByKeyMaterial(Buffer.from(await data.arrayBuffer()));
  // Negotiate the group/receiver key before uploading: a chat with Letter
  // Sealing off answers with E2EE_RETRY_PLAIN, and the plaintext fallback
  // should not leave orphaned encrypted OBS objects behind.
  let initialChunks: Buffer[] | undefined = await base.e2ee.encryptE2EEMessage(
    to,
    { keyMaterial: encrypted.keyMaterial, fileName: mediaName },
    contentType,
  );
  const encryptedBytes = Buffer.isBuffer(encrypted.encryptedData)
    ? encrypted.encryptedData
    : Buffer.from(encrypted.encryptedData);
  const encryptedBlob = new Blob([new Uint8Array(encryptedBytes)]);
  const tempId = `reqid-${crypto.randomUUID()}`;
  const original = await base.obs.uploadObjectForService({
    data: encryptedBlob,
    oType: "file",
    obsPath: `talk/${obsNamespace}/${tempId}`,
    params,
  });
  const objId = String(original?.objId ?? "").trim();
  if (!objId) throw new Error("LINE OBS did not return an object id");

  if (oType === "image" || oType === "gif" || oType === "video") {
    let previewBlob = encryptedBlob;
    if (preview) {
      const previewEncrypted = await base.e2ee.encryptByKeyMaterial(
        Buffer.from(await preview.arrayBuffer()),
        Buffer.from(String(encrypted.keyMaterial), "base64"),
      );
      const previewBytes = Buffer.isBuffer(previewEncrypted.encryptedData)
        ? previewEncrypted.encryptedData
        : Buffer.from(previewEncrypted.encryptedData);
      previewBlob = new Blob([new Uint8Array(previewBytes)]);
    }
    const previewUpload = await base.obs.uploadObjectForService({
      data: previewBlob,
      oType: "file",
      obsPath: `talk/${obsNamespace}/${objId}__ud-preview`,
      params,
    });
    if (String(previewUpload?.objId ?? "") !== objId) throw new Error("LINE OBS preview object id mismatch");
  }

  const roundedDuration = typeof durationMs === "number" ? Math.round(durationMs) : NaN;
  const durationMetadata = oType === "video" && Number.isSafeInteger(roundedDuration) && roundedDuration > 0
    ? { DURATION: String(roundedDuration) }
    : {};

  const contentMetadata = {
    SID: obsNamespace,
    OID: objId,
    FILE_SIZE: String(encryptedBlob.size),
    e2eeVersion: "2",
    ...(oType === "image" || oType === "gif" || oType === "video"
      ? { MEDIA_CONTENT_INFO: JSON.stringify({
        category: "original",
        fileSize: encryptedBlob.size,
        extension: ext,
        animated: oType === "gif",
      }) }
      : {}),
    ...durationMetadata,
  };
  const buildEncryptedMessage = async () => {
    const chunks = initialChunks ?? await base.e2ee.encryptE2EEMessage(
      to,
      { keyMaterial: encrypted.keyMaterial, fileName: mediaName },
      contentType,
    );
    initialChunks = undefined;
    if (relation) {
      return {
        to,
        chunks,
        contentType,
        contentMetadata,
        relatedMessageId: relation.relatedMessageId,
        messageRelationType: "FORWARD",
        relatedMessageServiceCode: relation.relatedMessageServiceCode,
      };
    }
    return {
      to,
      chunks,
      contentType,
      contentMetadata,
      ...(relatedMessageId ? { relatedMessageId } : {}),
      e2ee: true,
    };
  };

  if (relation) {
    const talk = (client as any).base.talk;
    const send = async () => request(
      client,
      LINEStruct.sendMessage_args({ seq: await getReqseq(client), message: await buildEncryptedMessage() } as any),
      "sendMessage",
      talk.protocolType,
      true,
      talk.requestPath,
    );
    try {
      return await send();
    } catch (error) {
      if (!isTalkSenderKeyError(error)) throw error;
      if (await activateNewestRegisteredSelfKey(client)) {
        try {
          return await send();
        } catch (retryError) {
          if (!isTalkSenderKeyError(retryError)) throw retryError;
        }
      }
      throw e2eeKeychainRefreshRequired(error);
    }
  }

  return sendTalkMessage(client, await buildEncryptedMessage(), buildEncryptedMessage);
}

export type ForwardSendRelation = {
  relatedMessageId: string;
  relatedMessageServiceCode: "TALK" | "SQUARE";
};

export type TalkForwardOptions = {
  to: string;
  text?: string;
  contentType: number;
  contentMetadata?: Record<string, string>;
  relatedMessageId: string;
  relatedMessageServiceCode: "TALK" | "SQUARE";
  e2ee: boolean;
};

/**
 * Send a message that carries LINE's forward relation. LINEJS's own
 * sendMessage rewrites any relatedMessageId to relation REPLY, so forwards
 * must build the thrift arguments themselves.
 */
export async function sendTalkForward(client: LineClient, options: TalkForwardOptions): Promise<unknown> {
  const talk = (client as any).base.talk;
  const contentMetadata: Record<string, string> = { ...(options.contentMetadata ?? {}) };
  const buildMessage = async (): Promise<Record<string, unknown>> => {
    const message: Record<string, unknown> = {
      to: options.to,
      contentType: options.contentType,
      contentMetadata,
      relatedMessageId: options.relatedMessageId,
      messageRelationType: "FORWARD",
      relatedMessageServiceCode: options.relatedMessageServiceCode,
      // Letter Sealing covers the body: LINEJS's own E2EE path drops the
      // plaintext field, and so must a forward.
      ...(options.text !== undefined && !options.e2ee ? { text: options.text } : {}),
    };
    if (options.e2ee) {
      message.chunks = await (client as any).base.e2ee.encryptE2EEMessage(options.to, options.text ?? " ", options.contentType);
      Object.assign(contentMetadata, {
        e2eeVersion: "2",
        contentType: String(options.contentType || 0),
        e2eeMark: "2",
      });
    }
    return message;
  };
  const send = async () => request(
    client,
    LINEStruct.sendMessage_args({ seq: await getReqseq(client), message: await buildMessage() } as any),
    "sendMessage",
    talk.protocolType,
    true,
    talk.requestPath,
  );
  try {
    return await send();
  } catch (error) {
    if (!options.e2ee || !isTalkSenderKeyError(error)) throw error;
    if (await activateNewestRegisteredSelfKey(client)) {
      try {
        return await send();
      } catch (retryError) {
        if (!isTalkSenderKeyError(retryError)) throw retryError;
      }
    }
    throw e2eeKeychainRefreshRequired(error);
  }
}

export async function sendSquareForward(
  client: LineClient,
  options: {
    squareChatMid: string;
    text?: string;
    contentType: number;
    contentMetadata?: Record<string, string>;
    relatedMessageId: string;
    relatedMessageServiceCode: "TALK" | "SQUARE";
  },
): Promise<unknown> {
  const square = (client as any).base.square;
  const fields = LINEStruct.SquareService_sendMessage_args({
    request: {
      reqSeq: await (client as any).base.getReqseq("sq"),
      squareChatMid: options.squareChatMid,
      squareMessage: {
        squareMessageRevision: 4,
        message: {
          to: options.squareChatMid,
          text: options.text,
          contentType: options.contentType,
          contentMetadata: options.contentMetadata ?? {},
          relatedMessageId: options.relatedMessageId,
          messageRelationType: "FORWARD",
          relatedMessageServiceCode: options.relatedMessageServiceCode,
        },
      },
    },
  } as any);
  return request(client, fields, "sendMessage", square.protocolType, true, square.requestPath);
}

export function getReqseq(client: LineClient) {
  return (client as any).base.getReqseq();
}

export function reactToSquareMessage(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.square.reactToMessage(params);
}

export function cancelTalkReaction(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.cancelReaction(params);
}

export function reactToTalkMessage(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.react(params);
}

export function unsendSquareMessage(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.square.unsendMessage(params);
}

export function unsendTalkMessage(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.unsendMessage(params);
}

export function markSquareMessageRead(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.square.markAsRead(params);
}

export function markSquareChatsRead(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.square.markChatsAsRead(params);
}

export function sendTalkChecked(client: LineClient, params: Record<string, unknown>) {
  return (client as any).base.talk.sendChatChecked(params);
}

/**
 * Mark a Talk room read through the same wire shape used by TalkMessage.read().
 * Keep the message id as decimal text: sendChatChecked's thrift field is a
 * string, and coercing LINE's 64-bit ids through Number would corrupt it.
 */
export async function markTalkMessageRead(client: LineClient, chatId: string, messageId: string): Promise<void> {
  const normalizedChatId = String(chatId).trim();
  const normalizedMessageId = String(messageId).trim();
  if (!normalizedChatId) throw new Error("chatId is required");
  if (!/^\d+$/.test(normalizedMessageId)) throw new Error("LINE message id is not available yet");
  await (client as any).base.talk.sendChatChecked({
    chatMid: normalizedChatId,
    lastMessageId: normalizedMessageId,
    seq: await (client as any).base.getReqseq(),
  });
}

export function parseIncomingCallForClient(client: LineClient, operation: unknown) {
  return (parseIncomingCall as any)(operation, (client as any).base.profile?.mid ?? "");
}

export function answerIncomingCall(
  client: LineClient,
  event: unknown,
  opts: {
    deviceId: string;
    signal?: AbortSignal;
    timeoutMs?: number;
    /** Refuse the call instead of answering it. */
    decline?: boolean;
    debug?: (event: Record<string, unknown>) => void;
    preferVideo?: boolean;
    enableVideo?: boolean;
  },
) {
  const answer = (client as any).call?.answerIncoming;
  if (typeof answer !== "function") throw new Error("LINEJS incoming PLANET answer helper is unavailable");
  return answer.call((client as any).call, event, opts);
}

export function startCallSession(client: LineClient, params: Record<string, unknown>) {
  return (client as any).call.startSession(params);
}

export function setCallCodecFactory(client: LineClient, factory: unknown): void {
  (client as any).call.setCodecFactory(factory);
}

/**
 * Resolve the lightweight profile metadata LINE exposes for message senders.
 * `userType === "BOT"` is the only public signal that a sender is an
 * Official Account-like bot. Keep this classification behind the adapter so
 * the rest of the engine does not depend on LINEJS response details.
 */
export async function getTargetProfiles(client: LineClient, mids: string[]) {
  const targetUsers = [...new Set(mids.map((mid) => String(mid).trim()).filter(Boolean))]
    .map((targetUserMid) => ({ targetUserMid }));
  if (!targetUsers.length) return [];
  const response = await client.base.relation.getTargetProfiles({
    request: {
      targetUsers,
      syncReason: "INTERNAL",
    },
  });
  return Array.isArray(response?.responses) ? response.responses : [];
}

/**
 * Every contact MID on the account, including Official Accounts added as
 * friends that have no chat box yet.
 */
export async function getAllContactIds(client: LineClient): Promise<string[]> {
  const result = await (client as any).base.talk.getAllContactIds();
  if (!Array.isArray(result)) return [];
  return [...new Set(result
    .map((mid: unknown) => String(mid ?? "").trim())
    .filter((mid: string) => /^u[0-9a-f]{32}$/i.test(mid)))];
}
