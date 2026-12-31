import { collectDroppedFiles, hasFileDrag } from "./lib/drop";
import { ipcErrorMessage } from "./lib/ipc-error";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { invoke } from "./lib/desktop-api/core";
import { open as openFileDialog } from "./lib/desktop-api/dialog";
import { emitTo, listen } from "./lib/desktop-api/event";
import { getCurrentWindow } from "./lib/desktop-api/window";
import { reduceLineTransportState } from "./transport-status";
import { WebviewWindow } from "./lib/desktop-api/webview-window";
import { ReleaseNotes } from "./components/ReleaseNotes";
import { isSendShortcut, type SendKey } from "./lib/send-key";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Archive,
  Bell,
  BellOff,
  Clock,
  EyeOff,
  UserMinus,
  UserCheck,
  Ban,
  Bot,
  ChevronDown,
  ChevronUp,
  CheckCheck,
  Copy,
  Download,
  Ellipsis,


  KeyRound,
  Link2,
  Image,
  Info,
  LoaderCircle,
  LogIn,
  LogOut,
  Forward,
  Maximize2,
  Minimize2,
  MonitorUp,
  PictureInPicture2,
  Mail,
  MessageCircle,
  Mic,
  Minus,
  Moon,
  Monitor,
  Paperclip,
  Pencil,
  Pin as PinIcon,
  Phone,
  Plus,
  QrCode,
  Reply,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  Sun,
  TriangleAlert,
  Trash,
  Undo2,
  Users,
  UserPlus,
  Video,
  UserRoundPlus,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import "./App.css";
import "./liney-desktop-refresh.css";
import { chats as seedChats, messages as seedMessages, type Chat, type Message } from "./data/mock";
import { FlexMessage, type FlexAction } from "./components/FlexMessage";
import { RichMessage } from "./components/RichMessage";
import { RemoteImage } from "./components/RemoteImage";
import { VideoMessage, type VideoMessageState } from "./components/VideoMessage";
import { LineAlbumsModal } from "./components/LineAlbumsModal";
import { LineNotesModal } from "./components/LineNotesModal";
import { LineProfileSettings } from "./components/LineProfileSettings";
import { FriendSyncDiagnostics } from "./components/FriendSyncDiagnostics";
import { NotFriendBanner } from "./components/NotFriendBanner";
import { LineChatManageModal } from "./components/LineChatManageModal";
import { ForwardModal } from "./components/ForwardModal";
import { ImageViewerOverlay } from "./components/ImageViewerOverlay";
import { EngineRequestError, lineyEngine } from "./lib/engine";
import { type AppLanguage, getLocaleTag, LanguageProvider, translateDisplayText, translateText, useAppTranslation } from "./lib/i18n";
import { callMessagePreview, isForwardableMessage, liveMessagePreview, notificationSenderName, officialLineMessageUrl } from "./lib/message-presentation";
import { notificationAvatarUrl, prepareNotificationArtwork } from "./lib/notification-avatar";
import { chooseCallInput, chooseCallOutput } from "./lib/call-output";
import { isLikelyBotChat } from "./lib/chat-bot";
import { shouldNotifyMessage } from "./lib/notification-policy";
import { readChatIds, reconcileUnread } from "./lib/unread";
import { LineServicesSettings } from "./components/LineServicesSettings";
import { defaultDialCode, normalizePhoneE164 } from "./lib/phone";
import { parseInlineEmoji, type InlineEmoji } from "./lib/inline-emoji";
import { chatPreviewParts } from "./lib/chat-preview";
import { canLeaveChatFromList } from "./lib/chat-context-menu";
import { buildMentionMetadata, mentionQueryAt, parseMessageMentions, type MentionCandidate, type MentionOption, type MessageMention } from "./lib/mentions";
import { pendingNotificationJump } from "./lib/notification-jump";
import { PopoutWindow } from "./components/PopoutWindow";
import { attachSelfPreview, showCameraOff, startCamera, startScreen, stopCamera } from "./lib/vp8-camera";
import { attachVideoCanvas, onVideoDecodeError, pushVideoFrame, resetVideoPlayer } from "./lib/vp8-player";
import { MarketingSite, type MarketingView } from "./marketing/MarketingSite";
import {
  compactTimelineRooms,
  getTimelineRooms,
  setTimelineRooms as setMessageMap,
  timelineStore,
  updateTimelineRoom,
  useTimelineRoom,
} from "./stores/timeline-store";

type Section = "messages" | "friends" | "openchat" | "calls";
type ThemeMode = "system" | "light" | "dark";
type AuthMode = "qr" | "password";
type EngineState = "browser-mock" | "starting" | "ready" | "error";
type AuthRecoveryState = { attempt: number; nextRetryMs: number };
type CallState = "idle" | "incoming" | "acquiring" | "connecting" | "ringing" | "in-call" | "ending" | "ended" | "failed";
const LINE_SYSTEM_ACCOUNT_MID = "u085311ecd9e3e3d74ae4c9f5437cbcb5";
type LiveChatResult = { id: string; name: string; kind: "dm" | "group" | "openchat"; avatarUrl?: string; identityKey?: string; profileIdentityKey?: string; profileSnapshotTime?: number; profileFetchedAt?: number; raw?: Record<string, unknown>; preview?: string; previewEmoji?: InlineEmoji[]; unread?: number; lastMessageTime?: number; memberCount?: number; isOfficialAccount?: boolean; pinned?: boolean; favoriteTimestamp?: number; statusMessage?: string; isFavorite?: boolean; favoriteTime?: number; historyState?: "available" | "new" | "unavailable" };
type HistoryCandidate = { id: string; name: string; messageCount: number; latestMessageTime: number };
type LiveMessageResult = {
  id: string;
  localId?: string;
  text: string;
  isMine: boolean;
  createdTime: number;
  chatId?: string;
  contentType?: number;
  readCount?: number;
  edited?: boolean;
  updatedTime?: number;
  senderId?: string;
  senderName?: string;
  senderAvatarUrl?: string;
  officialClientUrl?: string;
  isOfficialAccount?: boolean;
  stickerUrl?: string;
  emojiUrl?: string;
  flex?: Message["flex"];
  raw?: unknown;
  filename?: string;
  durationMs?: number;
  sendError?: string;
  postNotification?: Message["postNotification"];
  call?: Message["call"];
  rich?: Message["rich"];
  reactions?: Message["reactions"];
  replyTo?: Message["replyTo"];
  replyToId?: string;
  forwarded?: boolean;
  unsent?: boolean;
  readByPeer?: boolean;
  status?: Message["status"];
  systemNotificationTracked?: boolean;
  trackedUnread?: number;
  e2eeDecodeError?: boolean;
  e2eeKeyMissing?: boolean;
};
type MessageSearchResult = {
  id: string;
  text: string;
  createdTime: number;
  senderName?: string;
  isMine: boolean;
};
type LiveMessageReadState = {
  messageId: string;
  readCount: number;
  readerMids?: string[];
};
type LiveCallHistoryResult = {
  id: string;
  chatId: string;
  kind: "dm" | "group";
  name: string;
  avatarUrl?: string;
  isMine: boolean;
  createdTime: number;
  call: NonNullable<Message["call"]>;
};

type LiveHistoryPage = {
  messages: LiveMessageResult[];
  hasMore: boolean;
};

function mapLiveMessageResult(item: LiveMessageResult, kind: Chat["kind"], autoMedia: boolean): Message {
  const contentType = Number(item.contentType ?? 0);
  return {
    id: item.id,
    author: item.isMine ? "me" : "them",
    text: item.rich || contentType === 7 && item.stickerUrl || contentType === 22 && item.flex
      ? undefined
      : contentType === 1
        ? (kind === "openchat" && !autoMedia ? "รูปภาพ" : "กำลังโหลดรูป…")
        : item.text,
    time: formatTime(item.createdTime),
    createdTime: item.createdTime,
    contentType,
    readCount: Math.max(0, Number(item.readCount ?? 0)),
    readByPeer: Number(item.readCount ?? 0) > 0,
    edited: item.edited,
    updatedTime: item.updatedTime,
    filename: item.filename,
    durationMs: item.durationMs,
    senderId: item.senderId,
    senderName: item.senderName,
    senderAvatarUrl: item.senderAvatarUrl,
    officialClientUrl: item.officialClientUrl,
    isOfficialAccount: item.isOfficialAccount,
    stickerUrl: item.stickerUrl,
    flex: item.flex,
    raw: item.raw,
    rich: item.rich,
    postNotification: item.postNotification,
    call: item.call,
    reactions: item.reactions,
    replyTo: item.replyTo ?? (item.replyToId ? { id: item.replyToId, text: "ข้อความ" } : undefined),
    replyToId: item.replyToId,
    forwarded: item.forwarded,
    unsent: item.unsent,
    status: item.status ?? "sent",
    sendError: item.sendError ? formatSendError(item.sendError) : undefined,
    e2eeDecodeError: item.e2eeDecodeError === true,
    e2eeKeyMissing: item.e2eeKeyMissing === true,
  };
}
type ReplyTarget = NonNullable<Message["replyTo"]>;
type MediaPreviewResult = { dataUrl: string };
type NativeClipboardImageResult = { base64: string; mime: string; filename: string };
type MediaProgress = { phase: string; done: number; total: number };
type AudioDeviceResult = { id: string; name: string; description: string; kind: "input" | "output"; isDefault?: boolean };
type ScreenShareTargetResult = {
  id: string;
  kind: "desktop" | "monitor" | "window" | "region";
  name: string;
  available: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  primary?: boolean;
};
type CallHardwareStatus = {
  camera?: { available?: boolean; device?: string; backend?: string };
  microphone?: { available?: boolean; backend?: string };
  speaker?: { available?: boolean; backend?: string };
  screenShare?: { available?: boolean; backend?: string };
};
type ProfileResult = { displayName?: string; mid?: string; pictureStatus?: string; statusMessage?: string; avatarUrl?: string };
type ClientIdentityResult = { displayName?: string; modelName?: string; systemName?: string; platform?: string; channel?: string; device?: string };
const RECENT_STICKER_PACK_ID = "__recent__";
type RecentSticker = { packageId: string; stickerId: string; version: string; option?: string; owned: boolean };
type RecentEmoji = { productId: string; sticonId: string; version: string; resourceType: string; owned: boolean };

function lineEmojiUrl(emoji: { productId: string; sticonId: string; resourceType?: string }): string {
  // Animated LINE Emoji ship as a separate `_animation.png` asset.
  const suffix = emoji.resourceType === "ANIMATION" ? "_animation" : "";
  return `https://stickershop.line-scdn.net/sticonshop/v1/sticon/${encodeURIComponent(emoji.productId)}/android/${encodeURIComponent(emoji.sticonId)}${suffix}.png`;
}

/** Draws the LINE emoji a chat preview is made of instead of its placeholder text. */
function ChatPreviewEmoji({ text, emoji }: { text: string; emoji: InlineEmoji[] }) {
  return <>{chatPreviewParts(text, emoji).map((part, index) => part.type === "emoji"
    ? <img
        key={`e${index}`}
        className="chat-preview-emoji"
        src={lineEmojiUrl(part.emoji)}
        alt=""
        loading="lazy"
        draggable={false}
        referrerPolicy="no-referrer"
      />
    : <span key={`t${index}`}>{part.text}</span>)}</>;
}

// LINE's bundled emoji set is not a Shop product, so it can never show up in
// the owned catalogue. Keep a local set that works for every account.
const BASIC_EMOJI_PACK_ID = "__basic__";
const BASIC_EMOJI = [
  "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰",
  "😘", "😗", "😙", "😚", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🥳", "😏", "😒",
  "😞", "😔", "😟", "😕", "🙁", "☹️", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡",
  "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "🤭", "🤫", "🤥", "😶",
  "😐", "😑", "😬", "🙄", "😯", "😦", "😧", "😮", "😲", "🥱", "😴", "🤤", "😪", "😵", "🤐", "🥴",
  "🤢", "🤮", "🤧", "😷", "🤒", "🤕", "🤑", "🤠", "😈", "👿", "👹", "👺", "🤡", "💩", "👻", "💀",
  "☠️", "👽", "👾", "🤖", "🎃", "😺", "😸", "😹", "😻", "😼", "😽", "🙀", "😿", "😾",
  "👋", "🤚", "🖐️", "✋", "🖖", "👌", "🤏", "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆", "👇",
  "☝️", "👍", "👎", "✊", "👊", "🤛", "🤜", "👏", "🙌", "👐", "🤲", "🤝", "🙏", "💪",
  "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖",
  "💘", "💝", "💟", "✨", "⭐", "🌟", "💫", "💥", "💦", "💨", "🔥", "🎉", "🎊", "👑", "💯",
];
type SyncProgressState = { visible: boolean; phase: "metadata" | "friends" | "chats" | "history" | "complete" | "error"; done: number; total: number; failed: number; error?: string; summary?: { friends?: number; talkChats?: number; openChats?: number; histories?: number; failedHistories?: number; elapsedMs?: number } };
type ImageGalleryPayload = {
  title: string;
  index: number;
  loop: boolean;
  token?: string;
  chatId?: string;
  kind?: "talk" | "openchat";
  items: Array<{ id: string; src: string; time?: string; full?: boolean }>;
};

function messageIdAtOrBefore(messageId: string, boundary: string): boolean {
  if (/^\d+$/.test(messageId) && /^\d+$/.test(boundary)) return BigInt(messageId) <= BigInt(boundary);
  return messageId === boundary;
}

const reactionOptions = [
  { type: 1, emoji: "✕", label: "เอาออก" },
  { type: 2, emoji: "👍", label: "ถูกใจ" },
  { type: 3, emoji: "❤️", label: "รัก" },
  { type: 4, emoji: "😆", label: "สนุก" },
  { type: 5, emoji: "😮", label: "สุดยอด" },
  { type: 6, emoji: "😢", label: "เศร้า" },
  { type: 7, emoji: "😱", label: "OMG" },
] as const;

function optimisticReactions(reactions: Message["reactions"], type: number): Message["reactions"] {
  const next = (reactions ?? []).map((item) => ({ ...item }));
  const previous = next.find((item) => item.mine);
  if (type === 1) {
    if (previous) previous.count -= 1;
  } else {
    if (previous && previous.type !== type) previous.count -= 1;
    const selected = next.find((item) => item.type === type);
    if (selected) {
      if (!previous || previous.type !== type) selected.count += 1;
      selected.mine = true;
    } else {
      next.push({ type, count: 1, mine: true });
    }
  }
  return next.filter((item) => item.count > 0).sort((left, right) => left.type - right.type);
}
type AppSettings = {
  language: AppLanguage;
  startup: boolean;
  tray: boolean;
  desktopNotifications: boolean;
  notificationPreview: boolean;
  notificationSound: boolean;
  callNotifications: boolean;
  callSound: boolean;
  videoCalls: boolean;
  openchat: boolean;
  liveTalk: boolean;
  autoMedia: boolean;
  markReadOnBottom: boolean;
  sendKey: SendKey;
  showUnreadDivider: boolean;
  autoScrollNewMessages: boolean;
  showReadCount: boolean;
  hideEmptyChats: boolean;
  openImagesInWindow: boolean;
  loopImageGallery: boolean;
  openchatRealtimeRefresh: boolean;
  developerFlexRaw: boolean;
  density: "Compact" | "Comfortable" | "Spacious";
  radius: "Soft" | "Round";
  callOutputDevice: string;
  callOutputAuto: boolean;
  callInputDevice: string;
  callInputAuto: boolean;
  callCameraDevice: string;
  callCameraAuto: boolean;
};

const AUTOSTART_OPT_IN_KEY = "liney.autostart.explicit-opt-in.v1";

const defaultSettings: AppSettings = {
  language: "th",
  // Disabled by default; startup is always an explicit user opt-in.
  startup: false,
  tray: false,
  desktopNotifications: true,
  notificationPreview: true,
  notificationSound: true,
  callNotifications: true,
  callSound: true,
  // A new key: saved settings hold the old experimental switch as off.
  videoCalls: true,
  openchat: true,
  liveTalk: false,
  autoMedia: true,
  markReadOnBottom: true,
  sendKey: "enter",
  showUnreadDivider: true,
  autoScrollNewMessages: true,
  showReadCount: true,
  hideEmptyChats: true,
  openImagesInWindow: true,
  loopImageGallery: true,
  openchatRealtimeRefresh: true,
  developerFlexRaw: false,
  density: "Comfortable",
  radius: "Round",
  callOutputDevice: "",
  callOutputAuto: true,
  callInputDevice: "",
  callInputAuto: true,
  callCameraDevice: "",
  callCameraAuto: true,
};


const MAX_MESSAGE_ROOMS_IN_MEMORY = 8;
const MAX_ACTIVE_MESSAGES_IN_MEMORY = 120;
const MAX_BACKGROUND_MESSAGES_IN_MEMORY = 24;
const MAX_IMAGE_PREVIEWS_PER_REFRESH = 24;
const IMAGE_PREVIEW_CONCURRENCY = 4;


/** Map engine auth failures to the action the user can take next. */
function authErrorText(error: unknown, language: AppLanguage): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (/INVALID_IDENTITY_CREDENTIAL/i.test(raw)) {
    return translateText(language, "LINE ไม่รับอีเมลหรือรหัสผ่านนี้ — ตรวจ Email Login ในแอป LINE หรือใช้ QR Code แทน");
  }
  if (/NOT_AUTHORIZED_DEVICE/i.test(raw)) {
    return translateText(language, "เซสชันของอุปกรณ์นี้ถูกยกเลิก — กรุณาเข้าสู่ระบบใหม่ด้วย QR Code");
  }
  if (/login already in progress/i.test(raw)) {
    return translateText(language, "มีขั้นตอนเข้าสู่ระบบค้างอยู่ กรุณาลองอีกครั้ง");
  }
  return raw;
}

function detectPreferredLanguage(): AppLanguage {
  if (typeof navigator === "undefined") return "th";
  const lang = navigator.language.toLowerCase();
  if (lang.startsWith("zh-tw") || lang.startsWith("zh-hant") || lang.startsWith("zh-hk") || lang.startsWith("zh-mo")) {
    return "zh-TW";
  }
  if (lang.startsWith("th")) {
    return "th";
  }
  return "en";
}

function isSupportedLanguage(value: unknown): value is AppLanguage {
  return value === "th" || value === "en" || value === "zh-TW";
}

function readSettings(): AppSettings {
  const preferredLanguage = detectPreferredLanguage();
  try {
    const raw = localStorage.getItem("liney.settings");
    const parsed = raw ? JSON.parse(raw) as Partial<AppSettings> : {};
    // Earlier builds silently defaulted OpenChat media to off, making every
    // image look like a text-only "รูปภาพ" message. Enable it once on upgrade;
    // users can still turn it off afterwards in Settings.
    if (localStorage.getItem("liney.openchat-media-default.v2") !== "applied") {
      parsed.autoMedia = true;
      localStorage.setItem("liney.openchat-media-default.v2", "applied");
    }
    // Earlier builds set startup=true as a default and saved it immediately
    // on launch, so saved=true does NOT prove that the user opted in.
    // Migrate those installations to OFF, and require a fresh explicit opt-in.
    parsed.startup = localStorage.getItem(AUTOSTART_OPT_IN_KEY) === "1"
      && parsed.startup === true;
    const savedLanguage = isSupportedLanguage(parsed.language) ? parsed.language : preferredLanguage;
    return { ...defaultSettings, ...parsed, language: savedLanguage };
  } catch {
    return { ...defaultSettings, language: preferredLanguage };
  }
}

function liveProfileMetadata(item: LiveChatResult): { profileIdentityKey?: string; profileSnapshotTime?: number; profileFetchedAt?: number } {
  const profileIdentityKey = String(item.profileIdentityKey ?? item.identityKey ?? item.raw?.profileIdentityKey ?? "").trim();
  const profileSnapshotTime = Number(item.profileSnapshotTime ?? item.raw?.profileSnapshotTime ?? 0);
  const profileFetchedAt = Number(item.profileFetchedAt ?? item.raw?.profileFetchedAt ?? 0);
  return {
    ...(profileIdentityKey ? { profileIdentityKey } : {}),
    ...(Number.isFinite(profileSnapshotTime) && profileSnapshotTime > 0 ? { profileSnapshotTime } : {}),
    ...(Number.isFinite(profileFetchedAt) && profileFetchedAt > 0 ? { profileFetchedAt } : {}),
  };
}

function appendAvatarCacheVersion(url: URL, freshness: string | number) {
  const parts = [
    ...(url.searchParams.get("v") ?? "").split("|"),
    ...String(freshness ?? "").split("|"),
  ].map((part) => part.trim()).filter(Boolean);
  const versions = [...new Set(parts)];
  if (!versions.length) return;
  const combined = versions.join("|");
  if (combined.length <= 256) {
    url.searchParams.set("v", combined);
    return;
  }
  let hash = 2166136261;
  for (let index = 0; index < combined.length; index += 1) {
    hash = Math.imul(hash ^ combined.charCodeAt(index), 16777619);
  }
  url.searchParams.set("v", "liney-" + (hash >>> 0).toString(36));
}

function currentTalkAvatarUrl(item: LiveChatResult): string | undefined {
  const profile = liveProfileMetadata(item);
  const version = [
    profile.profileFetchedAt ? String(profile.profileFetchedAt) : "",
    profile.profileSnapshotTime ? String(profile.profileSnapshotTime) : "",
    "refresh-" + Math.floor(Date.now() / (5 * 60_000)),
  ].filter(Boolean).join("|");
  if (item.kind === "dm" && /^u[0-9a-f]{32}$/i.test(item.id)) {
    try {
      const supplied = item.avatarUrl ? new URL(item.avatarUrl) : undefined;
      const isMidLookup = supplied?.hostname === "obs.line-scdn.net"
        && supplied.pathname.replace(/\/$/, "") === `/r/talk/p/${item.id}`;
      if (supplied && !isMidLookup) {
        appendAvatarCacheVersion(supplied, version);
        return supplied.toString();
      }
    } catch {
      // Fall back to LINE's MID-keyed profile endpoint below.
    }
    const url = new URL("https://obs.line-scdn.net/r/talk/p/" + encodeURIComponent(item.id));
    appendAvatarCacheVersion(url, version);
    return url.toString();
  }
  if (item.avatarUrl) {
    try {
      const url = new URL(item.avatarUrl);
      appendAvatarCacheVersion(url, version);
      return url.toString();
    } catch {
      return item.avatarUrl;
    }
  }
  return undefined;
}

function isUnresolvedGroupArchive(chat: Pick<Chat, "kind" | "name" | "historyState" | "avatarUrl">): boolean {
  return chat.kind === "group" && chat.historyState === "unavailable"
    && !chat.avatarUrl
    && ["LINE Chat", "LINE User", "กลุ่มเก่า (ไม่ทราบชื่อ)"].includes(chat.name.trim());
}

function isUnresolvedGroupResult(chat: LiveChatResult): boolean {
  return chat.kind === "group" && chat.historyState === "unavailable"
    && !chat.avatarUrl
    && ["", "LINE Chat", "LINE User"].includes(chat.name.trim());
}

const PLACEHOLDER_CHAT_SUBTITLES = new Set([
  "",
  "ยังไม่เคยแชท",
  "ประวัติเก่าอ่านไม่ได้ · Live mode",
  "เพื่อน · LINE",
  "กลุ่ม · LINE",
  "OpenChat",
  "LINE ไม่ส่งข้อมูลกลุ่มและประวัติเก่ากลับมา",
  "บัญชีระบบ LINE · อ่าน payload ผ่าน Talk API ไม่ได้",
]);

function hasReadableChatHistory(chat: Pick<Chat, "id" | "historyState" | "lastMessageTime" | "subtitle" | "unread">): boolean {
  if (chat.id === LINE_SYSTEM_ACCOUNT_MID) return false;
  if (chat.historyState === "unavailable" || chat.historyState === "new") return false;
  const hasTimestamp = Number(chat.lastMessageTime ?? 0) > 0;
  const hasRealPreview = !PLACEHOLDER_CHAT_SUBTITLES.has(String(chat.subtitle ?? "").trim());
  if (!hasTimestamp && !hasRealPreview && !chat.unread) return false;
  return true;
}

function mapLiveChatResult(item: LiveChatResult, index: number): Chat {
  const lineSystemAccount = item.id === LINE_SYSTEM_ACCOUNT_MID;
  const profile = liveProfileMetadata(item);
  const subtitle = isUnresolvedGroupResult(item)
    ? "LINE ไม่ส่งข้อมูลกลุ่มและประวัติเก่ากลับมา"
    : lineSystemAccount
      ? (item.preview || "บัญชีระบบ LINE · อ่าน payload ผ่าน Talk API ไม่ได้")
      : item.historyState === "new"
        ? "ยังไม่เคยแชท"
        : item.historyState === "unavailable"
          ? (item.preview || "ประวัติเก่าอ่านไม่ได้ · Live mode")
          : item.preview || (item.kind === "openchat" ? "OpenChat" : item.kind === "dm" ? "เพื่อน · LINE" : "กลุ่ม · LINE");
  const previewEmoji = item.previewEmoji?.length && subtitle === item.preview ? item.previewEmoji : undefined;
  return {
    id: item.id,
    name: isUnresolvedGroupResult(item) ? "กลุ่มเก่า (ไม่ทราบชื่อ)" : item.name,
    subtitle,
    ...(previewEmoji ? { previewEmoji } : {}),
    detail: item.kind === "openchat"
      ? `OpenChat${item.memberCount ? ` · ${item.memberCount.toLocaleString("th-TH")} คน` : ""}`
      : lineSystemAccount
        ? "LINE System Account · เห็นเวลา/activity แต่เนื้อหาถูกซ่อน"
        : item.historyState === "new"
          ? "ยังไม่เคยคุย · ส่งข้อความแรกได้เลย"
          : item.historyState === "unavailable"
            ? "ประวัติเก่าบางส่วนไม่พร้อม · ข้อความใหม่ใช้งานได้"
            : item.kind === "dm" ? "เพื่อน · LINE" : "กลุ่ม · LINE",
    time: lineSystemAccount ? formatListTime(item.lastMessageTime ?? 0) : item.historyState === "new" ? "" : formatListTime(item.lastMessageTime ?? 0),
    unread: item.unread || undefined,
    kind: item.kind,
    isOfficialAccount: item.isOfficialAccount,
    avatar: initials(item.name),
    avatarUrl: currentTalkAvatarUrl(item),
    ...profile,
    accent: avatarColor(index),
    lastMessageTime: item.historyState === "new" ? 0 : item.lastMessageTime ?? 0,
    pinned: item.pinned,
    favoriteTimestamp: item.favoriteTimestamp,
    historyState: item.historyState ?? "available",
  };
}

function sortLiveChats(chats: Chat[]): Chat[] {
  const byId = new Map<string, Chat>();
  for (const chat of chats) {
    if (!chat.id) continue;
    const current = byId.get(chat.id);
    if (!current) {
      byId.set(chat.id, chat);
      continue;
    }
    const currentTime = Number(current.lastMessageTime ?? 0);
    const incomingTime = Number(chat.lastMessageTime ?? 0);
    const primary = incomingTime >= currentTime ? chat : current;
    const secondary = primary === chat ? current : chat;
    const primaryName = String(primary.name ?? "").trim();
    const secondaryName = String(secondary.name ?? "").trim();
    const hasUsefulName = (name: string) => Boolean(name) && !["LINE User", "LINE Chat"].includes(name);
    const name = hasUsefulName(primaryName) ? primaryName : hasUsefulName(secondaryName) ? secondaryName : primaryName;
    byId.set(chat.id, {
      ...secondary,
      ...primary,
      name,
      avatar: hasUsefulName(primaryName) ? primary.avatar : secondary.avatar || initials(name),
      avatarUrl: primary.avatarUrl || secondary.avatarUrl,
      subtitle: primary.subtitle || secondary.subtitle,
      previewEmoji: primary.subtitle ? primary.previewEmoji : secondary.previewEmoji,
      lastMessageTime: Math.max(currentTime, incomingTime),
    });
  }
  return [...byId.values()].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if ((a.lastMessageTime ?? 0) !== (b.lastMessageTime ?? 0)) return (b.lastMessageTime ?? 0) - (a.lastMessageTime ?? 0);
    return (b.favoriteTimestamp ?? 0) - (a.favoriteTimestamp ?? 0);
  });
}

function mapLiveFriendResult(item: LiveChatResult, index: number): Chat {
  const profile = liveProfileMetadata(item);
  return {
    id: item.id,
    name: item.name,
    subtitle: item.statusMessage?.trim() || "เพื่อน · LINE",
    detail: "เพื่อน · LINE",
    time: "",
    kind: "dm",
    avatar: initials(item.name),
    avatarUrl: currentTalkAvatarUrl(item),
    ...profile,
    accent: avatarColor(index),
    isFavorite: item.isFavorite,
    favoriteTime: item.favoriteTime,
  };
}

function sortLiveFriends(chats: Chat[]): Chat[] {
  const uniqueByIdentity = new Map<string, Chat>();
  for (const chat of chats) {
    if (!chat.id) continue;
    const key = chat.profileIdentityKey || `mid:${chat.id}`;
    const current = uniqueByIdentity.get(key);
    if (!current) {
      uniqueByIdentity.set(key, chat);
      continue;
    }
    const chatFetchedAt = Number(chat.profileFetchedAt ?? 0);
    const currentFetchedAt = Number(current.profileFetchedAt ?? 0);
    const profile = chatFetchedAt > currentFetchedAt
      || (chatFetchedAt === currentFetchedAt && Number(chat.profileSnapshotTime ?? 0) >= Number(current.profileSnapshotTime ?? 0))
      ? chat
      : current;
    const secondary = profile === chat ? current : chat;
    const name = profile.name.trim() && !["LINE User", "LINE Chat"].includes(profile.name.trim())
      ? profile.name
      : secondary.name;
    uniqueByIdentity.set(key, {
      ...secondary,
      ...profile,
      name,
      avatar: profile.avatar || secondary.avatar || initials(name),
      avatarUrl: profile.avatarUrl || secondary.avatarUrl,
      profileIdentityKey: profile.profileIdentityKey || secondary.profileIdentityKey,
      profileSnapshotTime: Math.max(profile.profileSnapshotTime ?? 0, secondary.profileSnapshotTime ?? 0) || undefined,
      isFavorite: Boolean(profile.isFavorite || secondary.isFavorite),
      favoriteTime: Math.max(profile.favoriteTime ?? 0, secondary.favoriteTime ?? 0) || undefined,
    });
  }
  return [...uniqueByIdentity.values()].sort((a, b) => {
    if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) return a.isFavorite ? -1 : 1;
    if ((a.favoriteTime ?? 0) !== (b.favoriteTime ?? 0)) return (b.favoriteTime ?? 0) - (a.favoriteTime ?? 0);
    return a.name.localeCompare(b.name, "th");
  });
}

function mergeLiveFriendSnapshots(previous: Chat[] | null, incoming: Chat[]): Chat[] {
  const prior = previous ?? [];
  const previousById = new Map(prior.map((friend) => [friend.id, friend]));
  const previousByIdentity = new Map<string, Chat>();
  for (const friend of prior) {
    if (friend.profileIdentityKey && !previousByIdentity.has(friend.profileIdentityKey)) {
      previousByIdentity.set(friend.profileIdentityKey, friend);
    }
  }

  const refreshed = incoming.map((friend) => {
    const known = previousById.get(friend.id)
      ?? (friend.profileIdentityKey ? previousByIdentity.get(friend.profileIdentityKey) : undefined);
    if (!known) return friend;

    const stableId = known.id;
    const incomingName = friend.name.trim();
    const usefulIncomingName = incomingName && !["LINE User", "LINE Chat"].includes(incomingName);
    const incomingSnapshot = Number(friend.profileSnapshotTime ?? 0);
    const knownSnapshot = Number(known.profileSnapshotTime ?? 0);
    const incomingFetchedAt = Number(friend.profileFetchedAt ?? 0);
    const knownFetchedAt = Number(known.profileFetchedAt ?? 0);
    // LINE server snapshot time can lag behind a successful profile fetch.
    // Prefer fetch time when available, and use snapshot time for older cache rows.
    const hasFetchTimes = incomingFetchedAt > 0 || knownFetchedAt > 0;
    const incomingProfileIsOlder = hasFetchTimes
      ? incomingFetchedAt === 0 || (knownFetchedAt > 0 && knownFetchedAt > incomingFetchedAt)
      : incomingSnapshot > 0 && knownSnapshot > incomingSnapshot;
    const selectedSnapshot = incomingProfileIsOlder
      ? knownSnapshot || incomingSnapshot
      : incomingSnapshot || knownSnapshot;
    return {
      ...known,
      ...friend,
      id: stableId,
      name: !incomingProfileIsOlder && usefulIncomingName ? incomingName : known.name,
      avatar: !incomingProfileIsOlder && friend.avatar ? friend.avatar : known.avatar || initials(known.name),
      avatarUrl: !incomingProfileIsOlder && friend.avatarUrl ? friend.avatarUrl : known.avatarUrl || friend.avatarUrl,
      profileIdentityKey: friend.profileIdentityKey || known.profileIdentityKey,
      profileSnapshotTime: selectedSnapshot || undefined,
      profileFetchedAt: Math.max(incomingFetchedAt, knownFetchedAt) || undefined,
      subtitle: friend.subtitle || known.subtitle,
      isFavorite: friend.isFavorite ?? known.isFavorite,
      favoriteTime: friend.favoriteTime ?? known.favoriteTime,
    };
  });
  const deduped = sortLiveFriends(refreshed);
  const presentIds = new Set(deduped.map((friend) => friend.id));
  const presentIdentities = new Set(deduped.map((friend) => friend.profileIdentityKey).filter(Boolean));
  const preserved = prior.filter((friend) =>
    !presentIds.has(friend.id)
    && (!friend.profileIdentityKey || !presentIdentities.has(friend.profileIdentityKey)),
  );
  return sortLiveFriends([...deduped, ...preserved]);
}

function mergeFriendProfilesIntoChats(chats: Chat[], friends: Chat[]): Chat[] {
  const friendsById = new Map(friends.map((friend) => [friend.id, friend]));
  const friendsByIdentity = new Map<string, Chat>();
  for (const friend of friends) {
    if (!friend.profileIdentityKey) continue;
    const current = friendsByIdentity.get(friend.profileIdentityKey);
    if (!current || Number(friend.profileSnapshotTime ?? 0) >= Number(current.profileSnapshotTime ?? 0)) {
      friendsByIdentity.set(friend.profileIdentityKey, friend);
    }
  }
  return chats.map((chat) => {
    if (chat.kind !== "dm") return chat;
    const friend = friendsById.get(chat.id)
      ?? (chat.profileIdentityKey ? friendsByIdentity.get(chat.profileIdentityKey) : undefined);
    if (!friend) return chat;
    const sameLineId = friend.id === chat.id;
    const friendFetchedAt = Number(friend.profileFetchedAt ?? 0);
    const chatFetchedAt = Number(chat.profileFetchedAt ?? 0);
    const friendIsCurrent = sameLineId
      || friendFetchedAt > chatFetchedAt
      || (friendFetchedAt === chatFetchedAt
        && Number(friend.profileSnapshotTime ?? 0) >= Number(chat.profileSnapshotTime ?? 0));
    if (!friendIsCurrent) return chat;
    const friendName = friend.name.trim();
    const name = friendName && !["LINE User", "LINE Chat"].includes(friendName) ? friendName : chat.name;
    const avatarUrl = friend.avatarUrl || chat.avatarUrl;
    const profileIdentityKey = friend.profileIdentityKey || chat.profileIdentityKey;
    const profileSnapshotTime = friend.profileSnapshotTime ?? chat.profileSnapshotTime;
    const profileFetchedAt = Math.max(friendFetchedAt, chatFetchedAt) || undefined;
    if (
      name === chat.name
      && avatarUrl === chat.avatarUrl
      && profileIdentityKey === chat.profileIdentityKey
      && profileSnapshotTime === chat.profileSnapshotTime
      && profileFetchedAt === chat.profileFetchedAt
    ) return chat;
    return { ...chat, name, avatar: initials(name), avatarUrl, profileIdentityKey, profileSnapshotTime, profileFetchedAt };
  });
}

async function notifyDesktop(
  title: string,
  body: string,
  enabled: boolean,
  soundEnabled: boolean,
  target: { chatId: string; messageId: string },
  onFallbackClick: () => void,
  avatars?: { senderAvatarUrl?: string; chatAvatarUrl?: string; isGroup: boolean },
): Promise<void> {
  if (!enabled) return;
  try {
    if (lineyEngine.isNative) {
      const avatarKey = await prepareNotificationArtwork(
        avatars?.senderAvatarUrl,
        avatars?.isGroup ? avatars.chatAvatarUrl : undefined,
      );
      await invoke("notify_message", { title, body, chatId: target.chatId, messageId: target.messageId, sound: soundEnabled, avatarKey });
      return;
    }
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") await Notification.requestPermission();
    if (Notification.permission !== "granted") return;
    const notification = new Notification(title, { body, icon: notificationAvatarUrl(avatars?.senderAvatarUrl || avatars?.chatAvatarUrl) });
    notification.onclick = () => { window.focus(); onFallbackClick(); notification.close(); };
  } catch {
    // Notification availability is owned by the desktop environment.
  }
}


type CallToneMode = "incoming" | "outgoing";


const navItems: { id: Section; label: string; icon: typeof MessageCircle }[] = [
  { id: "messages", label: "แชต", icon: MessageCircle },
  { id: "friends", label: "เพื่อน", icon: Users },
  { id: "openchat", label: "OpenChat", icon: Sparkles },
  { id: "calls", label: "โทร", icon: Phone },
];

export default function App() {
  const detachedView = new URLSearchParams(window.location.search).get("liney-view");
  if (lineyEngine.isNative && detachedView === "image-viewer") return <DetachedImageViewer />;
  if (lineyEngine.isNative) return <MainApp />;
  return <BrowserSite />;
}

function BrowserSite() {
  const [path, setPath] = useState(() => normalizeBrowserPath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => setPath(normalizeBrowserPath(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    document.title = path === "/login" ? "Liney — Login preview" : path === "/chat" ? "Liney — Chat preview" : "Liney — LINE, made for Linux.";
  }, [path]);

  const navigate = (nextPath: string) => {
    const next = normalizeBrowserPath(nextPath);
    window.history.pushState({}, "", next);
    setPath(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (path === "/chat") return <MainApp />;
  const view: MarketingView = path === "/login" ? "login" : "home";
  return <MarketingSite view={view} onNavigate={navigate} />;
}

function normalizeBrowserPath(path: string): "/" | "/login" | "/chat" {
  if (path === "/login" || path === "/chat") return path;
  return "/";
}


function MainApp() {
  const usesEngineRuntime = lineyEngine.isNative;
  const [section, setSection] = useState<Section>("messages");
  const [activeChatId, setActiveChatId] = useState(usesEngineRuntime ? "" : "nagi");
  const [mobileConversationOpen, setMobileConversationOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [forwardTarget, setForwardTarget] = useState<{ message: Message; chat: Chat } | null>(null);
  const [albumsOpen, setAlbumsOpen] = useState(false);
  const [albumTarget, setAlbumTarget] = useState<{ chatId: string; albumId: string; title: string } | null>(null);
  const [profileTarget, setProfileTarget] = useState<{ mid: string; fallbackName?: string; fallbackAvatarUrl?: string } | null>(null);
  const [notesRoom, setNotesRoom] = useState<{ id: string; title: string } | null>(null);
  const [managedChat, setManagedChat] = useState<Chat | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState("ทั่วไป");
  // A click on the native "update available" notification opens the update panel.
  useEffect(() => {
    if (!lineyEngine.isNative || !window.lineyDesktop) return;
    return window.lineyDesktop.onEvent((event) => {
      if (event.name !== "liney:open-updater") return;
      setSettingsInitialTab("เกี่ยวกับ");
      setSettingsOpen(true);
    });
  }, []);
  const [messageRefreshNonce, setMessageRefreshNonce] = useState(0);
  const [callOpen, setCallOpen] = useState(false);
  const [callState, setCallState] = useState<CallState>("idle");
  const [callDirection, setCallDirection] = useState<"incoming" | "outgoing" | null>(null);
  const [, setCallMode] = useState<"AUDIO" | "VIDEO">("AUDIO");
  const videoUpgradeInProgressRef = useRef(false);
  const [, setCallId] = useState("");
  const [callPeer, setCallPeer] = useState("");
  const [callIdentity, setCallIdentity] = useState<{ peer: string; name: string; avatarUrl?: string } | null>(null);
  const [callMuted, setCallMuted] = useState(false);
  const [callVideoCapable, setCallVideoCapable] = useState(false);
  const [callIncomingVideo, setCallIncomingVideo] = useState(false);
  const [callRemoteVideoFrame, setCallRemoteVideoFrame] = useState("");
  const [callVideoLive, setCallVideoLive] = useState(false);
  const callVideoLiveRef = useRef(false);
  useEffect(() => onVideoDecodeError((reason) => {
    setCallError(translateText(settingsRef.current.language, "รับภาพวิดีโอจากอีกฝั่งไม่สำเร็จ · {{reason}}", { reason }));
  }, () => { void lineyEngine.request("call.requestVideoKeyframe", {}, 5_000).catch(() => {}); }), []);
  // The other side turning its camera off only stops the pictures, so a short silence means off.
  const [callVideoStalled, setCallVideoStalled] = useState(false);
  const videoStallTimer = useRef<number | undefined>(undefined);
  const sendVideoFrame = (vp8: Uint8Array, keyframe: boolean) => {
    void lineyEngine.request("call.sendVideoFrame", { vp8, keyframe }, 5_000).catch(() => {});
  };
  // Camera or screen off: the other side gets our picture with a crossed-out camera instead of a frozen one.
  const stopSendingVideo = () => {
    void showCameraOff(async () => profile?.avatarUrl
      ? (await lineyEngine.request<{ dataUrl?: string }>("asset.preview", { url: profile.avatarUrl }, 25_000))?.dataUrl
      : undefined, sendVideoFrame);
  };
  const clearLiveVideo = () => {
    window.clearTimeout(videoStallTimer.current);
    setCallVideoStalled(false);
    stopCamera();
    resetVideoPlayer();
    callVideoLiveRef.current = false;
    setCallVideoLive(false);
  };
  // The call can carry camera and screen even while the other side sends no picture, as in a voice call.
  const openVideoChannel = () => {
    if (callVideoLiveRef.current) return;
    callVideoLiveRef.current = true;
    setCallVideoLive(true);
    setCallVideoStalled(true);
  };
  const [callVideoEnabled, setCallVideoEnabled] = useState(false);
  const [callScreenSharing, setCallScreenSharing] = useState(false);
  const [callCameraAvailable, setCallCameraAvailable] = useState(false);
  const [callMicrophoneAvailable, setCallMicrophoneAvailable] = useState(false);
  const [callSpeakerAvailable, setCallSpeakerAvailable] = useState(false);
  const [callScreenShareAvailable, setCallScreenShareAvailable] = useState(false);
  const [callScreenTargets, setCallScreenTargets] = useState<ScreenShareTargetResult[]>([]);
  const [callScreenTarget, setCallScreenTarget] = useState("desktop");
  const [, setCallScreenManagedBySystem] = useState(false);
  const [callError, setCallError] = useState("");
  const [callAvailable, setCallAvailable] = useState(false);
  const [callIncomingAvailable, setCallIncomingAvailable] = useState(false);
  const [callReason, setCallReason] = useState("");
  const [callOutputs, setCallOutputs] = useState<AudioDeviceResult[]>([]);
  const [callInputs, setCallInputs] = useState<AudioDeviceResult[]>([]);
  const [callOutputTarget, setCallOutputTarget] = useState(() => {
    const saved = readSettings();
    return saved.callOutputAuto ? "" : saved.callOutputDevice;
  });
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("qr");
  const [qrUrl, setQrUrl] = useState("");
  const [pin, setPin] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authRecovery, setAuthRecovery] = useState<AuthRecoveryState | null>(null);
  const authRecoveryRef = useRef<AuthRecoveryState | null>(null);
  const setAuthRecoveryState = (next: AuthRecoveryState | null) => {
    authRecoveryRef.current = next;
    setAuthRecovery(next);
  };
  const [keyImportMode, setKeyImportMode] = useState(false);
  const [keyImportResult, setKeyImportResult] = useState<{ generations: number } | null>(null);
  const keyImportDialogOpenRef = useRef(false);
  const [imageViewerSrc, setImageViewerSrc] = useState<string | null>(null);
  const [notificationJump, setNotificationJump] = useState<{ chatId: string; messageId: string; nonce: number } | null>(null);
  const [liveChats, setLiveChats] = useState<Chat[] | null>(null);
  const [liveFriends, setLiveFriends] = useState<Chat[] | null>(null);
  const [officialAccountChats, setOfficialAccountChats] = useState<Chat[] | null>(null);
  const officialAccountChatsRef = useRef<Chat[] | null>(null);
  const officialAccountsLoadedRef = useRef(false);
  const [callHistory, setCallHistory] = useState<LiveCallHistoryResult[] | null>(usesEngineRuntime ? null : []);
  const [listFilter, setListFilter] = useState<"all" | "unread" | "bots" | "pinned" | "favorites" | "hidden" | "groups">("all");
  const [markAllReadBusy, setMarkAllReadBusy] = useState(false);
  const [markAllReadProgress, setMarkAllReadProgress] = useState<{ done: number; total: number } | null>(null);
  const [localPins, setLocalPins] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem("liney.localPins");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [profile, setProfile] = useState<ProfileResult | null>(null);
  const [clientIdentity, setClientIdentity] = useState<ClientIdentityResult | null>(null);
  const [composer, setComposer] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [mediaProgress, setMediaProgress] = useState<Record<string, MediaProgress>>({});
  const recentSentRef = useRef(new Map<string, Array<{ at: number; localId: string }>>());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem("liney.themeMode");
      if (saved === "light" || saved === "dark" || saved === "system") return saved;
    } catch {}
    return "system";
  });
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false
  );
  const dark = themeMode === "system" ? systemDark : themeMode === "dark";
  const [engineState, setEngineState] = useState<EngineState>(usesEngineRuntime ? "starting" : "browser-mock");
  const [transportState, setTransportState] = useState<"unknown" | "connected" | "reconnecting" | "degraded">("unknown");
  const [engineVersion, setEngineVersion] = useState("3.3.2");
  const [syncStatus, setSyncStatus] = useState("");
  const [syncProgress, setSyncProgress] = useState<SyncProgressState>({ visible: false, phase: "metadata", done: 0, total: 0, failed: 0 });
  const [storageMode, setStorageMode] = useState<"wallet" | "encrypted-file" | "session-only">("session-only");
  const [settings, setSettings] = useState<AppSettings>(readSettings);
  const [windowActive, setWindowActive] = useState(() =>
    document.visibilityState === "visible" && document.hasFocus()
  );
  const settingsRef = useRef(settings);
  const activeChatRef = useRef(activeChatId);
  const authenticatedRef = useRef(authenticated);
  const liveChatsRef = useRef<Chat[] | null>(null);
  const liveFriendsRef = useRef<Chat[] | null>(null);
  // Local-only chat flags persisted by the engine: hidden chats (with the time
  // they were hidden, so a newer message brings the chat back) and muted chats.
  const [hiddenChats, setHiddenChats] = useState<Record<string, number>>({});
  // Accounts blocked on LINE stay hidden for as long as they are blocked.
  const [blockedIds, setBlockedIds] = useState<Set<string>>(() => new Set());
  const [mutedChatIds, setMutedChatIds] = useState<string[]>([]);
  const mutedChatIdsRef = useRef<Set<string>>(new Set());
  const liveChatsLoadGenerationRef = useRef(0);
  const liveFriendsLoadGenerationRef = useRef(0);
  const callHistoryLoadGenerationRef = useRef(0);
  const messageLoadGenerationRef = useRef(new Map<string, number>());
  const imagePreviewInFlightRef = useRef(new Set<string>());
  const activeMessageLoadEpochRef = useRef(0);
  const readMarkedRef = useRef(new Set<string>());
  const sessionReadReadersRef = useRef(new Map<string, Map<string, Set<string>>>());
  const imageGalleryPayloadRef = useRef<ImageGalleryPayload | null>(null);
  const notificationDedupRef = useRef(new Map<string, number>());
  const notificationsArmedAtRef = useRef(0);
  const callNotificationDedupRef = useRef(new Set<string>());
  const nativeCallToneModeRef = useRef<CallToneMode | null>(null);
  const liveEventDedupRef = useRef(new Map<string, number>());
  const taggedMentionMidsRef = useRef(new Map<string, Map<string, string>>());
  const liveChatEventGenerationRef = useRef(new Map<string, number>());
  const messageMapRef = useRef(getTimelineRooms());
  const localReadThroughTimeRef = useRef(new Map<string, number>());
  const historyDiscoveredMessageIdsRef = useRef(new Set<string>());
  const sidebarCatchupRef = useRef(new Map<string, { target: number; attempts: number }>());
  const forcedHistoryRefreshRef = useRef(new Set<string>());

  const clearReadMarks = (chatId: string) => {
    const prefix = `${chatId}:`;
    for (const key of readMarkedRef.current) {
      if (key.startsWith(prefix)) readMarkedRef.current.delete(key);
    }
  };

  // Being the selected chat is not enough to acknowledge a message. A desktop
  // leave the webview selected while the window is minimized or behind another
  // app, so only send read receipts while the user can actually see it.
  const isChatActuallyVisible = (chatId: string) =>
    chatId === activeChatRef.current
    && document.visibilityState === "visible"
    && document.hasFocus();

  useLayoutEffect(() => {
    activeChatRef.current = activeChatId;
    // Invalidate async work from the previous room before the browser paints
    // the newly selected conversation. This keeps rapid room switching cheap.
    activeMessageLoadEpochRef.current += 1;
  }, [activeChatId]);

  useEffect(() => {
    authenticatedRef.current = authenticated;
  }, [authenticated]);

  useEffect(() => {
    const syncWindowActivity = () => {
      setWindowActive(document.visibilityState === "visible" && document.hasFocus());
    };
    syncWindowActivity();
    window.addEventListener("focus", syncWindowActivity);
    window.addEventListener("blur", syncWindowActivity);
    document.addEventListener("visibilitychange", syncWindowActivity);
    return () => {
      window.removeEventListener("focus", syncWindowActivity);
      window.removeEventListener("blur", syncWindowActivity);
      document.removeEventListener("visibilitychange", syncWindowActivity);
    };
  }, []);

  useEffect(() => {
    liveChatsRef.current = liveChats;
  }, [liveChats]);

  useEffect(() => {
    liveFriendsRef.current = liveFriends;
  }, [liveFriends]);

  useEffect(() => timelineStore.subscribe((state) => {
    messageMapRef.current = state.rooms;
  }), []);

  useEffect(() => {
    if (!usesEngineRuntime && Object.keys(getTimelineRooms()).length === 0) {
      setMessageMap(seedMessages);
      return;
    }
    if (!usesEngineRuntime) return;
    compactTimelineRooms(
      activeChatId,
      MAX_MESSAGE_ROOMS_IN_MEMORY,
      MAX_ACTIVE_MESSAGES_IN_MEMORY,
      MAX_BACKGROUND_MESSAGES_IN_MEMORY,
    );
  }, [activeChatId, usesEngineRuntime]);

  useEffect(() => {
    settingsRef.current = settings;
    document.documentElement.lang = settings.language;
    try { localStorage.setItem("liney.settings", JSON.stringify(settings)); } catch { /* best effort */ }
  }, [settings]);

  useEffect(() => {
    if (!lineyEngine.isNative) return;
    void invoke("set_autostart", { enabled: settings.startup }).catch((error) => {
      setAuthError(translateText(settingsRef.current.language, "ตั้งค่าเปิดพร้อมระบบไม่สำเร็จ: {{reason}}", { reason: String(error) }));
    });
    void invoke("set_close_to_tray", { enabled: settings.tray }).catch((error) => {
      setAuthError(translateText(settingsRef.current.language, "ตั้งค่า System Tray ไม่สำเร็จ: {{reason}}", { reason: String(error) }));
    });
  }, [settings.startup, settings.tray]);

  useEffect(() => {
    document.documentElement.dataset.density = settings.density.toLowerCase();
    document.documentElement.dataset.radius = settings.radius.toLowerCase();
  }, [settings.density, settings.radius]);


  useEffect(() => {
    const desiredTone: CallToneMode | null = !settings.callSound || !callOpen
      ? null
      : callDirection === "incoming" && callState === "incoming"
        ? "incoming"
        : callDirection === "outgoing" && ["acquiring", "connecting", "ringing"].includes(callState)
          ? "outgoing"
          : null;

    if (nativeCallToneModeRef.current === desiredTone) return;
    nativeCallToneModeRef.current = desiredTone;
    if (!lineyEngine.isNative) return;
    if (desiredTone) {
      void invoke("start_call_tone", { mode: desiredTone }).catch(() => undefined);
    } else {
      void invoke("stop_call_tone").catch(() => undefined);
    }
  }, [callDirection, callOpen, callState, settings.callSound]);

  useEffect(() => () => {
    if (lineyEngine.isNative) void invoke("stop_call_tone").catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!syncProgress.visible || syncProgress.phase !== "complete") return;
    const timer = window.setTimeout(() => setSyncProgress((current) => ({ ...current, visible: false })), 1_800);
    return () => window.clearTimeout(timer);
  }, [syncProgress.visible, syncProgress.phase]);

  function updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    if (key === "startup") {
      // Changing startup is an explicit action in Settings; unlike the
      // previous default, merely opening Liney must never enable autostart.
      try {
        if (value === true) localStorage.setItem(AUTOSTART_OPT_IN_KEY, "1");
        else localStorage.removeItem(AUTOSTART_OPT_IN_KEY);
      } catch { /* best effort */ }
    }
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function jumpToNotification(chatId: string, messageId: string) {
    if (!chatId || !messageId) return;
    const chat = [...(liveChatsRef.current ?? []), ...(liveFriendsRef.current ?? [])].find((item) => item.id === chatId);
    setSection(chat?.kind === "openchat" ? "openchat" : "messages");
    setListFilter("all");
    setActiveChatId(chatId);
    setMobileConversationOpen(true);
    setNotificationJump({ chatId, messageId, nonce: Date.now() });
    if (!chat) {
      // Room not in the cached list (first message, evicted room): pull the
      // list now instead of waiting for the 60s poll, then reload messages
      // once the room is known. Without this the jump lands on a fallback
      // room and the real content only appears much later.
      void (async () => {
        try {
          await loadLiveChats();
        } catch {
          // loadLiveChats surfaces its own error state; still retry messages.
        }
        setMessageRefreshNonce((value) => value + 1);
      })();
    }
    if (lineyEngine.isNative) {
      void getCurrentWindow().show().then(() => getCurrentWindow().setFocus()).catch(() => undefined);
    }
  }

  useEffect(() => {
    if (!lineyEngine.isNative) return;
    let unlisten: (() => void) | undefined;
    let unlistenCall: (() => void) | undefined;
    void listen<{ chatId?: unknown; messageId?: unknown }>("liney://notification-open", (event) => {
      jumpToNotification(String(event.payload?.chatId ?? ""), String(event.payload?.messageId ?? ""));
    }).then((listener) => { unlisten = listener; }).catch(() => undefined);
    void listen("liney://call-notification-open", () => {
      setSection("calls");
      if (lineyEngine.isNative) {
        void getCurrentWindow().show().then(() => getCurrentWindow().setFocus()).catch(() => undefined);
      }
    }).then((listener) => { unlistenCall = listener; }).catch(() => undefined);
    return () => { unlisten?.(); unlistenCall?.(); };
  }, []);

  useEffect(() => {
    if (!usesEngineRuntime) return;
    let reconnectTimer: number | undefined;
    let liveChatRefreshTimer: number | undefined;
    let liveFriendsRefreshTimer: number | undefined;
    let connectInFlight = false;
    const scheduleLiveChatRefresh = () => {
      if (liveChatRefreshTimer !== undefined) return;
      liveChatRefreshTimer = window.setTimeout(() => {
        liveChatRefreshTimer = undefined;
        void loadLiveChats();
      }, 700);
    };
    const scheduleLiveFriendsRefresh = () => {
      if (liveFriendsRefreshTimer !== undefined) return;
      liveFriendsRefreshTimer = window.setTimeout(() => {
        liveFriendsRefreshTimer = undefined;
        void loadLiveFriends();
      }, 700);
    };
    const scheduleLiveRefresh = () => {
      scheduleLiveChatRefresh();
      scheduleLiveFriendsRefresh();
    };
    const scheduleReconnect = () => {
      if (reconnectTimer !== undefined) return;
      setEngineState("starting");
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = undefined;
        void connect();
      }, 1_500);
    };
    const refreshCapabilities = async () => {
      const caps = await lineyEngine.request<{
        linejsVersion?: string;
        authenticated?: boolean;
        features?: string[];
        clientIdentity?: ClientIdentityResult;
        storage?: { mode?: "wallet" | "encrypted-file" | "session-only" };
        call?: {
          enabled?: boolean;
          incomingAnswer?: boolean;
          reason?: string;
          hardware?: CallHardwareStatus;
        };
      }>("capabilities", {}, 120_000);
      if (caps?.linejsVersion) setEngineVersion(caps.linejsVersion);
      if (caps?.clientIdentity) setClientIdentity(caps.clientIdentity);
      setCallAvailable(Boolean(caps?.call?.enabled || caps?.features?.includes("call-audio-1to1")));
      setCallIncomingAvailable(Boolean(caps?.call?.incomingAnswer));
      setCallCameraAvailable(Boolean(caps?.call?.hardware?.camera?.available));
      setCallMicrophoneAvailable(Boolean(caps?.call?.hardware?.microphone?.available));
      setCallSpeakerAvailable(Boolean(caps?.call?.hardware?.speaker?.available));
      setCallScreenShareAvailable(Boolean(caps?.call?.hardware?.screenShare?.available));
      setCallReason(String(caps?.call?.reason ?? ""));
      if (
        caps?.storage?.mode === "wallet"
        || caps?.storage?.mode === "encrypted-file"
        || caps?.storage?.mode === "session-only"
      ) setStorageMode(caps.storage.mode);
      setEngineState("ready");
      if (caps?.authenticated) {
        authenticatedRef.current = true;
        setAuthenticated(true);
        try {
          const restoredProfile = await lineyEngine.request<ProfileResult>("profile.get", {}, 20_000);
          setProfile(restoredProfile);
        } catch {}
        // Defer list loads so the auth.ready event (which also populates them)
        // doesn't trigger a second, duplicate network refresh at startup.
        scheduleLiveRefresh();
      } else {
        authenticatedRef.current = false;
        setAuthenticated(false);
        setAuthOpen(true);
        officialAccountChatsRef.current = null;
        officialAccountsLoadedRef.current = false;
        // Keep the cached desktop view usable while a session is unavailable.
        // The next auth.ready event will schedule the same refresh against LINE.
        scheduleLiveRefresh();
      }
    };
    const connect = async () => {
      if (connectInFlight) return;
      connectInFlight = true;
      try {
        await lineyEngine.start();
        // Warm-start from durable SQLite immediately. The engine serves these
        // read methods before session restore, so the previous desktop state
        // can appear while LINE authentication/network refresh continues in
        // parallel instead of leaving the sidebar empty.
        void loadLiveChats();
        void loadLiveFriends(false);
        void loadCallHistory();
        await refreshCapabilities();
      } catch {
        setEngineState("error");
        scheduleReconnect();
      } finally {
        connectInFlight = false;
      }
    };
    const off = lineyEngine.on((event) => {
      if (event.type === "engine.ready") {
        if (typeof event.linejsVersion === "string") setEngineVersion(event.linejsVersion);
        if (event.clientIdentity && typeof event.clientIdentity === "object") setClientIdentity(event.clientIdentity as ClientIdentityResult);
      }
      if (event.type === "engine.error") setEngineState("error");
      setTransportState((current) => reduceLineTransportState(current, event));
      if (event.type === "engine.closed") {
        setEngineState("error");
        setAuthBusy(false);
        liveChatEventGenerationRef.current.clear();
        scheduleReconnect();
      }
      if (event.type === "auth.persistence") {
        const mode = String(event.mode ?? "");
        if (mode === "wallet" || mode === "encrypted-file" || mode === "session-only") {
          setStorageMode(mode);
        }
      }
      if (event.type === "event.friends.deleted" && Array.isArray(event.mids)) {
        for (const mid of event.mids) dropFriendLocally(String(mid));
      }
      if (event.type === "event.chats.updated" && authenticatedRef.current && Array.isArray(event.chats)) {
        const kind = event.kind === "friends" ? "friends" : event.kind === "openchat" ? "openchat" : "talk";
        const refreshGeneration = Number(event.refreshGeneration ?? 0);
        if (Number.isFinite(refreshGeneration) && refreshGeneration > 0) {
          const previousGeneration = liveChatEventGenerationRef.current.get(kind) ?? 0;
          if (refreshGeneration < previousGeneration) return;
          liveChatEventGenerationRef.current.set(kind, refreshGeneration);
        }
        const results = event.chats as LiveChatResult[];
        if (kind === "friends") {
          const mappedFriends = results.map(mapLiveFriendResult);
          const nextFriends = mergeLiveFriendSnapshots(liveFriendsRef.current, mappedFriends);
          liveFriendsRef.current = nextFriends;
          setLiveFriends(nextFriends);
          const previousChats = liveChatsRef.current ?? [];
          const nextChats = mergeFriendProfilesIntoChats(previousChats, nextFriends);
          const refreshedDirectChats = nextChats.some((chat, index) => chat !== previousChats[index]);
          if (refreshedDirectChats) {
            liveChatsRef.current = nextChats;
            setLiveChats(nextChats);
          }
        } else if (kind !== "openchat" || settingsRef.current.openchat) {
          const previous = liveChatsRef.current ?? [];
          const previousById = new Map(previous.map((chat) => [chat.id, chat]));
          const mappedRemote = results
            .filter((item) => kind === "openchat" ? item.kind === "openchat" : item.kind !== "openchat")
            .map((item, index) => {
              const mapped = mapLiveChatResult(item, index);
              const prior = previousById.get(mapped.id);
              const readThrough = localReadThroughTimeRef.current.get(mapped.id) ?? 0;
              const unread = reconcileUnread(mapped, prior, readThrough);
              return { ...mapped, unread };
            });
          const remoteIds = new Set(mappedRemote.map((chat) => chat.id));
          const next = sortLiveChats([
            ...mappedRemote,
            ...previous.filter((chat) =>
              !remoteIds.has(chat.id)
              && (settingsRef.current.openchat || chat.kind !== "openchat"),
            ),
          ]);
          liveChatsRef.current = next;
          setLiveChats(next);
          setActiveChatId((current) => next.some((chat) => chat.id === current)
            || Boolean(liveFriendsRef.current?.some((chat) => chat.id === current))
            ? current
            : (next.find(hasReadableChatHistory)?.id ?? ""));
        }
      }
      if (event.type === "sync.start") {
        setSyncStatus(translateText(settingsRef.current.language, "กำลังเตรียมข้อมูล LINE…"));
        setSyncProgress({ visible: true, phase: "metadata", done: 0, total: 0, failed: 0 });
      }
      if (event.type === "sync.progress") {
        const phase = event.phase === "friends" || event.phase === "chats" || event.phase === "history" ? event.phase : "metadata";
        const done = Number(event.done ?? 0);
        const total = Number(event.total ?? 0);
        const failed = Number(event.failed ?? 0);
        const lang = settingsRef.current.language;
        const locale = getLocaleTag(lang);
        setSyncProgress((current) => ({ ...current, visible: true, phase, done, total, failed }));
        if (phase === "friends") setSyncStatus(translateText(lang, "ซิงก์เพื่อน {{count}} คน", { count: done.toLocaleString(locale) }));
        else if (phase === "chats") setSyncStatus(translateText(lang, "ซิงก์รายการแชต {{count}} ห้อง", { count: done.toLocaleString(locale) }));
        else if (phase === "history") setSyncStatus(translateText(lang, "ซิงก์ประวัติห้อง {{done}}/{{total}}", { done, total }));
      }
      if (event.type === "sync.ready") {
        const summary = event.summary && typeof event.summary === "object" ? event.summary as SyncProgressState["summary"] : undefined;
        setSyncStatus("");
        setSyncProgress((current) => ({ ...current, visible: true, phase: "complete", summary, failed: Number(summary?.failedHistories ?? current.failed) }));
        scheduleLiveRefresh();
        void loadCallHistory();
      }
      if (event.type === "sync.error") {
        const lang = settingsRef.current.language;
        setSyncStatus(translateText(lang, "ซิงก์บางส่วนไม่สำเร็จ"));
        setSyncProgress((current) => ({
          ...current,
          visible: true,
          phase: "error",
          error: String(event.error ?? translateText(lang, "ไม่ทราบสาเหตุ")),
        }));
      }
      if (event.type === "media.progress" && typeof event.jobId === "string") {
        const jobId = event.jobId;
        const phase = String(event.phase ?? "working");
        if (phase === "complete" || phase === "cancelled") {
          setMediaProgress((current) => {
            const next = { ...current };
            delete next[jobId];
            return next;
          });
        } else {
          setMediaProgress((current) => ({
            ...current,
            [jobId]: { phase, done: Number(event.done ?? 0), total: Number(event.total ?? 0) },
          }));
        }
      }
      if (event.type === "media.error" && typeof event.jobId === "string") {
        const jobId = event.jobId;
        setMediaProgress((current) => ({
          ...current,
          [jobId]: { phase: "error", done: 0, total: 0 },
        }));
      }
      if (event.type === "auth.qr" && typeof event.url === "string") {
        setQrUrl(event.url);
        setAuthError("");
        setAuthRecoveryState(null);
      }
      if (event.type === "auth.pin" && typeof event.pin === "string") setPin(event.pin);
      if (event.type === "auth.error") {
        const error = event.error as { message?: unknown } | undefined;
        setQrUrl("");
        setPin("");
        setAuthBusy(false);
        setAuthRecoveryState(null);
        setAuthError(typeof error?.message === "string" ? error.message : translateText(settingsRef.current.language, "เข้าสู่ระบบ LINE ไม่สำเร็จ กรุณาลองใหม่"));
      }
      if (event.type === "auth.ready") {
        notificationsArmedAtRef.current = Date.now();
        authenticatedRef.current = true;
        setAuthBusy(false);
        setAuthenticated(true);
        setQrUrl("");
        setPin("");
        setAuthError("");
        setAuthRecoveryState(null);
        setAuthOpen(false);
        if (
          event.storage === "wallet"
          || event.storage === "encrypted-file"
          || event.storage === "session-only"
        ) setStorageMode(event.storage);
        if (event.clientIdentity && typeof event.clientIdentity === "object") setClientIdentity(event.clientIdentity as ClientIdentityResult);
        if (event.profile && typeof event.profile === "object") setProfile(event.profile as ProfileResult);
        if (event.accountChanged === true) {
          liveChatsLoadGenerationRef.current += 1;
          liveFriendsLoadGenerationRef.current += 1;
          liveChatsRef.current = null;
          liveFriendsRef.current = null;
          localReadThroughTimeRef.current.clear();
          historyDiscoveredMessageIdsRef.current.clear();
          sidebarCatchupRef.current.clear();
          setLiveChats([]);
          setLiveFriends([]);
          setCallHistory([]);
          setActiveChatId("");
          setMessageMap({});
          setReplyTarget(null);
        }
        // The capabilities path can observe auth.ready in the same startup
        // window. Share one debounced refresh instead of launching both list
        // requests twice.
        scheduleLiveRefresh();
      }
      if (event.type === "auth.restoring") {
        // Show the offline explanation immediately when the OS already knows
        // there is no network, instead of waiting for the first request to
        // time out. A successful restore still closes it via auth.ready.
        if (!authenticatedRef.current && typeof navigator !== "undefined" && navigator.onLine === false && !authRecoveryRef.current) {
          setAuthRecoveryState({ attempt: 0, nextRetryMs: 0 });
        }
      }
      if (event.type === "auth.restore_retry") {
        authenticatedRef.current = false;
        setAuthBusy(false);
        setAuthenticated(false);
        setAuthOpen(true);
        setQrUrl("");
        setPin("");
        setAuthError("");
        setKeyImportMode(false);
        setKeyImportResult(null);
        setAuthRecoveryState({
          attempt: Math.max(0, Number(event.attempt ?? 0)),
          nextRetryMs: Math.max(0, Number(event.nextRetryMs ?? 0)),
        });
      }
      if (event.type === "auth.restore_failed") {
        authenticatedRef.current = false;
        setAuthBusy(false);
        setAuthenticated(false);
        setAuthOpen(true);
        // A revoked session cannot continue a keychain import; show the login
        // form instead of leaving the import panel on screen.
        setKeyImportMode(false);
        setKeyImportResult(null);
        officialAccountChatsRef.current = null;
        officialAccountsLoadedRef.current = false;
        if (String(event.code ?? "") === "NETWORK_OFFLINE") {
          // Kept for older engines: a reachability failure is not a dead
          // session, so explain the network dependency instead of asking for
          // a new login as if the token had been revoked.
          setAuthError("");
          setAuthRecoveryState({ attempt: 0, nextRetryMs: 0 });
        } else {
          setAuthRecoveryState(null);
          setAuthError(translateText(settingsRef.current.language, "Session เดิมใช้ต่อไม่ได้ กรุณาเข้าสู่ระบบด้วย QR หรือ Email/Password ใหม่"));
        }
      }
      if (event.type === "auth.logged_out") {
        authenticatedRef.current = false;
        setAuthBusy(false);
        setAuthenticated(false);
        liveChatsLoadGenerationRef.current += 1;
        liveFriendsLoadGenerationRef.current += 1;
        liveChatsRef.current = null;
        liveFriendsRef.current = null;
        officialAccountChatsRef.current = null;
        officialAccountsLoadedRef.current = false;
        setAuthRecoveryState(null);
        liveEventDedupRef.current.clear();
        liveChatEventGenerationRef.current.clear();
        localReadThroughTimeRef.current.clear();
        historyDiscoveredMessageIdsRef.current.clear();
        sidebarCatchupRef.current.clear();
        setLiveChats([]);
        setLiveFriends([]);
        setCallHistory([]);
        setProfile(null);
        readMarkedRef.current.clear();
        setReplyTarget(null);
        setActiveChatId("");
        setMessageMap({});
        setMediaProgress({});
        setSyncProgress((current) => ({ ...current, visible: false }));
      }
      if (event.type === "message.sending" || event.type === "message.sent" || event.type === "message.failed") {
        const chatId = String(event.chatId ?? "").trim();
        const localId = String(event.localId ?? "").trim();
        const serverId = String(event.serverId ?? "").trim();
        if (chatId && localId) {
          setMessageMap((current) => ({
            ...current,
            [chatId]: (current[chatId] ?? []).map((item) => {
              if (item.id !== localId) return item;
              if (event.type === "message.sending") return { ...item, status: "sending", sendError: undefined };
              if (event.type === "message.failed") return {
                ...item,
                status: event.status === "unknown" ? "unknown" : "error",
                sendError: typeof event.errorMessage === "string" ? formatSendError(event.errorMessage) : item.sendError,
              };
              return {
                ...item,
                id: serverId && serverId !== localId ? serverId : item.id,
                status: "sent",
                sendError: undefined,
              };
            }),
          }));
        }
      }
      if (event.type === "event.message.updated" && event.message && typeof event.message === "object") {
        const raw = event.message as LiveMessageResult;
        const chatId = String(raw.chatId ?? event.chatId ?? "").trim();
        const messageId = String(raw.id ?? event.messageId ?? "").trim();
        if (chatId && messageId) {
          setMessageMap((current) => ({
            ...current,
            [chatId]: (current[chatId] ?? []).map((item) => item.id === messageId ? {
              ...item,
              senderId: raw.senderId ?? item.senderId,
              senderName: raw.senderName ?? item.senderName,
              senderAvatarUrl: raw.senderAvatarUrl ?? item.senderAvatarUrl,
              officialClientUrl: raw.officialClientUrl ?? item.officialClientUrl,
              isOfficialAccount: raw.isOfficialAccount ?? item.isOfficialAccount,
              text: raw.text !== undefined ? raw.text : item.text,
              contentType: raw.contentType ?? item.contentType,
              edited: raw.edited ?? item.edited,
              updatedTime: raw.updatedTime ?? item.updatedTime,
              filename: raw.filename ?? item.filename,
              stickerUrl: raw.stickerUrl ?? item.stickerUrl,
              flex: raw.flex ?? item.flex,
              raw: raw.raw ?? item.raw,
              rich: raw.rich ?? item.rich,
              call: raw.call ?? item.call,
              postNotification: raw.postNotification ?? item.postNotification,
              reactions: raw.reactions ?? item.reactions,
              replyTo: raw.replyTo ?? item.replyTo,
              replyToId: raw.replyToId ?? item.replyToId,
              e2eeDecodeError: raw.e2eeDecodeError !== undefined ? raw.e2eeDecodeError === true : item.e2eeDecodeError,
              e2eeKeyMissing: raw.e2eeKeyMissing !== undefined ? raw.e2eeKeyMissing === true : item.e2eeKeyMissing,
            } : item),
          }));
        }
      }
      if (event.type === "event.message.reaction") {
        const chatId = String(event.chatId ?? "").trim();
        const messageId = String(event.messageId ?? "").trim();
        const reactions = Array.isArray(event.reactions) ? event.reactions as Message["reactions"] : undefined;
        if (chatId && messageId) {
          setMessageMap((current) => ({
            ...current,
            [chatId]: (current[chatId] ?? []).map((item) => item.id === messageId ? { ...item, reactions } : item),
          }));
        }
      }
      if (event.type === "event.chat.read") {
        const chatId = String(event.chatId ?? "").trim();
        if (chatId) {
          setLiveChats((current) => {
            if (!current) return current;
            const next = current.map((chat) => chat.id === chatId ? { ...chat, unread: undefined } : chat);
            liveChatsRef.current = next;
            return next;
          });
        }
      }
      if (event.type === "event.message.read") {
        const chatId = String(event.chatId ?? "").trim();
        const messageId = String(event.messageId ?? "").trim();
        const readerMid = String(event.readerMid ?? "").trim();
        if (chatId && messageId) {
          setMessageMap((current) => {
            const roomReaders = sessionReadReadersRef.current.get(chatId) ?? new Map<string, Set<string>>();
            sessionReadReadersRef.current.set(chatId, roomReaders);
            return {
              ...current,
              [chatId]: (current[chatId] ?? []).map((item) => {
                if (item.author !== "me" || !messageIdAtOrBefore(item.id, messageId)) return item;
                const readers = roomReaders.get(item.id) ?? new Set<string>();
                if (readerMid) readers.add(readerMid);
                roomReaders.set(item.id, readers);
                const readCount = Math.max(item.readCount ?? 0, readers.size, 1);
                return { ...item, readByPeer: true, readCount };
              }),
            };
          });
        }
      }
      if (event.type === "event.message.removed") {
        const chatId = String(event.chatId ?? "").trim();
        const messageId = String(event.messageId ?? "").trim();
        if (chatId && messageId) {
          setMessageMap((current) => ({
            ...current,
            [chatId]: (current[chatId] ?? []).filter((item) => item.id !== messageId),
          }));
          setCallHistory((current) => current?.filter((item) => item.id !== messageId) ?? current);
        }
      }
      if (event.type === "event.message.unsent") {
        const chatId = String(event.chatId ?? "").trim();
        const messageId = String(event.messageId ?? "").trim();
        if (chatId && messageId) {
          setMessageMap((current) => ({
            ...current,
            [chatId]: (current[chatId] ?? []).map((item) => item.id === messageId ? {
              ...item,
              text: "ยกเลิกข้อความแล้ว",
              image: undefined,
              stickerUrl: undefined,
              flex: undefined,
              postNotification: undefined,
              reactions: undefined,
              replyTo: undefined,
              replyToId: undefined,
              call: undefined,
              unsent: true,
              status: "sent",
            } : item),
          }));
          setCallHistory((current) => current?.filter((item) => item.id !== messageId) ?? current);
        }
      }
      if (event.type === "event.message" && event.message && typeof event.message === "object") {
        const raw = event.message as LiveMessageResult;
        const chatId = String(raw.chatId ?? "").trim();
        const contentType = Number(raw.contentType ?? 0);
        const preview = liveMessagePreview(raw);
        // A preview that is exactly the message text can draw its LINE emoji.
        const previewEmoji = preview && preview === String(raw.text ?? "").trim()
          ? parseInlineEmoji(raw.text, raw.raw)
          : [];
        const eventMessageId = String(raw.id ?? raw.localId ?? "").trim();
        const rawEventSource = String(event.source ?? "");
        const systemNotificationTracked = rawEventSource === "talk-system" || Boolean(raw.systemNotificationTracked);
        const eventSource = rawEventSource.startsWith("openchat") ? "openchat" : "talk";
        const eventDedupKey = eventMessageId && chatId
          ? `${eventSource}:${chatId}:${eventMessageId}`
          : "";
        const now = Date.now();
        for (const [key, at] of liveEventDedupRef.current) {
          if (now - at > 10 * 60_000) liveEventDedupRef.current.delete(key);
        }
        const duplicateLiveEvent = Boolean(eventDedupKey && liveEventDedupRef.current.has(eventDedupKey));
        if (eventDedupKey) liveEventDedupRef.current.set(eventDedupKey, now);
        if (chatId && (preview || contentType > 0 || raw.stickerUrl || raw.flex || raw.postNotification)) {
          const knownChat = [...(liveChatsRef.current ?? []), ...(liveFriendsRef.current ?? [])]
            .find((chat) => chat.id === chatId);
          const chatKind = knownChat?.kind ?? (event.source === "openchat"
            ? "openchat"
            : chatId.startsWith("u") ? "dm" : "group");

          // A live delivery owns its unread increment. Mark it immediately so
          // an overlapping history reconciliation cannot discover the same
          // incoming message again and increment unread twice.
          if (!raw.isMine && eventMessageId) {
            historyDiscoveredMessageIdsRef.current.add(`${chatId}:${eventMessageId}`);
          }

          if (eventSource === "talk" && contentType === 6 && raw.call) {
            const callEntry: LiveCallHistoryResult = {
              id: eventMessageId,
              chatId,
              kind: chatKind === "group" ? "group" : "dm",
              name: knownChat?.name || raw.senderName || (chatId.startsWith("u") ? "LINE User" : "LINE Group"),
              avatarUrl: knownChat?.avatarUrl || raw.senderAvatarUrl,
              isMine: raw.isMine,
              createdTime: Number(raw.createdTime || Date.now()),
              call: raw.call,
            };
            setCallHistory((current) => [callEntry, ...(current ?? []).filter((item) => item.id !== callEntry.id)]
              .sort((left, right) => right.createdTime - left.createdTime));
          }

          // Update the denormalized sidebar locally as soon as the event
          // arrives. A later list refresh is only needed for a newly-created
          // or previously hidden room.
          setLiveChats((current) => {
            if (!current) return current;
            const existing = current.find((chat) => chat.id === chatId);
            let next = current;
            if (existing) {
              next = current.map((chat) => chat.id === chatId
                ? {
                  ...chat,
                  subtitle: preview,
                  previewEmoji: previewEmoji.length ? previewEmoji : undefined,
                  time: formatListTime(raw.createdTime || Date.now()),
                  lastMessageTime: Math.max(chat.lastMessageTime ?? 0, raw.createdTime || Date.now()),
                  historyState: "available",
                  unread: raw.isMine
                    ? chat.unread
                    : systemNotificationTracked
                      ? Math.max(0, Number(raw.trackedUnread ?? 0)) || undefined
                      : duplicateLiveEvent ? chat.unread : (chat.unread ?? 0) + 1,
                }
                : chat);
            } else {
              const friend = liveFriendsRef.current?.find((chat) => chat.id === chatId);
              if (friend && chatKind === "dm") {
                next = [...current, {
                  ...friend,
                  subtitle: preview,
                  previewEmoji: previewEmoji.length ? previewEmoji : undefined,
                  time: formatListTime(raw.createdTime || Date.now()),
                  lastMessageTime: raw.createdTime || Date.now(),
                  historyState: "available",
                  unread: raw.isMine ? undefined : 1,
                }];
              }
            }
            next = sortLiveChats(next);
            liveChatsRef.current = next;
            return next;
          });
          if (!knownChat || !(liveChatsRef.current ?? []).some((chat) => chat.id === chatId)) scheduleLiveChatRefresh();
          const autoLoadOpenChatMedia = event.source !== "openchat" || settingsRef.current.autoMedia;
          const sentKey = `${chatId}\u0000${raw.text}`;
          const queue = recentSentRef.current.get(sentKey) ?? [];
          while (queue.length && Date.now() - queue[0].at >= 15_000) queue.shift();
          const pendingEcho = raw.isMine
            ? (raw.localId ? queue.find((entry) => entry.localId === raw.localId) : undefined) ?? queue.shift()
            : undefined;
          if (raw.localId) {
            const index = queue.findIndex((entry) => entry.localId === raw.localId);
            if (index >= 0) queue.splice(index, 1);
          }
          if (queue.length) recentSentRef.current.set(sentKey, queue);
          else recentSentRef.current.delete(sentKey);
          if (raw.isMine && pendingEcho) {
            setMessageMap((current) => ({
              ...current,
              [chatId]: (current[chatId] ?? []).map((item) =>
                item.id === pendingEcho.localId
                  ? {
                    ...item,
                    id: raw.id || item.id,
                    createdTime: raw.createdTime || item.createdTime,
                    time: formatTime(raw.createdTime || item.createdTime || Date.now()),
                    contentType: raw.contentType,
                     stickerUrl: raw.stickerUrl,
                     flex: raw.flex,
                     rich: raw.rich,
                     call: raw.call,
                     reactions: raw.reactions,
                    readCount: Math.max(item.readCount ?? 0, Number(raw.readCount ?? 0)),
                    readByPeer: item.readByPeer || Number(raw.readCount ?? 0) > 0,
                    edited: raw.edited ?? item.edited,
                    updatedTime: raw.updatedTime ?? item.updatedTime,
                    replyTo: raw.replyTo ?? (raw.replyToId ? { id: raw.replyToId, text: "ข้อความ" } : undefined),
                    replyToId: raw.replyToId,
                    unsent: raw.unsent,
                    text: raw.rich || raw.contentType === 7 && raw.stickerUrl || raw.contentType === 22 && raw.flex ? undefined : item.text,
                    status: "sent",
                  }
                  : item
              ),
            }));
            return;
          }
          const serverMessageId = raw.id || raw.localId || crypto.randomUUID();
          const message: Message = {
            id: serverMessageId,
            author: raw.isMine ? "me" : "them",
            text: raw.rich || raw.contentType === 7 && raw.stickerUrl || raw.contentType === 22 && raw.flex
              ? undefined
              : raw.contentType === 1 ? (autoLoadOpenChatMedia ? "กำลังโหลดรูป…" : "รูปภาพ") : raw.text,
            time: formatTime(raw.createdTime || Date.now()),
            createdTime: raw.createdTime || Date.now(),
            contentType: raw.contentType,
             stickerUrl: raw.stickerUrl,
             flex: raw.flex,
             raw: raw.raw,
             forwarded: raw.forwarded,
             rich: raw.rich,
             call: raw.call,
             filename: raw.filename,
             senderId: raw.senderId,
             senderName: raw.senderName,
             senderAvatarUrl: raw.senderAvatarUrl,
             officialClientUrl: raw.officialClientUrl,
             isOfficialAccount: raw.isOfficialAccount,
             postNotification: raw.postNotification,
            reactions: raw.reactions,
            replyTo: raw.replyTo ?? (raw.replyToId ? { id: raw.replyToId, text: "ข้อความ" } : undefined),
            replyToId: raw.replyToId,
            unsent: raw.unsent,
            readCount: Math.max(0, Number(raw.readCount ?? 0)),
            readByPeer: Number(raw.readCount ?? 0) > 0,
            edited: raw.edited,
            updatedTime: raw.updatedTime,
            status: raw.status ?? "sent",
            e2eeDecodeError: raw.e2eeDecodeError === true,
            e2eeKeyMissing: raw.e2eeKeyMissing === true,
          };
          setMessageMap((current) => {
            const existing = current[chatId] ?? [];
            const optimisticIndex = raw.isMine
              ? existing.findIndex((item) => item.id === raw.localId || (
                Number(raw.contentType ?? 0) > 0 && Number(item.contentType ?? 0) > 0 && item.status === "sending" &&
                Math.abs((item.createdTime ?? 0) - (raw.createdTime || Date.now())) < 60_000
              ))
              : -1;
            if (optimisticIndex >= 0) {
              const next = [...existing];
              next[optimisticIndex] = {
                ...next[optimisticIndex],
                id: raw.id || next[optimisticIndex].id,
                text: raw.rich || raw.contentType === 7 && raw.stickerUrl || raw.contentType === 22 && raw.flex
                  ? undefined
                  : raw.contentType === 1 && autoLoadOpenChatMedia ? undefined : raw.contentType === 1 ? "รูปภาพ" : raw.text,
                time: message.time,
                createdTime: message.createdTime,
                contentType: raw.contentType,
                 stickerUrl: raw.stickerUrl,
                 flex: raw.flex,
                 raw: raw.raw ?? next[optimisticIndex].raw,
                 call: raw.call,
                 rich: raw.rich,
                filename: raw.filename,
                 senderId: raw.senderId,
                 senderName: raw.senderName,
                 senderAvatarUrl: raw.senderAvatarUrl,
                 officialClientUrl: raw.officialClientUrl,
                 isOfficialAccount: raw.isOfficialAccount,
                 reactions: raw.reactions,
                replyTo: raw.replyTo ?? (raw.replyToId ? { id: raw.replyToId, text: "ข้อความ" } : undefined),
                replyToId: raw.replyToId,
                unsent: raw.unsent,
                edited: raw.edited ?? next[optimisticIndex].edited,
                updatedTime: raw.updatedTime ?? next[optimisticIndex].updatedTime,
                status: "sent",
              };
              return { ...current, [chatId]: next };
            }
            if (existing.some((item) => item.id === serverMessageId)) return current;
            return { ...current, [chatId]: [...existing, message] };
          });
          const notificationFresh = shouldNotifyMessage({
            isMine: Boolean(raw.isMine),
            visible: isChatActuallyVisible(chatId),
            createdTime: Number(raw.createdTime ?? 0),
            armedAt: notificationsArmedAtRef.current,
            now: Date.now(),
          });
          if (!raw.isMine && !isChatActuallyVisible(chatId) && notificationFresh && !mutedChatIdsRef.current.has(chatId)) {
            // A Flex/Rich message may arrive twice with different text previews.
            // The server message ID, not the rendered body, owns the notification.
            const now = Date.now();
            const notificationKey = eventMessageId
              ? `${chatId}:${eventMessageId}`
              : `${chatId}:${raw.createdTime || now}:${raw.senderId || ""}:${contentType}:${raw.text || ""}`;
            for (const [key, at] of notificationDedupRef.current) {
              if (now - at > 60_000) notificationDedupRef.current.delete(key);
            }
            if (!notificationDedupRef.current.has(notificationKey)) {
              notificationDedupRef.current.set(notificationKey, now);
              void notifyDesktop(
                notificationSenderName(raw, knownChat),
                settingsRef.current.notificationPreview
                  ? translateDisplayText(settingsRef.current.language, raw.text || "มีสื่อใหม่")
                  : translateText(settingsRef.current.language, "มีข้อความใหม่"),
                settingsRef.current.desktopNotifications,
                settingsRef.current.notificationSound,
                { chatId, messageId: message.id },
                () => jumpToNotification(chatId, message.id),
                {
                  senderAvatarUrl: raw.senderAvatarUrl
                    || (raw.senderId
                      ? (liveFriendsRef.current ?? []).find((friend) => friend.id === raw.senderId)?.avatarUrl
                      : undefined)
                    || (chatKind === "dm" ? knownChat?.avatarUrl : undefined),
                  chatAvatarUrl: knownChat?.avatarUrl,
                  isGroup: chatKind === "group" || chatKind === "openchat",
                },
              );
            }
          }
          if (raw.contentType === 1 && autoLoadOpenChatMedia) {
            void hydrateImagePreview(chatId, message.id, event.source === "openchat" ? "openchat" : "talk");
          }
        }
      }
      if (event.type === "call.incoming" || event.type === "event.call.incoming") {
        const incoming = (event.event && typeof event.event === "object" ? event.event : event) as Record<string, unknown>;
        const peer = String(incoming.peer ?? incoming.from ?? "");
        const incomingId = String(incoming.callId ?? incoming.callMid ?? crypto.randomUUID());
        setCallId(incomingId);
        setCallPeer(peer);
        setCallMode("AUDIO");
        setCallRemoteVideoFrame("");
        clearLiveVideo();
        setCallVideoCapable(false);
        setCallVideoEnabled(false);
        setCallScreenSharing(false);
        setCallDirection("incoming");
        setCallIncomingVideo(incoming.video === true);
        setCallIdentity((current) => current?.peer === peer ? current : null);
        setCallState("incoming");
        setCallError("");
        setCallOpen(true);

        if (!callNotificationDedupRef.current.has(incomingId)) {
          callNotificationDedupRef.current.add(incomingId);
          if (callNotificationDedupRef.current.size > 32) {
            const oldest = callNotificationDedupRef.current.values().next().value;
            if (oldest) callNotificationDedupRef.current.delete(oldest);
          }
          const knownChat = (liveChatsRef.current ?? []).find((chat) => chat.id === peer)
            ?? (liveFriendsRef.current ?? []).find((chat) => chat.id === peer);
          const callerName = knownChat?.name?.trim() || "LINE User";
          if (settingsRef.current.callNotifications && lineyEngine.isNative) {
            void invoke("notify_call", {
              title: translateText(settingsRef.current.language, "สายเรียกเข้าจาก {{name}}", { name: callerName }),
              body: translateText(settingsRef.current.language, "แตะเพื่อเปิด Liney และรับสาย"),
              peer,
              callId: incomingId,
            }).catch(() => undefined);
          }
        }
      }
      if (event.type === "event.call.identity") {
        const peer = String(event.peer ?? "");
        const name = String(event.name ?? "").trim();
        const avatarUrl = String(event.avatarUrl ?? "").trim() || undefined;
        if (peer && name) setCallIdentity({ peer, name, avatarUrl });
      }
      if (event.type === "event.call.state") {
        const next = String(event.state ?? "idle") as CallState;
        if (videoUpgradeInProgressRef.current && (next === "ended" || next === "idle")) return;
        setCallState(next);
        if (event.reason === "video-failed") {
          setCallVideoEnabled(false);
          setCallScreenSharing(false);
          setCallError(translateText(settingsRef.current.language, "ส่งภาพวิดีโอไม่สำเร็จ · ตรวจกล้องหรือการแชร์หน้าจอแล้วลองอีกครั้ง"));
        }
      }
      if (event.type === "event.call.videoFrame") {
        const frame = String(event.frame ?? "");
        if (frame.startsWith("data:image/png;base64,")) setCallRemoteVideoFrame(frame);
        if (event.vp8 instanceof Uint8Array) {
          pushVideoFrame(event.vp8, Boolean(event.keyframe), Number(event.rotation) || 0);
          window.clearTimeout(videoStallTimer.current);
          videoStallTimer.current = window.setTimeout(() => setCallVideoStalled(true), 2_500);
          setCallVideoStalled(false);
          // Nothing can be drawn before a keyframe, so keep the avatar until one arrives.
          if (!callVideoLiveRef.current && event.keyframe) {
            callVideoLiveRef.current = true;
            setCallVideoLive(true);
            // The "no video channel" notice is wrong once a picture arrives.
            const notice = translateText(settingsRef.current.language, "LINE ยังไม่ได้เปิดช่องวิดีโอสำหรับสายนี้ · ใช้เสียงได้ แต่เปิดกล้องหรือแชร์จอไม่ได้");
            setCallError((current) => current === notice ? "" : current);
          }
        }
      }
      if (event.type === "event.call.ready") {
        setCallId((current) => String(event.callId ?? current));
        setCallPeer((current) => String(event.peer ?? current));
        setCallVideoCapable(Boolean(event.videoCapable));
        if (event.videoCapable) setCallMode("VIDEO");
        setCallState("in-call");
        setCallOpen(true);
      }
      if (event.type === "event.call.error") {
        const lang = settingsRef.current.language;
        const message = String(event.error ?? translateText(lang, "สายเสียงขัดข้อง"));
        if (message.startsWith("remote-video:")) {
          const reason = translateDisplayText(lang, message.slice("remote-video:".length).trim());
          setCallError(translateText(lang, "รับภาพวิดีโอจากอีกฝั่งไม่สำเร็จ · {{reason}}", { reason }));
        } else if (message.startsWith("media-capture:")) {
          setCallVideoEnabled(false);
          setCallScreenSharing(false);
          const reason = translateDisplayText(lang, message.slice("media-capture:".length).trim());
          setCallError(translateText(lang, "สื่อภาพหยุดทำงาน · {{reason}}", { reason }));
        } else {
          setCallError(translateDisplayText(lang, message));
        }
      }
      if (event.type === "event.call.cancel" || event.type === "event.call.ended") {
        if (videoUpgradeInProgressRef.current) return;
        setCallState("ended");
        setCallRemoteVideoFrame("");
        clearLiveVideo();
        setCallOpen(false);
        setCallDirection(null);
      }
    });
    void connect();
    return () => {
      off();
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      if (liveChatRefreshTimer !== undefined) window.clearTimeout(liveChatRefreshTimer);
      if (liveFriendsRefreshTimer !== undefined) window.clearTimeout(liveFriendsRefreshTimer);
    };
  }, [usesEngineRuntime]);

  // The engine retries a stored session on its own backoff. This nudges it
  // immediately when the OS reports the network is back, so the login screen
  // closes as soon as LINE is reachable again.
  useEffect(() => {
    if (!usesEngineRuntime) return;
    const handleOnline = () => {
      if (authenticatedRef.current || !authRecoveryRef.current) return;
      setAuthBusy(true);
      void lineyEngine.request<{ authenticated?: boolean; hasCredential?: boolean }>("auth.reconnect", {}, 120_000)
        .then((result) => {
          if (!result?.authenticated && result?.hasCredential === false) setAuthRecoveryState(null);
        })
        .catch(() => undefined)
        .finally(() => setAuthBusy(false));
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [usesEngineRuntime]);

  useEffect(() => {
    if (!lineyEngine.isNative || !callOpen || !authenticated) return;
    let active = true;
    void Promise.all([
      lineyEngine.request<{ inputs?: AudioDeviceResult[]; outputs?: AudioDeviceResult[] }>("call.devices", {}, 8_000)
        .catch(() => ({ inputs: [] as AudioDeviceResult[], outputs: [] as AudioDeviceResult[] })),
      lineyEngine.request<{ hardware?: CallHardwareStatus }>("call.status", {}, 8_000)
        .catch(() => ({ hardware: undefined })),
      lineyEngine.request<{
        backend?: string;
        managedBySystem?: boolean;
        targets?: ScreenShareTargetResult[];
      }>("call.screenTargets", {}, 8_000)
        .catch(() => ({ targets: [] as ScreenShareTargetResult[], managedBySystem: false })),
    ]).then(([devices, status, screen]) => {
      if (!active) return;
      const outputs = (devices?.outputs ?? []).filter((device) => device.kind === "output");
      const inputs = (devices?.inputs ?? []).filter((device) => device.kind === "input");
      setCallOutputs(outputs);
      setCallInputs(inputs);
      const saved = settingsRef.current;
      setCallOutputTarget(chooseCallOutput(
        [...outputs, ...inputs],
        saved.callOutputAuto ? undefined : saved.callOutputDevice,
      ));
      setCallCameraAvailable(Boolean(status?.hardware?.camera?.available));
      setCallMicrophoneAvailable(Boolean(status?.hardware?.microphone?.available));
      setCallSpeakerAvailable(Boolean(status?.hardware?.speaker?.available));
      setCallScreenShareAvailable(Boolean(status?.hardware?.screenShare?.available));
      const targets = (screen?.targets ?? []).filter((target) => target.available);
      setCallScreenTargets(targets);
      setCallScreenManagedBySystem(Boolean(screen?.managedBySystem));
      setCallScreenTarget((current) => {
        if (targets.some((target) => target.id === current)) return current;
        return targets.find((target) => target.id === "desktop")?.id
          ?? targets.find((target) => target.primary)?.id
          ?? targets[0]?.id
          ?? "desktop";
      });
    });
    return () => { active = false; };
  }, [callOpen, authenticated]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    try {
      localStorage.setItem("liney.themeMode", themeMode);
    } catch {}
  }, [dark, themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem("liney.localPins", JSON.stringify(localPins));
    } catch {
      // Pin state is best-effort if WebView storage is unavailable.
    }
  }, [localPins]);

  const allFriends = useMemo(
    () => usesEngineRuntime ? (liveFriends ?? []) : seedChats.filter((chat) => chat.kind === "dm"),
    [liveFriends, usesEngineRuntime],
  );
  const favoriteFriendMap = useMemo(
    () => new Map(allFriends.filter((friend) => friend.isFavorite).map((friend) => [friend.id, friend])),
    [allFriends],
  );
  const officialAccountChatIds = useMemo(
    () => new Set((officialAccountChats ?? []).map((chat) => chat.id)),
    [officialAccountChats],
  );
  const officialAccountNameById = useMemo(
    () => new Map((officialAccountChats ?? []).map((chat) => [chat.id, chat.name])),
    [officialAccountChats],
  );
  const allChats = useMemo(() => {
    const base = usesEngineRuntime
      ? (settings.openchat ? (liveChats ?? []) : (liveChats ?? []).filter((chat) => chat.kind !== "openchat"))
      : seedChats;
    return mergeFriendProfilesIntoChats(base, allFriends)
      .filter((chat) => !settings.hideEmptyChats || chat.kind === "openchat" || chat.id === activeChatId || hasReadableChatHistory(chat))
      .map((chat) => {
        const localPinTimestamp = localPins[chat.id] ?? 0;
        const remotePinTimestamp = chat.favoriteTimestamp ?? 0;
        const favorite = chat.kind === "dm" ? favoriteFriendMap.get(chat.id) : undefined;
        // Cached OA rows often keep the unresolved "LINE User" placeholder.
        // The Official Account directory already has the real display name.
        const directoryName = officialAccountNameById.get(chat.id);
        const resolvedName = directoryName && /^(LINE User|LINE Chat)$/i.test(String(chat.name ?? "").trim())
          ? directoryName
          : chat.name;
        return {
          ...chat,
          name: resolvedName,
          avatarUrl: chat.kind === "dm" ? currentTalkAvatarUrl(chat) : chat.avatarUrl,
          ...(favorite ? { isFavorite: true, favoriteTime: favorite.favoriteTime } : {}),
          ...(officialAccountChatIds.has(chat.id) ? { isOfficialAccount: true } : {}),
          pinned: Boolean(chat.pinned || localPinTimestamp),
          favoriteTimestamp: Math.max(remotePinTimestamp, localPinTimestamp),
        };
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        if ((a.lastMessageTime ?? 0) !== (b.lastMessageTime ?? 0)) return (b.lastMessageTime ?? 0) - (a.lastMessageTime ?? 0);
        return (b.favoriteTimestamp ?? 0) - (a.favoriteTimestamp ?? 0);
      });
  }, [liveChats, allFriends, favoriteFriendMap, localPins, officialAccountChatIds, officialAccountNameById, settings.openchat, settings.hideEmptyChats, usesEngineRuntime, activeChatId]);
  const totalUnread = useMemo(
    () => allChats.reduce((sum, chat) => sum + Math.max(0, chat.unread ?? 0), 0),
    [allChats],
  );
  // Mirror unread state to the launcher counter, tray icon and notifications.
  const unreadChatIdsRef = useRef<string[]>([]);
  useEffect(() => {
    const unreadIds = allChats.filter((chat) => (chat.unread ?? 0) > 0).map((chat) => chat.id);
    const read = readChatIds(unreadChatIdsRef.current, unreadIds);
    unreadChatIdsRef.current = unreadIds;
    if (lineyEngine.isNative) void invoke("set_unread_state", { count: totalUnread, readChatIds: read }).catch(() => undefined);
  }, [allChats, totalUnread]);
  const unreadChatCount = useMemo(
    () => allChats.filter((chat) => (chat.unread ?? 0) > 0 && chat.id !== "__liney__").length,
    [allChats],
  );
  const callChats = useMemo(() => {
    const latestByChat = new Map<string, LiveCallHistoryResult>();
    for (const entry of callHistory ?? []) {
      if (!latestByChat.has(entry.chatId)) latestByChat.set(entry.chatId, entry);
    }
    return [...latestByChat.values()].map((entry, index): Chat => {
      const base = allChats.find((chat) => chat.id === entry.chatId)
        ?? allFriends.find((friend) => friend.id === entry.chatId);
      const name = base?.name || entry.name || (entry.chatId.startsWith("u") ? "LINE User" : "LINE Group");
      return {
        ...(base ?? {
          id: entry.chatId,
          name,
          subtitle: "การโทร",
          time: "",
          kind: entry.kind,
          avatar: initials(name),
          accent: avatarColor(index),
        }),
        id: entry.chatId,
        name,
        subtitle: callMessagePreview(entry.call),
        time: formatListTime(entry.createdTime),
        lastMessageTime: entry.createdTime,
        unread: undefined,
      };
    });
  }, [allChats, allFriends, callHistory]);
  const isBotChat = useCallback(
    (chat: Pick<Chat, "kind" | "name" | "isOfficialAccount" | "id">) =>
      isLikelyBotChat(chat) || officialAccountChatIds.has(chat.id),
    [officialAccountChatIds],
  );
  const visibleChats = useMemo(() => {
    const hasQuery = Boolean(query.trim());
    let items = section === "friends"
      // Groups come from the unfiltered list: a group with no history is still a group.
      ? listFilter === "groups" ? (liveChats ?? []).filter((chat) => chat.kind === "group") : allFriends
      : section === "openchat"
      ? settings.openchat ? allChats.filter((chat) => chat.kind === "openchat") : []
      : section === "calls"
      ? callChats
      : allChats;

    // The main search box says "ค้นหาแชตหรือเพื่อน". While searching from
    // the chat tab, include friends who do not have a recent chat row yet.
    if (section === "messages" && hasQuery) {
      const seen = new Set(items.map((chat) => chat.id));
      items = [...items, ...allFriends.filter((friend) => !seen.has(friend.id))];
    }

    if (listFilter === "unread") items = items.filter((chat) => Boolean(chat.unread));
    if (listFilter === "bots") {
      const liveBots = items.filter(isBotChat);
      const combined = officialAccountChats ? [...liveBots, ...officialAccountChats] : liveBots;
      const byId = new Map(combined.map((chat) => [chat.id, chat]));
      items = [...byId.values()].sort((left, right) =>
        Number(right.lastMessageTime ?? 0) - Number(left.lastMessageTime ?? 0));
    }
    if (section === "messages" || section === "openchat") {
      // A chat stays hidden until a message newer than the hide time arrives.
      const isHidden = (chat: Chat) => {
        if (blockedIds.has(chat.id)) return true;
        const hiddenAt = hiddenChats[chat.id];
        return hiddenAt !== undefined && Number(chat.lastMessageTime ?? 0) <= hiddenAt;
      };
      items = listFilter === "hidden"
        ? items.filter(isHidden)
        : hasQuery ? items : items.filter((chat) => !isHidden(chat));
    }
    if (listFilter === "pinned") items = items.filter((chat) => Boolean(chat.pinned));
    if (listFilter === "favorites") items = items.filter((chat) => Boolean(chat.isFavorite));
    if (hasQuery) {
      const needle = query.trim().toLocaleLowerCase("th");
      items = items.filter((chat) => `${chat.name} ${chat.subtitle}`.toLocaleLowerCase("th").includes(needle));
    }
    return items;
  }, [query, section, listFilter, liveChats, allChats, allFriends, callChats, isBotChat, officialAccountChats, settings.openchat, hiddenChats, blockedIds]);

  const hiddenChatCount = useMemo(() => allChats.filter((chat) =>
    blockedIds.has(chat.id)
    || (hiddenChats[chat.id] !== undefined && Number(chat.lastMessageTime ?? 0) <= hiddenChats[chat.id])).length,
  [allChats, hiddenChats, blockedIds]);
  const mutedChatIdSet = useMemo(() => new Set(mutedChatIds), [mutedChatIds]);
  useEffect(() => { mutedChatIdsRef.current = mutedChatIdSet; }, [mutedChatIdSet]);
  useEffect(() => {
    if (!usesEngineRuntime || !authenticated) return;
    let active = true;
    void lineyEngine.request<{ hidden?: Array<{ id: string; hiddenAt: number }>; muted?: string[]; blocked?: string[] }>("chat.local_flags", {}, 10_000)
      .then((flags) => {
        if (!active) return;
        setHiddenChats(Object.fromEntries((flags?.hidden ?? []).map((item) => [item.id, item.hiddenAt])));
        setMutedChatIds(flags?.muted ?? []);
        setBlockedIds(new Set(flags?.blocked ?? []));
        // Cached list first, then LINE's, which includes blocks made on the phone.
        return lineyEngine.request<{ mids?: string[] }>("friend.blocked_list", {}, 20_000)
          .then((list) => { if (active) setBlockedIds(new Set(list?.mids ?? [])); });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [authenticated, usesEngineRuntime]);

  // The Official Account directory includes accounts the user follows without
  // any chat history, so load it once per session for badges and the filter.
  // The cached fallback is only a placeholder: retry the directory after the
  // first network chat sync so a cache-first start still ends up complete.
  useEffect(() => {
    if (!usesEngineRuntime || !authenticated || officialAccountsLoadedRef.current) return;
    let active = true;
    const apply = (chats: LiveChatResult[] | undefined, complete: boolean) => {
      if (!active) return;
      const mapped = sortLiveChats((chats ?? []).map(mapLiveChatResult));
      officialAccountChatsRef.current = mapped;
      setOfficialAccountChats(mapped);
      if (complete) officialAccountsLoadedRef.current = true;
    };
    void lineyEngine.request<{ chats?: LiveChatResult[] }>("chat.official_accounts", {}, 30_000)
      .then((result) => apply(result?.chats, true))
      .catch(() => {
        void lineyEngine.request<{ chats?: LiveChatResult[] }>("chat.bots", {}, 20_000)
          .then((result) => apply(result?.chats, false))
          .catch(() => apply([], false));
      });
  }, [authenticated, usesEngineRuntime, liveChats?.length]);

  useEffect(() => {
    if (!usesEngineRuntime || section !== "calls") return;
    void loadCallHistory();
  }, [section, authenticated, usesEngineRuntime]);

  const placeholderChat: Chat = {
    id: "__liney__",
    name: syncStatus ? "กำลังซิงก์ข้อมูล LINE" : authenticated ? "เลือกแชตเพื่อเริ่มใช้งาน" : "เชื่อมบัญชี LINE",
    subtitle: syncStatus || (authenticated ? "แชตและ OpenChat ของคุณจะอยู่ด้านซ้าย" : "กดโลโก้ L เพื่อเข้าสู่ระบบด้วย QR"),
    time: "",
    kind: "dm",
    avatar: "L",
    accent: "#22c55e",
  };
  const activePool = [...allChats, ...allFriends, ...callChats, ...(officialAccountChats ?? [])];
  const activeChat = activePool.find((chat) => chat.id === activeChatId) ?? visibleChats[0] ?? activePool[0] ?? placeholderChat;
  const profileIsFriend = profileTarget ? (liveFriends ?? []).some((friend) => friend.id === profileTarget.mid) : false;
  const profileCanCall = Boolean(
    profileTarget
    && /^u[a-f0-9]{32}$/i.test(profileTarget.mid)
    && callAvailable
    && (profileIsFriend || (liveChats ?? []).some((chat) => chat.kind === "dm" && chat.id === profileTarget.mid)),
  );
  const profileCanMessage = Boolean(
    profileTarget && authenticated && /^u[a-f0-9]{32}$/i.test(profileTarget.mid),
  );
  function messageProfileTarget() {
    if (!profileTarget || !profileCanMessage) return;
    const { mid, fallbackName, fallbackAvatarUrl } = profileTarget;
    setProfileTarget(null);
    const existing = (liveChats ?? []).find((chat) => chat.kind === "dm" && chat.id === mid);
    if (existing) {
      setSection("messages");
      setListFilter("all");
      setQuery("");
      selectChat(mid);
      return;
    }
    const friend = (liveFriends ?? []).find((item) => item.id === mid);
    const name = fallbackName?.trim() || "LINE User";
    startDirectChat(friend ?? {
      id: mid,
      name,
      subtitle: "LINE",
      time: "",
      kind: "dm",
      avatar: initials(name),
      avatarUrl: fallbackAvatarUrl || undefined,
      accent: avatarColor(0),
    });
  }
  const callBaseChat = activePool.find((chat) => chat.id === callPeer);
  const callResolvedIdentity = callIdentity?.peer === callPeer ? callIdentity : null;
  const callDisplayName = (
    callResolvedIdentity?.name && callResolvedIdentity.name !== "LINE User"
      ? callResolvedIdentity.name
      : callBaseChat?.name
  ) || (callPeer && !callPeer.startsWith("u") ? callPeer : "LINE User");
  const callChat: Chat = {
    ...(callBaseChat ?? {
      id: callPeer || "__call__",
      name: callDisplayName,
      subtitle: "การโทร",
      time: "",
      kind: "dm",
      avatar: initials(callDisplayName),
      accent: senderAccent(callPeer || callDisplayName),
    }),
    id: callPeer || callBaseChat?.id || "__call__",
    name: callDisplayName,
    avatar: initials(callDisplayName),
    avatarUrl: callResolvedIdentity?.avatarUrl || callBaseChat?.avatarUrl,
    accent: callBaseChat?.accent ?? senderAccent(callPeer || callDisplayName),
  };
  const activeTimelineEmptyFallback = activeChat.kind === "dm"
    && Boolean(liveChats)
    && !liveChats?.some((item) => item.id === activeChat.id);

  // The sidebar can learn about a message from Talk metadata before the push
  // operation reaches the renderer. Observe only the active room in the external
  // timeline store so incoming messages do not rerender MainApp/sidebar.
  useEffect(() => {
    if (!usesEngineRuntime || !authenticated || activeChat.id === "__liney__") return;
    const chatId = activeChat.id;
    const target = Number(activeChat.lastMessageTime ?? 0);
    let timer: number | undefined;

    const evaluate = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
      const messages = getTimelineRooms()[chatId];
      if (!messages) return;
      const latest = messages.reduce(
        (value, message) => Math.max(value, Number(message.createdTime ?? 0)),
        0,
      );
      if (!target || latest >= target) {
        sidebarCatchupRef.current.delete(chatId);
        return;
      }
      const previous = sidebarCatchupRef.current.get(chatId);
      const attempts = previous?.target === target ? previous.attempts : 0;
      if (attempts >= 6) return;
      timer = window.setTimeout(() => {
        sidebarCatchupRef.current.set(chatId, { target, attempts: attempts + 1 });
        setMessageRefreshNonce((value) => value + 1);
      }, attempts === 0 ? 250 : Math.min(2_000, 500 + attempts * 300));
    };

    evaluate();
    const unsubscribe = timelineStore.subscribe((state, previous) => {
      if (state.rooms[chatId] !== previous.rooms[chatId]) evaluate();
    });
    return () => {
      unsubscribe();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [authenticated, activeChat.id, activeChat.lastMessageTime, messageRefreshNonce, usesEngineRuntime]);

  async function markChatReadAtBottom(chat: Chat, lastMessageId?: string, lastMessageTime?: number) {
    const unread = chat.unread ?? 0;
    if (!authenticated || !windowActive || !unread || chat.id === "__liney__") return;
    const readKey = `${chat.id}:${lastMessageId || unread}`;
    if (readMarkedRef.current.has(readKey)) return;
    clearReadMarks(chat.id);
    readMarkedRef.current.add(readKey);
    const previousReadThrough = localReadThroughTimeRef.current.get(chat.id);
    const readThrough = Math.max(
      previousReadThrough ?? 0,
      Number(chat.lastMessageTime ?? 0),
      Number(lastMessageTime ?? 0),
    );
    if (readThrough > 0) localReadThroughTimeRef.current.set(chat.id, readThrough);
    setLiveChats((current) => {
      if (!current) return current;
      const next = current.map((item) => item.id === chat.id ? { ...item, unread: undefined } : item);
      liveChatsRef.current = next;
      return next;
    });
    try {
      await lineyEngine.request("chat.mark_read", {
        chatId: chat.id,
        kind: chat.kind === "openchat" ? "openchat" : "talk",
        ...(lastMessageId ? { messageId: lastMessageId } : {}),
      }, 20_000);
    } catch {
      readMarkedRef.current.delete(readKey);
      if (previousReadThrough === undefined) localReadThroughTimeRef.current.delete(chat.id);
      else localReadThroughTimeRef.current.set(chat.id, previousReadThrough);
      setLiveChats((current) => current?.map((item) => item.id === chat.id
        ? { ...item, unread: Math.max(item.unread ?? 0, unread) }
        : item) ?? current);
    }
  }

  async function markAllUnreadChats(): Promise<{ total: number; marked: number; failed: number }> {
    const unreadChats = allChats.filter((chat) => (chat.unread ?? 0) > 0 && chat.id !== "__liney__");
    if (!authenticated || unreadChats.length === 0 || markAllReadBusy) return { total: 0, marked: 0, failed: 0 };

    setMarkAllReadBusy(true);
    setMarkAllReadProgress({ done: 0, total: unreadChats.length });
    let nextIndex = 0;
    let done = 0;
    let marked = 0;
    let failed = 0;
    const worker = async () => {
      while (nextIndex < unreadChats.length) {
        const chat = unreadChats[nextIndex++];
        try {
          await lineyEngine.request("chat.mark_read", {
            chatId: chat.id,
            kind: chat.kind === "openchat" ? "openchat" : "talk",
          }, 20_000);
          marked += 1;
          const readThrough = Math.max(localReadThroughTimeRef.current.get(chat.id) ?? 0, Number(chat.lastMessageTime ?? 0));
          if (readThrough > 0) localReadThroughTimeRef.current.set(chat.id, readThrough);
          setLiveChats((current) => {
            if (!current) return current;
            const next = current.map((item) => {
              if (item.id !== chat.id) return item;
              const remainingUnread = Math.max(0, (item.unread ?? 0) - (chat.unread ?? 0));
              return { ...item, unread: remainingUnread || undefined };
            });
            liveChatsRef.current = next;
            return next;
          });
        } catch {
          failed += 1;
        }
        done += 1;
        setMarkAllReadProgress({ done, total: unreadChats.length });
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(2, unreadChats.length) }, () => worker()));
      return { total: unreadChats.length, marked, failed };
    } finally {
      setMarkAllReadBusy(false);
      setMarkAllReadProgress(null);
    }
  }

  async function refreshTalkReadState(chatId: string, messages: Message[], requestGeneration: number) {
    if (activeChatRef.current !== chatId) return;
    const messageIds = [...new Set(messages
      .filter((message) => message.author === "me" && /^\d+$/.test(message.id))
      .map((message) => message.id)
      .slice(-80))];
    if (!messageIds.length) return;
    try {
      const states = await lineyEngine.request<LiveMessageReadState[]>("message.read_state", {
        chatId,
        kind: "talk",
        messageIds,
      }, 20_000);
      if (activeChatRef.current !== chatId
        || messageLoadGenerationRef.current.get(chatId) !== requestGeneration) return;
      const byId = new Map(states.map((state) => [state.messageId, state]));
      const roomReaders = sessionReadReadersRef.current.get(chatId) ?? new Map<string, Set<string>>();
      sessionReadReadersRef.current.set(chatId, roomReaders);
      setMessageMap((current) => {
        if (activeChatRef.current !== chatId
          || messageLoadGenerationRef.current.get(chatId) !== requestGeneration) return current;
        const existing = current[chatId];
        if (!existing) return current;
        let changed = false;
        const nextMessages = existing.map((message) => {
          if (message.author !== "me") return message;
          const state = byId.get(message.id);
          if (!state) return message;
          const readers = roomReaders.get(message.id) ?? new Set<string>();
          for (const readerMid of state.readerMids ?? []) {
            if (readerMid) readers.add(readerMid);
          }
          if (readers.size) roomReaders.set(message.id, readers);
          const readCount = Math.max(message.readCount ?? 0, state.readCount, readers.size);
          if (readCount === (message.readCount ?? 0) && Boolean(message.readByPeer) === (readCount > 0)) return message;
          changed = true;
          return { ...message, readCount, readByPeer: readCount > 0 };
        });
        if (!changed) return current;
        const nextState = { ...current, [chatId]: nextMessages };
        messageMapRef.current = nextState;
        return nextState;
      });
    } catch {
      // Read ranges are supplementary metadata. Cached history must stay usable
      // when the endpoint is unavailable or the session is briefly offline.
    }
  }

  // LINE push + polling fallback live in the engine. The renderer only
  // reconciles occasionally for membership metadata or a rare missed edge;
  // aggressive 4s/12s polling here used to race the live stream and duplicate
  // unread/list work.
  useEffect(() => {
    if (!usesEngineRuntime || !authenticated || !settings.openchat || !settings.openchatRealtimeRefresh) return;
    const listTimer = window.setInterval(() => { void loadLiveChats(); }, 60_000);
    return () => window.clearInterval(listTimer);
  }, [authenticated, settings.openchat, settings.openchatRealtimeRefresh, usesEngineRuntime]);

  useEffect(() => {
    if (!usesEngineRuntime || !authenticated) return;
    let lastRefreshAt = 0;
    const refreshFriends = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastRefreshAt < 30_000) return;
      lastRefreshAt = now;
      void loadLiveFriends();
    };
    refreshFriends();
    const refreshTimer = window.setInterval(refreshFriends, 5 * 60_000);
    window.addEventListener("focus", refreshFriends);
    document.addEventListener("visibilitychange", refreshFriends);
    return () => {
      window.clearInterval(refreshTimer);
      window.removeEventListener("focus", refreshFriends);
      document.removeEventListener("visibilitychange", refreshFriends);
    };
  }, [authenticated, usesEngineRuntime]);

  useEffect(() => {
    if (!usesEngineRuntime || !authenticated || activeChat.kind !== "openchat" || !settings.openchatRealtimeRefresh) return;
    const messageTimer = window.setInterval(() => setMessageRefreshNonce((value) => value + 1), 30_000);
    return () => window.clearInterval(messageTimer);
  }, [authenticated, activeChat.id, activeChat.kind, settings.openchatRealtimeRefresh, usesEngineRuntime]);

  // A boolean, not the list: loading an Official Account refreshes its directory,
  // which rebuilds callChats and would reload the same messages forever.
  const activeChatInCalls = callChats.some((item) => item.id === activeChatId);
  useEffect(() => {
    if (!usesEngineRuntime || !authenticated || !activeChatId) return;
    const chat = [...(liveChatsRef.current ?? []), ...(liveFriendsRef.current ?? []), ...callChats, ...(officialAccountChatsRef.current ?? [])]
      .find((item) => item.id === activeChatId);
    if (!chat) return;
    const activeLoadEpoch = activeMessageLoadEpochRef.current;
    const requestGeneration = (messageLoadGenerationRef.current.get(chat.id) ?? 0) + 1;
    messageLoadGenerationRef.current.set(chat.id, requestGeneration);
    const isCurrentLoad = () => activeMessageLoadEpochRef.current === activeLoadEpoch
      && activeChatRef.current === chat.id
      && messageLoadGenerationRef.current.get(chat.id) === requestGeneration;

    const catchup = sidebarCatchupRef.current.get(chat.id);
    const forceRefresh = Boolean(catchup)
      || forcedHistoryRefreshRef.current.has(chat.id)
      || (chat.kind === "openchat" && settingsRef.current.openchatRealtimeRefresh && messageRefreshNonce > 0);
    // A short network-only debounce collapses A→B→C rapid clicks into one
    // history request while cached UI selection still changes immediately.
    const timer = window.setTimeout(() => {
      if (!isCurrentLoad()) return;
      void lineyEngine
      .request<LiveMessageResult[]>("message.list", {
        chatId: chat.id,
        kind: chat.kind === "openchat" ? "openchat" : "talk",
        limit: chat.kind === "openchat" ? 40 : 50,
        ...(forceRefresh ? { refresh: true } : {}),
      }, chat.kind === "openchat" ? 45_000 : 30_000)
      .then((list) => {
        if (!isCurrentLoad()) return;
        const sorted = [...list]
          .sort((a, b) => Number(a.createdTime) - Number(b.createdTime))
          .filter((item) => item.text || Number(item.contentType ?? 0) > 0);
        forcedHistoryRefreshRef.current.delete(chat.id);
        if (sorted.length && officialAccountChatsRef.current?.some((item) => item.id === chat.id)) {
          // Directory OAs had no chats row, so refresh their preview/time now
          // that the opened conversation has real messages.
          void lineyEngine.request<{ chats?: LiveChatResult[] }>("chat.bots", {}, 20_000)
            .then((result) => {
              if (!isCurrentLoad()) return;
              const mapped = sortLiveChats((result?.chats ?? []).map(mapLiveChatResult));
              officialAccountChatsRef.current = mapped;
              setOfficialAccountChats(mapped);
            })
            .catch(() => {});
        }
        if (sorted.length) {
          sidebarCatchupRef.current.delete(chat.id);
        } else if (chat.kind !== "openchat" && Number(chat.lastMessageTime ?? 0) > 0) {
          // The engine already tried cursor, recent, box payload, and one
          // metadata refresh. Avoid a six-request loop over the same empty
          // remote result; the user can still request a fresh pass manually.
          sidebarCatchupRef.current.set(chat.id, {
            target: Number(chat.lastMessageTime),
            attempts: 6,
          });
          if ((messageMapRef.current[chat.id] ?? []).length === 0) {
            setLiveChats((current) => {
              if (!current) return current;
              const next = current.map((item) => item.id === chat.id ? { ...item, historyState: "unavailable" as const } : item);
              liveChatsRef.current = next;
              return next;
            });
          }
        }
        const baseMapped = sorted.map<Message>((item) => ({
          id: item.id,
          author: item.isMine ? "me" : "them",
          text: item.rich || Number(item.contentType ?? 0) === 7 && item.stickerUrl || Number(item.contentType ?? 0) === 22 && item.flex
            ? undefined
            : Number(item.contentType ?? 0) === 1
              ? (chat.kind === "openchat" && !settingsRef.current.autoMedia ? "รูปภาพ" : "กำลังโหลดรูป…")
              : item.text,
          time: formatTime(item.createdTime),
          createdTime: item.createdTime,
          contentType: item.contentType,
          readCount: Math.max(0, Number(item.readCount ?? 0)),
          readByPeer: Number(item.readCount ?? 0) > 0,
          edited: item.edited,
          updatedTime: item.updatedTime,
          filename: item.filename,
          senderId: item.senderId,
          senderName: item.senderName,
          senderAvatarUrl: item.senderAvatarUrl,
          officialClientUrl: item.officialClientUrl,
          isOfficialAccount: item.isOfficialAccount,
          stickerUrl: item.stickerUrl,
          flex: item.flex,
          raw: item.raw,
          forwarded: item.forwarded,
           rich: item.rich,
           postNotification: item.postNotification,
           call: item.call,
           reactions: item.reactions,
          replyTo: item.replyTo ?? (item.replyToId ? { id: item.replyToId, text: "ข้อความ" } : undefined),
          replyToId: item.replyToId,
          unsent: item.unsent,
          status: item.status ?? "sent",
          sendError: item.sendError ? formatSendError(item.sendError) : undefined,
        }));
        const existingSnapshot = messageMapRef.current[chat.id] ?? [];
        const existingIds = new Set(existingSnapshot.map((item) => item.id));
        const previousNewestTime = existingSnapshot.reduce((latest, item) => Math.max(latest, Number(item.createdTime ?? 0)), 0);
        let discoveredUnread = 0;
        if (previousNewestTime > 0) {
          for (const item of baseMapped) {
            if (item.author !== "them" || existingIds.has(item.id) || Number(item.createdTime ?? 0) <= previousNewestTime) continue;
            const key = `${chat.id}:${item.id}`;
            if (historyDiscoveredMessageIdsRef.current.has(key)) continue;
            historyDiscoveredMessageIdsRef.current.add(key);
            discoveredUnread += 1;
          }
        }
        if (discoveredUnread > 0) {
          const latestRemote = sorted.at(-1);
          const latestPreview = latestRemote ? liveMessagePreview(latestRemote) : chat.subtitle;
          const latestPreviewEmoji = latestRemote && latestPreview === String(latestRemote.text ?? "").trim()
            ? parseInlineEmoji(latestRemote.text, latestRemote.raw)
            : [];
          const latestTime = Number(latestRemote?.createdTime ?? chat.lastMessageTime ?? Date.now());
          setLiveChats((current) => {
            if (!current) return current;
            const next = sortLiveChats(current.map((item) => item.id === chat.id ? {
              ...item,
              subtitle: latestPreview || item.subtitle,
              previewEmoji: latestPreviewEmoji.length ? latestPreviewEmoji : undefined,
              time: formatListTime(latestTime),
              lastMessageTime: Math.max(item.lastMessageTime ?? 0, latestTime),
              unread: (item.unread ?? 0) + discoveredUnread,
            } : item));
            liveChatsRef.current = next;
            return next;
          });
        }
        setMessageMap((current) => {
          if (!isCurrentLoad()) return current;
          const existing = current[chat.id] ?? [];
          const previousById = new Map(existing.map((item) => [item.id, item]));
          // A history refresh recreates Message objects. Carry an already
          // hydrated preview forward so a sidebar refresh or room re-open
          // cannot make an image blank while media.preview runs again.
          const mapped = baseMapped.map((item) => {
            const previous = previousById.get(item.id);
            const keepImage = Boolean(previous?.image)
              && (chat.kind !== "openchat" || settingsRef.current.autoMedia);
            const readCount = Math.max(item.readCount ?? 0, previous?.readCount ?? 0);
            const readState = readCount > 0 || previous?.readByPeer ? { readByPeer: true, readCount } : {};
            return keepImage
              ? { ...item, image: previous?.image, text: undefined, ...readState }
              : { ...item, ...readState };
          });
          const serverIds = new Set(mapped.map((item) => item.id));
          const newestServerTime = mapped.reduce((max, item) => Math.max(max, item.createdTime ?? 0), 0);
          const localOnly = existing.filter((item) => {
            if (serverIds.has(item.id)) return false;
            // Keep optimistic/recent live messages while LINE's history
            // endpoint is still catching up. This applies to incoming events
            // too; otherwise a sidebar refresh could immediately erase a
            // message that was just delivered by the push stream.
            if (item.author === "me" && (item.status === "sending" || item.status === "error" || item.status === "unknown")) return true;
            return (item.createdTime ?? 0) > newestServerTime;
          });
          const merged = [...mapped, ...localOnly]
            .sort((a, b) => (a.createdTime ?? 0) - (b.createdTime ?? 0));
          const nextState = { ...current, [chat.id]: merged };
          messageMapRef.current = nextState;
          return nextState;
        });
        if (chat.kind !== "openchat") void refreshTalkReadState(chat.id, baseMapped, requestGeneration);
        void hydrateImagePreviews(chat.id, sorted, chat.kind === "openchat" ? "openchat" : "talk", requestGeneration);
      })
      .catch((error) => {
        if (!isCurrentLoad()) return;
        forcedHistoryRefreshRef.current.delete(chat.id);
        // Keep the last good SQLite history visible when a refresh fails.
        setMessageMap((current) => current[chat.id] ? current : ({ ...current, [chat.id]: [] }));
        setAuthError(error instanceof Error ? error.message : String(error));
      });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [activeChatId, authenticated, activeChatInCalls, settings.autoMedia, messageRefreshNonce, usesEngineRuntime]);

  async function hydrateImagePreview(
    chatId: string,
    messageId: string,
    kind: "talk" | "openchat",
    requestGeneration?: number,
  ) {
    const stale = () => requestGeneration !== undefined
      && (activeChatRef.current !== chatId
        || messageLoadGenerationRef.current.get(chatId) !== requestGeneration);
    let lastError: unknown = null;
    if (stale()) return;
    try {
      // The engine already walks its own OBS/CDN fallbacks; retrying the whole
      // RPC here only doubles the time a dead object holds a queue worker.
      const preview = await lineyEngine.request<MediaPreviewResult>(
        "media.preview",
        { messageId, chatId, kind },
        15_000,
      );
      if (!preview?.dataUrl) throw new Error("empty image preview");
      setMessageMap((current) => {
        if (stale()) return current;
        return {
          ...current,
          [chatId]: (current[chatId] ?? []).map((item) =>
            item.id === messageId ? { ...item, image: preview.dataUrl, text: undefined } : item
          ),
        };
      });
      return;
    } catch (error) {
      lastError = error;
    }

    // Keep a usable fallback when the preview could not be loaded.
    setMessageMap((current) => {
      if (stale()) return current;
      return {
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) =>
          item.id === messageId && item.contentType === 1 ? { ...item, text: "รูปภาพ" } : item
        ),
      };
    });
    if (lastError) console.debug("LINE image preview unavailable", messageId, lastError);
  }

  async function hydrateImagePreviews(
    chatId: string,
    list: LiveMessageResult[],
    kind: "talk" | "openchat",
    requestGeneration?: number,
  ) {
    const stale = () => requestGeneration !== undefined
      && (activeChatRef.current !== chatId
        || messageLoadGenerationRef.current.get(chatId) !== requestGeneration);
    if (stale()) return;
    if (kind === "openchat" && !settingsRef.current.autoMedia) {
      setMessageMap((current) => {
        if (stale()) return current;
        return {
          ...current,
          [chatId]: (current[chatId] ?? []).map((item) =>
            item.contentType === 1 && !item.image ? { ...item, text: "รูปภาพ" } : item
          ),
        };
      });
      return;
    }
    const hydrated = new Set(
      (messageMapRef.current[chatId] ?? [])
        .filter((item) => item.image)
        .map((item) => item.id),
    );
    const images = list
      .filter((item) => Number(item.contentType ?? 0) === 1 && !hydrated.has(item.id))
      .slice(-MAX_IMAGE_PREVIEWS_PER_REFRESH)
      // Newest first: the bottom of the conversation is what is on screen.
      .reverse();
    let cursor = 0;
    const worker = async () => {
      while (!stale() && cursor < images.length) {
        const image = images[cursor++];
        const key = `${chatId}:${image.id}`;
        if (imagePreviewInFlightRef.current.has(key)) continue;
        imagePreviewInFlightRef.current.add(key);
        try {
          await hydrateImagePreview(chatId, image.id, kind, requestGeneration);
        } finally {
          imagePreviewInFlightRef.current.delete(key);
        }
      }
    };
    // A bounded pool keeps several images in flight without letting one slow
    // OBS object hold up every later preview.
    await Promise.all(Array.from({ length: Math.min(IMAGE_PREVIEW_CONCURRENCY, images.length) }, worker));
  }

  async function loadOlderTimelineMessages(
    chat: Chat,
    before: Message,
  ): Promise<{ added: number; hasMore: boolean }> {
    const kind = chat.kind === "openchat" ? "openchat" : "talk";
    const page = await lineyEngine.request<LiveHistoryPage>("message.history", {
      chatId: chat.id,
      kind,
      beforeMessageId: before.id,
      beforeCreatedTime: Number(before.createdTime ?? 0),
      limit: 50,
    }, 30_000);
    const sorted = [...(Array.isArray(page?.messages) ? page.messages : [])]
      .sort((left, right) => Number(left.createdTime ?? 0) - Number(right.createdTime ?? 0))
      .filter((item) => item.text || Number(item.contentType ?? 0) > 0);
    const mapped = sorted.map((item) => mapLiveMessageResult(item, chat.kind, settingsRef.current.autoMedia));
    let added = 0;

    updateTimelineRoom(chat.id, (current) => {
      const byId = new Map(current.map((message) => [message.id, message]));
      for (const message of mapped) {
        const previous = byId.get(message.id);
        if (!previous) {
          byId.set(message.id, message);
          added += 1;
          continue;
        }
        byId.set(message.id, {
          ...message,
          ...previous,
          readCount: Math.max(message.readCount ?? 0, previous.readCount ?? 0),
          readByPeer: Boolean(message.readByPeer || previous.readByPeer),
        });
      }
      return [...byId.values()].sort((left, right) => Number(left.createdTime ?? 0) - Number(right.createdTime ?? 0));
    });

    const requestGeneration = messageLoadGenerationRef.current.get(chat.id);
    if (requestGeneration !== undefined && chat.kind !== "openchat") {
      void refreshTalkReadState(chat.id, mapped, requestGeneration);
    }
    void hydrateImagePreviews(chat.id, sorted, chat.kind === "openchat" ? "openchat" : "talk", requestGeneration);
    return { added, hasMore: Boolean(page?.hasMore) && added > 0 };
  }

  async function loadLiveChats() {
    const requestGeneration = ++liveChatsLoadGenerationRef.current;
    const includeOpenchat = settingsRef.current.openchat;
    const [talkResult, squareResult] = await Promise.allSettled([
      lineyEngine.request<LiveChatResult[]>("chats.list", {}, 45_000),
      includeOpenchat
        ? lineyEngine.request<LiveChatResult[]>("openchat.list", {}, 45_000)
        : Promise.resolve<LiveChatResult[]>([]),
    ]);
    if (liveChatsLoadGenerationRef.current !== requestGeneration) return;
    const talkSucceeded = talkResult.status === "fulfilled" && Array.isArray(talkResult.value);
    const squareSucceeded = squareResult.status === "fulfilled" && Array.isArray(squareResult.value);
    const talk = talkSucceeded ? talkResult.value : [];
    const square = squareSucceeded ? squareResult.value : [];
    const previous = liveChatsRef.current ?? [];
    const remoteIds = new Set([...talk, ...square].map((item) => item.id));
    const preserved = previous.filter((chat) =>
      !remoteIds.has(chat.id)
      && (includeOpenchat || chat.kind !== "openchat"),
    );
    const previousById = new Map(previous.map((chat) => [chat.id, chat]));
    const mappedRemote = [...talk, ...square].map((item, index) => {
      const mapped = mapLiveChatResult(item, index);
      const prior = previousById.get(mapped.id);
      const readThrough = localReadThroughTimeRef.current.get(mapped.id) ?? 0;
      const unread = reconcileUnread(mapped, prior, readThrough);
      return { ...mapped, unread };
    });
    const mappedById = new Map<string, Chat>();
    for (const chat of [...mappedRemote, ...preserved]) {
      if (!mappedById.has(chat.id)) mappedById.set(chat.id, chat);
    }
    const mapped = sortLiveChats([...mappedById.values()]);
    liveChatsRef.current = mapped;
    setLiveChats(mapped);
    setActiveChatId((current) => mapped.some((chat) => chat.id === current)
      || Boolean(liveFriendsRef.current?.some((chat) => chat.id === current))
      ? current
      : (mapped.find(hasReadableChatHistory)?.id ?? ""));
    if (!talkSucceeded && !squareSucceeded) {
      const lang = settingsRef.current.language;
      const reason = talkResult.status === "rejected" ? String(talkResult.reason) : translateText(lang, "ผลลัพธ์จาก LINE ไม่ถูกต้อง");
      setAuthError(translateText(lang, "โหลดรายการแชตไม่สำเร็จ: {{reason}}", { reason }));
    } else if (!talkSucceeded) {
      setAuthError(translateText(settingsRef.current.language, "แชตปกติโหลดไม่สำเร็จในรอบนี้ จึงคงรายการแชตก่อนหน้าไว้"));
    } else if (!squareSucceeded) {
      setAuthError(translateText(settingsRef.current.language, "แชตปกติใช้ได้ แต่ OpenChat โหลดไม่สำเร็จในรอบนี้"));
    }
  }

  async function loadCallHistory() {
    const requestGeneration = ++callHistoryLoadGenerationRef.current;
    try {
      const result = await lineyEngine.request<LiveCallHistoryResult[]>("call.history", { limit: 200 }, 20_000);
      if (callHistoryLoadGenerationRef.current !== requestGeneration) return;
      setCallHistory(Array.isArray(result) ? result : []);
    } catch (error) {
      if (callHistoryLoadGenerationRef.current !== requestGeneration) return;
      setCallHistory((current) => current ?? []);
      if (authenticatedRef.current) {
        const message = error instanceof Error ? error.message : String(error);
        setAuthError(translateText(settingsRef.current.language, "โหลดประวัติการโทรไม่สำเร็จ: {{reason}}", { reason: message }));
      }
    }
  }

  async function loadLiveFriends(allowRetry = true) {
    const requestGeneration = ++liveFriendsLoadGenerationRef.current;
    try {
      const result = await lineyEngine.request<LiveChatResult[]>("friends.list", {}, 60_000);
      if (liveFriendsLoadGenerationRef.current !== requestGeneration) return;
      const mapped = result.map(mapLiveFriendResult);
      const next = mergeLiveFriendSnapshots(liveFriendsRef.current, mapped);
      liveFriendsRef.current = next;
      setLiveFriends(next);
      const previousChats = liveChatsRef.current ?? [];
      const nextChats = mergeFriendProfilesIntoChats(previousChats, next);
      if (nextChats.some((chat, index) => chat !== previousChats[index])) {
        liveChatsRef.current = nextChats;
        setLiveChats(nextChats);
      }
    } catch (error) {
      if (liveFriendsLoadGenerationRef.current !== requestGeneration) return;
      const message = error instanceof Error ? error.message : String(error);
      // The sidecar may still be restoring the session right after the app
      // flipped to the authenticated view. Retry a couple times once auth is
      // actually confirmed, instead of hard-failing on a transient race.
      if (allowRetry && /not authenticated/i.test(message)) {
        window.setTimeout(() => { if (liveFriendsLoadGenerationRef.current === requestGeneration) void loadLiveFriends(false); }, 1_200);
        return;
      }
      setAuthError(translateText(settingsRef.current.language, "โหลดรายชื่อเพื่อนไม่สำเร็จ: {{reason}}", { reason: message }));
    }
  }

  function toggleLocalPin(chatId: string) {
    const baseList = usesEngineRuntime ? (liveChats ?? []) : seedChats;
    const remotePinned = Boolean(baseList.find((chat) => chat.id === chatId)?.pinned);
    setLocalPins((current) => {
      const next = { ...current };
      const override = next[chatId];
      const currentlyPinned = override === undefined ? remotePinned : override > 0;
      if (currentlyPinned) {
        if (remotePinned) next[chatId] = -1;
        else delete next[chatId];
      } else {
        if (remotePinned) delete next[chatId];
        else next[chatId] = Date.now();
      }
      return next;
    });
  }

  async function mergeDuplicateChats(aliasMid: string, canonicalMid: string) {
    const result = await lineyEngine.request<{ canonicalMid?: string }>(
      "chat.identity.merge",
      { aliasMid, canonicalMid },
      30_000,
    );
    const selectedMid = String(result?.canonicalMid || canonicalMid);
    setReplyTarget(null);
    setSection("messages");
    setListFilter("all");
    setActiveChatId(selectedMid);
    setMobileConversationOpen(true);
    setMessageMap((current) => {
      const next = { ...current };
      delete next[aliasMid];
      next[selectedMid] = [];
      return next;
    });
    setMessageRefreshNonce((current) => current + 1);
    setLocalPins((current) => {
      const next = { ...current };
      const sourcePin = next[aliasMid] ?? 0;
      const targetPin = next[selectedMid] ?? 0;
      if (sourcePin || targetPin) next[selectedMid] = Math.max(sourcePin, targetPin);
      delete next[aliasMid];
      return next;
    });
    await Promise.all([loadLiveChats(), loadLiveFriends()]);
    setActiveChatId(selectedMid);
  }

  function selectChat(chatId: string) {
    const chat = [...(liveChats ?? []), ...(liveFriends ?? []), ...callChats, ...(officialAccountChats ?? [])].find((item) => item.id === chatId);
    setReplyTarget(null);
    setActiveChatId(chatId);
    setMobileConversationOpen(true);
    if (!chat || !authenticated) return;

    // Keep unread state until the viewport reaches the newest message.
  }

  function startDirectChat(friend: Chat) {
    const draft: Chat = {
      ...friend,
      subtitle: friend.subtitle || "เพื่อน · LINE",
      time: "",
      lastMessageTime: friend.lastMessageTime ?? 0,
      unread: undefined,
      historyState: friend.historyState ?? "new",
    };
    setLiveChats((current) => {
      const existing = current ?? [];
      if (existing.some((chat) => chat.id === friend.id)) return current ?? existing;
      const next = sortLiveChats([...existing, draft]);
      liveChatsRef.current = next;
      return next;
    });
    setSection("messages");
    setListFilter("all");
    setQuery("");
    setReplyTarget(null);
    setActiveChatId(friend.id);
    setMobileConversationOpen(true);
    setNewChatOpen(false);
  }

  async function addFriendByLineId(userId: string): Promise<Chat> {
    const result = await lineyEngine.request<LiveChatResult>("friend.add_by_id", { userId }, 45_000);
    const friend = mapLiveFriendResult(result, liveFriendsRef.current?.length ?? 0);
    setLiveFriends((current) => {
      const existing = current ?? [];
      const next = sortLiveFriends([friend, ...existing.filter((item) => item.id !== friend.id)]);
      liveFriendsRef.current = next;
      return next;
    });
    return friend;
  }

  async function findFriendByPhone(phone: string): Promise<Chat> {
    const result = await lineyEngine.request<LiveChatResult>("friend.find_by_phone", { phone }, 30_000);
    return mapLiveFriendResult(result, 0);
  }

  async function addFriendByPhone(phone: string): Promise<Chat> {
    const result = await lineyEngine.request<LiveChatResult>("friend.add_by_phone", { phone }, 45_000);
    const friend = mapLiveFriendResult(result, liveFriendsRef.current?.length ?? 0);
    setLiveFriends((current) => {
      const next = sortLiveFriends([friend, ...(current ?? []).filter((item) => item.id !== friend.id)]);
      liveFriendsRef.current = next;
      return next;
    });
    return friend;
  }

  async function addFriendByMid(mid: string): Promise<Chat> {
    const result = await lineyEngine.request<LiveChatResult>("friend.add_by_mid", { mid }, 45_000);
    const friend = mapLiveFriendResult(result, liveFriendsRef.current?.length ?? 0);
    setLiveFriends((current) => {
      const existing = current ?? [];
      const next = sortLiveFriends([friend, ...existing.filter((item) => item.id !== friend.id)]);
      liveFriendsRef.current = next;
      return next;
    });
    return friend;
  }

  async function createGroupChat(name: string, memberMids: string[]): Promise<Chat> {
    const result = await lineyEngine.request<LiveChatResult>("chat.create_group", { name, memberMids }, 60_000);
    if (!result?.id) throw new Error(translateText(settingsRef.current.language, "LINE ไม่ส่งรหัสกลุ่มกลับมา"));
    const group = mapLiveChatResult({ ...result, kind: "group" }, liveChatsRef.current?.length ?? 0);
    setLiveChats((current) => {
      const existing = current ?? [];
      const next = sortLiveChats([group, ...existing.filter((item) => item.id !== group.id)]);
      liveChatsRef.current = next;
      return next;
    });
    setSection("messages");
    setListFilter("all");
    setQuery("");
    setReplyTarget(null);
    setActiveChatId(group.id);
    setMobileConversationOpen(true);
    setNewChatOpen(false);
    return group;
  }

  async function createOpenChatRoom(name: string, description: string, searchable: boolean): Promise<Chat> {
    const result = await lineyEngine.request<LiveChatResult>("openchat.create", { name, description, searchable }, 60_000);
    if (!result?.id) throw new Error(translateText(settingsRef.current.language, "LINE ไม่ส่งรหัส OpenChat กลับมา"));
    const room = mapLiveChatResult({ ...result, kind: "openchat" }, liveChatsRef.current?.length ?? 0);
    setLiveChats((current) => {
      const existing = current ?? [];
      const next = sortLiveChats([room, ...existing.filter((item) => item.id !== room.id)]);
      liveChatsRef.current = next;
      return next;
    });
    setSection("openchat");
    setListFilter("all");
    setQuery("");
    setReplyTarget(null);
    setActiveChatId(room.id);
    setMobileConversationOpen(true);
    setNewChatOpen(false);
    return room;
  }

  function retryAuthRestore() {
    if (!usesEngineRuntime || engineState !== "ready" || authBusy) return;
    setAuthOpen(true);
    setAuthError("");
    setAuthRecoveryState({ attempt: 0, nextRetryMs: 0 });
    setAuthBusy(true);
    void lineyEngine.request<{ authenticated?: boolean; hasCredential?: boolean }>("auth.reconnect", {}, 120_000)
      .then((result) => {
        if (!result?.authenticated && result?.hasCredential === false) setAuthRecoveryState(null);
      })
      .catch((error) => setAuthError(authErrorText(error, settingsRef.current.language)))
      .finally(() => setAuthBusy(false));
  }

  function startQrLogin() {
    if (engineState !== "ready" || authBusy) return;
    setAuthOpen(true);
    setAuthMode("qr");
    setQrUrl("");
    setPin("");
    setAuthError("");
    setAuthRecoveryState(null);
    setAuthBusy(true);
    void lineyEngine.request("auth.qr.start", {}, 180_000)
      .catch((error) => {
        setQrUrl("");
        setPin("");
        setAuthError(authErrorText(error, settingsRef.current.language));
      })
      .finally(() => setAuthBusy(false));
  }

  function beginKeyImport() {
    keyImportDialogOpenRef.current = true;
    setAuthOpen(true);
    setKeyImportMode(true);
    setKeyImportResult(null);
    setQrUrl("");
    setPin("");
    setAuthError("");
    setAuthRecoveryState(null);
  }

  function startKeychainImport() {
    if (engineState !== "ready" || authBusy || !authenticated) return;
    keyImportDialogOpenRef.current = true;
    setAuthOpen(true);
    setKeyImportMode(true);
    setKeyImportResult(null);
    setQrUrl("");
    setPin("");
    setAuthError("");
    setAuthRecoveryState(null);
    setAuthBusy(true);
    void lineyEngine.request<{ keychainImported?: boolean; generations?: number }>("auth.e2ee.qr_import", {}, 180_000)
      .then((result) => {
        if (!result?.keychainImported) throw new Error(translateText(settingsRef.current.language, "LINE ไม่ได้ยืนยันการนำเข้า keychain"));
        setKeyImportResult({ generations: Math.max(1, Number(result.generations ?? 1)) });
        setQrUrl("");
        setPin("");
        if (keyImportDialogOpenRef.current) setAuthOpen(true);
      })
      .catch((error) => {
        setQrUrl("");
        setPin("");
        setAuthError(authErrorText(error, settingsRef.current.language));
        // The QR import signs in a fresh session, and auth.ready closes this
        // dialog before the RPC settles. Reopen it so a keychain failure after
        // login is visible instead of disappearing with the dialog.
        if (keyImportDialogOpenRef.current) setAuthOpen(true);
      })
      .finally(() => setAuthBusy(false));
  }

  function startPasswordLogin() {
    if (engineState !== "ready" || authBusy) return;
    const email = authEmail.trim();
    const password = authPassword;
    if (!email || !password) {
      setAuthError(translateText(settingsRef.current.language, "กรุณากรอก Email และ Password ให้ครบ"));
      return;
    }
    setAuthOpen(true);
    setAuthMode("password");
    setQrUrl("");
    setPin("");
    setAuthError("");
    setAuthRecoveryState(null);
    setAuthBusy(true);
    // Clear the password field immediately. The engine receives it over the
    // local JSONL pipe, but Liney never persists the password or puts it in
    // localStorage.
    setAuthPassword("");
    void lineyEngine.request("auth.password.start", { email, password }, 180_000)
      .catch((error) => {
        setAuthError(authErrorText(error, settingsRef.current.language));
      })
      .finally(() => setAuthBusy(false));
  }

  // Bumped by each send action so the timeline jumps to the newest message (#100).
  const [sentNonce, setSentNonce] = useState(0);

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? composer).trim();
    if (!text) return;
    if (!authenticated || activeChat.id === "__liney__") {
      setAuthOpen(true);
      return;
    }
    const id = crypto.randomUUID();
    const now = Date.now();
    const chatId = activeChat.id;
    const chatKind = activeChat.kind;
    // Text replies are supported by both Talk and OpenChat.  Only the
    // media path has a separate limitation in the current LINEJS adapter.
    const reply = replyTarget;
    // Shift-clicking a sender name only inserts "@Name" into the composer.
    // Resolve those tokens back to member mids so LINE shows a real mention
    // and notifies the tagged member.
    const mentionMetadata = (() => {
      if (chatKind !== "group") return undefined;
      // A shift-clicked name resolves to exactly the member that was clicked;
      // names that never got tagged fall back to recent senders.
      const candidates: MentionCandidate[] = [];
      for (const [name, mid] of taggedMentionMidsRef.current.get(chatId) ?? []) candidates.push({ name, mid });
      for (const item of getTimelineRooms()[chatId] ?? []) {
        const mid = String(item.senderId ?? "");
        const name = String(item.senderName ?? "").trim();
        if (mid && name) candidates.push({ name, mid });
      }
      return buildMentionMetadata(text, candidates);
    })();
    const message: Message = {
      id,
      author: "me",
      text,
      time: formatTime(now),
      createdTime: now,
      ...(mentionMetadata ? { raw: { contentMetadata: mentionMetadata } } : {}),
      ...(reply ? { replyTo: reply, replyToId: reply.id } : {}),
      status: "sending",
    };
    const sentKey = `${chatId}\u0000${text}`;
    const pendingQueue = recentSentRef.current.get(sentKey) ?? [];
    pendingQueue.push({ at: now, localId: id });
    recentSentRef.current.set(sentKey, pendingQueue);
    setSentNonce((nonce) => nonce + 1);
    setMessageMap((current) => ({
      ...current,
      [chatId]: [...(current[chatId] ?? []), message],
    }));
    // Update the sidebar immediately too; do not wait for LINE's list endpoint.
    // A direct chat can be started from the friend picker before LINE has ever
    // created a recent-conversation row, so insert that row on first send.
    setLiveChats((current) => {
      const existing = current ?? [];
      const preview = text.replace(/\s+/g, " ").trim();
      if (existing.some((chat) => chat.id === chatId)) {
        const next = sortLiveChats(existing.map((chat) =>
          chat.id === chatId
            ? { ...chat, subtitle: preview, time: formatListTime(now), lastMessageTime: now, unread: undefined, historyState: "available" }
            : chat
        ));
        liveChatsRef.current = next;
        return next;
      }
      const friend = liveFriendsRef.current?.find((item) => item.id === chatId);
      const nextChat: Chat = friend
        ? { ...friend, subtitle: preview, time: formatListTime(now), lastMessageTime: now, unread: undefined, historyState: "available" }
        : { ...activeChat, subtitle: preview, time: formatListTime(now), lastMessageTime: now, unread: undefined, historyState: "available" };
      const next = sortLiveChats([...existing, nextChat]);
      liveChatsRef.current = next;
      return next;
    });
    if (textOverride === undefined) setComposer("");
    setReplyTarget(null);
    try {
      await lineyEngine.request("message.send", {
        chatId,
        kind: chatKind === "openchat" ? "openchat" : "talk",
        text,
        localId: id,
        createdAt: now,
        sequence: pendingQueue.length,
        ...(reply ? { relatedMessageId: reply.id } : {}),
        ...(mentionMetadata ? { contentMetadata: mentionMetadata } : {}),
      }, 45_000);
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) => item.id === id ? { ...item, status: "sent" } : item),
      }));
      window.setTimeout(() => void loadLiveChats(), 700);
    } catch (error) {
      const uncertain = error instanceof EngineRequestError && error.code === "TIMEOUT";
      if (!uncertain) {
        const pending = (recentSentRef.current.get(sentKey) ?? []).filter((entry) => entry.localId !== id);
        if (pending.length) recentSentRef.current.set(sentKey, pending);
        else recentSentRef.current.delete(sentKey);
      }
      const sendError = formatSendError(error instanceof Error ? error.message : String(error));
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) => item.id === id
          ? { ...item, status: uncertain ? "unknown" : "error", sendError }
          : item),
      }));
      if (error instanceof EngineRequestError && error.code === "E2EE_KEYCHAIN_STALE") beginKeyImport();
      setAuthError(sendError);
    }
  }

  async function sendSticker(sticker: RecentSticker) {
    if (!authenticated || activeChat.id === "__liney__") {
      setAuthOpen(true);
      return;
    }
    const id = crypto.randomUUID();
    const now = Date.now();
    const chatId = activeChat.id;
    const chatKind = activeChat.kind;
    const stickerUrl = `https://stickershop.line-scdn.net/stickershop/v1/sticker/${encodeURIComponent(sticker.stickerId)}/android/${sticker.option === "A" ? "sticker_animation.png" : "sticker.png"}`;
    setSentNonce((nonce) => nonce + 1);
    setMessageMap((current) => ({
      ...current,
      [chatId]: [...(current[chatId] ?? []), { id, author: "me", time: formatTime(now), createdTime: now, contentType: 7, stickerUrl, status: "sending" }],
    }));
    setLiveChats((current) => current?.map((chat) => chat.id === chatId
      ? { ...chat, subtitle: "สติกเกอร์", time: formatListTime(now), lastMessageTime: now, unread: undefined, historyState: "available" }
      : chat) ?? current);
    setReplyTarget(null);
    try {
      await lineyEngine.request("message.sendSticker", {
        chatId,
        kind: chatKind === "openchat" ? "openchat" : "talk",
        packageId: sticker.packageId,
        stickerId: sticker.stickerId,
        version: sticker.version,
        ...(sticker.option ? { option: sticker.option } : {}),
        localId: id,
        createdAt: now,
      }, 45_000);
      setMessageMap((current) => ({ ...current, [chatId]: (current[chatId] ?? []).map((item) => item.id === id ? { ...item, status: "sent" } : item) }));
      window.setTimeout(() => void loadLiveChats(), 700);
    } catch (error) {
      const uncertain = error instanceof EngineRequestError && error.code === "TIMEOUT";
      setMessageMap((current) => ({ ...current, [chatId]: (current[chatId] ?? []).map((item) => item.id === id ? { ...item, status: uncertain ? "unknown" : "error" } : item) }));
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  function insertComposerText(text: string) {
    setComposer((current) => current + text);
  }

  async function sendLineEmoji(emoji: RecentEmoji) {
    if (!authenticated || activeChat.id === "__liney__") {
      setAuthOpen(true);
      return;
    }
    const id = crypto.randomUUID();
    const now = Date.now();
    const chatId = activeChat.id;
    const chatKind = activeChat.kind;
    const emojiUrl = lineEmojiUrl(emoji);
    setSentNonce((nonce) => nonce + 1);
    setMessageMap((current) => ({
      ...current,
      [chatId]: [...(current[chatId] ?? []), { id, author: "me", time: formatTime(now), createdTime: now, emojiUrl, status: "sending" }],
    }));
    setLiveChats((current) => current?.map((chat) => chat.id === chatId
      ? { ...chat, subtitle: "LINE Emoji", time: formatListTime(now), lastMessageTime: now, unread: undefined, historyState: "available" }
      : chat) ?? current);
    setReplyTarget(null);
    try {
      await lineyEngine.request("message.sendEmoji", {
        chatId,
        kind: chatKind === "openchat" ? "openchat" : "talk",
        productId: emoji.productId,
        sticonId: emoji.sticonId,
        version: emoji.version,
        resourceType: emoji.resourceType,
        localId: id,
        createdAt: now,
      }, 45_000);
      setMessageMap((current) => ({ ...current, [chatId]: (current[chatId] ?? []).map((item) => item.id === id ? { ...item, status: "sent" } : item) }));
      window.setTimeout(() => void loadLiveChats(), 700);
    } catch (error) {
      const uncertain = error instanceof EngineRequestError && error.code === "TIMEOUT";
      setMessageMap((current) => ({ ...current, [chatId]: (current[chatId] ?? []).map((item) => item.id === id ? { ...item, status: uncertain ? "unknown" : "error" } : item) }));
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  function handleFlexAction(action: FlexAction) {
    const type = String(action.type ?? "").toLowerCase();
    if (type === "message") {
      const text = typeof action.text === "string" ? action.text.trim() : "";
      if (text) void sendMessage(text);
      return;
    }
    if (type !== "uri") return;
    const desktopUri = action.altUri && typeof action.altUri === "object" && !Array.isArray(action.altUri)
      ? (action.altUri as Record<string, unknown>).desktop
      : undefined;
    const primaryUri = typeof action.uri === "string" ? action.uri : "";
    const raw = typeof desktopUri === "string" && /^https?:/i.test(desktopUri)
      ? desktopUri
      : primaryUri || (typeof desktopUri === "string" ? desktopUri : "");
    try {
      const url = new URL(raw);
      if (!["https:", "http:", "line:", "mailto:", "tel:"].includes(url.protocol)) throw new Error("unsupported link protocol");
      if (lineyEngine.isNative) {
        void invoke("open_external_url", { url: url.toString() })
          .catch((error) => setAuthError(translateText(settingsRef.current.language, "เปิดลิงก์ไม่ได้: {{reason}}", { reason: error instanceof Error ? error.message : String(error) })));
      } else {
        window.open(url.toString(), "_blank", "noopener,noreferrer");
      }
    } catch {
      setAuthError(translateText(settingsRef.current.language, "ลิงก์ใน Flex Message ไม่ปลอดภัยหรือไม่ถูกต้อง"));
    }
  }

  function openOfficialLineMessage(message: Message) {
    if (!activeChat.id || activeChat.id === "__liney__" || !message.id) return;
    const url = message.officialClientUrl || officialLineMessageUrl(activeChat.id, message.id);
    if (lineyEngine.isNative) {
      void invoke("open_external_url", { url }).catch((error) => {
        setAuthError(translateText(settingsRef.current.language, "เปิดข้อความใน LINE ทางการไม่ได้: {{reason}}", { reason: error instanceof Error ? error.message : String(error) }));
      });
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function retryMessage(localId: string, chatId: string) {
    setMessageMap((current) => ({
      ...current,
      [chatId]: (current[chatId] ?? []).map((item) => item.id === localId ? { ...item, status: "sending", sendError: undefined } : item),
    }));
    try {
      await lineyEngine.request("message.retry", { localId }, 60_000);
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) => item.id === localId ? { ...item, status: "sent" } : item),
      }));
    } catch (error) {
      const uncertain = error instanceof EngineRequestError && error.code === "TIMEOUT";
      const sendError = formatSendError(error instanceof Error ? error.message : String(error));
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) => item.id === localId
          ? { ...item, status: uncertain ? "unknown" : "error", sendError }
          : item),
      }));
      if (error instanceof EngineRequestError && error.code === "E2EE_KEYCHAIN_STALE") beginKeyImport();
      setAuthError(sendError);
    }
  }

  async function reactMessage(message: Message, type: number) {
    if (!authenticated || activeChat.id === "__liney__") return;
    const chatId = activeChat.id;
    const kind = activeChat.kind === "openchat" ? "openchat" : "talk";
    const previous = message.reactions;
    const selected = previous?.find((item) => item.mine)?.type;
    const effectiveType = selected === type && type !== 1 ? 1 : type;
    setMessageMap((current) => ({
      ...current,
      [chatId]: (current[chatId] ?? []).map((item) => item.id === message.id
        ? { ...item, reactions: optimisticReactions(previous, effectiveType) }
        : item),
    }));
    try {
      await lineyEngine.request("message.react", {
        chatId,
        kind,
        messageId: message.id,
        reaction: effectiveType,
      }, 45_000);
    } catch (error) {
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) => item.id === message.id ? { ...item, reactions: previous } : item),
      }));
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  function beginReply(message: Message) {
    if (message.unsent) return;
    setReplyTarget({
      id: message.id,
      text: message.text || (message.contentType ? mediaLabel(message.contentType, message.filename ?? "") : "ข้อความ"),
      author: message.author,
      ...(message.senderName ? { senderName: message.senderName } : {}),
    });
  }

  async function deleteMessageForMe(message: Message) {
    if (!authenticated || activeChat.id === "__liney__") return;
    if (!window.confirm(translateText(settingsRef.current.language, "ลบข้อความนี้เฉพาะคุณหรือไม่\nข้อความจะยังอยู่ใน LINE ของคนอื่น"))) return;
    const chatId = activeChat.id;
    const kind = activeChat.kind === "openchat" ? "openchat" : "talk";
    try {
      await lineyEngine.request("message.delete_for_me", {
        chatId,
        kind,
        messageId: message.id,
      }, 30_000);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function unsendMessage(message: Message) {
    if (!authenticated || activeChat.id === "__liney__" || message.author !== "me" || message.unsent) return;
    if (!window.confirm(translateText(settingsRef.current.language, "ยกเลิกข้อความนี้สำหรับทุกคนหรือไม่"))) return;
    const chatId = activeChat.id;
    const kind = activeChat.kind === "openchat" ? "openchat" : "talk";
    try {
      await lineyEngine.request("message.unsend", {
        chatId,
        kind,
        messageId: message.id,
      }, 30_000);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function sendImage(file: File | null, selectedPath?: string) {
    if (!authenticated || activeChat.id === "__liney__") {
      setAuthOpen(true);
      return;
    }
    if (activeChat.kind === "openchat" && replyTarget) {
      // LINEJS documents that OpenChat media is created by OBS reqseq mode,
      // which has no relatedMessageId slot. Do not silently drop the reply.
      setAuthError(translateText(settingsRef.current.language, "OpenChat ยังตอบกลับด้วยรูป/วิดีโอ/ไฟล์ไม่ได้ผ่าน LINE protocol ตอนนี้ — ยกเลิกการตอบกลับก่อนส่งสื่อ"));
      return;
    }
    const filePath = selectedPath || (file as (File & { path?: string }) | null)?.path;
    const filename = file?.name || selectedPath?.split(/[\\/]/).at(-1) || defaultMediaFilename(file?.type);
    const mime = file?.type || mimeFromFilename(filename);
    if (file && file.size > 25 * 1024 * 1024) {
      setAuthError(translateText(settingsRef.current.language, "ไฟล์ใหญ่เกิน 25 MB"));
      return;
    }
    if (!file && !filePath) {
      setAuthError(translateText(settingsRef.current.language, "ไม่พบไฟล์รูปภาพ"));
      return;
    }
    const id = crypto.randomUUID();
    const contentType = mediaContentTypeForMime(mime);
    const durationPromise = contentType === 2 && file ? probeMediaDuration(file) : Promise.resolve(0);
    const previewUrl = file && contentType === 1 ? URL.createObjectURL(file) : "";
    let base64 = "";
    try {
      base64 = filePath ? "" : (await fileToDataUrl(file!)).split(",", 2)[1] ?? "";
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
      return;
    }
    const now = Date.now();
    const chatId = activeChat.id;
    const chatKind = activeChat.kind;
    const reply = chatKind === "openchat" ? null : replyTarget;
    const message: Message = {
      id,
      author: "me",
      ...(previewUrl ? { image: previewUrl } : {}),
      ...(!previewUrl && contentType !== 2 ? { text: contentType === 1 ? "กำลังโหลดรูป…" : mediaLabel(contentType, filename) } : {}),
      filename,
      time: formatTime(now),
      createdTime: now,
      contentType,
      ...(reply ? { replyTo: reply, replyToId: reply.id } : {}),
      status: "sending",
    };
    setSentNonce((nonce) => nonce + 1);
    setMessageMap((current) => ({ ...current, [chatId]: [...(current[chatId] ?? []), message] }));
    setLiveChats((current) => current?.map((chat) => chat.id === chatId
      ? { ...chat, subtitle: mediaLabel(contentType, filename), time: formatListTime(now), lastMessageTime: now, unread: undefined, historyState: "available" }
      : chat) ?? current);
    setReplyTarget(null);
    if (contentType === 2) {
      void durationPromise.then((durationMs) => {
        if (!durationMs) return;
        setMessageMap((current) => ({
          ...current,
          [chatId]: (current[chatId] ?? []).map((item) => item.id === id ? { ...item, durationMs } : item),
        }));
      });
    }
    try {
      const durationMs = contentType === 2 ? await durationPromise : 0;
      await lineyEngine.request("media.send", {
        chatId,
        kind: chatKind === "openchat" ? "openchat" : "talk",
        jobId: id,
        localId: id,
        createdAt: now,
        filename,
        mime,
        contentType,
        ...(durationMs > 0 ? { durationMs } : {}),
        ...(reply ? { relatedMessageId: reply.id } : {}),
        ...(filePath ? { filePath } : { base64 }),
      }, 90_000);
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) => item.id === id ? { ...item, status: "sent" } : item),
      }));
      window.setTimeout(() => void loadLiveChats(), 700);
    } catch (error) {
      const uncertain = error instanceof EngineRequestError && error.code === "TIMEOUT";
      const sendError = formatSendError(error instanceof Error ? error.message : String(error));
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) => item.id === id
          ? { ...item, status: uncertain ? "unknown" : "error", sendError }
          : item),
      }));
      if (error instanceof EngineRequestError && error.code === "E2EE_KEYCHAIN_STALE") beginKeyImport();
      setAuthError(sendError);
    }
  }

  async function pasteNativeClipboardImage(showError = true) {
    try {
      const result = await invoke<NativeClipboardImageResult>("read_clipboard_image");
      if (!result?.base64) {
        if (showError) setAuthError(translateText(settingsRef.current.language, "ไม่พบรูปภาพใน clipboard"));
        return;
      }
      const binary = atob(result.base64);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      const mime = result.mime || "image/png";
      const filename = result.filename || defaultMediaFilename(mime);
      await sendImage(new File([bytes], filename, { type: mime }));
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function pickImage() {
    if (!lineyEngine.isNative) return;
    try {
      const selected = await openFileDialog({
        multiple: false,
        directory: false,
      });
      if (typeof selected === "string") await sendImage(null, selected);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function cancelMedia(localId: string) {
    try {
      const result = await lineyEngine.request<{ cancelled?: boolean }>("media.cancel", { jobId: localId }, 10_000);
      if (!result?.cancelled) return;
      setMessageMap((current) => {
        const chatId = Object.keys(current).find((key) => current[key]?.some((item) => item.id === localId));
        if (!chatId) return current;
        return {
          ...current,
          [chatId]: current[chatId].map((item) => item.id === localId ? { ...item, status: "error" } : item),
        };
      });
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function logout() {
    try {
      await lineyEngine.request("auth.logout", {}, 15_000);
    } finally {
      liveChatsLoadGenerationRef.current += 1;
      liveFriendsLoadGenerationRef.current += 1;
      liveChatsRef.current = null;
      liveFriendsRef.current = null;
      authenticatedRef.current = false;
      liveChatEventGenerationRef.current.clear();
      setAuthenticated(false);
      setLiveChats([]);
      setProfile(null);
      setMessageMap({});
      setMediaProgress({});
      setReplyTarget(null);
      setActiveChatId("");
      setMobileConversationOpen(false);
      setAuthOpen(false);
    }
  }

  /**
   * Resolve the speaker before the audio pipeline is created. An unsaved
   * preference prefers a USB/headset output over a PipeWire system default
   * that is commonly an HDMI monitor.
   */
  async function prepareCallOutputForNewCall() {
    if (!lineyEngine.isNative) return;
    let outputs = callOutputs;
    let inputs = callInputs;
    if (!outputs.length) {
      const devices = await lineyEngine.request<{
        inputs?: AudioDeviceResult[];
        outputs?: AudioDeviceResult[];
      }>("call.devices", {}, 8_000).catch(() => null);
      outputs = (devices?.outputs ?? []).filter((device) => device.kind === "output");
      inputs = (devices?.inputs ?? []).filter((device) => device.kind === "input");
      setCallOutputs(outputs);
      setCallInputs(inputs);
    }
    const saved = settingsRef.current;
    const savedOutput = saved.callOutputAuto ? undefined : saved.callOutputDevice;
    const target = chooseCallOutput([...outputs, ...inputs], savedOutput);
    setCallOutputTarget(target);
    if (savedOutput && outputs.length && !outputs.some((device) => device.id === savedOutput || device.name === savedOutput)) {
      setCallError(translateText(settingsRef.current.language, "อุปกรณ์ที่บันทึกไว้ไม่พร้อมใช้งาน · จะใช้ค่าเริ่มต้นของระบบ"));
    }
    await lineyEngine.request("call.setOutput", { target }, 8_000).catch((error) => {
      setCallError(ipcErrorMessage(error));
    });
    // Microphone and camera selections follow the same idea: resolve them
    // before the pipeline exists, so the first frame uses the right device.
    const savedInput = saved.callInputAuto ? undefined : saved.callInputDevice;
    const inputTarget = chooseCallInput(inputs, savedInput);
    if (savedInput && inputs.length && !inputs.some((device) => device.id === savedInput || device.name === savedInput)) {
      setCallError(translateText(settingsRef.current.language, "อุปกรณ์ที่บันทึกไว้ไม่พร้อมใช้งาน · จะใช้ค่าเริ่มต้นของระบบ"));
    }
    await lineyEngine.request("call.setInput", { target: inputTarget }, 8_000).catch((error) => {
      setCallError(ipcErrorMessage(error));
    });
    if (!saved.callCameraAuto && saved.callCameraDevice) {
      await lineyEngine.request("call.setCamera", { device: saved.callCameraDevice }, 8_000).catch(() => undefined);
    }
  }

  async function startCall(kind: "AUDIO" | "VIDEO" = "AUDIO", peerId: string = activeChat.id) {
    if (!authenticated || peerId === "__liney__") {
      setAuthOpen(true);
      return;
    }
    const peerChat = [...(liveChatsRef.current ?? []), ...(liveFriendsRef.current ?? [])]
      .find((chat) => chat.id === peerId);
    const peerIsDirect = peerChat ? peerChat.kind === "dm" : /^u[a-f0-9]{32}$/i.test(peerId);
    if (!callAvailable || !peerIsDirect) {
      setCallPeer(peerId);
      setCallState("failed");
      setCallError(callReason || translateText(settingsRef.current.language, "สายเสียง 1:1 ยังไม่พร้อมบนระบบนี้"));
      setCallOpen(true);
      return;
    }
    if (peerChat) setCallIdentity({ peer: peerId, name: peerChat.name, avatarUrl: peerChat.avatarUrl });
    setCallPeer(peerId);
    setCallMode(kind);
    setCallDirection("outgoing");
    setCallState("acquiring");
    setCallError("");
    setCallMuted(false);
    setCallVideoCapable(false);
    setCallVideoEnabled(false);
    setCallScreenSharing(false);
    setCallRemoteVideoFrame("");
        clearLiveVideo();
    setCallOpen(true);
    try {
      await prepareCallOutputForNewCall();
      const result = await lineyEngine.request<{ callId?: string; state?: CallState; videoCapable?: boolean; videoChannel?: boolean }>(
        "call.start",
        { peer: peerId, kind },
        80_000,
      );
      setCallId(String(result?.callId ?? ""));
      setCallVideoCapable(Boolean(result?.videoCapable));
      if (result?.videoChannel && settingsRef.current.videoCalls) openVideoChannel();
      setCallState(result?.state ?? "in-call");
      if (kind === "VIDEO" && !result?.videoCapable && !callVideoLiveRef.current) {
        setCallError(translateText(settingsRef.current.language, "LINE ยังไม่ได้เปิดช่องวิดีโอสำหรับสายนี้ · ใช้เสียงได้ แต่เปิดกล้องหรือแชร์จอไม่ได้"));
      }
    } catch (error) {
      setCallState("failed");
      setCallError(error instanceof Error ? error.message : String(error));
    }
  }

  async function acceptCall(mode: "AUDIO" | "VIDEO" = "AUDIO") {
    setCallMode(mode);
    setCallError("");
    setCallState("connecting");
    setCallRemoteVideoFrame("");
        clearLiveVideo();
    try {
      await prepareCallOutputForNewCall();
      const result = await lineyEngine.request<{ callId?: string; state?: CallState; videoCapable?: boolean; videoChannel?: boolean }>(
        "call.accept",
        { mode },
        60_000,
      );
      if (result?.callId) setCallId(result.callId);
      setCallVideoCapable(Boolean(result?.videoCapable));
      if (result?.videoChannel && settingsRef.current.videoCalls) openVideoChannel();
      setCallVideoEnabled(false);
      setCallScreenSharing(false);
      setCallState(result?.state ?? "in-call");
      if (mode === "VIDEO" && !result?.videoCapable && !callVideoLiveRef.current) {
        setCallError(translateText(settingsRef.current.language, "LINE ยังไม่ได้เปิดช่องวิดีโอสำหรับสายนี้ · ใช้เสียงได้ แต่เปิดกล้องหรือแชร์จอไม่ได้"));
      }
    } catch (error) {
      setCallState("failed");
      setCallError(error instanceof Error ? error.message : String(error));
    }
  }

  function mediaToggleError(error: unknown): string {
    const message = ipcErrorMessage(error);
    if (/video was not negotiated/i.test(message)) {
      return translateText(settingsRef.current.language, "LINE ยังไม่ได้เปิดช่องวิดีโอสำหรับสายนี้ · ใช้เสียงได้ แต่เปิดกล้องหรือแชร์จอไม่ได้");
    }
    return message;
  }

  async function toggleCallVideo() {
    const enabled = !callVideoEnabled;
    try {
      // Once the phone's picture arrives as VP8, our camera goes the same way.
      if (callVideoLiveRef.current) {
        if (enabled) {
          await startCamera(settingsRef.current.callCameraAuto ? "" : settingsRef.current.callCameraDevice, sendVideoFrame);
        } else stopSendingVideo();
        setCallVideoEnabled(enabled);
      } else {
        const result = await lineyEngine.request<{ enabled?: boolean }>("call.setVideo", { enabled }, 30_000);
        setCallVideoEnabled(result?.enabled ?? enabled);
      }
      if (enabled) setCallScreenSharing(false);
      setCallError("");
    } catch (error) {
      if (callVideoLiveRef.current) stopSendingVideo();
      setCallVideoEnabled(false);
      setCallError(mediaToggleError(error));
    }
  }

  async function toggleCallScreenShare() {
    const enabled = !callScreenSharing;
    try {
      if (callVideoLiveRef.current) {
        if (enabled) {
          setCallVideoEnabled(false);
          await startScreen(sendVideoFrame, () => { stopSendingVideo(); setCallScreenSharing(false); });
        } else stopSendingVideo();
        setCallScreenSharing(enabled);
      } else {
        const result = await lineyEngine.request<{ enabled?: boolean }>("call.setScreenShare", { enabled, target: callScreenTarget }, 30_000);
        setCallScreenSharing(result?.enabled ?? enabled);
      }
      if (enabled) setCallVideoEnabled(false);
      setCallError("");
    } catch (error) {
      if (callVideoLiveRef.current) stopSendingVideo();
      setCallScreenSharing(false);
      setCallError(mediaToggleError(error));
    }
  }

  async function rejectCall() {
    try { await lineyEngine.request("call.reject", {}, 15_000); }
    catch (error) { setCallError(error instanceof Error ? error.message : String(error)); }
    setCallOpen(false);
    setCallState("ended");
    setCallDirection(null);
  }

  async function changeCallOutput(target: string) {
    const previous = callOutputTarget;
    const previousSettings = settingsRef.current;
    setCallOutputTarget(target);
    setSettings((current) => ({
      ...current,
      callOutputDevice: target,
      callOutputAuto: false,
    }));
    try {
      const result = await lineyEngine.request<{ target?: string }>("call.setOutput", { target }, 8_000);
      setCallOutputTarget(String(result?.target ?? ""));
      setCallError("");
    } catch (error) {
      setCallOutputTarget(previous);
      setSettings((current) => ({
        ...current,
        callOutputDevice: previousSettings.callOutputDevice,
        callOutputAuto: previousSettings.callOutputAuto,
      }));
      setCallError(error instanceof Error ? error.message : String(error));
    }
  }

  async function endCall() {
    await lineyEngine.request("call.end", {}, 20_000).catch(() => undefined);
    setCallOpen(false);
    setCallState("ended");
    setCallDirection(null);
  }

  async function toggleCallMute() {
    if (!callMicrophoneAvailable) {
      setCallError(translateText(settingsRef.current.language, "ไม่พบไมโครโฟน · ยังอยู่ในสายและฟังอีกฝั่งได้"));
      return;
    }
    const muted = !callMuted;
    setCallMuted(muted);
    await lineyEngine.request("call.setMuted", { muted }, 10_000).catch((error) => {
      setCallMuted(!muted);
      setCallError(error instanceof Error ? error.message : String(error));
    });
  }

  function updateAppSettings(key: keyof AppSettings, value: boolean) {
    if (key === "openchat") settingsRef.current = { ...settingsRef.current, openchat: value };
    updateSetting(key, value);
    const selectedChat = [...(liveChatsRef.current ?? []), ...(liveFriendsRef.current ?? [])]
      .find((chat) => chat.id === activeChatRef.current);
    if (key === "openchat" && !value && selectedChat?.kind === "openchat") {
      const fallback = liveChatsRef.current?.find((chat) => chat.kind !== "openchat") ?? liveFriendsRef.current?.[0];
      setActiveChatId(fallback?.id ?? "");
    }
    if (key === "openchat" && value) void loadLiveChats();
  }

  async function clearLocalHistory() {
    if (typeof window !== "undefined" && !window.confirm(translateText(settingsRef.current.language, "ล้างประวัติข้อความและ media cache ในเครื่องนี้หรือไม่?"))) return;
    try {
      await lineyEngine.request("history.clear", {}, 20_000);
      setMessageMap({});
      setMediaProgress({});
      setAuthError("");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function clearStickerCache() {
    if (typeof window !== "undefined" && !window.confirm(translateText(settingsRef.current.language, "ล้างแคชรายการสติกเกอร์หรือไม่? ครั้งถัดไปจะดึงรายการที่คุณเป็นเจ้าของจาก LINE ใหม่"))) return;
    try {
      await lineyEngine.request("sticker.cache.clear", {}, 10_000);
      setAuthError("");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function setChatHidden(target: Chat, hidden: boolean) {
    const hiddenAt = Date.now();
    setHiddenChats((current) => {
      const next = { ...current };
      if (hidden) next[target.id] = Math.max(hiddenAt, Number(target.lastMessageTime ?? 0));
      else delete next[target.id];
      return next;
    });
    if (hidden) setActiveChatId((current) => current === target.id ? "" : current);
    try {
      await lineyEngine.request("chat.set_hidden", { chatId: target.id, value: hidden }, 10_000);
      if (hidden) {
        // Persist the same timestamp the UI used for the comparison.
        setHiddenChats((current) => ({ ...current, [target.id]: Math.max(hiddenAt, Number(target.lastMessageTime ?? 0)) }));
      }
    } catch (error) {
      setAuthError(formatSendError(error));
    }
  }

  async function setChatMuted(target: Chat, muted: boolean) {
    setMutedChatIds((current) => muted
      ? (current.includes(target.id) ? current : [...current, target.id])
      : current.filter((id) => id !== target.id));
    try {
      await lineyEngine.request("chat.set_muted", { chatId: target.id, value: muted }, 15_000);
    } catch (error) {
      setMutedChatIds((current) => muted ? current.filter((id) => id !== target.id) : [...current, target.id]);
      setAuthError(formatSendError(error));
    }
  }

  function dropFriendLocally(friendId: string) {
    setLiveFriends((current) => {
      const next = (current ?? []).filter((friend) => friend.id !== friendId);
      liveFriendsRef.current = next;
      return next;
    });
  }

  async function hideFriend(target: Chat) {
    if (!authenticated || target.kind !== "dm") return;
    try {
      await lineyEngine.request("friend.hide", { mid: target.id, hidden: true }, 30_000);
      dropFriendLocally(target.id);
      setAuthError("");
    } catch (error) {
      window.alert(`${translateText(settingsRef.current.language, "ซ่อนเพื่อนไม่สำเร็จ")}\n\n${formatSendError(error)}`);
    }
  }

  async function removeFriend(target: Chat) {
    if (!authenticated || target.kind !== "dm") return;
    const prompt = translateText(
      settingsRef.current.language,
      "ลบ “{{name}}” ออกจากรายชื่อเพื่อนบน LINE ใช่หรือไม่?\nการกระทำนี้จะส่งไปยังเซิร์ฟเวอร์ LINE ทันที",
      { name: target.name },
    );
    if (!window.confirm(prompt)) return;
    try {
      await lineyEngine.request("friend.remove", { mid: target.id }, 30_000);
      dropFriendLocally(target.id);
      setAuthError("");
    } catch (error) {
      window.alert(`${translateText(settingsRef.current.language, "ลบเพื่อนไม่สำเร็จ")}\n\n${ipcErrorMessage(error)}`);
    }
  }

  async function blockFriend(target: Chat, blocked: boolean) {
    if (!authenticated || target.kind !== "dm") return;
    try {
      await lineyEngine.request(blocked ? "friend.block" : "friend.unblock", { mid: target.id }, 30_000);
      setBlockedIds((current) => {
        const next = new Set(current);
        if (blocked) next.add(target.id);
        else next.delete(target.id);
        return next;
      });
      setAuthError("");
    } catch (error) {
      window.alert(`${translateText(settingsRef.current.language, blocked ? "บล็อกไม่สำเร็จ" : "เลิกบล็อกไม่สำเร็จ")}\n\n${ipcErrorMessage(error)}`);
    }
  }

  async function leaveGroupChat(target: Chat) {
    if (!authenticated || (target.kind !== "group" && target.kind !== "openchat")) return;
    const openchat = target.kind === "openchat";
    const prompt = translateText(
      settingsRef.current.language,
      openchat
        ? "ออกจากห้อง OpenChat “{{name}}” ใช่หรือไม่?\nการกระทำนี้จะส่งไปยังเซิร์ฟเวอร์ LINE ทันที"
        : "ออกจากกลุ่ม “{{name}}” บน LINE ใช่หรือไม่?\nการกระทำนี้จะส่งไปยังเซิร์ฟเวอร์ LINE ทันที",
      { name: target.name },
    );
    if (!window.confirm(prompt)) return;
    try {
      await lineyEngine.request("group.leave", { chatId: target.id, kind: openchat ? "openchat" : "talk" }, 30_000);
      setLiveChats((current) => (current ?? []).filter((chat) => chat.id !== target.id));
      setActiveChatId((current) => current === target.id ? "" : current);
      setManagedChat(null);
      setAuthError("");
    } catch (error) {
      const message = formatSendError(error);
      setAuthError(message);
      // Leaving is destructive and irreversible; a silent failure looks like
      // the menu item did nothing at all.
      window.alert(`${translateText(
        settingsRef.current.language,
        openchat ? "ออกจากห้อง OpenChat ไม่สำเร็จ" : "ออกจากกลุ่มไม่สำเร็จ",
      )}\n\n${message}`);
    }
  }

  async function startFullSync() {
    if (!authenticated) return;
    setAuthError("");
    try {
      await lineyEngine.request("sync.start", {}, 15 * 60_000);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
  }

  async function cancelFullSync() {
    let cancelled = false;
    try {
      const result = await lineyEngine.request<{ cancelled?: boolean }>("sync.cancel", {}, 10_000);
      cancelled = Boolean(result?.cancelled);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    }
    if (!cancelled) return;
    setSyncStatus("");
    setSyncProgress((current) => ({ ...current, visible: false }));
    void loadLiveChats();
    void loadLiveFriends();
  }

  async function openImageViewer(message: Message) {
    const dataUrl = message.image;
    if (!dataUrl || dataUrl === "food") return;
    const loadedImages = (getTimelineRooms()[activeChat.id] ?? [])
      .filter((item) => Boolean(item.image && item.image !== "food"))
      .map((item) => ({ id: item.id, src: item.image!, time: item.time }));
    const currentIndex = Math.max(0, loadedImages.findIndex((item) => item.id === message.id));
    const windowStart = Math.max(0, Math.min(currentIndex - 12, Math.max(0, loadedImages.length - 30)));
    const chatId = activeChat.id;
    const kind = activeChat.kind === "openchat" ? "openchat" : "talk";
    const items = (loadedImages.length
      ? loadedImages.slice(windowStart, windowStart + 30)
      : [{ id: message.id, src: dataUrl }]).map((item) => ({ ...item, full: false }));
    const payload: ImageGalleryPayload = {
      title: translateDisplayText(settingsRef.current.language, activeChat.name || "รูปภาพ"),
      index: Math.max(0, items.findIndex((item) => item.id === message.id)),
      loop: settingsRef.current.loopImageGallery,
      token: crypto.randomUUID(),
      chatId,
      kind,
      items,
    };

    if (!lineyEngine.isNative || !settingsRef.current.openImagesInWindow) {
      setImageViewerSrc(dataUrl);
    } else {
      imageGalleryPayloadRef.current = payload;
      try {
        const existing = await WebviewWindow.getByLabel("image-viewer");
        if (existing) {
          await emitTo("image-viewer", "liney://image-gallery", payload);
          await existing.show();
          await existing.setFocus();
        } else {
          const viewer = new WebviewWindow("image-viewer", {
            url: "/?liney-view=image-viewer",
            title: `Liney · ${payload.title}`,
            width: 1120,
            height: 780,
            minWidth: 680,
            minHeight: 480,
            center: true,
            resizable: true,
          });
          viewer.once("liney:window-created", () => { void viewer.setFocus(); });
          viewer.once("liney:window-error", () => setImageViewerSrc(dataUrl));
        }
      } catch {
        setImageViewerSrc(dataUrl);
      }
    }

    // Inline bubbles carry the small preview object. Replace it with the full
    // OBS image once the viewer is open so zooming and saving stay sharp.
    void lineyEngine.request<MediaPreviewResult>(
      "media.preview",
      { messageId: message.id, chatId, kind, full: true },
      90_000,
    ).then((full) => {
      const src = full?.dataUrl;
      if (!src || src === dataUrl) return;
      setMessageMap((current) => ({
        ...current,
        [chatId]: (current[chatId] ?? []).map((item) =>
          item.id === message.id ? { ...item, image: src, text: undefined } : item
        ),
      }));
      setImageViewerSrc((current) => (current === dataUrl ? src : current));
      const gallery = imageGalleryPayloadRef.current;
      if (!gallery) return;
      const updatedItems = gallery.items.map((item) => item.id === message.id ? { ...item, src, full: true } : item);
      const updated: ImageGalleryPayload = { ...gallery, items: updatedItems };
      imageGalleryPayloadRef.current = updated;
      void emitTo("image-viewer", "liney://image-gallery", updated).catch(() => undefined);
    }).catch(() => undefined);
  }

  useEffect(() => {
    if (!lineyEngine.isNative) return;
    let unlisten: (() => void) | undefined;
    void listen("liney://image-viewer-ready", () => {
      const payload = imageGalleryPayloadRef.current;
      if (payload) void emitTo("image-viewer", "liney://image-gallery", payload);
    }).then((fn) => { unlisten = fn; });
    return () => unlisten?.();
  }, []);

  const renderAuthDialog = (required: boolean) => (
    <AuthModal
      language={settings.language}
      engineState={engineState}
      authenticated={authenticated}
      authMode={authMode}
      qrUrl={qrUrl}
      pin={pin}
      email={authEmail}
      password={authPassword}
      authBusy={authBusy}
      error={authError}
      recovery={authRecovery}
      profileName={profile?.displayName ?? ""}
      clientIdentity={clientIdentity}
      storageMode={storageMode}
      required={required}
      keyImportMode={keyImportMode}
      keyImportResult={keyImportResult}
      onBeginKeyImport={beginKeyImport}
      onImportKeys={startKeychainImport}
      onModeChange={(mode) => {
        if (authBusy) return;
        setAuthMode(mode);
        setQrUrl("");
        setPin("");
        setAuthError("");
        setAuthPassword("");
      }}
      onEmailChange={setAuthEmail}
      onPasswordChange={setAuthPassword}
      onStart={startQrLogin}
      onPasswordLogin={startPasswordLogin}
      onRetryRestore={retryAuthRestore}
      startup={settings.startup}
      onStartupChange={(value) => updateSetting("startup", value)}
      onLogout={logout}
      onClose={() => {
        keyImportDialogOpenRef.current = false;
        setAuthOpen(false);
        setKeyImportMode(false);
        setKeyImportResult(null);
      }}
    />
  );

  if (usesEngineRuntime && !authenticated) {
    return (
      <LanguageProvider language={settings.language}>
        <div className="auth-gate-shell">{renderAuthDialog(true)}</div>
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider language={settings.language}>
      <div className={`app-shell ${mobileConversationOpen ? "mobile-conversation-open" : ""}`}>
      <NavRail section={section} onSection={(next) => { setSection(next); setListFilter("all"); setMobileConversationOpen(false); setReplyTarget(null); }} onNotifications={() => { setSection("messages"); setListFilter("unread"); setMobileConversationOpen(false); setReplyTarget(null); }} onSettings={() => { setSettingsInitialTab("ทั่วไป"); setSettingsOpen(true); }} onProfile={() => setAuthOpen(true)} authenticated={authenticated} openchatEnabled={settings.openchat} unreadCount={totalUnread} />
      <ChatList
        section={section}
        chats={visibleChats}
        activeId={activeChat.id}
        query={query}
        onQuery={setQuery}
        onSelect={selectChat}
        filter={listFilter}
        onFilter={setListFilter}
        onTogglePin={toggleLocalPin}
        onLeaveGroup={(chat) => void leaveGroupChat(chat)}
        mutedIds={mutedChatIdSet}
        blockedIds={blockedIds}
        hiddenCount={hiddenChatCount}
        onSetHidden={(chat, hidden) => void setChatHidden(chat, hidden)}
        onSetMuted={(chat, muted) => void setChatMuted(chat, muted)}
        onHideFriend={(chat) => void hideFriend(chat)}
        onRemoveFriend={(chat) => void removeFriend(chat)}
        onBlockFriend={(chat, blocked) => void blockFriend(chat, blocked)}
        mergeCandidates={allChats.filter((chat) => chat.kind === "dm")}
        onMerge={mergeDuplicateChats}
        onCreate={() => setNewChatOpen(true)}
        unreadChatCount={unreadChatCount}
        canMarkAllRead={authenticated}
        markAllReadBusy={markAllReadBusy}
        markAllReadProgress={markAllReadProgress}
        onMarkAllRead={markAllUnreadChats}
      />
      <TimelineConversation
        chat={activeChat}
        transportState={transportState}
        transportVisible={authenticated && usesEngineRuntime}
        emptyFallback={activeTimelineEmptyFallback}
        onRetryHistory={() => {
          forcedHistoryRefreshRef.current.add(activeChat.id);
          setMessageRefreshNonce((value) => value + 1);
        }}
        onMergeHistory={(sourceMid, targetMid) => mergeDuplicateChats(sourceMid, targetMid)}
        composer={composer}
        onComposer={setComposer}
        sendKey={settings.sendKey}
        onSend={sendMessage}
        onSendSticker={sendSticker}
        onSendEmoji={sendLineEmoji}
        onInsertText={insertComposerText}
        onFlexAction={handleFlexAction}
        onViewImage={(message) => void openImageViewer(message)}
        onImage={sendImage}
        onDropError={(message) => setAuthError(translateText(settingsRef.current.language, message))}
        onNativeImage={pasteNativeClipboardImage}
        onPickImage={pickImage}
        onRetry={(id) => void retryMessage(id, activeChat.id)}
        mediaProgress={mediaProgress}
        onCancelMedia={(id) => void cancelMedia(id)}
        onReact={(message, type) => void reactMessage(message, type)}
        onReply={beginReply}
        onDeleteForMe={(message) => void deleteMessageForMe(message)}
        onForward={(message) => setForwardTarget({ message, chat: activeChat })}
        onUnsend={(message) => void unsendMessage(message)}
        onOpenOfficialMessage={openOfficialLineMessage}
        replyTarget={replyTarget}
        onCancelReply={() => setReplyTarget(null)}
        onBack={() => { setMobileConversationOpen(false); setReplyTarget(null); }}
         canSend={authenticated && activeChat.id !== "__liney__"}
        callAvailable={callAvailable && activeChat.kind === "dm"}
          onCall={() => void startCall("AUDIO")}
          onVideoCall={() => void startCall("VIDEO")}
          videoCalls={settings.videoCalls}
        albumsAvailable={lineyEngine.isNative && authenticated && activeChat.kind !== "openchat"}
        onAlbums={() => { setAlbumTarget(null); setAlbumsOpen(true); }}
        onOpenAlbum={(album) => { setAlbumTarget(album); setAlbumsOpen(true); }}
        onLeaveGroup={() => void leaveGroupChat(activeChat)}
        onImportE2EEKeys={beginKeyImport}
        onAddFriend={addFriendByMid}
        onOpenProfile={(mid, fallbackName, fallbackAvatarUrl) => setProfileTarget({ mid, fallbackName, fallbackAvatarUrl })}
        onTagMember={(name, mid) => {
          const byName = taggedMentionMidsRef.current.get(activeChat.id) ?? new Map<string, string>();
          byName.set(name, mid);
          taggedMentionMidsRef.current.set(activeChat.id, byName);
        }}
        notesAvailable={lineyEngine.isNative && authenticated && /^[cs][a-f0-9]{30,}$/i.test(activeChat.id)}
        onNotes={() => setNotesRoom({ id: activeChat.id, title: activeChat.name })}
        manageAvailable={lineyEngine.isNative && authenticated && ((activeChat.kind === "group" && /^c[a-f0-9]{32}$/i.test(activeChat.id)) || (activeChat.kind === "dm" && /^u[a-f0-9]{32}$/i.test(activeChat.id)))}
        onManage={() => setManagedChat(activeChat)}
        windowActive={windowActive}
        markReadOnBottom={settings.markReadOnBottom}
        showUnreadDivider={settings.showUnreadDivider}
        autoScrollNewMessages={settings.autoScrollNewMessages}
        showReadCount={settings.showReadCount}
        developerFlexRaw={settings.developerFlexRaw}
        onReadLatest={(lastMessageId, lastMessageTime) => void markChatReadAtBottom(activeChat, lastMessageId, lastMessageTime)}
        onLoadOlder={(before) => loadOlderTimelineMessages(activeChat, before)}
        sentNonce={sentNonce}
        jumpToMessageId={notificationJump?.chatId === activeChat.id ? notificationJump.messageId : undefined}
        jumpNonce={notificationJump?.chatId === activeChat.id ? notificationJump.nonce : 0}
      />
      <EnginePill state={engineState} version={engineVersion} authenticated={authenticated} syncStatus={syncStatus} onClick={() => setAuthOpen(true)} />

      <AnimatePresence>
        {newChatOpen && (
          <NewChatModal
            friends={allFriends}
            onStartChat={startDirectChat}
            onAddFriend={addFriendByLineId}
            onFindByPhone={findFriendByPhone}
            onAddByPhone={addFriendByPhone}
            onAddByMid={addFriendByMid}
            onCreateGroup={createGroupChat}
            onCreateOpenChat={createOpenChatRoom}
            onClose={() => setNewChatOpen(false)}
          />
        )}
        {forwardTarget ? (
          <ForwardModal
            sourceChatId={forwardTarget.chat.id}
            sourceKind={forwardTarget.chat.kind}
            messageId={forwardTarget.message.id}
            chats={allChats}
            friends={allFriends}
            showOpenChat={settings.openchat}
            onClose={() => setForwardTarget(null)}
          />
        ) : null}
        {imageViewerSrc && <ImageViewerOverlay src={imageViewerSrc} onClose={() => setImageViewerSrc(null)} />}
        {albumsOpen && <LineAlbumsModal chats={activePool} initialAlbum={albumTarget ?? undefined} onClose={() => { setAlbumsOpen(false); setAlbumTarget(null); }} />}
        {profileTarget && (
          <UserProfileModal
            mid={profileTarget.mid}
            fallbackName={profileTarget.fallbackName}
            fallbackAvatarUrl={profileTarget.fallbackAvatarUrl}
            isFriend={profileIsFriend}
            canCall={profileCanCall}
            onMessage={profileCanMessage ? messageProfileTarget : undefined}
            videoCalls={settings.videoCalls}
            onVideoCall={() => { const peer = profileTarget.mid; setProfileTarget(null); void startCall("VIDEO", peer); }}
            onCall={() => { const peer = profileTarget.mid; setProfileTarget(null); void startCall("AUDIO", peer); }}
            onAddFriend={() => addFriendByMid(profileTarget.mid)}
            onClose={() => setProfileTarget(null)}
          />
        )}
        {notesRoom && <LineNotesModal homeId={notesRoom.id} title={notesRoom.title} onClose={() => setNotesRoom(null)} />}
        {managedChat && (managedChat.kind === "dm" || managedChat.kind === "group") && <LineChatManageModal room={{ id: managedChat.id, kind: managedChat.kind, name: managedChat.name }} friends={allFriends} onUpdated={() => loadLiveFriends()} onClose={() => setManagedChat(null)} />}
        {settingsOpen && <SettingsModal initialTab={settingsInitialTab} themeMode={themeMode} dark={dark} settings={settings} callAvailable={callAvailable} onLanguageChange={(value) => updateSetting("language", value)} onThemeMode={setThemeMode} onSetting={updateAppSettings} onSendKey={(value) => updateSetting("sendKey", value)} onDensity={(value) => updateSetting("density", value)} onRadius={(value) => updateSetting("radius", value)} onClearHistory={() => void clearLocalHistory()} onClearStickerCache={() => void clearStickerCache()} onFullSync={() => void startFullSync()} onDeviceChange={(key, value) => updateSetting(key, value)} onProfileChange={setProfile} onClose={() => setSettingsOpen(false)} />}
        {callOpen && <CallModal chat={callChat} peer={callPeer} state={callState} muted={callMuted} microphoneAvailable={callMicrophoneAvailable} speakerAvailable={callSpeakerAvailable} error={callError} incomingSupported={callIncomingAvailable} outputDevices={callOutputs} outputTarget={callOutputTarget} onAccept={() => void acceptCall("AUDIO")} onAcceptVideo={callIncomingVideo ? () => void acceptCall("VIDEO") : undefined} videoCalls={settings.videoCalls} videoEnabled={callVideoEnabled} cameraAvailable={callCameraAvailable} screenAvailable={callScreenShareAvailable} screenSharing={callScreenSharing} screenTargets={callScreenTargets} screenTarget={callScreenTarget} remoteVideoFrame={callRemoteVideoFrame} videoLive={callVideoLive} videoStalled={callVideoStalled} videoCapable={callVideoCapable} onToggleVideo={() => void toggleCallVideo()} onToggleScreen={() => void toggleCallScreenShare()} onScreenTarget={setCallScreenTarget} onReject={() => void rejectCall()} onMute={() => void toggleCallMute()} onOutput={(target) => void changeCallOutput(target)} onClose={() => void endCall()} />}
        {usesEngineRuntime && authenticated && syncProgress.visible && (
          <FullSyncPopup
            progress={syncProgress}
            onCancel={() => void cancelFullSync()}
            onRetry={() => {
              setSyncProgress({ visible: true, phase: "metadata", done: 0, total: 0, failed: 0 });
              void startFullSync();
            }}
            onClose={() => setSyncProgress((current) => ({ ...current, visible: false }))}
          />
        )}
        {authOpen && renderAuthDialog(false)}
      </AnimatePresence>
      </div>
    </LanguageProvider>
  );
}

function DetachedImageViewer() {
  const [gallery, setGallery] = useState<ImageGalleryPayload | null>(null);
  const viewerLanguage = useMemo(() => readSettings().language, []);
  const t = useCallback((source: string) => translateText(viewerLanguage, source), [viewerLanguage]);
  const [index, setIndex] = useState(0);
  const [imageState, setImageState] = useState<"loading" | "ready" | "error">("loading");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const stageRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const panRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const fullRequestsRef = useRef<Set<string>>(new Set());
  const galleryTokenRef = useRef("");

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void listen<ImageGalleryPayload>("liney://image-gallery", (event) => {
      const payload = event.payload;
      if (!payload?.items?.length) return;
      // A new open carries a fresh token; updates to the same gallery keep the
      // slide the person is already looking at.
      const token = payload.token ?? "";
      if (!token || token !== galleryTokenRef.current) {
        galleryTokenRef.current = token;
        fullRequestsRef.current.clear();
        setIndex(Math.min(Math.max(0, payload.index ?? 0), payload.items.length - 1));
        document.title = `Liney · ${payload.title || t("รูปภาพ")}`;
      }
      setGallery(payload);
    }).then((fn) => {
      unlisten = fn;
      void emitTo("main", "liney://image-viewer-ready");
    });
    return () => unlisten?.();
  }, [t]);

  // The strip carries the inline previews. Switching slides must still show the
  // full OBS image, so load it on demand for the current slide.
  useEffect(() => {
    const current = gallery?.items[index];
    if (!current || current.full || !gallery?.chatId) return;
    const key = `${gallery.chatId}:${current.id}`;
    if (fullRequestsRef.current.has(key)) return;
    fullRequestsRef.current.add(key);
    void lineyEngine.request<MediaPreviewResult>(
      "media.preview",
      { messageId: current.id, chatId: gallery.chatId, kind: gallery.kind ?? "talk", full: true },
      90_000,
    ).then((full) => {
      const src = full?.dataUrl;
      if (!src || src === current.src) {
        fullRequestsRef.current.delete(key);
        return;
      }
      setImageState("loading");
      setGallery((state) => {
        if (!state) return state;
        const items = state.items.map((item) =>
          item.id === current.id && !item.full ? { ...item, src, full: true } : item
        );
        return { ...state, items };
      });
    }).catch(() => {
      fullRequestsRef.current.delete(key);
    });
  }, [gallery, index]);

  const move = useCallback((delta: number) => {
    if (!gallery?.items.length) return;
    setImageState("loading");
    setIndex((current) => {
      const next = current + delta;
      if (gallery.loop) return (next + gallery.items.length) % gallery.items.length;
      return Math.min(Math.max(next, 0), gallery.items.length - 1);
    });
  }, [gallery]);

  const resetView = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (editing) return;
      if (event.key === "ArrowLeft") move(-1);
      else if (event.key === "ArrowRight") move(1);
      else if (event.key === "Escape") void getCurrentWindow().close();
      else if (event.key === "+" || event.key === "=") setZoom((value) => Math.min(4, Number((value + 0.2).toFixed(1))));
      else if (event.key === "-") setZoom((value) => Math.max(0.5, Number((value - 0.2).toFixed(1))));
      else if (event.key === "0") resetView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, move, resetView]);

  // A new image always starts at actual size.
  useEffect(() => {
    resetView();
    setImageState("loading");
  }, [index, resetView]);

  // A cached/data URL can finish loading before React attaches onLoad, which
  // left the viewer stuck on "loading" with Save and Edit disabled forever.
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) setImageState("ready");
  }, [index, gallery?.items]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.deltaY < 0 ? 0.2 : -0.2;
      setZoom((value) => Math.min(4, Math.max(0.5, Number((value + step).toFixed(1)))));
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, []);

  // Keep the zoomed image reachable inside the stage.
  useEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    setOffset((current) => {
      const maxX = (image.clientWidth * (zoom - 1)) / 2;
      const maxY = (image.clientHeight * (zoom - 1)) / 2;
      const x = Math.max(-maxX, Math.min(maxX, current.x));
      const y = Math.max(-maxY, Math.min(maxY, current.y));
      return x === current.x && y === current.y ? current : { x, y };
    });
  }, [zoom]);

  function onPointerDown(event: ReactPointerEvent<HTMLImageElement>) {
    if (zoom <= 1) return;
    panRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setPanning(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLImageElement>) {
    const pan = panRef.current;
    const image = imageRef.current;
    if (!pan || !image || pan.pointerId !== event.pointerId) return;
    const maxX = (image.clientWidth * (zoom - 1)) / 2;
    const maxY = (image.clientHeight * (zoom - 1)) / 2;
    setOffset({
      x: Math.max(-maxX, Math.min(maxX, pan.originX + (event.clientX - pan.startX))),
      y: Math.max(-maxY, Math.min(maxY, pan.originY + (event.clientY - pan.startY))),
    });
  }

  function stopPanning(event?: ReactPointerEvent<HTMLImageElement>) {
    if (!panRef.current) return;
    panRef.current = null;
    setPanning(false);
    if (event && event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  async function saveCurrent() {
    const current = gallery?.items[index];
    if (!current || saving) return;
    setSaving(true);
    try {
      // Save As in the main process: it owns the dialog, the real download
      // folder and the path we report back (#73). data: URL fetch is blocked
      // by connect-src in the renderer, so the main process reads the source.
      const extension = current.src.includes("png")
        ? "png"
        : current.src.includes("webp")
          ? "webp"
          : current.src.includes("gif") ? "gif" : "jpg";
      const result = await window.lineyDesktop?.invoke<{ saved?: boolean; canceled?: boolean; path?: string }>(
        "save_file",
        { url: current.src, suggestedName: `liney-${Date.now()}.${extension}` },
      );
      if (result?.saved && result.path) {
        setSaveNotice(translateText(viewerLanguage, "บันทึกแล้วที่ {{path}}", { path: result.path }));
        window.setTimeout(() => setSaveNotice(""), 4_000);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setSaveNotice(translateText(viewerLanguage, "บันทึกไม่สำเร็จ: {{error}}", { error: message }));
      window.setTimeout(() => setSaveNotice(""), 5_000);
    } finally {
      setSaving(false);
    }
  }

  if (!gallery?.items.length) {
    return <main className="detached-image-viewer loading"><LoaderCircle className="spin" size={24} /><span>{t("กำลังเปิดรูปภาพ…")}</span></main>;
  }
  const item = gallery.items[index];
  const hasPrevious = gallery.loop || index > 0;
  const hasNext = gallery.loop || index < gallery.items.length - 1;
  return (
    <main className="detached-image-viewer">
      <header className="detached-image-header">
        <div className="detached-image-title"><strong>{gallery.title}</strong><span>{index + 1} / {gallery.items.length}{item.time ? ` · ${item.time}` : ""}</span></div>
        <div className="detached-image-actions">
          <button type="button" title={t("ซูมออก")} onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.2).toFixed(1))))}><Minus size={17} /></button>
          <button type="button" className="detached-image-zoom" title={t("ขนาดจริง")} onClick={resetView}>{Math.round(zoom * 100)}%</button>
          <button type="button" title={t("ซูมเข้า")} onClick={() => setZoom((value) => Math.min(4, Number((value + 0.2).toFixed(1))))}><Plus size={17} /></button>
          <button type="button" title={t("บันทึกรูป")} disabled={saving || imageState !== "ready"} onClick={() => void saveCurrent()}><Download size={17} /></button>
          <button type="button" title={t("แก้ไขรูป")} disabled={imageState !== "ready"} onClick={() => setEditing(item.src)}><Pencil size={16} /></button>
          <button className="icon-button" type="button" title={t("ปิด")} onClick={() => void getCurrentWindow().close()}><X size={19} /></button>
        </div>
      </header>
      <section ref={stageRef} className={`detached-image-stage${panning ? " panning" : ""}`}>
        <button className="gallery-nav previous" type="button" aria-label={t("รูปก่อนหน้า")} disabled={!hasPrevious} onClick={() => move(-1)}><ArrowLeft size={24} /></button>
        <img
          ref={imageRef}
          key={item.id}
          className={`detached-image-main${zoom > 1 ? " zoomed" : ""}${panning ? " panning" : ""}`}
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
          src={item.src}
          alt={t("รูปภาพ")}
          draggable={false}
          onLoad={() => setImageState("ready")}
          onError={() => setImageState("error")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={stopPanning}
          onPointerCancel={stopPanning}
          onDoubleClick={() => { if (zoom > 1) resetView(); }}
        />
        {imageState === "loading" ? <span className="detached-image-status">{t("กำลังโหลดรูปภาพ…")}</span> : null}
        {imageState === "error" ? <span className="detached-image-status error">{t("โหลดรูปภาพหลักไม่สำเร็จ")}</span> : null}
        <button className="gallery-nav next" type="button" aria-label={t("รูปถัดไป")} disabled={!hasNext} onClick={() => move(1)}><ArrowLeft size={24} /></button>
      </section>
      <footer className="detached-image-strip">
        {gallery.items.map((thumb, thumbIndex) => (
          <button key={thumb.id} className={thumbIndex === index ? "active" : ""} type="button" onClick={() => { setImageState("loading"); setIndex(thumbIndex); }}><img src={thumb.src} alt="" loading="lazy" /></button>
        ))}
      </footer>
      {saveNotice ? <div className="detached-image-toast" role="status">{saveNotice}</div> : null}
      {editing ? <ImageViewerOverlay src={editing} onClose={() => setEditing(null)} /> : null}
    </main>
  );
}


function NavRail({ section, onSection, onNotifications, onSettings, onProfile, authenticated, openchatEnabled, unreadCount }: { section: Section; onSection: (s: Section) => void; onNotifications: () => void; onSettings: () => void; onProfile: () => void; authenticated: boolean; openchatEnabled: boolean; unreadCount: number }) {
  const { t } = useAppTranslation();
  return (
    <aside className="nav-rail" aria-label={t("เมนูหลัก Liney")}>
      <button className={`brand-orb ${authenticated ? "connected" : ""}`} aria-label={t("บัญชี Liney")} onClick={onProfile}>
        <img className="brand-logo-mark" src="/liney-logo.png" alt="" />
        {authenticated ? <span className="brand-connected-dot" /> : null}
      </button>
      <div className="nav-stack">
        {navItems.filter((item) => item.id !== "openchat" || openchatEnabled).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`rail-button ${section === item.id ? "active" : ""}`}
              onClick={() => onSection(item.id)}
              title={t(item.label)}
              aria-label={t(item.label)}
              aria-current={section === item.id ? "page" : undefined}
            >
              <Icon size={20} strokeWidth={1.9} />
              <span className="rail-tooltip">{t(item.label)}</span>
            </button>
          );
        })}
      </div>
      <div className="nav-bottom">
        <button className="rail-button" onClick={onNotifications} title={unreadCount ? t("ยังไม่อ่าน {{count}} ข้อความ", { count: unreadCount }) : t("ไม่มีข้อความที่ยังไม่อ่าน")}>
          <Bell size={19} />
          {unreadCount > 0 ? <span className="nav-unread-badge">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
          <span className="rail-tooltip">{t("ยังไม่อ่าน")}</span>
        </button>
        <button className="rail-button" onClick={onSettings} title={t("ตั้งค่า")}>
          <Settings size={19} />
          <span className="rail-tooltip">{t("ตั้งค่า")}</span>
        </button>
      </div>
    </aside>
  );
}

function ChatList({
  section,
  chats,
  activeId,
  query,
  onQuery,
  onSelect,
  filter,
  onFilter,
  onTogglePin,
  onLeaveGroup,
  mutedIds,
  blockedIds,
  hiddenCount,
  onSetHidden,
  onSetMuted,
  onHideFriend,
  onRemoveFriend,
  onBlockFriend,
  mergeCandidates,
  onMerge,
  onCreate,
  unreadChatCount,
  canMarkAllRead,
  markAllReadBusy,
  markAllReadProgress,
  onMarkAllRead,
}: {
  section: Section;
  chats: Chat[];
  activeId: string;
  query: string;
  onQuery: (value: string) => void;
  onSelect: (id: string) => void;
  filter: "all" | "unread" | "bots" | "pinned" | "favorites" | "hidden" | "groups";
  onFilter: (filter: "all" | "unread" | "bots" | "pinned" | "favorites" | "hidden" | "groups") => void;
  onTogglePin: (id: string) => void;
  onLeaveGroup: (chat: Chat) => void;
  mutedIds: Set<string>;
  blockedIds: Set<string>;
  hiddenCount: number;
  onSetHidden: (chat: Chat, hidden: boolean) => void;
  onSetMuted: (chat: Chat, muted: boolean) => void;
  onHideFriend: (chat: Chat) => void;
  onRemoveFriend: (chat: Chat) => void;
  onBlockFriend: (chat: Chat, blocked: boolean) => void;
  mergeCandidates: Chat[];
  onMerge: (aliasMid: string, canonicalMid: string) => Promise<void>;
  onCreate: () => void;
  unreadChatCount: number;
  canMarkAllRead: boolean;
  markAllReadBusy: boolean;
  markAllReadProgress: { done: number; total: number } | null;
  onMarkAllRead: () => Promise<{ total: number; marked: number; failed: number }>;
}) {
  const { t, td } = useAppTranslation();
  const [contextMenu, setContextMenu] = useState<{ chat: Chat; x: number; y: number } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const [mergeDialogChat, setMergeDialogChat] = useState<Chat | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState("");
  const [mergeBusy, setMergeBusy] = useState(false);
  const [mergeError, setMergeError] = useState("");
  const [readAllFeedback, setReadAllFeedback] = useState("");
  const [showUnresolvedArchives, setShowUnresolvedArchives] = useState(false);
  const [filterMoreOpen, setFilterMoreOpen] = useState(false);
  const filterMoreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!filterMoreOpen) return;
    const onOutside = (event: PointerEvent) => {
      if (!filterMoreRef.current?.contains(event.target as Node)) setFilterMoreOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFilterMoreOpen(false);
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [filterMoreOpen]);
  const unresolvedArchives = useMemo(
    () => section === "messages" ? chats.filter(isUnresolvedGroupArchive) : [],
    [chats, section],
  );
  // Keep all archived rooms accessible under one explicit control. Never
  // delete them or silently exclude them from searches, unread or favorites.
  const visibleChats = useMemo(() =>
    section === "messages" && filter === "all" && !query.trim() && !showUnresolvedArchives
      ? chats.filter((chat) => !isUnresolvedGroupArchive(chat) || chat.unread || chat.pinned || chat.isFavorite)
      : chats,
    [chats, section, filter, query, showUnresolvedArchives],
  );
  async function handleMarkAllRead() {
    setReadAllFeedback("");
    const result = await onMarkAllRead();
    if (!result.total) return;
    setReadAllFeedback(result.failed
      ? t("อ่านแล้ว {{marked}} ห้อง · ค้าง {{failed}} ห้อง", { marked: result.marked, failed: result.failed })
      : t("อ่านแล้ว {{marked}} ห้อง", { marked: result.marked }));
  }
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener("pointerdown", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("blur", close);
    };
  }, [contextMenu]);
  // Keep the menu inside the window when the row is near an edge.
  useLayoutEffect(() => {
    const menu = contextMenuRef.current;
    if (!contextMenu || !menu) return;
    const bounds = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(contextMenu.x, window.innerWidth - bounds.width - 8));
    const top = Math.max(8, Math.min(contextMenu.y, window.innerHeight - bounds.height - 8));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }, [contextMenu]);
  const title = section === "openchat" ? t("OpenChat") : section === "friends" ? t("เพื่อน") : section === "calls" ? t("ประวัติการโทร") : t("แชต");
  // Virtualize the full list instead of silently dropping contacts past 120.
  // Rows are measured in the same scroll container that owns the sidebar.
  const chatItemsRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      if (document.querySelector(".settings-modal, .new-chat-modal, .auth-modal, .identity-merge-dialog")) return;
      event.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);
  const chatListVirtualizer = useVirtualizer({
    count: visibleChats.length,
    getScrollElement: () => chatItemsRef.current,
    estimateSize: () => 68,
    overscan: 7,
    getItemKey: (index) => visibleChats[index]?.id ?? index,
  });
  useEffect(() => {
    if (chatItemsRef.current) chatItemsRef.current.scrollTop = 0;
  }, [section, filter, query]);
  return (
    <section className="chat-list-panel">
      <header className="list-header">
        <div className="list-heading">
          <p className="eyebrow">LINEY</p>
          <div className="list-heading-title">
            <h1>{title}</h1>
            {unreadChatCount > 0 && section === "messages" ? <span className="list-unread-count" title={t("{{count}} ห้องยังไม่อ่าน", { count: unreadChatCount })}>{unreadChatCount > 99 ? "99+" : unreadChatCount}</span> : null}
          </div>
          {readAllFeedback && !markAllReadBusy ? <span className="mark-all-read-status" role="status" aria-live="polite">{readAllFeedback}</span> : null}
        </div>
        <div className="list-heading-actions">
          {(section === "messages" || section === "openchat") && unreadChatCount > 0 ? (
            <button className="icon-button list-mark-read" type="button" disabled={!canMarkAllRead || markAllReadBusy}
              onClick={() => void handleMarkAllRead()}
              title={markAllReadBusy && markAllReadProgress ? t("กำลังอ่าน {{done}}/{{total}}", { done: markAllReadProgress.done, total: markAllReadProgress.total }) : t("ทำเครื่องหมายอ่านแล้วทุกห้อง")}
              aria-label={t("ทำเครื่องหมายอ่านแล้วทุกห้อง")}
            >{markAllReadBusy ? <LoaderCircle size={19} className="spin" /> : <CheckCheck size={19} />}</button>
          ) : null}
          <button className="icon-button list-new-chat" type="button" onClick={onCreate} title={t("เริ่มแชตใหม่")} aria-label={t("เริ่มแชตใหม่")}><Plus size={20} /></button>
        </div>
      </header>
      <div className="search-box">
        <Search size={16} />
        <input
          ref={searchInputRef}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            const first = visibleChats[0];
            if (!first) return;
            event.preventDefault();
            onQuery("");
            onSelect(first.id);
          }}
          placeholder={t("ค้นหาแชตหรือเพื่อน")}
          aria-label={t("ค้นหาแชตหรือเพื่อน")}
        />
        {query ? <button className="search-clear" type="button" title={t("ล้างคำค้นหา")} aria-label={t("ล้างคำค้นหา")} onClick={() => { onQuery(""); searchInputRef.current?.focus(); }}><X size={15} /></button> : <kbd>Ctrl K</kbd>}
      </div>
      <div className="list-filter-row" aria-label={t("กรองรายการ")}>
        <button type="button" className={`filter-chip ${filter === "all" ? "active" : ""}`} aria-pressed={filter === "all"} onClick={() => { onFilter("all"); setFilterMoreOpen(false); }}>{t("ทั้งหมด")}</button>
        {section === "friends" ? (
          <>
            <button type="button" className={`filter-chip ${filter === "favorites" ? "active" : ""}`} aria-pressed={filter === "favorites"} onClick={() => { onFilter("favorites"); setFilterMoreOpen(false); }}><Star size={14} /> {t("รายการโปรด")}</button>
            <button type="button" className={`filter-chip ${filter === "groups" ? "active" : ""}`} aria-pressed={filter === "groups"} onClick={() => { onFilter("groups"); setFilterMoreOpen(false); }}>{t("กลุ่ม")}</button>
          </>
        ) : (
          <>
            <button type="button" className={`filter-chip ${filter === "unread" ? "active" : ""}`} aria-pressed={filter === "unread"} onClick={() => { onFilter("unread"); setFilterMoreOpen(false); }}>{t("ยังไม่อ่าน")}</button>
            {section === "messages" ? (
              <button type="button" className={`filter-chip ${filter === "bots" ? "active" : ""}`} aria-pressed={filter === "bots"} onClick={() => { onFilter("bots"); setFilterMoreOpen(false); }}><Bot size={14} />{t("บอท")}</button>
            ) : null}
            <div className="filter-more" ref={filterMoreRef}>
              <button
                type="button"
                className={`filter-chip filter-more-trigger ${filter === "favorites" || filter === "pinned" || filter === "hidden" || showUnresolvedArchives ? "active" : ""}`}
                onClick={() => setFilterMoreOpen((open) => !open)}
                aria-expanded={filterMoreOpen}
                aria-haspopup="menu"
                aria-label={t("ตัวกรองเพิ่มเติม")}
              >
                {filter === "favorites" ? <Star size={14} /> : filter === "pinned" ? <PinIcon size={14} /> : filter === "hidden" ? <EyeOff size={14} /> : <Ellipsis size={16} />}
                <span>{filter === "favorites" ? t("รายการโปรด") : filter === "pinned" ? t("ปักหมุด") : filter === "hidden" ? t("แชตที่ซ่อน") : t("เพิ่มเติม")}</span>
                <ChevronDown className="filter-more-chevron" size={13} />
              </button>
              {filterMoreOpen ? (
                <div className="filter-more-menu" role="menu" aria-label={t("เลือกตัวกรอง")}>
                  {section === "messages" ? <button role="menuitemradio" aria-checked={filter === "favorites"} type="button" onClick={() => { onFilter("favorites"); setFilterMoreOpen(false); }}><Star size={15} />{t("รายการโปรด")}{filter === "favorites" ? <CheckCheck size={15} className="filter-checked" /> : null}</button> : null}
                  <button role="menuitemradio" aria-checked={filter === "pinned"} type="button" onClick={() => { onFilter("pinned"); setFilterMoreOpen(false); }}><PinIcon size={15} />{t("ปักหมุด")}{filter === "pinned" ? <CheckCheck size={15} className="filter-checked" /> : null}</button>
                  {(section === "messages" || section === "openchat") && (hiddenCount > 0 || filter === "hidden") ? (
                    <button role="menuitemradio" aria-checked={filter === "hidden"} type="button" onClick={() => { onFilter(filter === "hidden" ? "all" : "hidden"); setFilterMoreOpen(false); }}>
                      <EyeOff size={15} />{t("แสดงแชตที่ซ่อน ({{count}})", { count: hiddenCount })}{filter === "hidden" ? <CheckCheck size={15} className="filter-checked" /> : null}
                    </button>
                  ) : null}
                  {section === "messages" && !query.trim() && unresolvedArchives.length > 0 ? (
                    <button role="menuitemcheckbox" aria-checked={showUnresolvedArchives} type="button" onClick={() => { onFilter("all"); setShowUnresolvedArchives((shown) => !shown); setFilterMoreOpen(false); }}>
                      <Archive size={15} />{showUnresolvedArchives ? t("ซ่อนกลุ่มเก่า") : t("แสดงกลุ่มเก่า ({{count}})", { count: unresolvedArchives.length })}
                      {showUnresolvedArchives ? <CheckCheck size={15} className="filter-checked" /> : null}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
      <div className="chat-items" ref={chatItemsRef}>
        <div className="chat-items-virtual" style={{ height: chatListVirtualizer.getTotalSize() }}>
        {chatListVirtualizer.getVirtualItems().map((virtualItem) => {
          const chat = visibleChats[virtualItem.index];
          return <button
            key={virtualItem.key}
            data-index={virtualItem.index}
            ref={chatListVirtualizer.measureElement}
            style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${virtualItem.start}px)` }}
            className={`chat-item ${activeId === chat.id ? "selected" : ""}`}
            onClick={() => onSelect(chat.id)}
            onContextMenu={(event) => {
              if (section === "calls") return;
              event.preventDefault();
              setContextMenu({ chat, x: event.clientX, y: event.clientY });
            }}
          >
            <Avatar chat={chat} />
            <span className="chat-copy">
              <span className="chat-title-line">
                <strong>{section === "friends" && chat.kind === "dm" && /^(LINE User|LINE Chat)$/i.test(chat.name.trim()) ? t("ไม่ทราบผู้ติดต่อ") : chat.name}</strong>
                {isLikelyBotChat(chat) ? <span className="chat-bot-badge" title={t("บัญชีทางการ")}>{t("บอท")}</span> : null}
                <span className="chat-title-flags">
                  {chat.isFavorite ? <Star size={12} className="favorite-icon" fill="currentColor" aria-label={t("รายการโปรด")} /> : null}
                  {chat.pinned ? <PinIcon size={12} className="pin-icon" fill="currentColor" aria-label={t("ปักหมุด")} /> : null}
                  {mutedIds.has(chat.id) ? <BellOff size={12} className="mute-icon" aria-label={t("ปิดแจ้งเตือน")} /> : null}
                  <time>{chat.time}</time>
                </span>
              </span>
              <span className="chat-preview-line">
                <span className="chat-preview">{chat.previewEmoji?.length ? <ChatPreviewEmoji text={chat.subtitle} emoji={chat.previewEmoji} /> : td(chat.subtitle)}</span>
                {chat.unread ? <span className="unread-badge">{chat.unread > 99 ? "99+" : chat.unread}</span> : null}
              </span>
            </span>
          </button>;
        })}
        </div>
        {visibleChats.length === 0 && <div className="empty-list">{t("ไม่พบรายการ")}</div>}
      </div>
      {contextMenu ? createPortal((
        <div
          ref={contextMenuRef}
          className="chat-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {section === "friends" ? (
            <>
              <button onClick={() => { const target = contextMenu.chat; setContextMenu(null); onHideFriend(target); }}>
                <EyeOff size={15} />
                {t("ซ่อนจากรายชื่อเพื่อน")}
              </button>
              <button onClick={() => { const target = contextMenu.chat; setContextMenu(null); onBlockFriend(target, true); }}>
                <Ban size={15} />
                {t("บล็อก")}
              </button>
              <button onClick={() => { const target = contextMenu.chat; setContextMenu(null); onBlockFriend(target, false); }}>
                <UserCheck size={15} />
                {t("เลิกบล็อก")}
              </button>
              <button className="danger" onClick={() => { const target = contextMenu.chat; setContextMenu(null); onRemoveFriend(target); }}>
                <UserMinus size={15} />
                {t("ลบเพื่อน")}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  onTogglePin(contextMenu.chat.id);
                  setContextMenu(null);
                }}
              >
                <PinIcon size={15} fill={contextMenu.chat.pinned ? "currentColor" : "none"} />
                {contextMenu.chat.pinned ? t("เลิกปักหมุด") : t("ปักหมุด")}
              </button>
              <button onClick={() => { const target = contextMenu.chat; setContextMenu(null); onSetMuted(target, !mutedIds.has(target.id)); }}>
                {mutedIds.has(contextMenu.chat.id) ? <Bell size={15} /> : <BellOff size={15} />}
                {mutedIds.has(contextMenu.chat.id) ? t("เปิดแจ้งเตือนแชตนี้") : t("ปิดแจ้งเตือนแชตนี้")}
              </button>
              {blockedIds.has(contextMenu.chat.id) ? null : (
              <button onClick={() => { const target = contextMenu.chat; setContextMenu(null); onSetHidden(target, filter !== "hidden"); }}>
                <EyeOff size={15} />
                {filter === "hidden" ? t("เลิกซ่อนแชต") : t("ซ่อนแชต")}
              </button>
              )}
            </>
          )}
          {canLeaveChatFromList(section, contextMenu.chat.kind) ? (
            <button
              onClick={() => {
                const target = contextMenu.chat;
                setContextMenu(null);
                onLeaveGroup(target);
              }}
            >
              <LogOut size={15} />
              {contextMenu.chat.kind === "openchat" ? t("ออกจากห้อง OpenChat") : t("ออกจากกลุ่ม")}
            </button>
          ) : null}
          {section === "messages" && contextMenu.chat.kind === "dm" ? (
            <button
              onClick={() => {
                const firstTarget = mergeCandidates.find((chat) => chat.id !== contextMenu.chat.id);
                setMergeTargetId(firstTarget?.id ?? "");
                setMergeError("");
                setMergeDialogChat(contextMenu.chat);
                setContextMenu(null);
              }}
            >
              <Link2 size={15} />
              {t("รวมแชตที่ซ้ำ…")}
            </button>
          ) : null}
        </div>
      ), document.body) : null}
      {mergeDialogChat ? createPortal((
        <div className="modal-backdrop identity-merge-backdrop" onMouseDown={() => { if (!mergeBusy) setMergeDialogChat(null); }}>
          <section
            className="identity-merge-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="identity-merge-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="identity-merge-icon"><Link2 size={19} /></div>
            <h2 id="identity-merge-title">{t("รวมแชตของบัญชีเดียวกัน")}</h2>
            <p className="identity-merge-description">
              {t("เลือกแชตปลายทางที่จะเก็บชื่อและรูปโปรไฟล์ไว้ ประวัติข้อความจาก “{{name}}” จะถูกรวมเข้าไปด้วย", { name: mergeDialogChat.name })}
            </p>
            <label className="identity-merge-label" htmlFor="identity-merge-target">{t("เก็บข้อมูลไว้ที่")}</label>
            <select
              id="identity-merge-target"
              className="identity-merge-select"
              value={mergeTargetId}
              onChange={(event) => setMergeTargetId(event.target.value)}
              disabled={mergeBusy}
            >
              <option value="">{t("เลือกแชตปลายทาง")}</option>
              {mergeCandidates.filter((chat) => chat.id !== mergeDialogChat.id).map((chat) => (
                <option key={chat.id} value={chat.id}>{chat.name}</option>
              ))}
            </select>
            <p className="identity-merge-note">
              {t("Liney จะจำการเชื่อมนี้ในเครื่องนี้ เก็บชื่อและรูปของแชตปลายทาง รวมประวัติที่มีในเครื่อง และส่งข้อความครั้งต่อไปไปยังแชตปลายทางที่คุณเลือก")}
            </p>
            {mergeError ? <p className="identity-merge-error" role="alert">{td(mergeError)}</p> : null}
            <div className="identity-merge-actions">
              <button type="button" className="secondary-button" disabled={mergeBusy} onClick={() => setMergeDialogChat(null)}>{t("ยกเลิก")}</button>
              <button
                type="button"
                className="identity-merge-confirm"
                disabled={!mergeTargetId || mergeBusy || mergeCandidates.length < 2}
                onClick={() => {
                  if (!mergeDialogChat || !mergeTargetId) return;
                  setMergeBusy(true);
                  setMergeError("");
                  void onMerge(mergeDialogChat.id, mergeTargetId)
                    .then(() => setMergeDialogChat(null))
                    .catch((error) => setMergeError(error instanceof Error ? error.message : String(error)))
                    .finally(() => setMergeBusy(false));
                }}
              >
                {mergeBusy ? t("กำลังรวม…") : t("รวมแชต")}
              </button>
            </div>
          </section>
        </div>
      ), document.body) : null}
    </section>
  );
}

function Avatar({ chat, size = "normal" }: { chat: Chat; size?: "normal" | "large" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [chat.avatarUrl]);
  return (
    <span className={`avatar ${size === "large" ? "avatar-large" : ""}`} style={{ "--avatar-color": chat.accent } as React.CSSProperties}>
      {chat.avatarUrl && !failed ? (
        <RemoteImage
          src={chat.avatarUrl}
          alt={chat.name}
          loading="lazy"
          fallback={chat.avatar}
          onStatus={(status) => { if (status === "failed") setFailed(true); }}
        />
      ) : chat.avatar}
      {chat.kind === "openchat" ? <span className="openchat-mark"><Sparkles size={11} strokeWidth={2.5} /></span> : null}
    </span>
  );
}

function senderAccent(seed: string) {
  const palette = ["#5b8def", "#8b6fe8", "#e07b67", "#d69c42", "#3ba887", "#ce6f9b", "#6f8f3d"];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  return palette[Math.abs(hash) % palette.length];
}

function MessageAvatar({ message, chat, onOpenProfile }: { message: Message; chat: Chat; onOpenProfile?: (mid: string, fallbackName?: string, fallbackAvatarUrl?: string) => void }) {
  const [failed, setFailed] = useState(false);
  const name = message.senderName || (chat.kind === "dm" ? chat.name : "LINE User");
  const url = message.senderAvatarUrl || (chat.kind === "dm" ? chat.avatarUrl : undefined);
  const fallback = initials(name);
  const mid = String(message.senderId ?? "");
  const clickable = Boolean(onOpenProfile && /^[up][a-f0-9]{32}$/i.test(mid));
  const style = { "--avatar-color": senderAccent(message.senderId || name) } as React.CSSProperties;
  const content = url && !failed ? (
    <RemoteImage
      src={url}
      alt={name}
      loading="lazy"
      fallback={fallback}
      onStatus={(status) => { if (status === "failed") setFailed(true); }}
    />
  ) : fallback;
  if (clickable) {
    return (
      <button
        type="button"
        className="avatar message-sender-avatar is-clickable"
        style={style}
        title={name}
        aria-label={name}
        onClick={() => onOpenProfile!(mid, name, url)}
      >
        {content}
      </button>
    );
  }
  return (
    <span className="avatar message-sender-avatar" style={style} title={name}>
      {content}
    </span>
  );
}

function MessageSenderLabel({ message, chat, onOpenOfficialMessage, onMention, onOpenProfile }: {
  message: Message;
  chat: Chat;
  onOpenOfficialMessage: (message: Message) => void;
  onMention?: (mid: string, name: string) => void;
  onOpenProfile?: (mid: string, fallbackName?: string, fallbackAvatarUrl?: string) => void;
}) {
  const { t } = useAppTranslation();
  if (message.author !== "them" || chat.kind === "dm") return null;
  const name = String(message.senderName ?? "").trim() || t("ผู้ใช้ LINE");
  if (message.isOfficialAccount) {
    return (
      <div className="message-sender-name">
        <button className="message-sender-link" type="button" title={t("เปิดข้อความนี้ใน LINE ทางการ")} onClick={() => onOpenOfficialMessage(message)}>{name}</button>
      </div>
    );
  }
  const mid = String(message.senderId ?? "");
  const validMid = /^[up][a-f0-9]{32}$/i.test(mid);
  const canMention = Boolean(onMention) && chat.kind === "group" && validMid;
  const canOpenProfile = Boolean(onOpenProfile) && validMid;
  if (!canMention && !canOpenProfile) {
    return <div className="message-sender-name">{name}</div>;
  }
  return (
    <div className="message-sender-name is-actionable">
      <button
        className="message-sender-link"
        type="button"
        tabIndex={-1}
        title={canMention ? t("คลิกเพื่อดูโปรไฟล์ · Shift + คลิกเพื่อแท็ก") : t("ดูโปรไฟล์")}
        onMouseDown={(event) => {
          // Shift+click tags without stealing focus from the composer or
          // selecting page text; a plain click follows the normal button path.
          if (event.shiftKey && canMention) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.shiftKey && canMention) {
            onMention!(mid, name);
            return;
          }
          onOpenProfile?.(mid, name, message.senderAvatarUrl);
        }}
      >{name}</button>
    </div>
  );
}

function CallHistoryCard({ data }: { data: NonNullable<Message["call"]> }) {
  const { t, td } = useAppTranslation();
  return (
    <div className={`call-history-card call-history-${data.status}`} role="status">
      <span className="call-history-icon"><Phone size={17} /></span>
      <span className="call-history-copy">
        <strong>{td(callMessagePreview(data))}</strong>
        <span>{t("โทรด้วยเสียงผ่าน LINE")}</span>
      </span>
    </div>
  );
}

function OfficialMessageFallback({ message, chat, onOpenOfficialMessage }: { message: Message; chat: Chat; onOpenOfficialMessage: (message: Message) => void }) {
  const { t } = useAppTranslation();
  if (message.author === "me" || chat.kind === "openchat" || !message.isOfficialAccount) return null;
  return <button className="official-message-link" type="button" title={t("เปิดข้อความนี้ใน LINE ทางการ")} onClick={() => onOpenOfficialMessage(message)}>{t("เปิดข้อความใน LINE ทางการ")}</button>;
}

function stickerCandidateUrls(src: string): string[] {
  try {
    const url = new URL(src);
    const match = url.pathname.match(/^(.*\/sticker\/[^/]+)\/(android|ios|iPhone|ANDROID)\/(sticker(?:_animation)?(?:@2x)?\.png)$/i);
    if (!match) return [src];
    const base = `${url.origin}${match[1]}`;
    const preferred = match[3].includes("sticker_animation") ? "sticker_animation.png" : "sticker.png";
    const alternate = preferred === "sticker.png" ? "sticker_animation.png" : "sticker.png";
    return [...new Set([
      `android/${preferred}`,
      `ANDROID/${preferred}`,
      `iPhone/${preferred.replace(".png", "@2x.png")}`,
      `android/${alternate}`,
      `ANDROID/${alternate}`,
      `iPhone/${alternate.replace(".png", "@2x.png")}`,
    ].map((asset) => `${base}/${asset}`))];
  } catch {
    return [src];
  }
}

function stickerPackCoverCandidates(packageId: string): string[] {
  const base = `https://stickershop.line-scdn.net/stickershop/v1/product/${encodeURIComponent(packageId)}`;
  return [`${base}/android/main.png`, `${base}/ANDROID/main.png`, `${base}/android/tab_on.png`];
}

function isArrangedStickerUrl(src: string): boolean {
  try {
    return /\/sticker\/651698630\//.test(new URL(src).pathname);
  } catch {
    return false;
  }
}

function StickerImage({
  src,
  className = "message-sticker",
  fallback,
}: {
  src: string;
  className?: string;
  fallback?: React.ReactNode;
}) {
  const { t } = useAppTranslation();
  const candidates = useMemo(() => stickerCandidateUrls(src), [src]);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const imageSrc = candidates[candidateIndex] ?? src;

  if (isArrangedStickerUrl(src)) {
    return (
      <div className="sticker-unavailable" role="img" aria-label={t("สติกเกอร์จัดวางจาก LINE")}>
        <TriangleAlert size={18} />
        <div>
          <strong>{t("สติกเกอร์จัดวางจาก LINE")}</strong>
          <span>{t("LINE ไม่ได้ส่งภาพที่ประกอบจริงมาให้ไคลเอนต์นี้")}</span>
        </div>
      </div>
    );
  }

  if (failed) return fallback ?? <div className="bubble">{t("สติกเกอร์")}</div>;
  return (
    <img
      className={className}
      src={imageSrc}
      alt={t("สติกเกอร์")}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (candidateIndex + 1 < candidates.length) {
          setCandidateIndex((current) => current + 1);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}

function StickerPackCover({ packageId, fallback }: { packageId: string; fallback: React.ReactNode }) {
  const { t } = useAppTranslation();
  const candidates = useMemo(() => stickerPackCoverCandidates(packageId), [packageId]);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  if (failed) return fallback;
  return (
    <img
      className="sticker-pack-cover"
      src={candidates[candidateIndex]}
      alt={t("ปกแพ็กสติกเกอร์")}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (candidateIndex + 1 < candidates.length) setCandidateIndex((current) => current + 1);
        else setFailed(true);
      }}
    />
  );
}

function Conversation({
  chat,
  transportState,
  transportVisible,
  messages,
  composer,
  onComposer,
  sendKey,
  onSend,
  onSendSticker,
  onSendEmoji,
  onInsertText,
  onFlexAction,
  onViewImage,
  onImage,
  onDropError,
  onNativeImage,
  onPickImage,
  onRetry,
  onRetryHistory,
  onMergeHistory,
  mediaProgress,
  onCancelMedia,
  onReact,
  onReply,
  onDeleteForMe,
  onForward,
  onUnsend,
  onOpenOfficialMessage,
  replyTarget,
  onCancelReply,
  onBack,
  canSend,
  callAvailable,
  onCall,
  onVideoCall,
  videoCalls,
  albumsAvailable,
  onAlbums,
  onOpenAlbum,
  onLeaveGroup,
  onImportE2EEKeys,
  onAddFriend,
  onOpenProfile,
  onTagMember,
  notesAvailable,
  onNotes,
  manageAvailable,
  onManage,
  windowActive,
  markReadOnBottom,
  showUnreadDivider,
  autoScrollNewMessages,
  showReadCount,
  developerFlexRaw,
  onReadLatest,
  onLoadOlder,
  jumpToMessageId,
  jumpNonce,
  sentNonce,
}: {
  chat: Chat;
  transportState: "unknown" | "connected" | "reconnecting" | "degraded";
  transportVisible: boolean;
  messages: Message[] | undefined;
  composer: string;
  onComposer: (value: string) => void;
  sendKey: SendKey;
  onSend: () => void | Promise<void>;
  onSendSticker: (sticker: RecentSticker) => void | Promise<void>;
  onSendEmoji: (emoji: RecentEmoji) => void | Promise<void>;
  onInsertText: (text: string) => void;
  onFlexAction: (action: FlexAction) => void | Promise<void>;
  onViewImage: (message: Message) => void;
  onImage: (file: File, path?: string) => void | Promise<void>;
  onDropError: (message: string) => void;
  onNativeImage: (showError?: boolean) => void | Promise<void>;
  onPickImage: () => void | Promise<void>;
  onRetry: (id: string) => void;
  onRetryHistory: () => void;
  onMergeHistory: (sourceMid: string, targetMid: string) => Promise<void>;
  mediaProgress: Record<string, MediaProgress>;
  onCancelMedia: (id: string) => void;
  onReact: (message: Message, type: number) => void | Promise<void>;
  onReply: (message: Message) => void;
  onDeleteForMe: (message: Message) => void | Promise<void>;
  onForward: (message: Message) => void;
  onUnsend: (message: Message) => void | Promise<void>;
  onOpenOfficialMessage: (message: Message) => void;
  replyTarget: ReplyTarget | null;
  onCancelReply: () => void;
  onBack: () => void;
  canSend: boolean;
  callAvailable: boolean;
  onCall: () => void;
  onVideoCall: () => void;
  videoCalls: boolean;
  albumsAvailable: boolean;
  onAlbums: () => void;
  onOpenAlbum: (album: { chatId: string; albumId: string; title: string }) => void;
  onLeaveGroup: () => void;
  onImportE2EEKeys: () => void;
  onAddFriend: (mid: string) => Promise<unknown>;
  onOpenProfile: (mid: string, fallbackName?: string, fallbackAvatarUrl?: string) => void;
  onTagMember?: (name: string, mid: string) => void;
  notesAvailable: boolean;
  onNotes: () => void;
  manageAvailable: boolean;
  onManage: () => void;
  windowActive: boolean;
  markReadOnBottom: boolean;
  showUnreadDivider: boolean;
  autoScrollNewMessages: boolean;
  showReadCount: boolean;
  developerFlexRaw: boolean;
  onReadLatest: (lastMessageId?: string, lastMessageTime?: number) => void;
  onLoadOlder: (before: Message) => Promise<{ added: number; hasMore: boolean }>;
  jumpToMessageId?: string;
  jumpNonce: number;
  sentNonce: number;
}) {
  const { language, t, td } = useAppTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const imeComposingRef = useRef(false);
  /**
   * The composer grows with its text up to the CSS max-height, then scrolls.
   * Reset to auto before measuring so deleting text (or clearing the draft on
   * send) shrinks it back instead of leaving the old height behind.
   */
  const resizeComposer = useCallback(() => {
    const textarea = composerRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const maxHeight = Number.parseFloat(getComputedStyle(textarea).maxHeight);
    textarea.style.height = `${Math.min(textarea.scrollHeight, Number.isFinite(maxHeight) ? maxHeight : Infinity)}px`;
  }, []);
  useLayoutEffect(() => {
    resizeComposer();
  }, [composer, resizeComposer]);
  useEffect(() => {
    window.addEventListener("resize", resizeComposer);
    return () => window.removeEventListener("resize", resizeComposer);
  }, [resizeComposer]);
  const messageStageRef = useRef<HTMLDivElement>(null);
  const consumedJumpNonceRef = useRef(0);
  const jumpHighlightTimerRef = useRef<number | null>(null);
  const unreadDividerRef = useRef<HTMLDivElement>(null);
  const onReadLatestRef = useRef(onReadLatest);
  const stickToBottomRef = useRef(true);
  const programmaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<number | null>(null);
  const previousChatRef = useRef(chat.id);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const headerActionsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!headerMenuOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!headerActionsRef.current?.contains(event.target as Node)) setHeaderMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHeaderMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [headerMenuOpen]);
  useEffect(() => setHeaderMenuOpen(false), [chat.id]);
  const [messageMenuId, setMessageMenuId] = useState<string | null>(null);
  const [reactionMenuId, setReactionMenuId] = useState<string | null>(null);
  const messageActionAnchorRefs = useRef(new Map<string, HTMLDivElement>());
  const messageActionTriggerRefs = useRef(new Map<string, HTMLButtonElement>());
  const messageRowRefs = useRef(new Map<string, HTMLDivElement>());
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  // In-chat search (#55): Ctrl+F opens it, results come from the local cache.
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<MessageSearchResult[]>([]);
  const [searchIndex, setSearchIndex] = useState(0);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchNotice, setSearchNotice] = useState("");
  const [pendingSearchJump, setPendingSearchJump] = useState<{ id: string; attempts: number } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchJumpLoadingRef = useRef(false);
  const messageMenuRef = useRef<HTMLDivElement>(null);
  const openedChatRef = useRef("");
  const [messageMenuPosition, setMessageMenuPosition] = useState({ left: 8, top: 8, ready: false });
  const [fileOpenState, setFileOpenState] = useState<Record<string, { busy?: boolean; error?: string }>>({});
  const [videoMessageState, setVideoMessageState] = useState<Record<string, VideoMessageState>>({});
  const videoLoadInFlightRef = useRef(new Set<string>());

  /**
   * Videos are downloaded/decrypted only after a click. The engine caches the
   * full clip on disk and returns a liney-media:// token, so opening a chat
   * never pulls a large video or turns it into a renderer data URL.
   */
  async function playVideoMessage(message: Message) {
    const key = `${chat.id}:${message.id}`;
    if (videoLoadInFlightRef.current.has(key)) return;
    if (videoMessageState[key]?.status === "ready") return;
    if (!lineyEngine.isNative) return;
    videoLoadInFlightRef.current.add(key);
    setVideoMessageState((current) => ({ ...current, [key]: { status: "loading" } }));
    try {
      const result = await lineyEngine.request<{ url?: string }>("media.video", {
        chatId: chat.id,
        messageId: message.id,
        kind: chat.kind === "openchat" ? "openchat" : "talk",
      }, 180_000);
      if (!result?.url) throw new Error(t("LINE ไม่ส่งไฟล์วิดีโอกลับมา"));
      setVideoMessageState((current) => ({ ...current, [key]: { status: "ready", url: result.url } }));
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error);
      setVideoMessageState((current) => ({
        ...current,
        [key]: {
          status: "error",
          error: /404|not found|expired|expire|หมดอายุ/i.test(raw)
            ? t("ไฟล์นี้หมดอายุหรือถูกลบจาก LINE แล้ว")
            : formatSendError(raw),
        },
      }));
    } finally {
      videoLoadInFlightRef.current.delete(key);
    }
  }

  /**
   * Files are fetched on demand: LINE keeps attachments for about a week, and
   * the download URL is per message, so nothing can be cached before a click.
   */
  async function openFileAttachment(message: Message) {
    if (fileOpenState[message.id]?.busy) return;
    const expiresAt = attachmentExpiresAt(message);
    if (expiresAt > 0 && Date.now() > expiresAt) {
      setFileOpenState((current) => ({
        ...current,
        [message.id]: { error: t("ไฟล์นี้หมดอายุแล้ว · LINE เก็บไฟล์ไว้ประมาณ 7 วัน") },
      }));
      return;
    }
    setFileOpenState((current) => ({ ...current, [message.id]: { busy: true } }));
    try {
      const result = await lineyEngine.request<{ path: string }>("media.file.download", {
        chatId: chat.id,
        messageId: message.id,
        kind: chat.kind === "openchat" ? "openchat" : "talk",
      }, 120_000);
      await invoke("open_path", { path: result.path });
      setFileOpenState((current) => {
        const next = { ...current };
        delete next[message.id];
        return next;
      });
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error);
      setFileOpenState((current) => ({
        ...current,
        [message.id]: { error: /404|not found|expired|expire/i.test(raw) ? t("ไฟล์นี้หมดอายุหรือถูกลบจาก LINE แล้ว") : formatSendError(raw) },
      }));
    }
  }
  async function saveMessageAs(message: Message) {
    const type = Number(message.contentType ?? 0);
    const target = { chatId: chat.id, messageId: message.id, kind: chat.kind === "openchat" ? "openchat" : "talk" };
    showNotice(t("กำลังดาวน์โหลด…"));
    try {
      let source: { url: string } | { path: string };
      let suggestedName = message.filename || `liney-${Date.now()}`;
      if (type === 14 || type === 3) {
        const file = await lineyEngine.request<{ path: string; name: string }>("media.file.download", target, 120_000);
        source = { path: file.path };
        suggestedName = message.filename || (type === 3 ? `${suggestedName}.m4a` : file.name);
      } else if (type === 2) {
        const video = await lineyEngine.request<{ url?: string }>("media.video", target, 180_000);
        if (!video?.url) throw new Error(t("LINE ไม่ส่งไฟล์วิดีโอกลับมา"));
        source = { url: video.url };
        if (!message.filename) suggestedName += ".mp4";
      } else {
        const image = await lineyEngine.request<MediaPreviewResult>("media.preview", { ...target, full: true }, 90_000);
        if (!image?.dataUrl) throw new Error(t("บันทึกรูปไม่สำเร็จ"));
        source = { url: image.dataUrl };
        const extension = /^data:image\/(png|webp|gif)/.exec(image.dataUrl)?.[1] ?? "jpg";
        if (!message.filename) suggestedName += `.${extension}`;
      }
      const result = await invoke<{ saved?: boolean; path?: string }>("save_file", { ...source, suggestedName });
      showNotice(result?.saved && result.path ? t("บันทึกแล้วที่ {{path}}", { path: result.path }) : "");
    } catch (error) {
      showNotice(t("บันทึกไม่สำเร็จ: {{error}}", { error: td(error instanceof Error ? error.message : String(error)) }));
    }
  }
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<"sticker" | "emoji">("sticker");
  const [recentStickers, setRecentStickers] = useState<RecentSticker[]>([]);
  const [recentEmoji, setRecentEmoji] = useState<RecentEmoji[]>([]);
  const [usedStickers, setUsedStickers] = useState<RecentSticker[]>([]);
  const [sentFlashKey, setSentFlashKey] = useState("");
  const stickerPickerRef = useRef<HTMLDivElement>(null);
  const [ownedEmoji, setOwnedEmoji] = useState<RecentEmoji[]>([]);
  const [stickerPickerLoading, setStickerPickerLoading] = useState(false);
  const [selectedStickerPackId, setSelectedStickerPackId] = useState<string | null>(null);
  const [selectedEmojiPackId, setSelectedEmojiPackId] = useState<string | null>(null);
  const empty = chat.id === "__liney__";
  const historyState = chat.historyState ?? "available";
  const lineSystemAccount = chat.id === LINE_SYSTEM_ACCOUNT_MID;
  const sidebarHasRecentActivity = Number(chat.lastMessageTime ?? 0) > 0;
  const missingRecentHistory = chat.kind !== "openchat"
    && !lineSystemAccount
    && messages?.length === 0
    && sidebarHasRecentActivity;
  const historyUnavailable = historyState === "unavailable" || missingRecentHistory;
  const e2eeDecodeErrors = messages?.some((message) => message.e2eeDecodeError) ?? false;
  const e2eeKeyMissing = e2eeDecodeErrors && (messages?.some((message) => message.e2eeKeyMissing) ?? false);
  const unresolvedGroupArchive = isUnresolvedGroupArchive(chat);
  const neverChatted = historyState === "new" && !lineSystemAccount && !sidebarHasRecentActivity;
  const canLoadOlderHistory = !lineSystemAccount && !empty;
  const [rawMessageIds, setRawMessageIds] = useState<Set<string>>(() => new Set());
  useEffect(() => { if (!developerFlexRaw) setRawMessageIds(new Set()); }, [developerFlexRaw]);
  const toggleRawMessage = (id: string) => setRawMessageIds((previous) => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const [historyLoadState, setHistoryLoadState] = useState<"idle" | "loading" | "error">("idle");
  const [historyCandidates, setHistoryCandidates] = useState<HistoryCandidate[] | null>(null);
  const [historyCandidateId, setHistoryCandidateId] = useState("");
  const [historyCandidateQuery, setHistoryCandidateQuery] = useState("");
  const [historyRecoveryBusy, setHistoryRecoveryBusy] = useState(false);
  const [historyRecoveryError, setHistoryRecoveryError] = useState("");
  const historyHasMoreRef = useRef(canLoadOlderHistory);
  const historyRequestTokenRef = useRef(0);
  const historyRequestChatRef = useRef<string | null>(null);
  const pendingHistoryAnchorRef = useRef<{
    chatId: string;
    firstMessageId: string;
    scrollTop: number;
    scrollHeight: number;
  } | null>(null);
  const lastMessage = messages?.at(-1);
  const lastMessageId = lastMessage?.id;

  useEffect(() => {
    setHistoryCandidates(null);
    setHistoryCandidateId("");
    setHistoryCandidateQuery("");
    setHistoryRecoveryError("");
  }, [chat.id]);

  async function searchSavedHistoryCandidates() {
    if (historyRecoveryBusy || !lineyEngine.isNative) return;
    setHistoryRecoveryBusy(true);
    setHistoryRecoveryError("");
    try {
      const candidates = await lineyEngine.request<HistoryCandidate[]>("message.history_candidates", { chatId: chat.id }, 10_000);
      setHistoryCandidates(candidates);
      setHistoryCandidateId("");
      setHistoryCandidateQuery("");
    } catch (error) {
      setHistoryRecoveryError(error instanceof Error ? error.message : String(error));
    } finally {
      setHistoryRecoveryBusy(false);
    }
  }

  async function mergeSavedHistoryCandidate() {
    if (!historyCandidateId || historyRecoveryBusy) return;
    setHistoryRecoveryBusy(true);
    setHistoryRecoveryError("");
    try {
      await onMergeHistory(historyCandidateId, chat.id);
      setHistoryCandidates(null);
      setHistoryCandidateId("");
      setHistoryCandidateQuery("");
    } catch (error) {
      setHistoryRecoveryError(error instanceof Error ? error.message : String(error));
    } finally {
      setHistoryRecoveryBusy(false);
    }
  }

  const normalizedHistoryCandidateQuery = historyCandidateQuery.trim().toLocaleLowerCase();
  const filteredHistoryCandidates = (historyCandidates ?? []).filter((candidate) =>
    candidate.name.toLocaleLowerCase().includes(normalizedHistoryCandidateQuery)
      || candidate.id.toLocaleLowerCase().includes(normalizedHistoryCandidateQuery),
  );
  const lastMessageTime = Number(lastMessage?.createdTime ?? 0);
  const lastMessageImage = lastMessage?.image;
  const activeMenuMessage = messages?.find((item) => item.id === messageMenuId);
  const activeMenuMessageId = activeMenuMessage?.id;
  const activeMenuMessageAuthor = activeMenuMessage?.author;
  const unreadStartIndex = useMemo(() => {
    const unread = chat.unread ?? 0;
    if (!messages?.length || unread <= 0) return -1;
    let remaining = unread;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].author !== "me") remaining -= 1;
      if (remaining <= 0) return index;
    }
    return 0;
  }, [chat.unread, messages]);

  // oxlint-disable-next-line react/incompatible-library -- virtualization is intentional here; React Compiler may skip this component.
  const messageVirtualizer = useVirtualizer({
    count: messages?.length ?? 0,
    getScrollElement: () => messageStageRef.current,
    estimateSize: () => 92,
    getItemKey: (index) => messages?.[index]?.id ?? index,
    overscan: 8,
    anchorTo: "end",
    followOnAppend: true,
    scrollEndThreshold: 80,
    // Chromium can deliver ResizeObserver callbacks while a Wayland surface is
    // being reconfigured during move/resize. Defer measurement work to the next
    // animation frame to avoid synchronous layout/scroll feedback into wlroots.
    useAnimationFrameWithResizeObserver: true,
  });

  useEffect(() => {
    const jump = pendingNotificationJump(
      jumpToMessageId && jumpNonce ? { messageId: jumpToMessageId, nonce: jumpNonce } : null,
      consumedJumpNonceRef.current,
    );
    if (!jump || chat.id === "__liney__" || !messages?.length) return;
    const index = messages.findIndex((item) => item.id === jump.messageId);
    if (index < 0) return;
    // Consume before scrolling: refreshing the timeline or leaving and
    // returning to this room must not replay the same jump.
    consumedJumpNonceRef.current = jump.nonce;
    messageVirtualizer.scrollToIndex(index, { align: "center" });
    const frame = requestAnimationFrame(() => {
      setHighlightedMessageId(jump.messageId);
      if (jumpHighlightTimerRef.current !== null) window.clearTimeout(jumpHighlightTimerRef.current);
      jumpHighlightTimerRef.current = window.setTimeout(() => {
        setHighlightedMessageId((current) => current === jump.messageId ? null : current);
        jumpHighlightTimerRef.current = null;
      }, 2_600);
    });
    return () => cancelAnimationFrame(frame);
  }, [chat.id, jumpToMessageId, jumpNonce, messages, messageVirtualizer]);

  /**
   * Shift-clicking a sender name in a group tags them, matching the LINE
   * desktop habit. The tag is inserted as plain "@Name" text at the caret;
   * sendMessage resolves it back to the member mid before talking to LINE.
   */
  function tagSender(mid: string, name: string) {
    const mention = `@${name}`;
    onTagMember?.(name, mid);
    const textarea = composerRef.current;
    // The textarea keeps its last caret even after clicking a name blurs it,
    // so the tag lands where the user was typing instead of always at the end.
    const start = textarea ? textarea.selectionStart : composer.length;
    const end = textarea ? textarea.selectionEnd : composer.length;
    const before = composer.slice(0, start);
    const after = composer.slice(end);
    const lead = before && !/\s$/.test(before) ? " " : "";
    const inserted = `${lead}${mention} `;
    onComposer(`${before}${inserted}${after}`);
    const caret = before.length + inserted.length;
    setComposerCaret(caret);
    requestAnimationFrame(() => {
      const element = composerRef.current;
      if (!element) return;
      element.focus();
      element.setSelectionRange(caret, caret);
    });
  }

  const [composerCaret, setComposerCaret] = useState(0);
  const [mentionActiveIndex, setMentionActiveIndex] = useState(0);
  const [dismissedMentionStart, setDismissedMentionStart] = useState(-1);
  // Typing "@" opens a picker of people who have spoken in this group; the
  // text after "@" filters the list. Only real group senders are offered, so
  // a tag can never point at someone who is not a member.
  const mentionTrigger = useMemo(() => mentionQueryAt(composer, composerCaret), [composer, composerCaret]);
  const mentionOptions = useMemo<MentionOption[]>(() => {
    if (!mentionTrigger || chat.kind !== "group" || chat.id === "__liney__") return [];
    const query = mentionTrigger.query.trim().toLocaleLowerCase();
    const seen = new Set<string>();
    const prefixMatches: MentionOption[] = [];
    const otherMatches: MentionOption[] = [];
    for (let index = (messages?.length ?? 0) - 1; index >= 0; index -= 1) {
      const item = messages![index];
      if (item.author !== "them" || item.isOfficialAccount) continue;
      const mid = String(item.senderId ?? "");
      const name = String(item.senderName ?? "").trim();
      if (!name || !/^[up][a-f0-9]{32}$/i.test(mid) || seen.has(mid)) continue;
      const normalized = name.toLocaleLowerCase();
      if (query && !normalized.includes(query)) continue;
      seen.add(mid);
      (query && normalized.startsWith(query) ? prefixMatches : otherMatches).push({
        mid,
        name,
        ...(item.senderAvatarUrl ? { avatarUrl: item.senderAvatarUrl } : {}),
      });
      if (prefixMatches.length + otherMatches.length >= 24) break;
    }
    return [...prefixMatches, ...otherMatches].slice(0, 8);
  }, [chat.id, chat.kind, mentionTrigger, messages]);
  const mentionOpen = mentionTrigger !== null
    && mentionTrigger.start !== dismissedMentionStart
    && mentionOptions.length > 0;
  const activeMention = mentionOptions[Math.min(mentionActiveIndex, mentionOptions.length - 1)];

  function chooseMention(option: MentionOption) {
    const trigger = mentionTrigger;
    if (!trigger) return;
    // Replace the whole "@query" the user is typing, not just the caret.
    const end = trigger.start + 1 + trigger.query.length;
    const before = composer.slice(0, trigger.start);
    const after = composer.slice(end);
    const lead = before && !/\s$/.test(before) ? " " : "";
    const inserted = `${lead}@${option.name} `;
    onComposer(`${before}${inserted}${after}`);
    onTagMember?.(option.name, option.mid);
    const caret = before.length + inserted.length;
    setComposerCaret(caret);
    setMentionActiveIndex(0);
    setDismissedMentionStart(-1);
    requestAnimationFrame(() => {
      const element = composerRef.current;
      if (!element) return;
      element.focus();
      element.setSelectionRange(caret, caret);
    });
  }

  // Clicking a quoted reply jumps to the original message. If it is older than
  // the loaded window, page backwards a bounded number of times to find it.
  const [pendingReplyJump, setPendingReplyJump] = useState<{ id: string; attempts: number; nonce: number } | null>(null);
  const [replyJumpNotice, setReplyJumpNotice] = useState("");
  const replyJumpLoadingRef = useRef(false);
  const replyHighlightTimerRef = useRef<number | null>(null);
  const replyJumpNoticeTimerRef = useRef<number | null>(null);
  const requestReplyJump = (id: string | undefined) => {
    if (!id) return;
    setPendingReplyJump({ id, attempts: 0, nonce: Date.now() });
  };
  const notifyReplyJumpMissing = () => {
    // The quoted message can be gone (unsent) or outside everything LINE
    // still serves. Silently doing nothing looked like a broken button.
    showNotice(t("ไม่พบข้อความต้นฉบับ — อาจถูกลบหรืออยู่นอกประวัติที่โหลดไว้"));
  };
  /** Short-lived toast at the bottom of the timeline; "" hides it. */
  const showNotice = (text: string) => {
    setReplyJumpNotice(text);
    if (replyJumpNoticeTimerRef.current !== null) window.clearTimeout(replyJumpNoticeTimerRef.current);
    replyJumpNoticeTimerRef.current = window.setTimeout(() => {
      setReplyJumpNotice("");
      replyJumpNoticeTimerRef.current = null;
    }, 4_000);
  };
  useEffect(() => {
    if (!pendingReplyJump || !messages?.length || chat.id === "__liney__") return;
    const index = messages.findIndex((item) => item.id === pendingReplyJump.id);
    if (index >= 0) {
      const targetId = pendingReplyJump.id;
      stopFollowingBottom();
      setReplyJumpNotice("");
      if (replyJumpNoticeTimerRef.current !== null) {
        window.clearTimeout(replyJumpNoticeTimerRef.current);
        replyJumpNoticeTimerRef.current = null;
      }
      messageVirtualizer.scrollToIndex(index, { align: "center" });
      // Apply the flash in this commit. Deferring it to requestAnimationFrame
      // meant the setPendingReplyJump(null) below re-ran this effect and its
      // cleanup cancelled the frame, so tapping a quote scrolled to the
      // original but never showed which message it was.
      setHighlightedMessageId(targetId);
      if (replyHighlightTimerRef.current !== null) window.clearTimeout(replyHighlightTimerRef.current);
      replyHighlightTimerRef.current = window.setTimeout(() => {
        setHighlightedMessageId((current) => current === targetId ? null : current);
        replyHighlightTimerRef.current = null;
      }, 2_600);
      setPendingReplyJump(null);
      return;
    }
    if (replyJumpLoadingRef.current) return;
    if (pendingReplyJump.attempts >= 6 || !canLoadOlderHistory) {
      notifyReplyJumpMissing();
      setPendingReplyJump(null);
      return;
    }
    replyJumpLoadingRef.current = true;
    void onLoadOlder(messages[0]!)
      .then((result) => {
        replyJumpLoadingRef.current = false;
        if (result.added > 0 && result.hasMore) {
          setPendingReplyJump((current) => current && current.id === pendingReplyJump.id
            ? { ...current, attempts: current.attempts + 1 }
            : current);
          return;
        }
        // Older pages ran out without the target. Without this branch the
        // jump state was simply cleared and the button looked dead.
        notifyReplyJumpMissing();
        setPendingReplyJump(null);
      })
      .catch(() => {
        replyJumpLoadingRef.current = false;
        notifyReplyJumpMissing();
        setPendingReplyJump(null);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingReplyJump, messages, chat.id, canLoadOlderHistory]);
  useEffect(() => { setPendingReplyJump(null); }, [chat.id]);

  useEffect(() => {
    const onSearchKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setSearchOpen(true);
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
        return;
      }
      if (event.key === "Escape" && searchOpen) setSearchOpen(false);
    };
    window.addEventListener("keydown", onSearchKey);
    // Chromium can swallow Ctrl+F before a renderer keydown; the main process
    // forwards the chord through this event instead.
    const off = window.lineyDesktop?.onEvent((event) => {
      if (event.name === "liney:find") {
        setSearchOpen(true);
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    });
    return () => {
      window.removeEventListener("keydown", onSearchKey);
      off?.();
    };
  }, [searchOpen]);

  useEffect(() => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchMatches([]);
    setSearchIndex(0);
    setSearchNotice("");
    setPendingSearchJump(null);
  }, [chat.id]);

  useEffect(() => {
    if (!searchOpen) return;
    const queryText = searchQuery.trim();
    if (!queryText) {
      setSearchMatches([]);
      setSearchIndex(0);
      setSearchBusy(false);
      setSearchNotice("");
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearchBusy(true);
      void lineyEngine.request<MessageSearchResult[]>("message.search", {
        chatId: chat.id,
        kind: chat.kind === "openchat" ? "openchat" : "talk",
        query: queryText,
        limit: 200,
      }, 15_000).then((matches) => {
        if (cancelled) return;
        const next = Array.isArray(matches) ? matches : [];
        setSearchMatches(next);
        setSearchIndex(0);
        setSearchNotice("");
        if (next.length) setPendingSearchJump({ id: next[0].id, attempts: 0 });
      }).catch((error) => {
        if (cancelled) return;
        setSearchMatches([]);
        setSearchNotice(error instanceof Error ? error.message : String(error));
      }).finally(() => {
        if (!cancelled) setSearchBusy(false);
      });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, chat.id, chat.kind]);

  function stepSearch(delta: number) {
    if (!searchMatches.length) return;
    const next = (searchIndex + delta + searchMatches.length) % searchMatches.length;
    setSearchIndex(next);
    setPendingSearchJump({ id: searchMatches[next].id, attempts: 0 });
  }

  useEffect(() => {
    if (!pendingSearchJump || !messages?.length || chat.id === "__liney__") return;
    const index = messages.findIndex((item) => item.id === pendingSearchJump.id);
    if (index >= 0) {
      stopFollowingBottom();
      messageVirtualizer.scrollToIndex(index, { align: "center" });
      setHighlightedMessageId(pendingSearchJump.id);
      if (jumpHighlightTimerRef.current !== null) window.clearTimeout(jumpHighlightTimerRef.current);
      jumpHighlightTimerRef.current = window.setTimeout(() => {
        setHighlightedMessageId((current) => current === pendingSearchJump.id ? null : current);
        jumpHighlightTimerRef.current = null;
      }, 2_600);
      setPendingSearchJump(null);
      return;
    }
    if (searchJumpLoadingRef.current) return;
    if (pendingSearchJump.attempts >= 60 || !canLoadOlderHistory) {
      setSearchNotice(t("ไม่พบข้อความนี้ในประวัติที่โหลดไว้"));
      setPendingSearchJump(null);
      return;
    }
    searchJumpLoadingRef.current = true;
    void onLoadOlder(messages[0]!)
      .then((result) => {
        searchJumpLoadingRef.current = false;
        if (result.added > 0 && result.hasMore) {
          setPendingSearchJump((current) => current && current.id === pendingSearchJump.id
            ? { ...current, attempts: current.attempts + 1 }
            : current);
          return;
        }
        setSearchNotice(t("ไม่พบข้อความนี้ในประวัติที่โหลดไว้"));
        setPendingSearchJump(null);
      })
      .catch(() => {
        searchJumpLoadingRef.current = false;
        setSearchNotice(t("ค้นหาไม่สำเร็จ"));
        setPendingSearchJump(null);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSearchJump, messages, chat.id, canLoadOlderHistory]);

  useEffect(() => {
    if (!messageMenuId && !reactionMenuId) return;
    const closeMenus = () => {
      setMessageMenuId(null);
      setReactionMenuId(null);
    };
    document.addEventListener("pointerdown", closeMenus);
    return () => document.removeEventListener("pointerdown", closeMenus);
  }, [messageMenuId, reactionMenuId]);

  useEffect(() => {
    if (!stickerPickerOpen || !canSend) return;
    let cancelled = false;
    void Promise.allSettled([
      lineyEngine.request<RecentSticker[]>("sticker.catalog", {}, 45_000),
      lineyEngine.request<RecentEmoji[]>("emoji.catalog", {}, 45_000),
      lineyEngine.request<RecentEmoji[]>("emoji.recent", { limit: 72 }),
      lineyEngine.request<RecentSticker[]>("sticker.recently_used", { limit: 36 }, 10_000),
    ])
      .then(([stickers, catalog, emoji, used]) => {
        if (!cancelled) {
          setUsedStickers(used.status === "fulfilled" && Array.isArray(used.value) ? used.value : []);
          // A failure to load one collection must not hide the others.
          setRecentStickers(stickers.status === "fulfilled" && Array.isArray(stickers.value) ? stickers.value : []);
          setOwnedEmoji(catalog.status === "fulfilled" && Array.isArray(catalog.value) ? catalog.value : []);
          setRecentEmoji(emoji.status === "fulfilled" && Array.isArray(emoji.value) ? emoji.value : []);
        }
      })
      .finally(() => {
        if (!cancelled) setStickerPickerLoading(false);
      });
    return () => { cancelled = true; };
  }, [stickerPickerOpen, canSend]);

  const stickerPacks = useMemo(() => {
    const grouped = new Map<string, RecentSticker[]>();
    for (const sticker of recentStickers) {
      const group = grouped.get(sticker.packageId) ?? [];
      group.push(sticker);
      grouped.set(sticker.packageId, group);
    }
    const packs = [...grouped.entries()];
    // "Recent" is a synthetic first pack; it is selected by default and the
    // picker falls back to the first real pack while it is empty.
    return usedStickers.length ? [[RECENT_STICKER_PACK_ID, usedStickers] as [string, RecentSticker[]], ...packs] : packs;
  }, [recentStickers, usedStickers]);

  // Keep the picker open between sends; close it on Escape or an outside click.
  useEffect(() => {
    if (!stickerPickerOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setStickerPickerOpen(false); };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (stickerPickerRef.current?.contains(target as Node) || target?.closest("[data-sticker-toggle]")) return;
      setStickerPickerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [stickerPickerOpen]);

  function sendFromPicker(key: string, send: () => void | Promise<void>, remember?: RecentSticker) {
    setSentFlashKey(key);
    window.setTimeout(() => setSentFlashKey((current) => current === key ? "" : current), 700);
    if (remember) {
      setUsedStickers((current) => [remember, ...current.filter((item) => !(item.packageId === remember.packageId && item.stickerId === remember.stickerId))].slice(0, 36));
    }
    void send();
  }

  const emojiPacks = useMemo(() => {
    const grouped = new Map<string, RecentEmoji[]>();
    // Owned packs first so the picker opens on the account's own emoji, then
    // anything already seen in chat history that is not owned.
    for (const emoji of [...ownedEmoji, ...recentEmoji]) {
      const group = grouped.get(emoji.productId) ?? [];
      if (group.some((item) => item.sticonId === emoji.sticonId)) continue;
      group.push(emoji);
      grouped.set(emoji.productId, group);
    }
    return [...grouped.entries()];
  }, [ownedEmoji, recentEmoji]);

  const activeStickerPackId = stickerPacks.some(([id]) => id === selectedStickerPackId)
    ? selectedStickerPackId
    : stickerPacks[0]?.[0] ?? null;
  const activeEmojiPackId = selectedEmojiPackId === BASIC_EMOJI_PACK_ID || emojiPacks.some(([id]) => id === selectedEmojiPackId)
    ? selectedEmojiPackId
    : emojiPacks[0]?.[0] ?? BASIC_EMOJI_PACK_ID;
  const selectedStickerPack = stickerPacks.find(([id]) => id === activeStickerPackId);
  const selectedEmojiPack = emojiPacks.find(([id]) => id === activeEmojiPackId);
  const emojiPackTabs = <div className="sticker-pack-tabs" role="tablist" aria-label={t("แพ็ก LINE Emoji")}>
    <button className={activeEmojiPackId === BASIC_EMOJI_PACK_ID ? "active" : ""} role="tab" aria-selected={activeEmojiPackId === BASIC_EMOJI_PACK_ID} type="button" title={t("LINE Emoji พื้นฐาน")} onClick={() => setSelectedEmojiPackId(BASIC_EMOJI_PACK_ID)}><span className="basic-emoji-tab">😊</span></button>
    {emojiPacks.map(([productId, items]) => {
      const first = items[0];
      const src = first ? lineEmojiUrl(first) : "";
      return <button key={productId} className={productId === activeEmojiPackId ? "active" : ""} role="tab" aria-selected={productId === activeEmojiPackId} type="button" title={`LINE Emoji #${productId}`} onClick={() => setSelectedEmojiPackId(productId)}>{src ? <img src={src} alt="LINE Emoji" loading="lazy" referrerPolicy="no-referrer" /> : null}</button>;
    })}
  </div>;

  useLayoutEffect(() => {
    if (!messageMenuId || !activeMenuMessageId || !activeMenuMessageAuthor) return;

    const updateMenuPosition = () => {
      const trigger = messageActionTriggerRefs.current.get(messageMenuId);
      const anchor = messageActionAnchorRefs.current.get(messageMenuId);
      const menu = messageMenuRef.current;
      if (!trigger || !menu) return;

      const triggerRect = trigger.getBoundingClientRect();
      const anchorRect = anchor?.getBoundingClientRect() ?? triggerRect;
      const menuRect = menu.getBoundingClientRect();
      const viewportPadding = 8;
      const gap = 8;
      const maxLeft = Math.max(viewportPadding, window.innerWidth - menuRect.width - viewportPadding);
      const preferredLeft = activeMenuMessageAuthor === "me"
        ? anchorRect.right - menuRect.width
        : anchorRect.left;
      const left = Math.min(Math.max(preferredLeft, viewportPadding), maxLeft);
      const belowTop = anchorRect.bottom + gap;
      const aboveTop = anchorRect.top - gap - menuRect.height;
      const maxTop = Math.max(viewportPadding, window.innerHeight - menuRect.height - viewportPadding);
      const top = belowTop + menuRect.height <= window.innerHeight - viewportPadding
        ? belowTop
        : aboveTop >= viewportPadding
          ? aboveTop
          : Math.min(Math.max(triggerRect.top + (triggerRect.height - menuRect.height) / 2, viewportPadding), maxTop);

      setMessageMenuPosition((current) => (
        current.ready && current.left === left && current.top === top
          ? current
          : { left, top, ready: true }
      ));
    };

    const frame = requestAnimationFrame(updateMenuPosition);
    const stage = messageStageRef.current;
    window.addEventListener("resize", updateMenuPosition);
    stage?.addEventListener("scroll", updateMenuPosition, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateMenuPosition);
      stage?.removeEventListener("scroll", updateMenuPosition);
    };
  }, [activeMenuMessageAuthor, activeMenuMessageId, messageMenuId, reactionMenuId]);

  useEffect(() => {
    onReadLatestRef.current = onReadLatest;
  }, [onReadLatest]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const stage = messageStageRef.current;
    if (!stage) return;
    stickToBottomRef.current = true;
    programmaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current !== null) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    if (messages?.length) messageVirtualizer.scrollToIndex(messages.length - 1, { align: "end", behavior });
    else stage.scrollTo({ top: stage.scrollHeight, behavior });
    setShowScrollBottom(false);
    if (markReadOnBottom && windowActive && (chat.unread ?? 0) > 0) {
      window.setTimeout(() => onReadLatestRef.current(lastMessageId, lastMessageTime), behavior === "smooth" ? 620 : 0);
    }
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      programmaticScrollRef.current = false;
      programmaticScrollTimerRef.current = null;
    }, behavior === "smooth" ? 650 : 80);
  }, [chat.unread, lastMessageId, lastMessageTime, markReadOnBottom, messageVirtualizer, messages?.length, windowActive]);

  const requestOlderMessages = useCallback(async () => {
    const before = messages?.[0];
    const stage = messageStageRef.current;
    if (!canLoadOlderHistory || !historyHasMoreRef.current || !before || !stage
      || historyRequestChatRef.current === chat.id) return;

    const requestToken = ++historyRequestTokenRef.current;
    historyRequestChatRef.current = chat.id;
    pendingHistoryAnchorRef.current = stage.scrollHeight > stage.clientHeight + 40
      ? {
        chatId: chat.id,
        firstMessageId: before.id,
        scrollTop: stage.scrollTop,
        scrollHeight: stage.scrollHeight,
      }
      : null;
    setHistoryLoadState("loading");

    try {
      const result = await onLoadOlder(before);
      if (requestToken !== historyRequestTokenRef.current || previousChatRef.current !== chat.id) return;
      const progressed = Number(result?.added ?? 0) > 0;
      historyHasMoreRef.current = progressed && Boolean(result?.hasMore);
      if (!progressed) pendingHistoryAnchorRef.current = null;
      setHistoryLoadState("idle");
    } catch {
      if (requestToken !== historyRequestTokenRef.current || previousChatRef.current !== chat.id) return;
      pendingHistoryAnchorRef.current = null;
      setHistoryLoadState("error");
    } finally {
      if (requestToken === historyRequestTokenRef.current && historyRequestChatRef.current === chat.id) {
        historyRequestChatRef.current = null;
      }
    }
  }, [canLoadOlderHistory, chat.id, messages, onLoadOlder]);

  useLayoutEffect(() => {
    const anchor = pendingHistoryAnchorRef.current;
    if (!anchor || anchor.chatId !== chat.id || !messages?.length || messages[0]?.id === anchor.firstMessageId) return;
    const stage = messageStageRef.current;
    pendingHistoryAnchorRef.current = null;
    if (!stage) return;
    const heightDelta = stage.scrollHeight - anchor.scrollHeight;
    stage.scrollTop = Math.max(0, anchor.scrollTop + heightDelta);
  }, [chat.id, messages, messages?.length, messages?.[0]?.id]);

  useEffect(() => {
    if (!canLoadOlderHistory || !historyHasMoreRef.current || historyLoadState !== "idle" || !messages?.length) return;
    const frame = requestAnimationFrame(() => {
      const stage = messageStageRef.current;
      if (stage && stage.scrollHeight <= stage.clientHeight + 40) void requestOlderMessages();
    });
    return () => cancelAnimationFrame(frame);
  }, [canLoadOlderHistory, chat.id, historyLoadState, messages?.length, requestOlderMessages]);

  useEffect(() => () => {
    if (programmaticScrollTimerRef.current !== null) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    if (jumpHighlightTimerRef.current !== null) {
      window.clearTimeout(jumpHighlightTimerRef.current);
    }
  }, []);

  // Unread rooms open at the first unread message. Once the user reaches the
  // newest message the divider disappears and the room is acknowledged.
  useLayoutEffect(() => {
    const changedChat = previousChatRef.current !== chat.id;
    if (changedChat) {
      previousChatRef.current = chat.id;
      historyRequestTokenRef.current += 1;
      historyRequestChatRef.current = null;
      historyHasMoreRef.current = canLoadOlderHistory;
      pendingHistoryAnchorRef.current = null;
      setHistoryLoadState("idle");
      setMessageMenuId(null);
      setReactionMenuId(null);
      setStickerPickerOpen(false);
      setHighlightedMessageId(null);
      if (jumpHighlightTimerRef.current !== null) {
        window.clearTimeout(jumpHighlightTimerRef.current);
        jumpHighlightTimerRef.current = null;
      }
      setMessageMenuPosition({ left: 8, top: 8, ready: false });
      messageActionAnchorRefs.current.clear();
      messageActionTriggerRefs.current.clear();
      messageRowRefs.current.clear();
      setDismissedMentionStart(-1);
      setMentionActiveIndex(0);
      setComposerCaret(0);
      if (programmaticScrollTimerRef.current !== null) {
        window.clearTimeout(programmaticScrollTimerRef.current);
        programmaticScrollTimerRef.current = null;
        programmaticScrollRef.current = false;
      }
      if ((chat.unread ?? 0) > 0 && showUnreadDivider && unreadStartIndex >= 0) {
        stickToBottomRef.current = false;
        const frame = requestAnimationFrame(() => {
          messageVirtualizer.scrollToIndex(unreadStartIndex, { align: "start" });
          setShowScrollBottom(true);
        });
        return () => cancelAnimationFrame(frame);
      }
      stickToBottomRef.current = true;
    }
    if (!stickToBottomRef.current || !autoScrollNewMessages) return;
    const frame = requestAnimationFrame(() => scrollToBottom("auto"));
    return () => cancelAnimationFrame(frame);
  }, [chat.id, chat.unread, messages?.length, lastMessageId, lastMessageImage, showUnreadDivider, autoScrollNewMessages, scrollToBottom, unreadStartIndex, messageVirtualizer]);

  // Own sends always jump, whatever the scroll position or auto-scroll setting.
  const handledSentNonceRef = useRef(sentNonce);
  useEffect(() => {
    if (handledSentNonceRef.current === sentNonce) return;
    handledSentNonceRef.current = sentNonce;
    stickToBottomRef.current = true;
    requestAnimationFrame(() => scrollToBottom("auto"));
  }, [sentNonce, scrollToBottom]);

  const handleMessageScroll = () => {
    const stage = messageStageRef.current;
    if (!stage) return;
    const distanceFromBottom = stage.scrollHeight - stage.scrollTop - stage.clientHeight;
    const nearBottom = distanceFromBottom < 72;
    const nearTopWithHistory = stage.scrollTop <= 80
      && stage.scrollHeight - stage.clientHeight > 40
      && canLoadOlderHistory
      && historyHasMoreRef.current
      && historyLoadState === "idle";
    if (nearTopWithHistory && !programmaticScrollRef.current) {
      stickToBottomRef.current = false;
      void requestOlderMessages();
    }
    if (programmaticScrollRef.current) {
      if (nearBottom) {
        stickToBottomRef.current = true;
        setShowScrollBottom(false);
      }
      return;
    }
    if (nearBottom) {
      stickToBottomRef.current = true;
      setShowScrollBottom(false);
      if (markReadOnBottom && windowActive && (chat.unread ?? 0) > 0) onReadLatestRef.current(lastMessageId, lastMessageTime);
      return;
    }

    // Any non-programmatic movement away from the bottom is user intent. Do
    // not snap back while the user is browsing older messages.
    stickToBottomRef.current = false;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  useEffect(() => {
    if (!markReadOnBottom || !windowActive || (chat.unread ?? 0) <= 0 || !stickToBottomRef.current) return;
    const frame = requestAnimationFrame(() => {
      const stage = messageStageRef.current;
      if (!stage) return;
      const distanceFromBottom = stage.scrollHeight - stage.scrollTop - stage.clientHeight;
      if (distanceFromBottom < 72) onReadLatestRef.current(lastMessageId, lastMessageTime);
    });
    return () => cancelAnimationFrame(frame);
  }, [chat.id, chat.unread, lastMessageId, lastMessageTime, markReadOnBottom, windowActive]);

  // Opening a conversation acknowledges it even if the timeline did not need
  // to scroll (for example when the newest message already fits the viewport).
  // Mark read once per opened room, after the newest message id is known.
  useEffect(() => {
    if (openedChatRef.current === chat.id) return;
    if (!windowActive || (chat.unread ?? 0) <= 0) return;
    if (!lastMessageId || !/^\d+$/.test(lastMessageId)) return;
    openedChatRef.current = chat.id;
    const timer = window.setTimeout(() => {
      onReadLatestRef.current(lastMessageId, lastMessageTime);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [chat.id, chat.unread, lastMessageId, lastMessageTime, windowActive]);

  const stopFollowingBottom = () => {
    stickToBottomRef.current = false;
    programmaticScrollRef.current = false;
    if (programmaticScrollTimerRef.current !== null) {
      window.clearTimeout(programmaticScrollTimerRef.current);
      programmaticScrollTimerRef.current = null;
    }
    const stage = messageStageRef.current;
    if (!stage) return;
    const distanceFromBottom = stage.scrollHeight - stage.scrollTop - stage.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  const [dropActive, setDropActive] = useState(false);
  const dropDepthRef = useRef(0);
  const resetDrop = () => { dropDepthRef.current = 0; setDropActive(false); };
  const onDragEnter = (event: React.DragEvent) => {
    if (!hasFileDrag(event.dataTransfer)) return;
    event.preventDefault();
    dropDepthRef.current += 1;
    if (canSend) setDropActive(true);
  };
  const onDragOver = (event: React.DragEvent) => {
    if (!hasFileDrag(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = canSend ? "copy" : "none";
  };
  const onDragLeave = (event: React.DragEvent) => {
    if (!hasFileDrag(event.dataTransfer)) return;
    dropDepthRef.current = Math.max(0, dropDepthRef.current - 1);
    if (dropDepthRef.current === 0) setDropActive(false);
  };
  const onDrop = async (event: React.DragEvent) => {
    if (!hasFileDrag(event.dataTransfer)) return;
    event.preventDefault();
    resetDrop();
    if (!canSend) return;
    const { files, directories } = collectDroppedFiles(event.dataTransfer);
    if (directories.length) onDropError("โฟลเดอร์ส่งไม่ได้ ลากเฉพาะไฟล์");
    // Sent one after another so the outbox keeps the drop order.
    for (const file of files) {
      const path = window.lineyDesktop?.pathForFile?.(file) || undefined;
      await onImage(file, path);
    }
  };

  return (
    <main className={`conversation-panel ${dropActive ? "drop-active" : ""}`} onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={(event) => void onDrop(event)}>
      {dropActive ? <div className="drop-overlay" aria-hidden="true"><span>{t("วางไฟล์เพื่อส่ง")}</span></div> : null}
      <header className="conversation-header">
        <button className="conversation-back-button" type="button" aria-label={t("กลับไปยังรายการแชต")} title={t("กลับไปยังรายการแชต")} onClick={onBack}><ArrowLeft size={18} /></button>
        <div className="conversation-person">
          {chat.kind === "dm" && /^u[a-f0-9]{32}$/i.test(chat.id) ? (
            <button type="button" className="conversation-avatar-button" onClick={() => onOpenProfile(chat.id, chat.name, chat.avatarUrl)} title={t("ดูโปรไฟล์")} aria-label={t("ดูโปรไฟล์")}>
              <Avatar chat={chat} />
            </button>
          ) : <Avatar chat={chat} />}
          <div>
            <div className="conversation-title-row">
              <h2>{chat.name}</h2>
              {chat.kind === "openchat" && <span className="openchat-chip">{t("OpenChat")}</span>}
            </div>
            <span>{isLikelyBotChat(chat) ? t("บัญชีทางการ") : td(chat.detail ?? chat.subtitle)}</span>
            {transportVisible && (
              <span
                className="liney-transport-indicator"
                role="status"
                aria-live="polite"
                title={transportState === "connected" ? t("เชื่อมต่อ LINE PUSH แล้ว") : transportState === "reconnecting" ? t("กำลังเชื่อมต่อ LINE ใหม่") : transportState === "degraded" ? t("LINE รายงานข้อผิดพลาดของ message stream") : t("รอสถานะการเชื่อมต่อ LINE")}
                data-state={transportState}
              >
                <span className="liney-transport-indicator-dot" />
                {transportState === "connected" ? t("เชื่อมต่อแล้ว") : transportState === "reconnecting" ? t("กำลังเชื่อมต่อใหม่") : transportState === "degraded" ? t("พบปัญหาการซิงก์") : t("รอสถานะการเชื่อมต่อ")}
              </span>
            )}
          </div>
        </div>
        <div className="header-actions" ref={headerActionsRef}>
          <button className="icon-button" type="button" onClick={() => { setSearchOpen(true); window.requestAnimationFrame(() => searchInputRef.current?.focus()); }} title={t("ค้นหาในแชต")} aria-label={t("ค้นหาในแชต")}><Search size={18} /></button>
          <button className="icon-button call-action" onClick={onCall} title={callAvailable ? t("โทรเสียง") : t("สายเสียงยังไม่พร้อม")} aria-label={t("โทรเสียง")} disabled={!canSend || !callAvailable}><Phone size={18} /></button>
          <button className="icon-button video-action" onClick={onVideoCall} title={t("วิดีโอคอล")} aria-label={t("วิดีโอคอล")} disabled={!videoCalls || !callAvailable}><Video size={19} /></button>
          {(albumsAvailable || notesAvailable || manageAvailable || (canSend && (chat.kind === "group" || chat.kind === "openchat"))) ? (
            <div className="conversation-more">
              <button className="icon-button more-action" type="button" onClick={() => setHeaderMenuOpen((open) => !open)} aria-label={t("ตัวเลือกเพิ่มเติมของแชต")} aria-haspopup="menu" aria-expanded={headerMenuOpen} title={t("ตัวเลือกเพิ่มเติม")}><Ellipsis size={20} /></button>
              {headerMenuOpen ? (
                <div className="conversation-more-menu" role="menu" aria-label={t("ตัวเลือกของแชต")}>
                  {manageAvailable ? <button type="button" role="menuitem" onClick={() => { setHeaderMenuOpen(false); onManage(); }}><Info size={17} />{t("ข้อมูลและจัดการแชต")}</button> : null}
                  {albumsAvailable ? <button type="button" role="menuitem" onClick={() => { setHeaderMenuOpen(false); onAlbums(); }}><Image size={17} />{t("อัลบั้มรูปภาพ")}</button> : null}
                  {notesAvailable ? <button type="button" role="menuitem" onClick={() => { setHeaderMenuOpen(false); onNotes(); }}><Pencil size={17} />{t("โน้ต")}</button> : null}
                  {(chat.kind === "group" || chat.kind === "openchat") ? <button type="button" role="menuitem" className="danger" onClick={() => { setHeaderMenuOpen(false); onLeaveGroup(); }}><LogOut size={17} />{chat.kind === "openchat" ? t("ออกจากห้อง OpenChat") : t("ออกจากกลุ่ม")}</button> : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {searchOpen ? (
        <div className="conversation-search" role="search">
          <Search size={15} />
          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                stepSearch(event.shiftKey ? -1 : 1);
              } else if (event.key === "Escape") {
                event.preventDefault();
                setSearchOpen(false);
              }
            }}
            placeholder={t("ค้นหาข้อความในแชต")}
            aria-label={t("ค้นหาข้อความในแชต")}
            lang={language}
          />
          <span className="conversation-search-count">
            {searchBusy
              ? t("กำลังค้นหา…")
              : searchMatches.length
                ? t("{{current}} / {{total}}", { current: searchIndex + 1, total: searchMatches.length })
                : searchQuery.trim() ? t("ไม่พบข้อความ") : ""}
          </span>
          <button type="button" disabled={!searchMatches.length} onClick={() => stepSearch(-1)} title={t("ผลลัพธ์ก่อนหน้า")} aria-label={t("ผลลัพธ์ก่อนหน้า")}><ChevronUp size={15} /></button>
          <button type="button" disabled={!searchMatches.length} onClick={() => stepSearch(1)} title={t("ผลลัพธ์ถัดไป")} aria-label={t("ผลลัพธ์ถัดไป")}><ChevronDown size={15} /></button>
          <button type="button" onClick={() => setSearchOpen(false)} title={t("ปิดการค้นหา")} aria-label={t("ปิดการค้นหา")}><X size={15} /></button>
          {searchNotice ? <span className="conversation-search-notice" role="status">{searchNotice}</span> : null}
        </div>
      ) : null}

      <div className="message-stage-wrap">
      <div
        ref={messageStageRef}
         className={`message-stage ${empty ? "message-stage-empty" : ""}`}
        onScroll={handleMessageScroll}
        onWheel={(event) => {
          if (event.deltaY < 0) stopFollowingBottom();
        }}
        onTouchMove={(event) => {
          if (event.touches.length > 0) stopFollowingBottom();
        }}
        onPointerDown={(event) => {
          // Treat grabbing the native scrollbar as intentional history browsing.
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX >= rect.right - 18) stopFollowingBottom();
        }}
        onKeyDown={(event) => {
          if (["ArrowUp", "PageUp", "Home"].includes(event.key)) stopFollowingBottom();
        }}
        tabIndex={-1}
      >
        {historyLoadState !== "idle" ? (
          <div className={`history-page-status ${historyLoadState}`} role={historyLoadState === "error" ? "alert" : "status"} aria-live="polite">
            {historyLoadState === "loading" ? (
              <><LoaderCircle size={14} className="spin" /><span>{t("กำลังโหลดข้อความเก่า…")}</span></>
            ) : (
              <><span>{t("โหลดข้อความเก่าไม่สำเร็จ")}</span><button type="button" onClick={() => void requestOlderMessages()}>{t("ลองอีกครั้ง")}</button></>
            )}
          </div>
        ) : null}
        {canSend && chat.kind === "dm" && /^u[a-f0-9]{32}$/i.test(chat.id) && !lineSystemAccount && !chat.isOfficialAccount && !isLikelyBotChat(chat)
          ? <NotFriendBanner key={chat.id} mid={chat.id} onAddFriend={onAddFriend} />
          : null}
        {empty ? (
          <div className="conversation-empty-state">
            <div className="empty-logo"><img src="/liney-logo.png" alt="" /></div>
            <h3>{chat.name}</h3>
            <p>{td(chat.subtitle)}</p>
          </div>
        ) : messages === undefined ? (
          <div className="message-loading-state"><LoaderCircle size={22} className="spin" /><span>{t("กำลังโหลดข้อความ…")}</span></div>
        ) : messages.length === 0 ? (
          lineSystemAccount ? (
            <div className="history-empty-layout">
            <section className="official-client-only-state" role="status">
              <div className="official-client-icon"><ShieldCheck size={25} /></div>
              <h3>{t("ยังโหลดประวัติจาก LINE ไม่ได้")}</h3>
              <p>{t("LINE ส่งข้อมูลห้องและเวลาให้ แต่รอบนี้ไม่ส่งข้อความเก่าผ่าน history API ที่ Liney ใช้อยู่")}</p>
              <span>{t("ข้อความใหม่ที่ LINE ส่งให้ Liney ขณะออนไลน์จะแสดงและบันทึกได้")}</span>
            </section>
            </div>
          ) : historyUnavailable ? (
            <div className="history-empty-layout">
            <section className="official-client-only-state" role="status">
              <div className="official-client-icon"><Archive size={25} /></div>
              <h3>{unresolvedGroupArchive ? t("ข้อมูลกลุ่มเก่ายังไม่พร้อม") : missingRecentHistory ? t("ยังโหลดข้อความล่าสุดไม่ได้") : t("ไม่พบประวัติที่เปิดอ่านได้")}</h3>
              <p>{unresolvedGroupArchive
                ? t("Liney พบเพียงรหัสกลุ่มเก่าในแคช แต่ LINE ไม่ส่งชื่อ รูป หรือประวัติกลุ่มกลับมา ห้องนี้ยังถูกเก็บไว้ในเครื่องและแสดงในหมวดกลุ่มเก่าที่ข้อมูลไม่ครบ")
                : missingRecentHistory
                ? t("Liney ลองอ่านจาก cursor, recent window และ MessageBox แล้ว แต่ LINE ไม่ส่งข้อความกลับมา ถ้าเคยคุยผ่าน MID เก่า ให้ค้นหาประวัติในเครื่องด้านล่าง")
                : t("LINEJS ยังไม่ส่งข้อความเก่าของห้องนี้กลับมา และไม่มีข้อความที่กู้ได้จากแคชในเครื่อง")}</p>
              <span>{unresolvedGroupArchive
                ? t("Liney เก็บข้อมูลห้องนี้ไว้ แต่ยังไม่ยืนยันว่ากลุ่มยังเข้าถึงได้")
                : t("หาก LINE ส่งข้อความใหม่เข้ามาขณะ Liney ออนไลน์ ข้อความนั้นจะปรากฏและถูกบันทึกในเครื่อง")}</span>
              <button className="history-retry-button" type="button" onClick={onRetryHistory}><RefreshCw size={15} /> {t("ตรวจสอบประวัติอีกครั้ง")}</button>
              {missingRecentHistory ? (
                <>
                  {chat.kind === "dm" ? (
                    <button className="history-retry-button" type="button" onClick={() => void searchSavedHistoryCandidates()} disabled={historyRecoveryBusy}>
                      {historyRecoveryBusy && historyCandidates === null ? t("กำลังค้นหาประวัติในเครื่อง…") : t("ค้นหาประวัติจาก MID เก่า")}
                    </button>
                  ) : null}
                  {historyCandidates?.length ? (
                    <>
                      <span>{t("ผลค้นหาเป็นแชตที่มีสำเนาในเครื่อง ยังไม่ได้ยืนยันว่าเป็นคนเดียวกัน พิมพ์ชื่อเดิมหรือ MID แล้วเลือกแชตที่จำได้")}</span>
                      <input
                        className="identity-merge-search"
                        type="search"
                        value={historyCandidateQuery}
                        onChange={(event) => {
                          setHistoryCandidateQuery(event.target.value);
                          setHistoryCandidateId("");
                        }}
                        placeholder={t("ค้นหาชื่อแชตเดิมหรือ MID")}
                        aria-label={t("ค้นหาชื่อแชตเดิมหรือ MID")}
                        disabled={historyRecoveryBusy}
                      />
                      {normalizedHistoryCandidateQuery ? filteredHistoryCandidates.length ? (
                        <>
                          <select
                            className="identity-merge-select"
                            value={historyCandidateId}
                            onChange={(event) => setHistoryCandidateId(event.target.value)}
                            disabled={historyRecoveryBusy}
                            aria-label={t("เลือกแชตเก่าที่มีประวัติ")}
                          >
                            <option value="">{t("เลือกแชตเก่าที่ตรงกับคำค้น")}</option>
                            {filteredHistoryCandidates.map((candidate) => (
                              <option key={candidate.id} value={candidate.id}>
                                {candidate.name} · {t("{{count}} ข้อความ", { count: candidate.messageCount })}
                              </option>
                            ))}
                          </select>
                          <button className="history-retry-button" type="button" onClick={() => void mergeSavedHistoryCandidate()} disabled={!historyCandidateId || historyRecoveryBusy}>
                            {historyRecoveryBusy ? t("กำลังรวมประวัติ…") : t("รวมประวัติจากแชตนี้")}
                          </button>
                        </>
                      ) : (
                        <span>{t("ไม่พบแชตที่ตรงกับคำค้นในสำเนาที่เก็บไว้")}</span>
                      ) : (
                        <span>{t("พิมพ์ชื่อแชตเดิมเพื่อกรองรายการก่อนเลือก")}</span>
                      )}
                    </>
                  ) : historyCandidates ? (
                    <span>{t("ไม่พบประวัติข้อความจาก MID อื่นในเครื่อง")}</span>
                  ) : null}
                  {historyRecoveryError ? <span role="alert">{historyRecoveryError}</span> : null}
                </>
              ) : null}
            </section>
            </div>
          ) : (
            <div className="message-list-empty-state">
              <MessageCircle size={24} />
              <strong>{neverChatted ? t("ยังไม่เคยคุยกัน") : t("ยังไม่มีข้อความ")}</strong>
              <span>{neverChatted ? t("ส่งข้อความแรกถึง {{name}} เพื่อเริ่มการสนทนา", { name: chat.name }) : t("ส่งข้อความแรกเพื่อเริ่มการสนทนา")}</span>
            </div>
          )
        ) : (
          <>
            {e2eeDecodeErrors ? (
              <div className="e2ee-key-banner" role="alert">
                <ShieldAlert size={16} />
                <div className="e2ee-key-copy">
                  <strong>{t("มีข้อความในแชตนี้ที่ถอดรหัสไม่ได้")}</strong>
                  <span>{e2eeKeyMissing
                    ? t("เครื่องนี้ยังไม่มีคีย์ที่ LINE ใช้เข้ารหัสข้อความนี้ รับคีย์ E2EE จากมือถือเพื่ออ่านข้อความ")
                    : t("ลองรับคีย์ E2EE จากมือถืออีกครั้งเพื่ออ่านข้อความ")}</span>
                </div>
                <button type="button" className="e2ee-key-action" onClick={onImportE2EEKeys}>
                  <QrCode size={14} /> {t("รับคีย์จากมือถือ")}
                </button>
              </div>
            ) : null}
            {historyUnavailable && !lineSystemAccount ? (
              <div className="official-history-banner" role="status">
                <ShieldCheck size={15} />
                <span><strong>{t("โหมดสด")}</strong> · {t("อ่านประวัติเก่าบางส่วนไม่ได้ แต่ข้อความใหม่ใน Liney ใช้งานได้ตามปกติ")}</span>
              </div>
            ) : null}
            <div className="date-divider"><span>{t("ล่าสุด")}</span></div>
            <div
              className="virtual-message-list"
              style={{ height: `${messageVirtualizer.getTotalSize()}px`, position: "relative", width: "100%" }}
            >
            {messageVirtualizer.getVirtualItems().map((virtualItem) => {
              const index = virtualItem.index;
              const message = messages[index];
              const showMessageText = hasUserVisibleMessageText(message);
              const isSystemEvent = Number(message.contentType ?? 0) === 18 && !message.rich;
              const systemActorMid = isSystemEvent ? String(message.senderId ?? "") : "";
              const systemActorClickable = Boolean(systemActorMid && /^[up][a-f0-9]{32}$/i.test(systemActorMid));
              const fileState = fileOpenState[message.id];
              const attachmentExpired = attachmentExpiresAt(message) > 0 && Date.now() > attachmentExpiresAt(message);
              const mentions = messageMentions(message);
              const inlineEmoji = parseInlineEmoji(message.text, message.raw);
              return (
              <div
                key={`message-wrap-${message.id}`}
                ref={messageVirtualizer.measureElement}
                data-index={virtualItem.index}
                className="message-wrap"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${virtualItem.start}px)`,
                }}
              >
                {showUnreadDivider && index === unreadStartIndex ? (
                  <div ref={unreadDividerRef} className="unread-divider"><span>{t("ข้อความใหม่")}</span></div>
                ) : null}
              <div
                key={message.id}
                ref={(element) => {
                  if (element) messageRowRefs.current.set(message.id, element);
                  else messageRowRefs.current.delete(message.id);
                }}
                className={`message-row ${message.author === "me" ? "mine" : "theirs"} ${isSystemEvent ? "is-system" : ""} ${highlightedMessageId === message.id ? "notification-target" : ""}`}
              >
                {message.author === "them" ? <MessageAvatar message={message} chat={chat} onOpenProfile={onOpenProfile} /> : null}
                <div className="message-cluster">
                  <MessageSenderLabel message={message} chat={chat} onOpenOfficialMessage={onOpenOfficialMessage} onMention={tagSender} onOpenProfile={onOpenProfile} />
                  <div
                    className="message-action-anchor"
                    onContextMenu={(event) => {
                      // A selection, link or field keeps the native Cut/Copy/Paste menu.
                      if (message.unsent || message.status === "sending") return;
                      if (window.getSelection()?.toString() || (event.target as HTMLElement).closest("a, input, textarea")) return;
                      event.preventDefault();
                      setMessageMenuPosition({ left: 8, top: 8, ready: false });
                      setMessageMenuId(message.id);
                      setReactionMenuId(null);
                    }}
                    ref={(element) => {
                      if (element) messageActionAnchorRefs.current.set(message.id, element);
                      else messageActionAnchorRefs.current.delete(message.id);
                    }}
                  >
                    {message.replyTo ? (
                      <div
                        className={`reply-reference${message.replyTo.id || message.replyToId ? " is-clickable" : ""}`}
                        role={message.replyTo.id || message.replyToId ? "button" : undefined}
                        tabIndex={message.replyTo.id || message.replyToId ? 0 : undefined}
                        title={message.replyTo.id || message.replyToId ? t("ไปยังข้อความต้นฉบับ") : undefined}
                        onClick={() => requestReplyJump(message.replyTo?.id || message.replyToId)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            requestReplyJump(message.replyTo?.id || message.replyToId);
                          }
                        }}
                      >
                        <Reply size={14} />
                        <div>
                          <strong>{message.replyTo.author === "me" ? t("คุณ") : message.replyTo.senderName || t("ข้อความที่ตอบกลับ")}</strong>
                          <span>{td(message.replyTo.text || "ข้อความ")}</span>
                        </div>
                      </div>
                    ) : null}
                    {message.forwarded ? <span className="message-forwarded-label">{t("ส่งต่อ")}</span> : null}
                    {message.unsent ? (
                      <div className="bubble bubble-unsent"><Undo2 size={14} /><span>{t("ยกเลิกข้อความแล้ว")}</span></div>
                    ) : (
                      <>
                        {message.rich || message.flex ? (
                          <div className="liney-raw-message">
                            {developerFlexRaw && <button type="button" className="liney-raw-toggle" onClick={() => toggleRawMessage(message.id)} aria-pressed={!rawMessageIds.has(message.id)}>
                              {rawMessageIds.has(message.id) ? t("แสดง Raw JSON") : t("แสดง Flex / Rich")}
                            </button>}
                            {developerFlexRaw && !rawMessageIds.has(message.id) ? (
                              <div className="liney-raw-inspector">
                                <div className="liney-raw-actions">
                                  <span>{message.raw != null ? t("ข้อมูล LINE ต้นฉบับ") : t("ข้อความที่แยกวิเคราะห์ (ไม่มีข้อมูลต้นฉบับ)")}</span>
                                  <button type="button" onClick={() => void navigator.clipboard.writeText(JSON.stringify(message.raw ?? message.rich ?? message.flex, null, 2))}>{t("คัดลอก JSON")}</button>
                                </div>
                                <pre className="liney-raw-json">{JSON.stringify(message.raw ?? message.rich ?? message.flex, null, 2)}</pre>
                                {message.raw != null ? <details><summary>{t("Flex / Rich ที่แยกวิเคราะห์")}</summary><pre className="liney-raw-json">{JSON.stringify(message.rich ?? message.flex, null, 2)}</pre></details> : null}
                              </div>
                            ) : message.rich ? (
                              <RichMessage data={message.rich} messageId={message.id} chatId={chat.id} kind={chat.kind} onAction={onFlexAction} onOpenOriginal={() => onOpenOfficialMessage(message)} />
                            ) : message.flex ? (
                              <FlexMessage data={message.flex} onAction={onFlexAction} />
                            ) : null}
                          </div>
                        ) : null}
                        {!message.rich && message.stickerUrl ? <StickerImage key={message.stickerUrl} src={message.stickerUrl} /> : null}
                        {!message.rich && message.emojiUrl ? <img className="message-line-emoji" src={message.emojiUrl} alt="LINE Emoji" loading="lazy" referrerPolicy="no-referrer" /> : null}
                        {!message.rich && message.image ? (
                          message.image === "food" ? <FoodCard /> : <button className="message-image-button" type="button" title={t("เปิดดูรูปภาพ")} onClick={() => onViewImage(message)}><img className="message-image" src={message.image} alt={t("รูปภาพ")} /></button>
                        ) : null}
                        {!message.rich && Number(message.contentType ?? 0) === 2 ? (
                          <VideoMessage
                            message={message}
                            state={videoMessageState[`${chat.id}:${message.id}`]}
                            onPlay={() => void playVideoMessage(message)}
                          />
                        ) : null}
                          {message.contentType === 6 ? (
                            <CallHistoryCard data={message.call ?? { durationMs: 0, result: "", cause: "", status: "unknown" }} />
                          ) : !message.rich && message.postNotification ? (
                            <PostNotificationCard data={message.postNotification} onOpenAlbum={onOpenAlbum} />
                         ) : !message.rich && showMessageText ? (
                           <div
                             className={`bubble ${message.status === "error" ? "bubble-error" : ""} ${systemActorClickable ? "is-clickable" : ""}`}
                             role={systemActorClickable ? "button" : undefined}
                             tabIndex={systemActorClickable ? 0 : undefined}
                             title={systemActorClickable ? t("ดูโปรไฟล์") : undefined}
                             onClick={systemActorClickable
                               ? () => onOpenProfile(systemActorMid, message.senderName, message.senderAvatarUrl)
                               : undefined}
                             onKeyDown={systemActorClickable
                               ? (event) => {
                                   if (event.key !== "Enter" && event.key !== " ") return;
                                   event.preventDefault();
                                   onOpenProfile(systemActorMid, message.senderName, message.senderAvatarUrl);
                                 }
                               : undefined}
                           ><MessageTextWithLinks text={mentions.length || inlineEmoji.length ? message.text! : td(message.text!)} mentions={mentions} emoji={inlineEmoji} onMentionClick={(mid, name) => onOpenProfile(mid, name)} /></div>
                         ) : null}
                          {showMessageText && message.status !== "sending" ? <LinkPreviewFor text={message.text!} /> : null}
                          {message.contentType === 14 && !message.rich ? (
                            <button
                              type="button"
                              className={`bubble bubble-file ${fileState?.error ? "has-error" : ""}`}
                              onClick={() => void openFileAttachment(message)}
                              disabled={Boolean(fileState?.busy)}
                              title={fileState?.error ? td(fileState.error) : t("เปิดไฟล์ด้วยแอปเริ่มต้น")}
                            >
                              <Paperclip size={16} />
                              <span className="bubble-file-name">{message.filename || t("ไฟล์แนบ")}</span>
                              <span className="bubble-file-state">
                                {fileState?.error
                                  ? td(fileState.error)
                                  : fileState?.busy
                                    ? t("กำลังดาวน์โหลด…")
                                    : attachmentExpired
                                      ? t("หมดอายุ")
                                      : t("เปิดไฟล์")}
                              </span>
                            </button>
                          ) : null}
                          {!message.rich && !message.flex && !message.stickerUrl && !message.emojiUrl
                            && !message.image && !message.postNotification && !message.call && !showMessageText
                            && message.contentType !== 14 && Number(message.contentType ?? 0) !== 2
                            && (Boolean(message.filename)
                              || [1, 3, 14].includes(Number(message.contentType ?? 0))
                              || (message.author === "me" && (message.status === "error" || message.status === "unknown"))) ? (
                              <div className="bubble bubble-media-fallback">
                                {message.filename
                                  ? td(mediaLabel(Number(message.contentType || 14), message.filename))
                                  : [1, 2, 3, 14].includes(Number(message.contentType ?? 0))
                                    ? td(mediaLabel(Number(message.contentType), ""))
                                    : Number(message.contentType) === 7
                                      ? t("สติกเกอร์")
                                      : t("ไม่มีรายละเอียดข้อความที่บันทึกไว้")}
                              </div>
                            ) : null}
                          <OfficialMessageFallback message={message} chat={chat} onOpenOfficialMessage={onOpenOfficialMessage} />
                      </>
                    )}
                    {message.status !== "sending" ? (
                      <>
                        <button
                          className="message-action-trigger"
                          type="button"
                          title={t("การกระทำกับข้อความ")}
                          aria-label={t("การกระทำกับข้อความ")}
                          ref={(element) => {
                            if (element) messageActionTriggerRefs.current.set(message.id, element);
                            else messageActionTriggerRefs.current.delete(message.id);
                          }}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => {
                            event.stopPropagation();
                            setMessageMenuPosition({ left: 8, top: 8, ready: false });
                            setMessageMenuId((current) => current === message.id ? null : message.id);
                            setReactionMenuId(null);
                          }}
                        >
                          <Ellipsis size={16} />
                        </button>
                      </>
                    ) : null}
                  </div>
                  <div className="message-meta">
                    {message.reaction && <button className="reaction-pill">{message.reaction}</button>}
                    {message.reactions?.map((reaction) => {
                      const option = reactionOptions.find((item) => item.type === reaction.type);
                      const label = option ? t(option.label) : t("รีแอคชั่น");
                      return (
                        <button
                          key={reaction.type}
                          className={`reaction-pill ${reaction.mine ? "active" : ""}`}
                          type="button"
                          title={`${label} · ${t("เปลี่ยนรีแอคชั่น")}`}
                          aria-label={`${label} ${reaction.count}`}
                          onClick={() => {
                            setMessageMenuId(message.id);
                            setReactionMenuId(message.id);
                          }}
                        >
                          {option?.emoji ?? label} {reaction.count}
                        </button>
                      );
                    })}
                    {message.status === "sending" ? (
                      <>
                        <span className="send-state">
                          {mediaProgress[message.id]?.total
                            ? `${mediaProgress[message.id].phase === "reading" ? t("กำลังเตรียม") : t("กำลังส่ง")} ${Math.min(100, Math.round((mediaProgress[message.id].done / mediaProgress[message.id].total) * 100))}%`
                            : t("กำลังส่ง…")}
                        </span>
                        {message.contentType && message.contentType > 0 ? <button className="message-retry" type="button" onClick={() => onCancelMedia(message.id)}>{t("ยกเลิก")}</button> : null}
                      </>
                    ) : null}
                    {message.status === "error" || message.status === "unknown" ? (
                      <>
                        <span className="send-state send-error">{message.status === "unknown" ? t("ตรวจสอบสถานะการส่ง") : t("ส่งไม่สำเร็จ")}</span>
                        {message.sendError ? <span className="send-error-detail" title={td(message.sendError)}>{td(message.sendError)}</span> : null}
                        {message.sendError?.includes("ต้องเชื่อมบัญชี LINE ใหม่")
                          ? <span className="send-error-detail">{t("เชื่อมบัญชีใหม่ก่อน แล้วค่อยลองส่งอีกครั้ง")}</span>
                          : <button className="message-retry" type="button" onClick={() => onRetry(message.id)}>{t("ลองใหม่")}</button>}
                      </>
                    ) : null}
                    {message.edited && !message.unsent ? <span className="message-edited">{t("แก้ไขแล้ว")}</span> : null}
                    {message.author === "me" && (message.readByPeer || (message.readCount ?? 0) > 0) ? (
                      <span className="message-read-receipt">
                        {showReadCount && (message.readCount ?? 0) > 1 ? t("อ่านแล้ว {{count}} คน", { count: message.readCount ?? 0 }) : t("อ่านแล้ว")}
                      </span>
                    ) : null}
                    <time>{message.time}</time>
                  </div>
                </div>
              </div>
              </div>
            );
            })}
            </div>
          </>
        )}
      </div>
      <AnimatePresence>
        {showScrollBottom && !empty ? (
          <motion.button
            className="scroll-bottom-button"
            type="button"
            title={t("ไปข้อความล่าสุด")}
            aria-label={t("ไปข้อความล่าสุด")}
            initial={{ opacity: 0, y: 8, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.92 }}
            onClick={() => scrollToBottom("smooth")}
          >
            <ChevronDown size={20} strokeWidth={2.3} />
          </motion.button>
        ) : null}
      </AnimatePresence>
      {replyJumpNotice ? <div className="reply-jump-toast" role="status">{replyJumpNotice}</div> : null}
      {activeMenuMessage && typeof document !== "undefined" ? createPortal(
        <div
          ref={messageMenuRef}
          className="message-action-menu"
          style={{
            left: messageMenuPosition.left,
            top: messageMenuPosition.top,
            visibility: messageMenuPosition.ready ? "visible" : "hidden",
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {reactionMenuId === activeMenuMessage.id ? (
            <>
              <div className="message-action-menu-title">{t("รีแอคชั่น")}</div>
              <div className="reaction-picker">
                {reactionOptions.map((option) => (
                  <button
                    key={option.type}
                    type="button"
                    className="reaction-choice"
                    title={t(option.label)}
                    aria-label={t(option.label)}
                    onClick={() => {
                      setMessageMenuId(null);
                      setReactionMenuId(null);
                      void onReact(activeMenuMessage, option.type);
                    }}
                  >
                    <span aria-hidden="true">{option.emoji}</span>
                  </button>
                ))}
              </div>
              <button className="message-action-back" type="button" onClick={() => setReactionMenuId(null)}>{t("กลับ")}</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setReactionMenuId(activeMenuMessage.id)}><Smile size={15} />{t("รีแอคชั่น")}</button>
              <button type="button" onClick={() => { setMessageMenuId(null); onReply(activeMenuMessage); }}><Reply size={15} />{t("ตอบกลับ")}</button>
              {activeMenuMessage.text ? (
                <button type="button" onClick={() => { setMessageMenuId(null); void navigator.clipboard.writeText(activeMenuMessage.text ?? ""); }}><Copy size={15} />{t("คัดลอก")}</button>
              ) : null}
              {lineyEngine.isNative && (Boolean(activeMenuMessage.image && activeMenuMessage.image !== "food") || [1, 2, 3, 14].includes(Number(activeMenuMessage.contentType ?? 0))) && !activeMenuMessage.rich && !activeMenuMessage.unsent ? (
                <button type="button" onClick={() => { setMessageMenuId(null); void saveMessageAs(activeMenuMessage); }}><Download size={15} />{t("บันทึกเป็น…")}</button>
              ) : null}
              {isForwardableMessage(activeMenuMessage) ? (
                <button type="button" onClick={() => { setMessageMenuId(null); onForward(activeMenuMessage); }}><Forward size={15} />{t("ส่งต่อ")}</button>
              ) : null}
              <button type="button" onClick={() => { setMessageMenuId(null); void onDeleteForMe(activeMenuMessage); }}><Trash size={15} />{t("ลบเฉพาะคุณ")}</button>
              {activeMenuMessage.author === "me" && activeMenuMessage.status === "sent" ? (
                <button className="danger-action" type="button" onClick={() => { setMessageMenuId(null); void onUnsend(activeMenuMessage); }}><Undo2 size={15} />{t("ยกเลิกข้อความ")}</button>
              ) : null}
            </>
          )}
        </div>,
        document.body,
      ) : null}
      </div>

      <div className="conversation-composer">
        {replyTarget ? (
          <div className="reply-composer-bar">
            <Reply size={15} />
            <div>
              <strong>{t("ตอบกลับ {{name}}", { name: replyTarget.author === "me" ? t("คุณ") : replyTarget.senderName || t("ข้อความ") })}</strong>
              <span>{td(replyTarget.text || "ข้อความ")}</span>
            </div>
            <button type="button" title={t("ยกเลิกการตอบกลับ")} aria-label={t("ยกเลิกการตอบกลับ")} onClick={onCancelReply}><X size={15} /></button>
          </div>
        ) : null}
      <div className={`composer-area ${!canSend ? "composer-disabled" : ""}`}>
        <div className="composer-tools">
          <button className="plain-icon" disabled={!canSend} onClick={() => lineyEngine.isNative ? void onPickImage() : fileInputRef.current?.click()} title={t("ส่งไฟล์")}><Paperclip size={19} /></button>
          <button className="plain-icon" disabled={!canSend} onClick={() => lineyEngine.isNative ? void onPickImage() : fileInputRef.current?.click()} title={t("ส่งรูปภาพ")}><Image size={19} /></button>
          <input
            ref={fileInputRef}
            className="hidden-file-input"
            type="file"
            accept="image/*,video/*,audio/*,.pdf,.zip,.txt,.doc,.docx,.xls,.xlsx"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.currentTarget.value = "";
              if (file) void onImage(file);
            }}
          />
          <button
            className={`plain-icon ${stickerPickerOpen ? "active" : ""}`}
            data-sticker-toggle
            disabled={!canSend}
            type="button"
            title={t("สติกเกอร์และ LINE Emoji")}
            aria-label={t("สติกเกอร์และ LINE Emoji")}
            onClick={() => {
              if (!stickerPickerOpen) setStickerPickerLoading(true);
              setStickerPickerOpen((open) => !open);
            }}
          ><Smile size={19} /></button>
        </div>
        <textarea
          ref={composerRef}
          value={composer}
          onChange={(e) => {
            const value = e.target.value;
            const caret = e.target.selectionStart;
            setComposerCaret(caret);
            setMentionActiveIndex(0);
            // Re-arm the picker once the trigger is gone, so deleting "@" and
            // typing it again after Escape opens the list again.
            if (!mentionQueryAt(value, caret)) setDismissedMentionStart(-1);
            onComposer(value);
          }}
          onSelect={(e) => {
            const caret = e.currentTarget.selectionStart;
            setComposerCaret(caret);
            if (!mentionQueryAt(e.currentTarget.value, caret)) setDismissedMentionStart(-1);
          }}
          onBlur={() => {
            // Clicking away closes the picker; option buttons prevent the blur.
            if (mentionTrigger) setDismissedMentionStart(mentionTrigger.start);
          }}
          lang={language}
          onCompositionStart={() => { imeComposingRef.current = true; }}
          onCompositionEnd={() => {
            // Keep a synchronous ref for the keydown that may immediately
            // follow compositionend on some IME/browser event sequences.
            imeComposingRef.current = false;
          }}
          onKeyDown={(e) => {
            const isImeProcessKey = e.nativeEvent.key === "Process";
            const composing = imeComposingRef.current || e.nativeEvent.isComposing
              || e.nativeEvent.keyCode === 229 || isImeProcessKey;
            if (mentionOpen && !composing) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setMentionActiveIndex((index) => (index + 1) % mentionOptions.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setMentionActiveIndex((index) => (index - 1 + mentionOptions.length) % mentionOptions.length);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                if (mentionTrigger) setDismissedMentionStart(mentionTrigger.start);
                return;
              }
              if ((e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) || e.key === "Tab") {
                e.preventDefault();
                if (activeMention) chooseMention(activeMention);
                return;
              }
            }
            if (isSendShortcut(sendKey, e)) {
              // Do not preventDefault: the IME needs this Enter to commit.
              if (composing) return;
              e.preventDefault();
              void onSend();
              return;
            }
            // Leave Ctrl/Meta+A/C/V/X and other modified shortcuts to native editing.
            if (e.ctrlKey || e.metaKey || e.altKey) return;
          }}
          onPaste={(event) => {
            if (!canSend) return;
            const image = clipboardImageFromData(event.clipboardData);
            if (image) {
              event.preventDefault();
              void onImage(image);
              return;
            }
            const hasImageType = Array.from(event.clipboardData.types)
              .some((type) => type.toLowerCase().startsWith("image/"));
            if (hasImageType && lineyEngine.isNative) {
              event.preventDefault();
              void onNativeImage();
              return;
            }
            // Some Linux clipboard providers expose no image item at all.
            // Probe the native clipboard only when there is no text payload so
            // normal text paste remains untouched.
            if (lineyEngine.isNative && !event.clipboardData.getData("text/plain")) {
              void onNativeImage(false);
            }
          }}
          placeholder={canSend ? t("ส่งข้อความถึง {{name}}", { name: chat.name }) : t("เข้าสู่ระบบ LINE เพื่อเริ่มแชต")}
          rows={1}
          disabled={!canSend}
        />
        <button className={`send-button ${composer.trim() && canSend ? "enabled" : ""}`} onClick={() => void onSend()} disabled={!composer.trim() || !canSend}>
          <Send size={18} />
        </button>
        {mentionOpen ? (
          <div className="mention-picker" role="listbox" aria-label={t("แท็กสมาชิกในกลุ่ม")}>
            {mentionOptions.map((option, index) => (
              <button
                key={option.mid}
                type="button"
                role="option"
                aria-selected={activeMention?.mid === option.mid}
                className={`mention-option${activeMention?.mid === option.mid ? " active" : ""}`}
                // Keep the caret in the composer while the pointer is down.
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setMentionActiveIndex(index)}
                onClick={() => chooseMention(option)}
              >
                <span className="avatar mention-option-avatar" style={{ "--avatar-color": senderAccent(option.mid) } as React.CSSProperties}>
                  {option.avatarUrl
                    ? <RemoteImage src={option.avatarUrl} alt={option.name} loading="lazy" fallback={initials(option.name)} />
                    : initials(option.name)}
                </span>
                <strong>{option.name}</strong>
              </button>
            ))}
          </div>
        ) : null}
        {stickerPickerOpen ? (
          <div className="sticker-picker" ref={stickerPickerRef} role="dialog" aria-label={t("เลือกสติกเกอร์หรือ LINE Emoji")}>
            <div className="sticker-picker-title"><strong>{t("สติกเกอร์ของคุณ")}</strong><button type="button" title={t("ปิด")} onClick={() => setStickerPickerOpen(false)}><X size={15} /></button></div>
            <div className="sticker-picker-tabs"><button className={pickerTab === "sticker" ? "active" : ""} type="button" onClick={() => setPickerTab("sticker")}>{t("สติกเกอร์")}</button><button className={pickerTab === "emoji" ? "active" : ""} type="button" onClick={() => setPickerTab("emoji")}>LINE Emoji</button></div>
            {stickerPickerLoading ? <div className="sticker-picker-empty">{t("กำลังโหลดคลัง…")}</div> : null}
            {!stickerPickerLoading && pickerTab === "sticker" && stickerPacks.length === 0 ? <div className="sticker-picker-empty">{t("ไม่พบสติกเกอร์ที่บัญชีนี้เป็นเจ้าของ")}</div> : null}
            {!stickerPickerLoading && pickerTab === "sticker" && selectedStickerPack ? <div className="sticker-chooser"><section className="sticker-pack-page"><div className="sticker-pack-label"><span>{selectedStickerPack[0] === RECENT_STICKER_PACK_ID ? t("ล่าสุด") : t("แพ็ก #{{id}}", { id: selectedStickerPack[0] })}</span><small>{selectedStickerPack[0] === RECENT_STICKER_PACK_ID ? t("{{count}} ตัว", { count: selectedStickerPack[1].length }) : t("{{count}} ตัว · ของคุณ", { count: selectedStickerPack[1].length })}</small></div><div className="sticker-picker-grid">{selectedStickerPack[1].map((sticker) => { const src = `https://stickershop.line-scdn.net/stickershop/v1/sticker/${encodeURIComponent(sticker.stickerId)}/android/${sticker.option === "A" ? "sticker_animation.png" : "sticker.png"}`; const stickerKey = `${sticker.packageId}:${sticker.stickerId}`; return <button key={stickerKey} type="button" className={sentFlashKey === stickerKey ? "sent-flash" : ""} title={t("ส่งสติกเกอร์ของคุณ")} onClick={() => sendFromPicker(stickerKey, () => onSendSticker(sticker), sticker)}><StickerImage src={src} className="sticker-picker-image" fallback={<span className="sticker-picker-unavailable">{t("ไม่พร้อม")}</span>} /></button>; })}</div></section><div className="sticker-pack-tabs" role="tablist" aria-label={t("แพ็กสติกเกอร์")}>{stickerPacks.map(([packageId, stickers]) => { const first = stickers[0]; const fallback = first ? <StickerImage src={`https://stickershop.line-scdn.net/stickershop/v1/sticker/${encodeURIComponent(first.stickerId)}/android/${first.option === "A" ? "sticker_animation.png" : "sticker.png"}`} className="sticker-pack-tab-image" fallback={<span className="sticker-picker-unavailable">{t("ไม่พร้อม")}</span>} /> : <span className="sticker-picker-unavailable">{t("ไม่พร้อม")}</span>; if (packageId === RECENT_STICKER_PACK_ID) return <button key={packageId} className={packageId === selectedStickerPack[0] ? "active" : ""} role="tab" aria-selected={packageId === selectedStickerPack[0]} type="button" title={t("ล่าสุด")} onClick={() => setSelectedStickerPackId(packageId)}><Clock size={18} /></button>; return <button key={packageId} className={packageId === selectedStickerPack[0] ? "active" : ""} role="tab" aria-selected={packageId === selectedStickerPack[0]} type="button" title={`แพ็ก #${packageId}`} onClick={() => setSelectedStickerPackId(packageId)}><StickerPackCover packageId={packageId} fallback={fallback} /></button>; })}</div></div> : null}
            {!stickerPickerLoading && pickerTab === "emoji" ? <div className="sticker-chooser">
              <section className="sticker-pack-page">
                {activeEmojiPackId === BASIC_EMOJI_PACK_ID || !selectedEmojiPack ? <>
                  <div className="sticker-pack-label"><span>{t("LINE Emoji พื้นฐาน")}</span><small>{t("ใช้ได้ทุกบัญชี")}</small></div>
                  <div className="sticker-picker-grid emoji-picker-grid basic-emoji-grid">{BASIC_EMOJI.map((emoji) => <button key={emoji} type="button" title={t("แทรก emoji")} onClick={() => onInsertText(emoji)}><span className="basic-emoji-glyph">{emoji}</span></button>)}</div>
                </> : <>
                  <div className="sticker-pack-label"><span>LINE Emoji #{selectedEmojiPack[0]}</span><small>{selectedEmojiPack[1].some((item) => item.owned) ? t("ของคุณ") : t("พบในแชต")}</small></div>
                  <div className="sticker-picker-grid emoji-picker-grid">{selectedEmojiPack[1].map((item) => { const src = lineEmojiUrl(item); return <button key={`${item.productId}:${item.sticonId}`} type="button" className={sentFlashKey === `e:${item.productId}:${item.sticonId}` ? "sent-flash" : ""} title={`ส่ง LINE Emoji · ${item.owned ? t("ของคุณ") : t("พบในแชต")}`} onClick={() => sendFromPicker(`e:${item.productId}:${item.sticonId}`, () => onSendEmoji(item))}><img src={src} alt="LINE Emoji" loading="lazy" referrerPolicy="no-referrer" /></button>; })}</div>
                </>}
              </section>
              {emojiPackTabs}
            </div> : null}
          </div>
        ) : null}
      </div>
      </div>
    </main>
  );
}

function TimelineConversation({
  emptyFallback = false,
  ...props
}: Omit<Parameters<typeof Conversation>[0], "messages"> & { emptyFallback?: boolean }) {
  const timeline = useTimelineRoom(props.chat.id);
  const messages = props.chat.id === "__liney__"
    ? []
    : timeline ?? (emptyFallback ? [] : undefined);
  return <Conversation {...props} messages={messages} />;
}

function UserProfileModal({
  mid,
  fallbackName,
  fallbackAvatarUrl,
  isFriend = false,
  canCall = false,
  videoCalls = false,
  onMessage,
  onCall,
  onVideoCall,
  onAddFriend,
  onClose,
}: {
  mid: string;
  fallbackName?: string;
  fallbackAvatarUrl?: string;
  isFriend?: boolean;
  canCall?: boolean;
  videoCalls?: boolean;
  onMessage?: () => void;
  onCall?: () => void;
  onVideoCall?: () => void;
  onAddFriend?: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { t, td } = useAppTranslation();
  const [profile, setProfile] = useState<{ id: string; name: string; avatarUrl?: string; isOfficialAccount?: boolean } | null>(null);
  const [error, setError] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendAdded, setFriendAdded] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let valid = true;
    setProfile(null);
    setError("");
    setAvatarFailed(false);
    void lineyEngine.request<{ id: string; name: string; avatarUrl?: string; isOfficialAccount?: boolean }>(
      "user.profile",
      { mid, fallbackName: fallbackName || "", fallbackAvatarUrl: fallbackAvatarUrl || "" },
      20_000,
    ).then((value) => {
      if (valid) setProfile(value);
    }).catch((reason) => {
      if (valid) setError(reason instanceof Error ? reason.message : String(reason));
    });
    return () => { valid = false; };
  }, [mid]);

  const name = profile?.name || fallbackName || t("ผู้ใช้ LINE");
  const canAddFriend = Boolean(onAddFriend) && !isFriend && /^u[a-f0-9]{32}$/i.test(mid);

  async function addFriend() {
    if (!onAddFriend || friendBusy || friendAdded) return;
    setFriendBusy(true);
    setActionError("");
    try {
      await onAddFriend();
      setFriendAdded(true);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setFriendBusy(false);
    }
  }

  async function copyMid() {
    try {
      await navigator.clipboard.writeText(mid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be denied; the MID stays visible for manual copy.
    }
  }

  return (
    <div className="modal-backdrop user-profile-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="user-profile-card" role="dialog" aria-modal="true" aria-labelledby="user-profile-title">
        <button className="user-profile-close" type="button" onClick={onClose} aria-label={t("ปิด")}><X size={18} /></button>
        <div className="user-profile-avatar">
          {(profile?.avatarUrl || fallbackAvatarUrl) && !avatarFailed
            ? <img src={profile?.avatarUrl || fallbackAvatarUrl} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} />
            : <span>{initials(name)}</span>}
        </div>
        <h2 id="user-profile-title">{name}</h2>
        {profile?.isOfficialAccount ? <span className="user-profile-badge">{t("บัญชีทางการ")}</span> : null}
        <p className="user-profile-mid">{mid}</p>
        {error || actionError ? <p className="user-profile-error" role="alert">{td(error || actionError)}</p> : null}
        {onMessage || canCall || canAddFriend ? (
          <div className="user-profile-actions user-profile-primary-actions">
            {onMessage ? <button type="button" className="liney-button liney-button-primary" onClick={onMessage}><MessageCircle size={15} /> {t("ส่งข้อความ")}</button> : null}
            {canCall ? <button type="button" className="liney-button liney-button-primary" onClick={() => onCall?.()}><Phone size={15} /> {t("โทรเสียง")}</button> : null}
            {canCall ? <button type="button" className="liney-button liney-button-secondary" disabled={!videoCalls} onClick={onVideoCall} title={videoCalls ? t("วิดีโอคอล") : t("ปิดวิดีโอคอลอยู่ในตั้งค่าการโทร")}><Video size={16} /> {t("วิดีโอคอล")}</button> : null}
            {canAddFriend ? (
              <button type="button" className="liney-button liney-button-secondary" disabled={friendBusy || friendAdded} onClick={() => void addFriend()}>
                {friendBusy ? <LoaderCircle size={15} className="spin" /> : <UserRoundPlus size={15} />}
                {friendAdded ? t("เพิ่มเพื่อนแล้ว") : friendBusy ? t("กำลังเพิ่ม…") : t("เพิ่มเพื่อน")}
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="user-profile-actions">
          <button type="button" className="liney-button liney-button-secondary" onClick={() => void copyMid()}>
            <Copy size={15} /> {copied ? t("คัดลอกแล้ว") : t("คัดลอก MID")}
          </button>
          <button type="button" className="liney-button liney-button-primary" onClick={onClose}>{t("ปิด")}</button>
        </div>
      </section>
    </div>
  );
}

function PostNotificationCard({
  data,
  onOpenAlbum,
}: {
  data: NonNullable<Message["postNotification"]>;
  onOpenAlbum?: (album: { chatId: string; albumId: string; title: string }) => void;
}) {
  const { t, td } = useAppTranslation();
  const isAlbum = data.kind === "album";
  const label = isAlbum ? t("อัลบั้ม") : t("โน้ต");
  const action = isAlbum
    ? data.action === "created" ? t("สร้างอัลบั้ม") : data.action === "added" ? t("เพิ่มรูปภาพในอัลบั้ม") : t("อัปเดตอัลบั้ม")
    : t("โพสต์ในโน้ต");
  const rawTitle = (data.title ?? "").trim();
  const translatedTitle = rawTitle ? td(rawTitle) : "";
  const rawBody = (data.body ?? "").trim();
  const bodyText = rawBody ? td(rawBody) : "";
  const album = isAlbum && data.albumId && data.chatId
    ? { chatId: data.chatId, albumId: data.albumId, title: rawTitle }
    : null;
  const content = (
    <>
      <div className="post-notification-thumb">
        {isAlbum ? <Image size={21} /> : <MessageCircle size={20} />}
      </div>
      <div className="post-notification-copy">
        <div className="post-notification-topline"><span>{label}</span><small>{action}</small></div>
        <strong>{translatedTitle}</strong>
        {!isAlbum && bodyText ? <p>{bodyText}</p> : null}
      </div>
      <span className="post-notification-arrow">›</span>
    </>
  );
  const className = `post-notification-card ${isAlbum ? "album-card" : "note-card"}`;
  if (album && onOpenAlbum) {
    return (
      <button
        type="button"
        className={`${className} is-clickable`}
        title={t("เปิดอัลบั้ม")}
        onClick={() => onOpenAlbum(album)}
      >
        {content}
      </button>
    );
  }
  return (
    <div className={className}>
      {content}
    </div>
  );
}

const LINK_URL_RE = /(https?:\/\/[^\s<>"']+)/;
const MESSAGE_LINK_RE = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
const TRAILING_LINK_PUNCTUATION_RE = /[.,;:!?\]}>]+$/;

function normalizedMessageHref(value: string): string {
  return /^www\./i.test(value) ? `https://${value}` : value;
}

function splitTrailingLinkPunctuation(value: string): { link: string; trailing: string } {
  let link = value;
  let trailing = "";
  while (TRAILING_LINK_PUNCTUATION_RE.test(link)) {
    trailing = link.slice(-1) + trailing;
    link = link.slice(0, -1);
  }
  // A closing parenthesis is punctuation only when the URL did not open one.
  while (link.endsWith(")") && (link.match(/\(/g)?.length ?? 0) < (link.match(/\)/g)?.length ?? 0)) {
    trailing = ")" + trailing;
    link = link.slice(0, -1);
  }
  return { link, trailing };
}

function openMessageLink(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
  event.preventDefault();
  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (lineyEngine.isNative) {
      void invoke("open_external_url", { url: url.toString() });
    } else {
      window.open(url.toString(), "_blank", "noopener,noreferrer");
    }
  } catch {
    // Invalid URLs remain visible as text but are not opened.
  }
}

function MessageTextWithLinks({
  text,
  mentions = [],
  emoji = [],
  onMentionClick,
}: {
  text: string;
  mentions?: MessageMention[];
  emoji?: InlineEmoji[];
  onMentionClick?: (mid: string, name: string) => void;
}) {
  const source = String(text || "");
  const nodes: React.ReactNode[] = [];

  const pushLinks = (value: string, keyPrefix: string) => {
    let lastIndex = 0;
    for (const match of value.matchAll(MESSAGE_LINK_RE)) {
      if (match.index > lastIndex) nodes.push(value.slice(lastIndex, match.index));
      const raw = match[0];
      const { link, trailing } = splitTrailingLinkPunctuation(raw);
      const href = normalizedMessageHref(link);
      if (link) {
        nodes.push(
          <a
            key={`${keyPrefix}:${match.index}:${link}`}
            className="message-text-link"
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            onClick={(event) => openMessageLink(event, href)}
          >
            {link}
          </a>,
        );
      }
      if (trailing) nodes.push(trailing);
      lastIndex = match.index + raw.length;
    }
    if (lastIndex < value.length) nodes.push(value.slice(lastIndex));
  };

  let cursor = 0;
  const segments = [
    ...mentions.map((mention) => ({ ...mention, emoji: undefined as InlineEmoji | undefined })),
    ...emoji.map((item) => ({ start: item.start, end: item.end, mid: undefined, emoji: item })),
  ].sort((left, right) => left.start - right.start);
  for (const mention of segments) {
    if (mention.start < cursor || mention.end > source.length) continue;
    if (mention.start > cursor) pushLinks(source.slice(cursor, mention.start), `t${cursor}`);
    if (mention.emoji) {
      nodes.push(
        <img
          key={`e${mention.start}`}
          className="message-inline-emoji"
          src={lineEmojiUrl(mention.emoji)}
          alt={source.slice(mention.start, mention.end)}
          loading="lazy"
          draggable={false}
        />,
      );
      cursor = mention.end;
      continue;
    }
    const label = source.slice(mention.start, mention.end);
    const clickable = Boolean(mention.mid && onMentionClick);
    nodes.push(
      clickable
        ? <button
            key={`m${mention.start}`}
            type="button"
            className="message-mention is-clickable"
            onClick={() => onMentionClick!(mention.mid!, label.replace(/^@/, ""))}
          >
            {label}
          </button>
        : <span key={`m${mention.start}`} className="message-mention">{label}</span>,
    );
    cursor = mention.end;
  }
  if (cursor < source.length) pushLinks(source.slice(cursor), `t${cursor}`);
  return <>{nodes.length ? nodes : source}</>;
}

function LinkPreviewFor({ text }: { text: string }) {
  const match = LINK_URL_RE.exec(String(text || ""));
  const url = match?.[1]?.replace(/[.,;:!?]+$/, "");
  if (!url) return null;
  return <LinkPreview key={url} url={url} />;
}

function LinkPreview({ url }: { url: string }) {
  const { t } = useAppTranslation();
  const deferredRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(() => !lineyEngine.isNative);
  const [state, setState] = useState<{ title: string; description?: string; image?: string; siteName?: string } | "error" | null>(
    () => lineyEngine.isNative ? null : "error",
  );

  useEffect(() => {
    if (!lineyEngine.isNative || shouldLoad) return;
    const target = deferredRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => setShouldLoad(true));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      setShouldLoad(true);
    }, { rootMargin: "320px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [shouldLoad]);

  useEffect(() => {
    if (!lineyEngine.isNative || !shouldLoad) return;
    let alive = true;
    lineyEngine
      .request<{ title?: string; description?: string; image?: string; siteName?: string }>("link.preview", { url }, 12_000)
      .then((r) => { if (alive) setState(r?.title ? { title: r.title, description: r.description, image: r.image, siteName: r.siteName } : "error"); })
      .catch(() => { if (alive) setState("error"); });
    return () => { alive = false; };
  }, [url, shouldLoad]);

  if (!shouldLoad) {
    return <div ref={deferredRef} className="link-preview-deferred" aria-hidden="true" />;
  }
  if (state === null) {
    return <div className="link-preview link-preview-loading"><span className="link-preview-skeleton" /></div>;
  }
  if (state === "error") {
    return <a className="link-preview link-preview-fallback" href={url} target="_blank" rel="noreferrer noopener">{url}</a>;
  }
  const s = state;
  return (
    <a className="link-preview" href={url} target="_blank" rel="noreferrer noopener">
      {s.image ? (
        <div className="link-preview-thumb">
          <RemoteImage
            className="link-preview-image"
            src={s.image}
            alt={s.title || s.siteName || t("ภาพตัวอย่างลิงก์")}
            loading="lazy"
            maxAspectRatio={4.5}
            preferProxy
            fallback={<span className="link-preview-thumb-fallback" aria-hidden="true"><Link2 size={20} /></span>}
          />
        </div>
      ) : null}
      <div className="link-preview-copy">
        {s.siteName ? <span className="link-preview-site">{s.siteName}</span> : null}
        <strong className="link-preview-title">{s.title}</strong>
        {s.description ? <span className="link-preview-desc">{s.description}</span> : null}
        <span className="link-preview-url">{url}</span>
      </div>
    </a>
  );
}

function FoodCard() {
  return (
    <div className="photo-card" aria-label="mock photo">
      <div className="plate plate-a"><span /></div>
      <div className="plate plate-b"><span /></div>
      <div className="drink drink-a" />
      <div className="drink drink-b" />
      <div className="photo-label">Cafe lunch · mock media</div>
    </div>
  );
}

function EnginePill({ state, version, authenticated, syncStatus, onClick }: { state: EngineState; version: string; authenticated: boolean; syncStatus: string; onClick: () => void }) {
  const { t } = useAppTranslation();
  const copy = syncStatus || (state === "ready" ? `LINEJS ${version} · ${authenticated ? t("ลงชื่อเข้าใช้แล้ว") : t("เอนจินพร้อม")}` : state === "starting" ? t("กำลังเริ่ม LINE engine…") : state === "error" ? t("LINE engine ออฟไลน์") : t("โหมด mock ในเบราว์เซอร์"));
  return (
    <button className={`engine-pill engine-${state}`} onClick={onClick}>
      <span className="engine-led" />
      {copy}
    </button>
  );
}

function FullSyncPopup({
  progress,
  onCancel,
  onRetry,
  onClose,
}: {
  progress: SyncProgressState;
  onCancel: () => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const { t, td, locale } = useAppTranslation();
  const formatCount = (value: number) => value.toLocaleString(locale);
  const copy = progress.phase === "metadata"
    ? { title: t("กำลังเตรียม Full Sync"), detail: t("กำลังเชื่อมข้อมูลบัญชี LINE") }
    : progress.phase === "friends"
      ? { title: t("กำลังซิงก์เพื่อน"), detail: t("{{done}} / {{total}} คน", { done: formatCount(progress.done), total: formatCount(progress.total) }) }
      : progress.phase === "chats"
        ? { title: t("กำลังซิงก์รายการแชต"), detail: t("{{done}} / {{total}} ห้อง", { done: formatCount(progress.done), total: formatCount(progress.total) }) }
        : progress.phase === "history"
          ? { title: t("กำลังซิงก์ประวัติข้อความ"), detail: t("ห้อง {{done}} จาก {{total}}{{skipped}}", { done: formatCount(progress.done), total: formatCount(progress.total), skipped: progress.failed ? " · " + t("ข้ามแล้ว {{count}}", { count: formatCount(progress.failed) }) : "" }) }
          : progress.phase === "complete"
            ? { title: t("Full Sync เสร็จแล้ว"), detail: t("{{friends}} เพื่อน · {{chats}} ห้อง{{issues}}", { friends: formatCount(Number(progress.summary?.friends ?? 0)), chats: formatCount(Number(progress.summary?.talkChats ?? 0) + Number(progress.summary?.openChats ?? 0)), issues: progress.failed ? " · " + t("{{count}} ห้องมีปัญหา", { count: formatCount(progress.failed) }) : "" }) }
            : { title: t("Full Sync มีบางส่วนไม่สำเร็จ"), detail: t("เกิดปัญหาระหว่างซิงก์ ลองใหม่ได้อีกครั้ง") };
  const hasMeasuredProgress = progress.total > 0 && progress.phase !== "metadata";
  const isIndeterminate = progress.phase !== "complete" && progress.phase !== "error" && !hasMeasuredProgress;
  const percent = hasMeasuredProgress ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : null;
  const fill = progress.phase === "complete" ? 100 : isIndeterminate ? 32 : (percent ?? 0);

  return (
    <motion.div
      className="full-sync-popup-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="presentation"
    >
      <motion.section
        className={"full-sync-card sync-progress-" + progress.phase}
        initial={{ scale: 0.96, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.98, y: 6 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="full-sync-title"
        aria-describedby="full-sync-detail"
        aria-live="polite"
      >
        <img src="/liney-logo.png" alt="Liney" className="full-sync-logo" />
        <div className="full-sync-icon">
          {progress.phase === "complete"
            ? <ShieldCheck size={25} />
            : progress.phase === "error"
              ? <TriangleAlert size={25} />
              : <LoaderCircle size={25} className="spin" />}
        </div>
        <span className="full-sync-eyebrow">LINEY · FULL SYNC</span>
        <h1 id="full-sync-title">{copy.title}</h1>
        <p id="full-sync-detail">{copy.detail}</p>
        {progress.phase === "error" && progress.error
          ? <p className="full-sync-error">{td(progress.error)}</p>
          : null}
        <div
          className={"full-sync-track" + (isIndeterminate ? " sync-progress-indeterminate" : "")}
          role="progressbar"
          aria-label={t("ความคืบหน้าในขั้นตอนปัจจุบัน")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? (progress.phase === "complete" ? 100 : undefined)}
          aria-valuetext={percent === null ? t("กำลังเตรียมข้อมูล") : t("{{done}} จาก {{total}}", { done: formatCount(progress.done), total: formatCount(progress.total) })}
        >
          <i style={{ width: fill + "%" }} />
        </div>
        {percent !== null || progress.phase === "complete"
          ? <strong className="full-sync-percent">{progress.phase === "complete" ? "100" : String(percent)}%</strong>
          : null}
        <small>
          {progress.phase === "complete"
            ? t("ซิงก์ข้อมูลที่มีให้เสร็จแล้ว")
            : progress.phase === "error"
              ? t("แชตที่บันทึกไว้ในเครื่องยังคงอยู่")
              : t("กำลังซิงก์ข้อมูลจริงจากบัญชี LINE")}
        </small>
        {progress.phase === "error" ? (
          <div className="full-sync-actions">
            <button className="secondary-button" type="button" onClick={onClose}>{t("ปิด")}</button>
            <button className="primary-button" type="button" onClick={onRetry}>{t("ลองใหม่")}</button>
          </div>
        ) : progress.phase !== "complete" ? (
          <button className="secondary-button full-sync-cancel" type="button" onClick={onCancel}>{t("ยกเลิก Full Sync")}</button>
        ) : null}
      </motion.section>
    </motion.div>
  );
}

function describeAuthError(raw: string, language: AppLanguage = "th"): { title: string; message: string; code?: string } {
  const value = raw.toUpperCase();
  const tr = (text: string) => translateText(language, text);
  if (value.includes("INVALID_IDENTITY_CREDENTIAL")) return { title: tr("เข้าสู่ระบบไม่สำเร็จ"), message: tr("LINE ไม่ยอมรับอีเมลหรือรหัสผ่าน กรุณาตรวจสอบข้อมูลบัญชีแล้วลองอีกครั้ง"), code: "INVALID_IDENTITY_CREDENTIAL" };
  if (/TOO_MANY|RATE_LIMIT|429|FLOOD/.test(value)) return { title: tr("ลองเข้าสู่ระบบบ่อยเกินไป"), message: tr("กรุณารอสักครู่ก่อนลองใหม่ เพื่อหลีกเลี่ยงการจำกัดบัญชี") };
  if (/TIMEOUT|TIMED OUT|ETIMEDOUT/.test(value)) return { title: tr("การเชื่อมต่อหมดเวลา"), message: tr("LINE ไม่ตอบกลับทันเวลา กรุณาลองอีกครั้ง") };
  if (/ECONN|NETWORK|FETCH FAILED|ENOTFOUND|OFFLINE/.test(value)) return { title: tr("เชื่อมต่อ LINE ไม่ได้"), message: tr("ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง") };
  if (/VERIF|PIN_REQUIRED|TWO_FACTOR|CHALLENGE/.test(value)) return { title: tr("ต้องยืนยันตัวตนเพิ่มเติม"), message: tr("ตรวจสอบคำขอยืนยันการเข้าสู่ระบบบนมือถือ") };
  if (/SESSION|TOKEN_EXPIRED|UNAUTHORIZED/.test(value)) return { title: tr("เซสชันหมดอายุ"), message: tr("กรุณาเข้าสู่ระบบใหม่อีกครั้ง") };
  if (/REQUEST INTERNAL FAILED|\{.*\}|STACK|AT .*\(/i.test(raw)) return { title: tr("ดำเนินการไม่สำเร็จ"), message: tr("Liney พบข้อผิดพลาดระหว่างเชื่อมต่อ กรุณาลองใหม่อีกครั้ง") };
  return { title: tr("เกิดข้อผิดพลาด"), message: translateDisplayText(language, raw) };
}

function AuthModal({
  language,
  engineState,
  authenticated,
  authMode,
  qrUrl,
  pin,
  email,
  password,
  authBusy,
  error,
  recovery,
  profileName,
  clientIdentity,
  storageMode,
  required,
  keyImportMode,
  keyImportResult,
  onBeginKeyImport,
  onImportKeys,
  onModeChange,
  onEmailChange,
  onPasswordChange,
  onStart,
  onPasswordLogin,
  onRetryRestore,
  startup,
  onStartupChange,
  onLogout,
  onClose,
}: {
  language: AppLanguage;
  engineState: EngineState;
  authenticated: boolean;
  authMode: AuthMode;
  qrUrl: string;
  pin: string;
  email: string;
  password: string;
  authBusy: boolean;
  error: string;
  recovery: AuthRecoveryState | null;
  profileName: string;
  clientIdentity: ClientIdentityResult | null;
  storageMode: "wallet" | "encrypted-file" | "session-only";
  required: boolean;
  keyImportMode: boolean;
  keyImportResult: { generations: number } | null;
  onBeginKeyImport: () => void;
  onImportKeys: () => void;
  onModeChange: (mode: AuthMode) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onStart: () => void;
  onPasswordLogin: () => void;
  onRetryRestore: () => void;
  startup: boolean;
  onStartupChange: (value: boolean) => void;
  onLogout: () => void | Promise<void>;
  onClose: () => void;
}) {
  const t = (source: string, values?: Record<string, string | number>) => translateText(language, source, values);
  const [riskAcknowledged, setRiskAcknowledged] = useState(false);
  const canLogin = engineState === "ready" && !authBusy && riskAcknowledged;

  return (
    <motion.div className="modal-backdrop auth-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.section className={`auth-modal ${required ? "auth-modal-required" : ""}`} initial={{ opacity: 0, scale: .96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .97, y: 8 }} aria-modal="true" role="dialog">
        {!required ? <button className="auth-close icon-button" onClick={onClose} aria-label={t("ปิด")}><X size={18}/> </button> : null}
        <div className="auth-brand"><img src="/liney-logo.png" alt="" /></div>
        <p className="eyebrow">LINEJS · {clientIdentity?.displayName || clientIdentity?.device || "DESKTOPWIN"}</p>
        <h2>{keyImportMode ? t("รับคีย์ E2EE จากมือถือ") : authenticated ? (profileName || t("เชื่อม LINE แล้ว")) : t("เชื่อมบัญชี LINE")}</h2>
        <p className="auth-copy">{keyImportMode
          ? t("สแกนด้วยมือถือที่มีคีย์เดิม โดยใช้บัญชีเดียวกับ Desktop")
          : authenticated ? t("บัญชีนี้เชื่อมต่อกับ Liney แล้ว") : t("ต้องเข้าสู่ระบบก่อนจึงจะใช้แชตและฟีเจอร์ของ Liney ได้")}</p>

        {!authenticated && recovery ? (
          <div className="auth-recovery" role="status">
            <WifiOff size={18} />
            <div>
              <strong>{t("เชื่อมต่อ LINE ไม่ได้")}</strong>
              <span>{t("Liney ไม่ได้ใช้เซิร์ฟเวอร์กลาง ข้อมูลที่เก็บในเครื่องไม่ต้องใช้เน็ต แต่การเชื่อมต่อกับ LINE ต้องใช้อินเทอร์เน็ตเพื่อเข้าถึง LINE protocol ตอนนี้ระบบติดต่อ LINE ไม่ได้ — Liney กำลังพยายามกู้คืนให้อัตโนมัติ หากยังไม่สำเร็จ กรุณาเข้าสู่ระบบอีกครั้ง")}</span>
              <small>{recovery.attempt > 0
                ? t("Liney กำลังลองเชื่อมต่อใหม่ให้อัตโนมัติ ครั้งที่ {{attempt}} · ประมาณ {{seconds}} วินาที", {
                  attempt: recovery.attempt,
                  seconds: Math.max(1, Math.round(recovery.nextRetryMs / 1000)),
                })
                : t("Liney จะลองเชื่อมต่อใหม่ให้อัตโนมัติเมื่ออินเทอร์เน็ตกลับมา")}</small>
              <button type="button" disabled={engineState !== "ready" || authBusy} onClick={onRetryRestore}>
                {authBusy ? <LoaderCircle className="spin" size={14} /> : <RefreshCw size={14} />} {t("ลองเชื่อมต่อใหม่ตอนนี้")}
              </button>
            </div>
          </div>
        ) : null}

        {authenticated ? (
          keyImportMode ? (
            <>
              {keyImportResult ? (
                <div className="auth-success">
                  <ShieldCheck size={34}/>
                  <strong>{t("นำเข้า keychain สำเร็จ")}</strong>
                  <span>{t("เปิดใช้คีย์ที่มือถือเลือกแล้ว และเก็บคีย์เดิมไว้ {{count}} รุ่น", { count: keyImportResult.generations })}</span>
                  <button className="auth-primary" onClick={onClose}>{t("เรียบร้อย")}</button>
                </div>
              ) : qrUrl ? (
                <div className="qr-zone">
                  <div className="qr-card"><QRCodeSVG value={qrUrl} size={188} level="M" /></div>
                  <div className="qr-instruction"><QrCode size={18}/><div><strong>{t("สแกนด้วย LINE บนมือถือเครื่องเดิม")}</strong><span>{t("เปิด LINE → สแกน QR Code → อนุญาตการเข้าสู่ระบบบัญชีเดียวกัน")}</span></div></div>
                  {pin ? <div className="pin-card"><span>{t("รหัสยืนยัน")}</span><strong>{pin}</strong></div> : null}
                </div>
              ) : (
                <>
                  <div className="auth-idle">
                    <div className="auth-engine-icon">{authBusy ? <LoaderCircle className="spin" size={26}/> : <QrCode size={27}/>}</div>
                    <strong>{authBusy ? t("กำลังสร้าง QR Code") : t("พร้อมนำเข้าคีย์จากมือถือ")}</strong>
                    <span>{authBusy ? t("รอการยืนยันจาก LINE…") : t("คีย์จะถูกเก็บในเครื่องนี้โดยไม่ล้างประวัติแชต")}</span>
                  </div>
                  <button className="auth-primary" disabled={engineState !== "ready" || authBusy} onClick={onImportKeys}>
                    {authBusy ? <LoaderCircle className="spin" size={17}/> : <QrCode size={17}/>} {authBusy ? t("กำลังรอมือถือ…") : t("สร้าง QR สำหรับนำเข้าคีย์")}
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <div className="auth-success">
                <ShieldCheck size={34}/>
                <strong>{t("พร้อมใช้งานจริง")}</strong>
                <span>{t("แชตปกติ, OpenChat และการส่งข้อความเชื่อมผ่าน {{name}}", { name: clientIdentity?.displayName || "Liney" })}</span>
              </div>
              <button className="auth-primary" disabled={engineState !== "ready" || authBusy} onClick={onBeginKeyImport}>
                <QrCode size={17}/> {t("รับคีย์เข้ารหัสจาก LINE มือถือ")}
              </button>
            </>
          )
        ) : (
          <>
            <div className="auth-mode-switch" role="tablist" aria-label={t("วิธีเข้าสู่ระบบ")}>
              <button type="button" role="tab" aria-selected={authMode === "qr"} className={authMode === "qr" ? "active" : ""} disabled={authBusy} onClick={() => onModeChange("qr")}>
                <QrCode size={15}/> QR Code
              </button>
              <button type="button" role="tab" aria-selected={authMode === "password"} className={authMode === "password" ? "active" : ""} disabled={authBusy} onClick={() => onModeChange("password")}>
                <Mail size={15}/> {t("อีเมล / รหัสผ่าน")}
              </button>
            </div>

            {authMode === "qr" ? (
              qrUrl ? (
                <div className="qr-zone">
                  <div className="qr-card"><QRCodeSVG value={qrUrl} size={188} level="M" /></div>
                  <div className="qr-instruction"><QrCode size={18}/><div><strong>{t("สแกนด้วย LINE บนมือถือ")}</strong><span>{t("เปิด LINE → สแกน QR Code → อนุญาตการเข้าสู่ระบบ")}</span></div></div>
                  {pin ? <div className="pin-card"><span>{t("รหัสยืนยัน")}</span><strong>{pin}</strong></div> : null}
                </div>
              ) : (
                <div className="auth-idle">
                  <div className="auth-engine-icon">{engineState === "starting" || authBusy ? <LoaderCircle className="spin" size={26}/> : <QrCode size={27}/>}</div>
                  <strong>{authBusy ? t("กำลังสร้างการเชื่อมต่อ") : engineState === "ready" ? t("LINE engine พร้อม") : engineState === "error" ? t("LINE engine เริ่มทำงานไม่สำเร็จ") : t("กำลังเตรียม LINE engine")}</strong>
                  <span>{authBusy ? t("รอการยืนยันจาก LINE…") : engineState === "error" ? t("ไม่สามารถเข้าสู่ระบบได้ ตรวจสอบ liney-engine และ sidecar ในแพ็กเกจ แล้วเปิด Diagnostics/Logs") : t("สร้าง QR Code แล้วสแกนจากมือถือเพียงครั้งแรก")}</span>
                </div>
              )
            ) : (
              <form className="auth-password-form" onSubmit={(event) => { event.preventDefault(); if (canLogin) onPasswordLogin(); }}>
                <label className="auth-field">
                  <span>{t("Email ของบัญชี LINE")}</span>
                  <div className="auth-input-wrap"><Mail size={16}/><input type="email" autoComplete="username" spellCheck={false} value={email} onChange={(event) => onEmailChange(event.currentTarget.value)} placeholder="name@example.com" required /></div>
                </label>
                <label className="auth-field">
                  <span>{t("Password ของบัญชี LINE")}</span>
                  <div className="auth-input-wrap"><KeyRound size={16}/><input type="password" autoComplete="current-password" value={password} onChange={(event) => onPasswordChange(event.currentTarget.value)} placeholder={t("กรอกรหัสผ่าน")} required /></div>
                </label>
                {pin ? <div className="pin-card"><span>{t("รหัสยืนยันจาก LINE")}</span><strong>{pin}</strong></div> : null}
                <button className="auth-primary" type="submit" disabled={!canLogin || !email.trim() || !password}>
                  {authBusy ? <LoaderCircle className="spin" size={17}/> : <LogIn size={17}/>} {authBusy ? t("กำลังตรวจสอบบัญชี…") : t("เข้าสู่ระบบด้วย Email")}
                </button>
                <p className="auth-password-note">{t("บางบัญชีอาจต้องยืนยันรหัสบนโทรศัพท์ หรืออาจไม่รองรับการล็อกอินแบบนี้")}</p>
              </form>
            )}

            <details className="auth-disclaimer" role="note"><summary><TriangleAlert size={18}/> {t("ข้อควรระวังการใช้งาน")} <span>{t("อ่านรายละเอียด")}</span></summary><div className="auth-disclaimer-body">
              <div>
                <strong>{t("การใช้งานแอปที่ไม่เป็นทางการ")}</strong>
                <p>{t("Liney ไม่ใช่แอป Official ของ LINE และไม่ได้รับการรับรองจาก LY Corporation การใช้ LINEJS อาจไม่สอดคล้องหรืออาจขัดกับ TOS ของ LINE บัญชีอาจถูกจำกัดหรือระงับ ใช้งานด้วยความระมัดระวังและความเสี่ยงของคุณเอง")}</p>
              </div></div>
            </details>
            <label className="auth-consent"><input type="checkbox" checked={riskAcknowledged} onChange={(event) => setRiskAcknowledged(event.currentTarget.checked)} /><span>{t("ฉันเข้าใจว่า Liney ไม่ใช่แอปทางการและอาจมีความเสี่ยงต่อบัญชี")}</span></label>

            {authMode === "qr" && !qrUrl ? (
              <button className="auth-primary" disabled={!canLogin} onClick={onStart}>
                {authBusy ? <LoaderCircle className="spin" size={17}/> : <QrCode size={17}/>} {authBusy ? t("กำลังสร้าง QR Code…") : t("สร้าง QR Code")}
              </button>
            ) : null}
            <div className="auth-startup"><SettingRow title={t("เปิดแอปพร้อมระบบ")} subtitle={t("เริ่ม Liney เมื่อเข้าสู่เดสก์ท็อป")}><Toggle label={t("เปิดแอปพร้อมระบบ")} checked={startup} onChange={onStartupChange} /></SettingRow></div>
          </>
        )}

        {error && !(engineState === "ready" && !authBusy && !qrUrl && /SESSION|TOKEN_EXPIRED|UNAUTHORIZED/i.test(error)) ? (() => { const authError = describeAuthError(error, language); return <div className="auth-error" role="alert"><strong>{authError.title}</strong><span>{authError.message}</span>{authError.code ? <small>{t("รหัสข้อผิดพลาด: {{code}}", { code: authError.code })}</small> : null}</div>; })() : null}
        {authenticated && !keyImportMode ? (
          <button className="auth-secondary-danger" onClick={() => void onLogout()}>{t("ออกจากระบบบนเครื่องนี้")}</button>
        ) : null}
        <div className="auth-footnote">
          <>{t("ไคลเอนต์:")} {clientIdentity?.displayName || "Liney-Linux"} · {t("ข้อมูลรับรอง:")} {storageMode === "wallet" ? t("วอลเล็ต / Secret Service") : storageMode === "encrypted-file" ? t("Encrypted local fallback (AES-256-GCM · ย้ายเข้า Wallet อัตโนมัติเมื่อพร้อม)") : t("session-only (ไม่ persist credential)")} · {t("E2EE storage อยู่ที่ ~/.local/share/liney · ไม่มี Liney server กลาง")}</>
        </div>
      </motion.section>
    </motion.div>
  );
}

type NewChatTab = "chat" | "friend" | "group" | "openchat";

function NewChatModal({
  friends,
  onStartChat,
  onAddFriend,
  onFindByPhone,
  onAddByPhone,
  onAddByMid,
  onCreateGroup,
  onCreateOpenChat,
  onClose,
}: {
  friends: Chat[];
  onStartChat: (friend: Chat) => void;
  onAddFriend: (userId: string) => Promise<Chat>;
  onFindByPhone: (phone: string) => Promise<Chat>;
  onAddByPhone: (phone: string) => Promise<Chat>;
  onAddByMid: (mid: string) => Promise<Chat>;
  onCreateGroup: (name: string, memberMids: string[]) => Promise<Chat>;
  onCreateOpenChat: (name: string, description: string, searchable: boolean) => Promise<Chat>;
  onClose: () => void;
}) {
  const { t, td, language } = useAppTranslation();
  const [tab, setTab] = useState<NewChatTab>("chat");
  const [search, setSearch] = useState("");
  const [lineId, setLineId] = useState("");
  const [addMode, setAddMode] = useState<"id" | "phone" | "requests" | "link">("id");
  const [requests, setRequests] = useState<Array<{ mid: string; name: string; direction: string }> | null>(null);
  const [joinLink, setJoinLink] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneFound, setPhoneFound] = useState<{ phone: string; friend: Chat } | null>(null);
  const normalizedPhone = useMemo(() => normalizePhoneE164(phoneInput, defaultDialCode(language)), [phoneInput, language]);
  const [groupName, setGroupName] = useState("");
  const [openChatName, setOpenChatName] = useState("");
  const [openChatDescription, setOpenChatDescription] = useState("");
  const [openChatSearchable, setOpenChatSearchable] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const filteredFriends = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("th");
    if (!needle) return friends;
    return friends.filter((friend) => `${friend.name} ${friend.subtitle ?? ""}`.toLocaleLowerCase("th").includes(needle));
  }, [friends, search]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const addFriend = async () => {
    const value = lineId.trim();
    if (!value || busy) return;
    setBusy(true);
    setError("");
    try {
      const friend = await onAddFriend(value);
      setLineId("");
      onStartChat(friend);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const loadRequests = async () => {
    setError("");
    try {
      const incoming = await lineyEngine.request<{ items?: Array<{ mid: string; name: string; direction: string }> }>("friend.requests", { direction: "INCOMING" }, 20_000);
      setRequests(incoming?.items ?? []);
    } catch (reason) {
      setRequests([]);
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const acceptRequest = async (mid: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const friend = await onAddByMid(mid);
      setRequests((current) => (current ?? []).filter((item) => item.mid !== mid));
      onStartChat(friend);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const joinByLink = async () => {
    const link = joinLink.trim();
    if (!link || busy) return;
    setBusy(true);
    setError("");
    try {
      const joined = await lineyEngine.request<{ chatId: string; name: string }>("group.join_by_link", { link }, 45_000);
      setJoinLink("");
      setError("");
      window.alert(t("เข้าร่วมกลุ่ม “{{name}}” แล้ว", { name: joined?.name || joined?.chatId }));
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const phoneErrorMessage = (reason: unknown) => {
    const message = reason instanceof Error ? reason.message : String(reason);
    return /PHONE_NOT_FOUND/.test(message)
      ? t("ไม่พบผู้ใช้ด้วยเบอร์นี้ หรือเจ้าของบัญชีปิดการค้นหาด้วยเบอร์โทร")
      : message;
  };

  const searchPhone = async () => {
    if (!normalizedPhone || busy) return;
    setBusy(true);
    setError("");
    setPhoneFound(null);
    try {
      setPhoneFound({ phone: normalizedPhone, friend: await onFindByPhone(normalizedPhone) });
    } catch (reason) {
      setError(phoneErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const confirmAddPhone = async () => {
    if (!phoneFound || busy) return;
    setBusy(true);
    setError("");
    try {
      const friend = await onAddByPhone(phoneFound.phone);
      setPhoneInput("");
      setPhoneFound(null);
      onStartChat(friend);
    } catch (reason) {
      setError(phoneErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const createGroup = async () => {
    const name = groupName.trim();
    if (!name || selected.length === 0 || busy) return;
    setBusy(true);
    setError("");
    try {
      await onCreateGroup(name, selected);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const createOpenChat = async () => {
    const name = openChatName.trim();
    if (!name || busy) return;
    setBusy(true);
    setError("");
    try {
      await onCreateOpenChat(name, openChatDescription.trim(), openChatSearchable);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const switchTab = (next: NewChatTab) => {
    setTab(next);
    setSearch("");
    setError("");
  };

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.section
        className="new-chat-modal"
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
        transition={{ duration: 0.16 }}
        role="dialog"
        aria-modal="true"
        aria-label={t("เริ่มแชตใหม่")}
      >
        <header className="new-chat-header">
          <div><p className="eyebrow">LINEY NEW</p><h2>{t("เริ่มแชตใหม่")}</h2></div>
          <button className="icon-button" type="button" onClick={onClose} disabled={busy} title={t("ปิด")}><X size={19} /></button>
        </header>

        <div className="new-chat-tabs" role="tablist">
          <button type="button" className={tab === "chat" ? "active" : ""} onClick={() => switchTab("chat")}><MessageCircle size={15}/> {t("แชตใหม่")}</button>
          <button type="button" className={tab === "friend" ? "active" : ""} onClick={() => switchTab("friend")}><UserPlus size={15}/> {t("เพิ่มเพื่อน")}</button>
          <button type="button" className={tab === "group" ? "active" : ""} onClick={() => switchTab("group")}><Users size={15}/> {t("สร้างกลุ่ม")}</button>
          <button type="button" className={tab === "openchat" ? "active" : ""} onClick={() => switchTab("openchat")}><Sparkles size={15}/> {t("OpenChat")}</button>
        </div>

        {error ? <div className="new-chat-error"><TriangleAlert size={15}/><span>{td(error)}</span></div> : null}

        {tab === "friend" ? (
          <div className="new-chat-pane add-friend-pane">
            <div className="new-chat-tabs new-chat-subtabs" role="tablist">
              <button type="button" className={addMode === "id" ? "active" : ""} onClick={() => { setAddMode("id"); setError(""); }}>LINE ID</button>
              <button type="button" className={addMode === "phone" ? "active" : ""} onClick={() => { setAddMode("phone"); setError(""); }}>{t("เบอร์โทรศัพท์")}</button>
              <button type="button" className={addMode === "requests" ? "active" : ""} onClick={() => { setAddMode("requests"); void loadRequests(); }}>{t("คำขอเป็นเพื่อน")}</button>
              <button type="button" className={addMode === "link" ? "active" : ""} onClick={() => { setAddMode("link"); setError(""); }}>{t("เข้ากลุ่มด้วยลิงก์")}</button>
            </div>
            {addMode === "id" ? (
              <>
                <div className="new-chat-hero"><UserPlus size={24}/><div><strong>{t("เพิ่มเพื่อนด้วย LINE ID")}</strong><span>{t("ค้นหา LINE ID แล้วเพิ่มเข้ารายชื่อเพื่อนโดยตรง")}</span></div></div>
                <label className="new-chat-field">
                  <span>LINE ID</span>
                  <div className="new-chat-input-row">
                    <input
                      value={lineId}
                      onChange={(event) => setLineId(event.target.value)}
                      onKeyDown={(event) => { if (event.key === "Enter") void addFriend(); }}
                      placeholder={t("เช่น namnarak หรือ @official")}
                      autoFocus
                      disabled={busy}
                    />
                    <button className="primary-button" type="button" onClick={() => void addFriend()} disabled={!lineId.trim() || busy}>
                      {busy ? <LoaderCircle className="spin" size={15}/> : <UserPlus size={15}/>} {t("เพิ่มเพื่อน")}
                    </button>
                  </div>
                </label>
                <div className="new-chat-note"><Info size={14}/><span>{t("บัญชีที่ปิดการค้นหาด้วย LINE ID จะค้นหาไม่พบตามข้อจำกัดของ LINE")}</span></div>
              </>
            ) : addMode === "requests" ? (
              <div className="new-chat-friends">
                {requests === null ? <div className="new-chat-empty"><LoaderCircle className="spin" size={22}/></div>
                  : requests.length === 0 ? <div className="new-chat-empty"><UserPlus size={22}/><strong>{t("ไม่มีคำขอเป็นเพื่อน")}</strong></div>
                  : requests.map((item) => (
                    <div className="new-chat-friend" key={item.mid}>
                      <span className="new-chat-friend-copy"><strong>{item.name || t("ผู้ใช้ LINE")}</strong></span>
                      <button className="primary-button" type="button" onClick={() => void acceptRequest(item.mid)} disabled={busy}><UserPlus size={15}/> {t("รับเป็นเพื่อน")}</button>
                    </div>
                  ))}
              </div>
            ) : addMode === "link" ? (
              <label className="new-chat-field">
                <span>{t("ลิงก์เชิญกลุ่ม")}</span>
                <div className="new-chat-input-row">
                  <input value={joinLink} onChange={(event) => setJoinLink(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void joinByLink(); }} placeholder="https://line.me/R/ti/g/…" autoFocus disabled={busy} />
                  <button className="primary-button" type="button" onClick={() => void joinByLink()} disabled={!joinLink.trim() || busy}>{busy ? <LoaderCircle className="spin" size={15}/> : <Users size={15}/>} {t("เข้าร่วม")}</button>
                </div>
              </label>
            ) : (
              <>
                <div className="new-chat-hero"><UserPlus size={24}/><div><strong>{t("เพิ่มเพื่อนด้วยเบอร์โทรศัพท์")}</strong><span>{t("ค้นหาเบอร์โทร ตรวจสอบว่าเป็นคนที่ต้องการ แล้วจึงเพิ่มเป็นเพื่อน")}</span></div></div>
                <label className="new-chat-field">
                  <span>{t("เบอร์โทรศัพท์")}</span>
                  <div className="new-chat-input-row">
                    <input
                      value={phoneInput}
                      inputMode="tel"
                      onChange={(event) => { setPhoneInput(event.target.value); setPhoneFound(null); }}
                      onKeyDown={(event) => { if (event.key === "Enter") void searchPhone(); }}
                      placeholder={t("เช่น 0812345678 หรือ +66812345678")}
                      autoFocus
                      disabled={busy}
                    />
                    <button className="primary-button" type="button" onClick={() => void searchPhone()} disabled={!normalizedPhone || busy}>
                      {busy && !phoneFound ? <LoaderCircle className="spin" size={15}/> : <Search size={15}/>} {t("ค้นหา")}
                    </button>
                  </div>
                </label>
                {phoneInput.trim() ? (
                  <div className="new-chat-note"><Info size={14}/><span>{normalizedPhone ? t("จะค้นหาเบอร์ {{phone}}", { phone: normalizedPhone }) : t("ใส่เบอร์ในรูปแบบสากล เช่น +66812345678")}</span></div>
                ) : null}
                {phoneFound ? (
                  <div className="new-chat-friends">
                    <div className="new-chat-friend selected">
                      <Avatar chat={phoneFound.friend} />
                      <span className="new-chat-friend-copy"><strong>{phoneFound.friend.name}</strong><span>{phoneFound.phone}</span></span>
                      <button className="primary-button" type="button" onClick={() => void confirmAddPhone()} disabled={busy}>
                        {busy ? <LoaderCircle className="spin" size={15}/> : <UserPlus size={15}/>} {t("เพิ่มเพื่อน")}
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="new-chat-note"><Info size={14}/><span>{t("บัญชีที่ปิดการค้นหาด้วยเบอร์โทรศัพท์จะค้นหาไม่พบตามข้อจำกัดของ LINE")}</span></div>
              </>
            )}
          </div>
        ) : tab === "openchat" ? (
          <div className="new-chat-pane add-friend-pane">
            <div className="new-chat-hero"><Sparkles size={24}/><div><strong>{t("สร้าง OpenChat")}</strong><span>{t("สร้าง Square/OpenChat ใหม่ผ่าน LINE โดยตรง")}</span></div></div>
            <label className="new-chat-field">
              <span>{t("ชื่อ OpenChat")}</span>
              <input maxLength={50} value={openChatName} onChange={(event) => setOpenChatName(event.target.value)} placeholder={t("ชื่อ OpenChat")} autoFocus disabled={busy} />
            </label>
            <label className="new-chat-field">
              <span>{t("คำอธิบาย")}</span>
              <textarea maxLength={500} value={openChatDescription} onChange={(event) => setOpenChatDescription(event.target.value)} placeholder={t("รายละเอียดของ OpenChat (ไม่บังคับ)")} disabled={busy} />
            </label>
            <button type="button" className={`new-chat-switch ${openChatSearchable ? "on" : ""}`} onClick={() => setOpenChatSearchable((value) => !value)} disabled={busy}>
              <span><strong>{t("ค้นหา OpenChat นี้ได้")}</strong><small>{t("อนุญาตให้คนอื่นค้นหาห้องจาก LINE")}</small></span>
              <span className="new-chat-switch-knob" />
            </button>
            <div className="new-chat-openchat-action">
              <button className="primary-button" type="button" onClick={() => void createOpenChat()} disabled={!openChatName.trim() || busy}>
                {busy ? <LoaderCircle className="spin" size={15}/> : <Sparkles size={15}/>} {t("สร้าง OpenChat")}
              </button>
            </div>
          </div>
        ) : (
          <div className="new-chat-pane">
            {tab === "group" ? (
              <label className="new-chat-field group-name-field">
                <span>{t("ชื่อกลุ่ม")}</span>
                <input maxLength={50} value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder={t("ตั้งชื่อกลุ่ม")} autoFocus />
              </label>
            ) : null}
            <div className="new-chat-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tab === "group" ? t("ค้นหาเพื่อนเพื่อเพิ่มเข้ากลุ่ม") : t("ค้นหาเพื่อน")} /></div>
            <div className="new-chat-friends">
              {filteredFriends.length ? filteredFriends.map((friend) => {
                const checked = selected.includes(friend.id);
                return (
                  <button
                    type="button"
                    key={friend.id}
                    className={`new-chat-friend ${checked ? "selected" : ""}`}
                    onClick={() => {
                      if (tab === "chat") {
                        onStartChat(friend);
                        return;
                      }
                      setSelected((current) => checked ? current.filter((mid) => mid !== friend.id) : [...current, friend.id]);
                    }}
                  >
                    <Avatar chat={friend} />
                    <span className="new-chat-friend-copy"><strong>{friend.name}</strong><span>{td(friend.subtitle || "เพื่อน · LINE")}</span></span>
                    {tab === "group" ? <span className={`new-chat-check ${checked ? "checked" : ""}`}>{checked ? "✓" : ""}</span> : <MessageCircle size={17}/>}
                  </button>
                );
              }) : <div className="new-chat-empty"><Search size={22}/><strong>{t("ไม่พบเพื่อน")}</strong><span>{t("ลองค้นหาด้วยชื่ออื่น หรือเพิ่มเพื่อนด้วย LINE ID")}</span></div>}
            </div>
            {tab === "group" ? (
              <footer className="new-chat-footer">
                <span>{t("เลือกแล้ว {{count}} คน", { count: selected.length.toLocaleString("en-US") })}</span>
                <button className="primary-button" type="button" onClick={() => void createGroup()} disabled={!groupName.trim() || selected.length === 0 || busy}>
                  {busy ? <LoaderCircle className="spin" size={15}/> : <Users size={15}/>} {t("สร้างกลุ่ม")}
                </button>
              </footer>
            ) : null}
          </div>
        )}
      </motion.section>
    </motion.div>
  );
}

function SettingsModal({ initialTab, themeMode, dark, settings, callAvailable, onLanguageChange, onThemeMode, onSetting, onDeviceChange, onSendKey, onDensity, onRadius, onClearHistory, onClearStickerCache, onFullSync, onProfileChange, onClose }: {
  initialTab: string;
  themeMode: ThemeMode;
  dark: boolean;
  settings: AppSettings;
  callAvailable: boolean;
  onLanguageChange: (value: AppLanguage) => void;
  onThemeMode: (value: ThemeMode) => void;
  onSetting: (key: keyof AppSettings, value: boolean) => void;
  onDeviceChange: (key: "callInputDevice" | "callOutputDevice" | "callCameraDevice", value: string) => void;
  onSendKey: (value: SendKey) => void;
  onDensity: (value: AppSettings["density"]) => void;
  onRadius: (value: AppSettings["radius"]) => void;
  onClearHistory: () => void;
  onClearStickerCache: () => void;
  onFullSync: () => void;
  onProfileChange: (profile: ProfileResult) => void;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const [tab, setTab] = useState(initialTab);
  const groups = [
    { title: "บัญชีและหน้าตา", pages: [
      { id: "ทั่วไป", name: "ทั่วไป", icon: Settings, description: "ภาษา ฟอนต์ และการเริ่มต้นแอป" },
      { id: "โปรไฟล์", name: "โปรไฟล์", icon: Users, description: "ดูและแก้ไขข้อมูลบัญชี LINE" },
      { id: "Appearance", name: "หน้าตาแอป", icon: Monitor, description: "ธีม ขนาดรายการ และรูปแบบการแสดงผล" },
    ] },
    { title: "การสื่อสาร", pages: [
      { id: "แชต", name: "แชต", icon: MessageCircle, description: "วิธีอ่าน ส่งข้อความ และจัดการประวัติ" },
      { id: "การแจ้งเตือน", name: "การแจ้งเตือน", icon: Bell, description: "เลือกข้อความและสายที่ต้องการแจ้งเตือน" },
      { id: "รูปภาพ", name: "รูปภาพและสื่อ", icon: Image, description: "การดูรูป ดาวน์โหลดสื่อ และการจัดเก็บแคช" },
      { id: "โทร", name: "การโทร", icon: Phone, description: "สถานะการโทรและความสามารถที่รองรับ" },
      { id: "เพื่อน", name: "เพื่อน", icon: UserPlus, description: "ตรวจสอบรายชื่อเพื่อนและการซิงก์" },
      { id: "บริการ LINE", name: "บริการ LINE", icon: Sparkles, description: "คำเชิญกลุ่ม ติดตามบัญชี Voom บอร์ดวันเกิด และ LIFF" },
      { id: "OpenChat", name: "OpenChat", icon: Sparkles, description: "จัดการการแสดงผลและข้อมูลห้อง OpenChat" },
    ] },
    { title: "ระบบ", pages: [
      { id: "ขั้นสูง", name: "ขั้นสูง", icon: ShieldCheck, description: "ข้อมูลในเครื่องและเครื่องมือการซิงก์" },
      { id: "นักพัฒนา", name: "นักพัฒนา", icon: KeyRound, description: "เครื่องมือสำหรับตรวจสอบและแก้ปัญหา" },
      { id: "เกี่ยวกับ", name: "เกี่ยวกับ Liney", icon: Info, description: "รายละเอียดแอปและเวอร์ชัน" },
    ] },
  ];
  const currentGroup = groups.find((group) => group.pages.some((page) => page.id === tab));
  const currentPage = currentGroup?.pages.find((page) => page.id === tab);
  const label = (value: string) => t(value);
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
  return (
    <motion.div className="modal-backdrop settings-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <motion.section className="settings-modal settings-modal-refresh" role="dialog" aria-modal="true" aria-labelledby="liney-settings-heading" initial={{ opacity: 0, scale: 0.97, y: 14 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98, y: 8 }} transition={{ duration: 0.18 }}>
        <aside className="settings-nav" aria-label={t("หมวดหมู่การตั้งค่า")}>
          <div className="settings-nav-brand">
            <img src="/liney-logo.png" alt="" />
            <span><strong>Liney</strong><small>{t("ตั้งค่าแอปพลิเคชัน")}</small></span>
          </div>
          <nav className="settings-nav-list" aria-label={t("หน้าในการตั้งค่า")}>
            {groups.map((group) => (
              <div className="settings-nav-group" key={group.title}>
                <p className="settings-nav-group-label">{label(group.title)}</p>
                {group.pages.map((page) => {
                  const Icon = page.icon;
                  return (
                    <button type="button" key={page.id} className={tab === page.id ? "active" : ""}
                      aria-current={tab === page.id ? "page" : undefined}
                      onClick={() => setTab(page.id)}>
                      <Icon size={16} strokeWidth={1.9} /><span>{label(page.name)}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="settings-nav-footer"><ShieldCheck size={14} />{t("จัดการข้อมูลจากแอป Liney")}</div>
        </aside>
        <div className="settings-content">
          <header className="settings-header">
            <div className="settings-header-meta">
              <span className="settings-header-breadcrumb">{t("ตั้งค่า")} / {label(currentGroup?.title ?? "ทั่วไป")}</span>
              <h2 id="liney-settings-heading">{label(currentPage?.name ?? tab)}</h2>
              <p className="settings-header-description">{label(currentPage?.description ?? "การตั้งค่า Liney")}</p>
            </div>
            <button type="button" className="icon-button settings-close" onClick={onClose} title={t("ปิดหน้าตั้งค่า")} aria-label={t("ปิดหน้าตั้งค่า")}><X size={19} /></button>
          </header>
          {tab === "ทั่วไป" && <GeneralSettings settings={settings} themeMode={themeMode} dark={dark} onLanguageChange={onLanguageChange} onThemeMode={onThemeMode} onSetting={onSetting} />}
          {tab === "โปรไฟล์" && (lineyEngine.isNative ? <LineProfileSettings onUpdated={onProfileChange} /> : <FeatureSettings title={t("โปรไฟล์")} body={t("เปิด LINE จากแอป Liney บน Linux เพื่อแก้โปรไฟล์")} />)}
          {tab === "Appearance" && <AppearanceSettings settings={settings} themeMode={themeMode} dark={dark} onThemeMode={onThemeMode} onDensity={onDensity} onRadius={onRadius} />}
          {tab === "OpenChat" && <OpenChatSettings settings={settings} onSetting={onSetting} />}
          {tab === "การแจ้งเตือน" && <NotificationSettings settings={settings} onSetting={onSetting} />}
          {tab === "แชต" && <ChatSettings settings={settings} onSetting={onSetting} onSendKey={onSendKey} onClearHistory={onClearHistory} onClearStickerCache={onClearStickerCache} />}
          {tab === "รูปภาพ" && <MediaSettings settings={settings} onSetting={onSetting} />}
          {tab === "โทร" && <CallSettings available={callAvailable} settings={settings} onSetting={onSetting} onDeviceChange={onDeviceChange} />}
          {tab === "เพื่อน" && <div className="settings-scroll"><FriendSyncDiagnostics /></div>}
          {tab === "บริการ LINE" && <LineServicesSettings />}
          {tab === "ขั้นสูง" && <AdvancedSettings onClearHistory={onClearHistory} onFullSync={onFullSync} />}
          {tab === "นักพัฒนา" && <DeveloperSettings settings={settings} onSetting={onSetting} />}
          {tab === "เกี่ยวกับ" && <AboutSettings />}
        </div>
      </motion.section>
    </motion.div>
  );
}

type FlatpakMigrationStatus = {
  available: boolean;
  oldPath: string;
  scheduled?: boolean;
  result?: {
    ran?: boolean;
    status?: "migrated" | "error";
    error?: string;
    migratedFiles?: number;
    migratedSymlinks?: number;
    skippedEntries?: number;
    bytes?: number;
  } | null;
};

function FlatpakMigrationSettings() {
  const { t } = useAppTranslation();
  const [status, setStatus] = useState<FlatpakMigrationStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!window.lineyDesktop) return;
    let active = true;
    void window.lineyDesktop.invoke<FlatpakMigrationStatus>("flatpak_migration_status")
      .then((value) => { if (active) setStatus(value); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  if (!status || (!status.available && status.result?.status !== "migrated" && status.result?.status !== "error")) return null;
  const migrated = status.result?.status === "migrated";
  const failed = status.result?.status === "error";
  const closing = busy || Boolean(status.scheduled);
  const detailText = t("ข้อมูลจาก {{path}} จะถูกคัดลอกมาแทนที่ข้อมูลในแอปนี้ และลบโฟลเดอร์เดิมหลังสำเร็จ Liney จะปิดและต้องเปิดใหม่อีกครั้ง", { path: status.oldPath });
  const detail = closing
    ? t("บันทึกคำขอย้ายข้อมูลแล้ว กำลังปิด Liney…")
    : migrated
      ? t("คัดลอกข้อมูลแล้วและลบโฟลเดอร์เดิมเรียบร้อย")
      : failed
        ? t("ย้ายข้อมูลไม่สำเร็จ: {{error}}", { error: status.result?.error || "" })
        : detailText;
  const migrate = async () => {
    if (busy || !status.available || !window.lineyDesktop) return;
    if (!window.confirm(`${t("ย้ายข้อมูลจาก Liney เดิม?")}\n${detailText}`)) return;
    setBusy(true);
    setError("");
    try {
      const next = await window.lineyDesktop.invoke<FlatpakMigrationStatus>("migrate_flatpak_data");
      setStatus(next);
      if (!next.scheduled) setBusy(false);
    } catch (cause) {
      setBusy(false);
      setError(t("ย้ายข้อมูลไม่สำเร็จ: {{error}}", { error: String((cause as Error)?.message || cause).slice(0, 300) }));
    }
  };
  return <SettingsGroup title={t("ย้ายข้อมูลจาก Flatpak เดิม")}>
    <div className="setting-row update-status-row">
      <div>
        <strong>{closing ? t("กำลังเตรียมย้ายข้อมูล…") : migrated ? t("ย้ายข้อมูลสำเร็จแล้ว") : t("พร้อมย้ายข้อมูล")}</strong>
        <span>{detail}</span>
      </div>
      {status.available && !closing && <div className="setting-control"><button type="button" className="settings-action-button primary" onClick={() => void migrate()}>{t("ย้ายข้อมูลและลบข้อมูลเดิม")}</button></div>}
    </div>
    {error && <p className="update-error">{error}</p>}
  </SettingsGroup>;
}

function GeneralSettings({ settings, themeMode, dark, onLanguageChange, onThemeMode, onSetting }: { settings: AppSettings; themeMode: ThemeMode; dark: boolean; onLanguageChange: (value: AppLanguage) => void; onThemeMode: (v: ThemeMode) => void; onSetting: (key: keyof AppSettings, value: boolean) => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll">
    <FlatpakMigrationSettings />
    <SettingsGroup title={t("ภาษาและฟอนต์")}>
      <SettingRow title={t("ภาษา")} subtitle={t("ภาษาที่ใช้แสดงในแอป")}>
        <select
          className="settings-select"
          aria-label={t("ภาษา")}
          value={settings.language}
          onChange={(event) => onLanguageChange(event.target.value as AppLanguage)}
        >
          <option value="th">ไทย</option>
          <option value="en">English</option>
          <option value="zh-TW">中文（台灣）</option>
        </select>
      </SettingRow>
      <SettingRow title={t("ฟอนต์")} subtitle={t("ใช้ฟอนต์ของระบบเป็นค่าเริ่มต้น")}><SelectLike value={t("อินเทอร์เฟซระบบ")} /></SettingRow>
    </SettingsGroup>
    <SettingsGroup title={t("เริ่มต้นระบบ")}>
      <SettingRow title={t("เปิดแอปพร้อมระบบ")} subtitle={t("เริ่ม Liney เมื่อเข้าสู่เดสก์ท็อป")}><Toggle checked={settings.startup} onChange={(checked) => onSetting("startup", checked)} /></SettingRow>
      <SettingRow title={t("ย่อไว้ใน System Tray")} subtitle={t("ปิดหน้าต่างโดยไม่ออกจากระบบ")}><Toggle checked={settings.tray} onChange={(checked) => onSetting("tray", checked)} /></SettingRow>
    </SettingsGroup>
    <SettingsGroup title={t("หน้าตาแอป")}>
      <SettingRow title={t("ซ่อนแชทที่ยังไม่มีประวัติ")} subtitle={t("ซ่อนห้องว่างและกลุ่มที่ LINE ไม่ส่งประวัติกลับมา · OpenChat แสดงเสมอ")}><Toggle checked={settings.hideEmptyChats} onChange={(checked) => onSetting("hideEmptyChats", checked)} /></SettingRow>
      <SettingRow title={t("ปรับตามธีมระบบ")} subtitle={t("ติดตาม Light / Dark ของเดสก์ท็อประบบแบบอัตโนมัติ")}><Toggle checked={themeMode === "system"} onChange={(checked) => onThemeMode(checked ? "system" : (dark ? "dark" : "light"))} /></SettingRow>
      <ThemeCards themeMode={themeMode} dark={dark} onThemeMode={onThemeMode} />
    </SettingsGroup>
  </div>;
}

function AppearanceSettings({ settings, themeMode, dark, onThemeMode, onDensity, onRadius }: { settings: AppSettings; themeMode: ThemeMode; dark: boolean; onThemeMode: (v: ThemeMode) => void; onDensity: (value: AppSettings["density"]) => void; onRadius: (value: AppSettings["radius"]) => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll">
    <SettingsGroup title={t("ธีม")}><ThemeCards themeMode={themeMode} dark={dark} onThemeMode={onThemeMode} /></SettingsGroup>
    <SettingsGroup title={t("ความหนาแน่น")}>
      <SettingRow title={t("ระยะห่างของรายการ")} subtitle={t("กำหนดความแน่นของรายการแชต")}><Segment options={["Compact", "Comfortable", "Spacious"]} labels={{ Compact: t("กระชับ"), Comfortable: t("กำลังดี"), Spacious: t("โปร่ง") }} selected={settings.density} onChange={(value) => onDensity(value as AppSettings["density"])} /></SettingRow>
      <SettingRow title={t("มุมโค้ง")} subtitle={t("ใช้มุมโค้งแบบ modern desktop")}><Segment options={["Soft", "Round"]} labels={{ Soft: t("มน"), Round: t("กลม") }} selected={settings.radius} onChange={(value) => onRadius(value as AppSettings["radius"])} /></SettingRow>
    </SettingsGroup>
  </div>;
}

function NotificationSettings({ settings, onSetting }: { settings: AppSettings; onSetting: (key: keyof AppSettings, value: boolean) => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll">
    <SettingsGroup title={t("วิธีการแจ้งเตือน")}>
      <SettingRow title={t("แจ้งเตือนบนเดสก์ท็อป")} subtitle={t("ใช้ระบบแจ้งเตือนของเดสก์ท็อปที่กำลังใช้งาน")}><Toggle checked={settings.desktopNotifications} onChange={(checked) => onSetting("desktopNotifications", checked)} /></SettingRow>
      <SettingRow title={t("แสดงตัวอย่างข้อความ")} subtitle={t("แสดงเนื้อหาใน notification")}><Toggle checked={settings.notificationPreview} onChange={(checked) => onSetting("notificationPreview", checked)} /></SettingRow>
      <SettingRow title={t("เสียงแจ้งเตือนข้อความ")} subtitle={t("เล่นเสียงเมื่อมีข้อความใหม่")}><Toggle checked={settings.notificationSound} onChange={(checked) => onSetting("notificationSound", checked)} /></SettingRow>
      <SettingRow title={t("แจ้งเตือนสายเข้า")} subtitle={t("แสดงการแจ้งเตือนของเดสก์ท็อปเมื่อมีคนโทรเข้า")}><Toggle checked={settings.callNotifications} onChange={(checked) => onSetting("callNotifications", checked)} /></SettingRow>
      <SettingRow title={t("เสียงสายโทร")} subtitle={t("เล่น ringtone ตอนสายเข้า และ ringback ตอนโทรออก")}><Toggle checked={settings.callSound} onChange={(checked) => onSetting("callSound", checked)} /></SettingRow>
    </SettingsGroup>
    <SettingsGroup title={t("เสียง")}>
      <SettingRow title={t("เสียงเริ่มต้น")} subtitle="Liney Soft + Liney Call"><span className="settings-status status-good">{t("เสียงข้อความและเสียงโทรตั้งค่าแยกกัน")}</span></SettingRow>
    </SettingsGroup>
  </div>;
}

function OpenChatSettings({ settings, onSetting }: { settings: AppSettings; onSetting: (key: keyof AppSettings, value: boolean) => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll">
    <div className="feature-banner">
      <div className="feature-icon"><Sparkles size={21}/></div>
      <div><strong>{t("OpenChat โดย LINEJS Square")}</strong><p>{t("รายการและ event โหลดจาก LINEJS โดยตรงเมื่อเปิดใช้งาน")}</p></div>
      <span className="beta-chip">{t("เอนจินพร้อม")}</span>
    </div>
    <SettingsGroup title={t("OpenChat")}>
      <SettingRow title={t("แสดง OpenChat แยกจากแชตปกติ")} subtitle={t("เพิ่มแท็บ OpenChat บนแถบซ้าย")}><Toggle checked={settings.openchat} onChange={(checked) => onSetting("openchat", checked)} /></SettingRow>
      <SettingRow title="LiveTalk" subtitle={t("จะเปิดเมื่อมี implementation และ live test ครบ")}><span className="settings-status">{t("ยังไม่รองรับ")}</span></SettingRow>
      <SettingRow title={t("อัปเดตแบบ Realtime")} subtitle={t("ใช้ push event และ polling fallback เมื่อ stream ของ Square เงียบ")}><Toggle checked={settings.openchatRealtimeRefresh} onChange={(checked) => onSetting("openchatRealtimeRefresh", checked)} /></SettingRow>
      <SettingRow title={t("ดาวน์โหลดสื่ออัตโนมัติ")} subtitle={t("รูปภาพจากห้อง OpenChat")}><Toggle checked={settings.autoMedia} onChange={(checked) => onSetting("autoMedia", checked)} /></SettingRow>
    </SettingsGroup>
  </div>;
}

function ChatSettings({ settings, onSetting, onSendKey, onClearHistory, onClearStickerCache }: { settings: AppSettings; onSetting: (key: keyof AppSettings, value: boolean) => void; onSendKey: (value: SendKey) => void; onClearHistory: () => void; onClearStickerCache: () => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll">
    <SettingsGroup title={t("การอ่านข้อความ")}>
      <SettingRow title={t("อ่านเมื่อเลื่อนถึงข้อความล่าสุด")} subtitle={t("ข้อความใหม่จะยังไม่ถูกอ่านจนกว่าจะเลื่อนถึงด้านล่าง")}><Toggle checked={settings.markReadOnBottom} onChange={(checked) => onSetting("markReadOnBottom", checked)} /></SettingRow>
      <SettingRow title={t("เส้นข้อความใหม่")} subtitle={t("แสดงคำว่า ‘ข้อความใหม่’ ก่อนข้อความที่ยังไม่ได้อ่าน")}><Toggle checked={settings.showUnreadDivider} onChange={(checked) => onSetting("showUnreadDivider", checked)} /></SettingRow>
      <SettingRow title={t("จำนวนคนที่อ่าน")} subtitle={t("ข้อความที่คุณส่งจะแสดงจำนวนผู้อ่านเมื่อ LINE ส่งข้อมูลมา")}><Toggle checked={settings.showReadCount} onChange={(checked) => onSetting("showReadCount", checked)} /></SettingRow>
      <SettingRow title={t("ตามข้อความล่าสุดอัตโนมัติ")} subtitle={t("ถ้าอยู่ท้ายแชต ให้เลื่อนตามข้อความใหม่โดยไม่เด้งตอนกำลังอ่านข้อความเก่า")}><Toggle checked={settings.autoScrollNewMessages} onChange={(checked) => onSetting("autoScrollNewMessages", checked)} /></SettingRow>
    </SettingsGroup>
    <SettingsGroup title={t("ประวัติและแคช")}>
      <SettingRow title={t("ล้างประวัติในเครื่อง")} subtitle={t("ล้าง SQLite history และ media cache โดยไม่ลบข้อความบน LINE")}><button className="secondary-button danger-outline" type="button" onClick={onClearHistory}>{t("ล้างประวัติ")}</button></SettingRow>
      <SettingRow title={t("ล้างแคชสติกเกอร์")} subtitle={t("ดึงรายการสติกเกอร์ที่เป็นเจ้าของใหม่")}><button className="secondary-button" type="button" onClick={onClearStickerCache}>{t("ล้างแคช")}</button></SettingRow>
    </SettingsGroup>
    <SettingsGroup title={t("การส่งข้อความ")}><SettingRow title={t("ปุ่มส่งข้อความ")} subtitle={t("Shift + Enter ขึ้นบรรทัดใหม่เสมอ")}><select className="settings-select" aria-label={t("ปุ่มส่งข้อความ")} value={settings.sendKey} onChange={(event) => onSendKey(event.target.value as SendKey)}><option value="enter">Enter</option><option value="ctrl-enter">Ctrl + Enter</option><option value="alt-enter">Alt + Enter</option></select></SettingRow><SettingRow title={t("กู้คืน Outbox")} subtitle={t("ข้อความมี local ID, retry และกู้สถานะหลัง timeout")}><span className="settings-status status-good">{t("เปิดใช้งาน")}</span></SettingRow></SettingsGroup>
  </div>;
}

function MediaSettings({ settings, onSetting }: { settings: AppSettings; onSetting: (key: keyof AppSettings, value: boolean) => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll">
    <SettingsGroup title={t("ตัวดูรูปภาพ")}>
      <SettingRow title={t("เปิดรูปในหน้าต่างแยก")} subtitle={t("ใช้หน้าต่างดูรูปแบบ LINE และไม่บังหน้าต่างแชตหลัก")}><Toggle checked={settings.openImagesInWindow} onChange={(checked) => onSetting("openImagesInWindow", checked)} /></SettingRow>
      <SettingRow title={t("วนรูปเมื่อถึงรูปสุดท้าย")} subtitle={t("กดลูกศรถัดไปจากรูปสุดท้ายเพื่อกลับไปรูปแรก")}><Toggle checked={settings.loopImageGallery} onChange={(checked) => onSetting("loopImageGallery", checked)} /></SettingRow>
    </SettingsGroup>
    <SettingsGroup title={t("การโหลดสื่อ")}>
      <SettingRow title={t("โหลดรูป OpenChat อัตโนมัติ")} subtitle={t("ปิดได้หากต้องการลดการใช้เน็ตใน OpenChat")}><Toggle checked={settings.autoMedia} onChange={(checked) => onSetting("autoMedia", checked)} /></SettingRow>
      <SettingRow title={t("รูปในแชต")} subtitle={t("แคช preview ในเครื่องและเปิดรูปเต็มจากหน้าต่างดูรูป")}><span className="settings-status status-good">{t("แคชก่อน")}</span></SettingRow>
    </SettingsGroup>
  </div>;
}

function CallSettings({ available, settings, onSetting, onDeviceChange }: {
  available: boolean;
  settings: AppSettings;
  onSetting: (key: keyof AppSettings, value: boolean) => void;
  onDeviceChange: (key: "callInputDevice" | "callOutputDevice" | "callCameraDevice", value: string) => void;
}) {
  const { t } = useAppTranslation();
  const [devices, setDevices] = useState<{
    inputs: AudioDeviceResult[];
    outputs: AudioDeviceResult[];
    cameras: Array<{ id: string; name: string }>;
  }>({ inputs: [], outputs: [], cameras: [] });
  useEffect(() => {
    if (!lineyEngine.isNative) return;
    let active = true;
    void lineyEngine.request<{
      inputs?: AudioDeviceResult[];
      outputs?: AudioDeviceResult[];
      cameras?: Array<{ id: string; name: string }>;
    }>("call.devices", {}, 8_000).then((result) => {
      if (!active) return;
      setDevices({
        inputs: (result?.inputs ?? []).filter((device) => device.kind === "input"),
        outputs: (result?.outputs ?? []).filter((device) => device.kind === "output"),
        cameras: result?.cameras ?? [],
      });
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  const pick = (
    key: "callInputDevice" | "callOutputDevice" | "callCameraDevice",
    autoKey: "callInputAuto" | "callOutputAuto" | "callCameraAuto",
    value: string,
  ) => {
    onSetting(autoKey, value === "");
    onDeviceChange(key, value);
  };
  const missingInput = !settings.callInputAuto && Boolean(settings.callInputDevice)
    && devices.inputs.length > 0
    && !devices.inputs.some((device) => device.id === settings.callInputDevice || device.name === settings.callInputDevice);
  const missingOutput = !settings.callOutputAuto && Boolean(settings.callOutputDevice)
    && devices.outputs.length > 0
    && !devices.outputs.some((device) => device.id === settings.callOutputDevice || device.name === settings.callOutputDevice);
  return <div className="settings-scroll">
    <div className="feature-banner"><div className="feature-icon"><Phone size={21}/></div><div><strong>{t("เสียง 1:1")}</strong><p>{available ? t("PipeWire + Opus พร้อม · ขาออกใช้ PLANET และขาเข้าใช้ Andromeda answer flow") : t("ยังไม่รองรับบนระบบนี้")}</p></div><span className={`beta-chip ${available ? "status-good" : ""}`}>{available ? t("พร้อมโทร") : t("ปิดใช้งาน")}</span></div>
    <SettingsGroup title={t("อุปกรณ์สำหรับการโทร")}>
      <SettingRow title={t("ไมโครโฟน")} subtitle={t("เลือกแหล่งเสียงขาเข้าสำหรับการโทรครั้งถัดไป")}>
        <div className="settings-device-control">
          <select
            className="settings-select"
            aria-label={t("ไมโครโฟน")}
            value={settings.callInputAuto ? "" : settings.callInputDevice}
            onChange={(event) => pick("callInputDevice", "callInputAuto", event.target.value)}
            disabled={!available}
          >
            <option value="">{t("ค่าเริ่มต้นของระบบ")}</option>
            {devices.inputs.map((device) => <option key={device.id} value={device.id}>{device.name}</option>)}
          </select>
          {missingInput && <span className="settings-device-warning">{t("อุปกรณ์ที่บันทึกไว้ไม่พร้อมใช้งาน · จะใช้ค่าเริ่มต้นของระบบ")}</span>}
        </div>
      </SettingRow>
      <SettingRow title={t("ลำโพง")} subtitle={t("เลือกเสียงออกสำหรับการโทรครั้งถัดไป")}>
        <div className="settings-device-control">
          <select
            className="settings-select"
            aria-label={t("ลำโพง")}
            value={settings.callOutputAuto ? "" : settings.callOutputDevice}
            onChange={(event) => pick("callOutputDevice", "callOutputAuto", event.target.value)}
            disabled={!available}
          >
            <option value="">{t("ค่าเริ่มต้นของระบบ")}</option>
            {devices.outputs.map((device) => <option key={device.id} value={device.id}>{device.name}</option>)}
          </select>
          {missingOutput && <span className="settings-device-warning">{t("อุปกรณ์ที่บันทึกไว้ไม่พร้อมใช้งาน · จะใช้ค่าเริ่มต้นของระบบ")}</span>}
        </div>
      </SettingRow>
      <SettingRow title={t("วิดีโอคอล")} subtitle={t("เปิดปุ่มวิดีโอ กล้อง และแชร์หน้าจอในสาย 1:1")}><Toggle checked={settings.videoCalls} onChange={(checked) => onSetting("videoCalls", checked)} /></SettingRow>
      <SettingRow title={t("กล้อง")} subtitle={t("ใช้เมื่อเปิดวิดีโอคอล")}>
        <div className="settings-device-control">
          <select
            className="settings-select"
            aria-label={t("กล้อง")}
            value={settings.callCameraAuto ? "" : settings.callCameraDevice}
            onChange={(event) => pick("callCameraDevice", "callCameraAuto", event.target.value)}
            disabled={!available}
          >
            <option value="">{t("ค่าเริ่มต้นของระบบ")}</option>
            {devices.cameras.map((camera) => <option key={camera.id} value={camera.id}>{camera.name}</option>)}
          </select>
        </div>
      </SettingRow>
    </SettingsGroup>
    <SettingsGroup title={t("ขอบเขตการโทร")}>
      <SettingRow title={t("เสียง 1:1 ขาออก")} subtitle={t("PLANET/Cassini · โทรออก mute เลือกลำโพง และวางสาย")}><span className={`settings-status ${available ? "status-good" : ""}`}>{available ? t("เปิดใช้งาน") : t("ยังไม่พร้อม")}</span></SettingRow>
      <SettingRow title={t("สายเรียกเข้า")} subtitle="Andromeda INVITE → 100/180/200 → ACK + SRTP/Opus"><span className={`settings-status ${available ? "status-good" : ""}`}>{available ? t("Experimental · เปิดรับสาย") : t("ยังไม่พร้อม")}</span></SettingRow>
      <SettingRow title={t("ปฏิเสธสาย")} subtitle={t("ปิดหน้ารับสายในเครื่อง; LINEJS 3.4.2 ยังไม่มี reject RPC ระดับสูง")}><span className="settings-status">{t("ปิดในเครื่อง")}</span></SettingRow>
      <SettingRow title={t("วิดีโอ / group call / LiveTalk")} subtitle={t("ยังไม่เปิดจนกว่า media lifecycle และ live test จะครบ")}><span className="settings-status">{t("ปิดไว้")}</span></SettingRow>
    </SettingsGroup>
  </div>;
}

function FeatureSettings({ title, body }: { title: string; body: string }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll"><div className="settings-placeholder"><div className="placeholder-orb"><Users size={25}/></div><h3>{title}</h3><p>{body}</p><span className="settings-status status-good">{t("เชื่อมกับ LINE โดยตรง")}</span></div></div>;
}

function AdvancedSettings({ onClearHistory, onFullSync }: { onClearHistory: () => void; onFullSync: () => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll"><SettingsGroup title={t("การดูแลข้อมูล")}><SettingRow title={t("ล้างข้อมูลในเครื่อง")} subtitle={t("ใช้เมื่อจะส่งต่อเครื่องหรือแก้ปัญหา database")}><button className="secondary-button danger-outline" type="button" onClick={onClearHistory}>{t("ล้างประวัติ")}</button></SettingRow></SettingsGroup><SettingsGroup title={t("การเชื่อมต่อ")}><SettingRow title={t("ซิงก์ทั้งหมด")} subtitle={t("ซิงก์ friends, Talk, OpenChat และประวัติล่าสุดเมื่อสั่งแบบเต็ม")}><button className="secondary-button" type="button" onClick={onFullSync}>{t("เริ่ม Full sync")}</button></SettingRow></SettingsGroup></div>;
}

function DeveloperSettings({ settings, onSetting }: { settings: AppSettings; onSetting: (key: keyof AppSettings, value: boolean) => void }) {
  const { t } = useAppTranslation();
  return <div className="settings-scroll">
    <SettingsGroup title={t("เครื่องมือสำหรับนักพัฒนา")}>
      <SettingRow title={t("Flex / Rich → JSON ดิบ")} subtitle={t("แสดง JSON แทนการ์ดข้อความ Flex และ Rich เพื่อ Debug สามารถสลับกลับในแต่ละข้อความได้ และอาจมีข้อมูลส่วนตัวของข้อความ")}>
        <Toggle checked={settings.developerFlexRaw} onChange={(enabled) => onSetting("developerFlexRaw", enabled)} />
      </SettingRow>
    </SettingsGroup>
  </div>;
}

function AboutSettings() {
  const { t } = useAppTranslation();
  // app.getVersion() arrives with updater_state; never invent a version here.
  const [update, setUpdate] = useState<{status:string;channel:string;version:string;packageKind?:string|null;managed?:boolean;availableVersion?:string|null;releaseNotes?:string;percent?:number;error?:string|null}>({status:"idle",channel:"preview",version:""});
  const [busy, setBusy] = useState(false);
  const [deferredVersion, setDeferredVersion] = useState<string | null>(null);
  useEffect(() => {
    if (!window.lineyDesktop) return;
    let active = true;
    const refresh = () => window.lineyDesktop?.invoke<typeof update>("updater_state").then(value => { if (active) setUpdate(value); }).catch(() => {});
    const off = window.lineyDesktop.onEvent(event => {
      if (event.name === "liney:updater:event" && event.payload && typeof event.payload === "object") setUpdate(event.payload as typeof update);
    });
    void refresh();
    return () => { active = false; off(); };
  }, []);
  const run = async (command:string) => {
    if (!window.lineyDesktop || busy) return;
    setBusy(true);
    try {
      const value = await window.lineyDesktop.invoke<typeof update | boolean>(command);
      if (value && typeof value === "object") setUpdate(value);
    } catch (error) {
      setUpdate(current => ({...current,status:"error",error:String(error).slice(0,300)}));
    } finally { setBusy(false); }
  };
  const statusText:Record<string,string> = {idle:t("ยังไม่ได้ตรวจสอบ"),checking:t("กำลังตรวจสอบเวอร์ชัน…"),downloaded:t("พร้อมติดตั้ง"),current:t("ใช้เวอร์ชันล่าสุดแล้ว"),unconfigured:update.managed ? t("อัปเดตผ่านระบบแพ็กเกจ") : t("ยังไม่ได้ตั้งค่า Update Feed"),error:t("ตรวจสอบการอัปเดตไม่สำเร็จ")};
  const statusHeadline = update.status === "available"
    ? t("มีเวอร์ชันใหม่ {{version}}", { version: update.availableVersion || "" })
    : statusText[update.status] || t("สถานะการอัปเดต");
  const statusDetail = update.status === "current"
    ? t("Liney {{version}} เป็นเวอร์ชันล่าสุด", { version: update.version })
    : update.status === "available"
      ? t("เวอร์ชันปัจจุบัน {{version}} · ดาวน์โหลดได้โดยไม่ปิดแอป", { version: update.version })
      : update.status === "downloaded"
        ? t("เวอร์ชัน {{version}} ผ่านการตรวจสอบแล้ว", { version: update.availableVersion || "" })
        : update.status === "downloading"
          ? t("กำลังดาวน์โหลดในพื้นหลัง")
          : update.error || t("ตรวจสอบเวอร์ชันใหม่จาก Cytech Team");
  const notes = update.releaseNotes ?? "";
  const canCheck = !busy && !update.managed && update.status !== "checking" && update.status !== "downloading";
  return <div className="settings-scroll about-settings">
    <div className="settings-placeholder about-hero"><div className="placeholder-orb"><Info size={25}/></div><h3>{t("Liney — LINE ที่สร้างมาเพื่อ Linux")}</h3><p>{t("Unofficial LINE client สำหรับ Linux · React + Electron · LINEJS Worker · SQLite history")}</p><span className="settings-status about-version">{t("เวอร์ชัน")} {update.version || "—"} · {update.channel === "stable" ? t("เสถียร") : t("ทดลอง")}{update.packageKind ? ` · ${update.packageKind.toUpperCase()}` : ""}</span></div>
    <SettingsGroup title={t("อัปเดตซอฟต์แวร์")}>
      <div className="setting-row update-status-row"><div><strong>{statusHeadline}</strong><span>{statusDetail}</span></div><div className="setting-control"><button type="button" className="settings-action-button" disabled={!canCheck} onClick={() => void run("check_for_updates")}><RefreshCw size={14}/> {t("ตรวจสอบ")}</button></div></div>
      {update.status === "available" && update.availableVersion !== deferredVersion && <div className="update-action"><div className="update-action-copy"><strong>{t("พร้อมอัปเดต")}</strong><span>{t("ดาวน์โหลดและติดตั้งภายหลังได้")}</span></div><div className="update-actions"><button type="button" className="settings-action-button" onClick={() => setDeferredVersion(update.availableVersion || null)}>{t("ไว้ภายหลัง")}</button><button type="button" className="settings-action-button primary" disabled={busy} onClick={() => void run("download_update")}>{t("ดาวน์โหลด")}</button></div></div>}
      {update.status === "downloading" && <div className="update-progress"><progress max="100" value={update.percent ?? 0}/><span>{update.percent ?? 0}%</span></div>}
      {update.status === "downloaded" && <div className="update-action"><div className="update-action-copy"><strong>{t("พร้อมติดตั้ง")}</strong><span>{t("ไฟล์อัปเดตผ่านการตรวจสอบความถูกต้องแล้ว")}</span></div><div className="update-actions"><button type="button" className="settings-action-button primary" onClick={() => void run("install_update")}>{t(update.packageKind === "flatpak" ? "เปิดตัวติดตั้ง" : ["deb", "rpm", "pacman"].includes(update.packageKind ?? "") ? "ติดตั้งแพ็กเกจและรีสตาร์ต" : "รีสตาร์ตและอัปเดต")}</button></div></div>}
      {notes && (update.status === "available" || update.status === "downloaded") && <div className="update-release-notes"><strong>{t("บันทึกประจำรุ่น")}</strong><ReleaseNotes value={notes}/></div>}
      {(update.status === "error" || update.status === "unconfigured") && update.error && <p className="update-error">{update.error}</p>}
      <p className="update-footnote">{t("ช่องทาง Preview และ Stable แยกจากกัน · ตรวจสอบ SHA-512 จาก metadata ของแพ็กเกจ · รองรับ AppImage, DEB, RPM, pacman และ Flatpak")}</p>
    </SettingsGroup>
  </div>;
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="settings-group"><h3>{title}</h3><div className="settings-card">{children}</div></section>;
}

function SettingRow({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <div className="setting-row"><div><strong>{title}</strong><span>{subtitle}</span></div><div className="setting-control">{children}</div></div>;
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange?: (checked: boolean) => void; label?: string }) {
  return <button type="button" className={`toggle ${checked ? "on" : ""}`} aria-pressed={checked} aria-label={label} onClick={() => onChange?.(!checked)}><span /></button>;
}

function SelectLike({ value }: { value: string }) {
  return <output className="settings-static-value">{value}</output>;
}

function Segment({ options, labels, selected, onChange }: { options: string[]; labels?: Record<string, string>; selected: string; onChange: (value: string) => void }) {
  return <div className="segment">{options.map((item) => <button type="button" key={item} className={selected === item ? "active" : ""} onClick={() => onChange(item)}>{labels?.[item] ?? item}</button>)}</div>;
}

function ThemeCards({ themeMode, dark, onThemeMode }: { themeMode: ThemeMode; dark: boolean; onThemeMode: (v: ThemeMode) => void }) {
  const { t } = useAppTranslation();
  return <div className="theme-cards">
    <button className={`theme-card ${themeMode === "system" ? "active" : ""}`} onClick={() => onThemeMode("system")}><Monitor size={18}/><div className={`theme-preview ${dark ? "dark-preview" : "light-preview"}`}><i/><i/><i/></div><span>{t("ตามระบบ")}</span></button>
    <button className={`theme-card ${themeMode === "light" ? "active" : ""}`} onClick={() => onThemeMode("light")}><Sun size={18}/><div className="theme-preview light-preview"><i/><i/><i/></div><span>{t("สว่าง")}</span></button>
    <button className={`theme-card ${themeMode === "dark" ? "active" : ""}`} onClick={() => onThemeMode("dark")}><Moon size={18}/><div className="theme-preview dark-preview"><i/><i/><i/></div><span>{t("มืด")}</span></button>
  </div>;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error(translateText(activeLocaleLanguage(), "อ่านไฟล์ไม่สำเร็จ")));
    reader.readAsDataURL(file);
  });
}

function clipboardImageFromData(data: DataTransfer | null): File | null {
  if (!data) return null;

  const directFile = Array.from(data.files).find((file) => file.type.toLowerCase().startsWith("image/"));
  if (directFile) return directFile;

  for (const item of Array.from(data.items)) {
    if (item.kind !== "file" || !item.type.toLowerCase().startsWith("image/")) continue;
    const file = item.getAsFile();
    if (file) return file;
  }
  return null;
}

function defaultMediaFilename(mime?: string): string {
  const value = mime?.toLowerCase();
  const extension = value === "image/png"
    ? "png"
    : value === "image/gif"
      ? "gif"
      : value === "image/webp"
        ? "webp"
        : value === "image/avif"
          ? "avif"
          : value === "image/bmp"
            ? "bmp"
            : value === "image/jpeg"
              ? "jpg"
              : "jpg";
  return `pasted-image.${extension}`;
}

function mimeFromFilename(filename: string): string {
  const extension = filename.toLowerCase().split(".").at(-1);
  return ({
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    avif: "image/avif",
    bmp: "image/bmp",
    mp4: "video/mp4",
    m4v: "video/x-m4v",
    mov: "video/quicktime",
    webm: "video/webm",
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    wav: "audio/wav",
    ogg: "audio/ogg",
    flac: "audio/flac",
    pdf: "application/pdf",
    zip: "application/zip",
    txt: "text/plain",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  } as Record<string, string>)[extension ?? ""] ?? "application/octet-stream";
}

function mediaContentTypeForMime(mime: string): number {
  const value = mime.toLowerCase();
  if (value.startsWith("image/")) return 1;
  if (value.startsWith("video/")) return 2;
  if (value.startsWith("audio/")) return 3;
  return 14;
}

/** Read the local clip length before upload so sends carry LINE's DURATION. */
function probeMediaDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    let settled = false;
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => finish(Number.isFinite(video.duration) ? Math.round(video.duration * 1_000) : 0);
    video.onerror = () => finish(0);
    window.setTimeout(() => finish(0), 4_000);
    video.src = url;
  });
}

function formatSendError(value: unknown): string {
  const raw = String(value ?? "").trim();
  const normalized = raw.toLowerCase();
  if (
    raw.includes("E2EE_UPDATE_SENDER_KEY")
    || normalized.includes("invalid sender key")
    || raw.includes("ต้องซิงก์คีย์ E2EE")
  ) {
    return "ต้องซิงก์คีย์ E2EE กับมือถือก่อนส่ง — กด “รับคีย์ E2EE จากมือถือ” แล้วสแกน QR ด้วย LINE บัญชีเดียวกัน";
  }
  if (raw.includes("NOT_A_MEMBER")) return "คุณไม่ได้อยู่ในกลุ่มนี้แล้ว จึงส่งข้อความไม่ได้";
  return raw.length > 180 ? raw.slice(0, 177) + "…" : raw;
}

function mediaLabel(contentType: number, filename: string): string {
  const label = contentType === 2 ? "วิดีโอ" : contentType === 3 ? "เสียง" : contentType === 14 ? "ไฟล์" : "รูปภาพ";
  return filename ? `${label}: ${filename}` : label;
}

/** LINE stores mentions as S/E offsets in contentMetadata.MENTION. */
function messageMentions(message: Message): MessageMention[] {
  return parseMessageMentions(message.text, message.raw);
}

/** LINE returns a millisecond expiry (about a week) for uploaded attachments. */
function attachmentExpiresAt(message: Message): number {
  const metadata = (message.raw as { contentMetadata?: Record<string, unknown> } | undefined)?.contentMetadata;
  const value = Number(metadata?.FILE_EXPIRE_TIMESTAMP ?? metadata?.fileExpireTimestamp ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function hasUserVisibleMessageText(message: Message): boolean {
  const text = String(message.text ?? "").trim();
  if (!text) return false;
  const contentType = Number(message.contentType ?? 0);
  const normalized = text.toLowerCase();
  const placeholders: Record<number, string[]> = {
    1: ["รูปภาพ", "image", "photo"],
    2: ["วิดีโอ", "video"],
    3: ["ข้อความเสียง", "เสียง", "audio"],
    14: ["ไฟล์", "file"],
  };
  if ((placeholders[contentType] ?? []).includes(normalized)) return false;
  // Outgoing media bubbles previously stored "วิดีโอ: name" as their text.
  // The video card already carries the filename, so do not repeat it.
  if (contentType === 2 && ["วิดีโอ", "video", "影片"].some((prefix) => normalized.startsWith(`${prefix}:`))) {
    return false;
  }
  return true;
}

function activeLocaleLanguage(): AppLanguage {
  if (typeof document !== "undefined") {
    const lang = document.documentElement.lang;
    if (isSupportedLanguage(lang)) return lang;
  }
  return "th";
}

function formatListTime(value: number) {
  const date = new Date(Number(value));
  if (!value || Number.isNaN(date.getTime())) return "";
  const locale = getLocaleTag(activeLocaleLanguage());
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  }
  const delta = now.getTime() - date.getTime();
  if (delta < 7 * 24 * 60 * 60 * 1000) {
    return new Intl.DateTimeFormat(locale, { weekday: "short" }).format(date);
  }
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(date);
}

function formatTime(value: number) {
  const lang = activeLocaleLanguage();
  const date = new Date(Number(value));
  if (Number.isNaN(date.getTime())) return translateText(lang, "ตอนนี้");
  return new Intl.DateTimeFormat(getLocaleTag(lang), { hour: "2-digit", minute: "2-digit" }).format(date);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
}

function avatarColor(index: number) {
  const palette = ["#f28bad", "#4f8cff", "#ffb86b", "#2fcf78", "#a78bfa", "#55c2c3", "#ef7a64", "#6f86d6"];
  return palette[index % palette.length];
}

function CallModal({
  chat,
  peer,
  state,
  muted,
  microphoneAvailable,
  speakerAvailable,
  error,
  incomingSupported,
  outputDevices,
  outputTarget,
  onAccept,
  onAcceptVideo,
  videoCalls,
  videoEnabled,
  cameraAvailable,
  screenAvailable,
  screenSharing,
  screenTargets,
  screenTarget,
  remoteVideoFrame,
  videoLive,
  videoStalled,
  videoCapable,
  onToggleVideo,
  onToggleScreen,
  onScreenTarget,
  onReject,
  onMute,
  onOutput,
  onClose,
}: {
  chat: Chat;
  peer: string;
  state: CallState;
  muted: boolean;
  microphoneAvailable: boolean;
  speakerAvailable: boolean;
  error: string;
  incomingSupported: boolean;
  outputDevices: AudioDeviceResult[];
  outputTarget: string;
  onAccept: () => void;
  /** Only for an incoming video call. */
  onAcceptVideo?: () => void;
  videoCalls: boolean;
  videoEnabled: boolean;
  cameraAvailable: boolean;
  screenAvailable: boolean;
  screenSharing: boolean;
  screenTargets: ScreenShareTargetResult[];
  screenTarget: string;
  remoteVideoFrame: string;
  videoLive: boolean;
  videoStalled: boolean;
  videoCapable: boolean;
  onToggleVideo: () => void;
  onToggleScreen: () => void;
  onScreenTarget: (target: string) => void;
  onReject: () => void;
  onMute: () => void;
  onOutput: (target: string) => void;
  onClose: () => void;
}) {
  const { t, td } = useAppTranslation();
  const status = state === "incoming"
    ? t("สายเรียกเข้า")
    : state === "acquiring"
      ? t("กำลังเตรียมการโทร…")
      : state === "connecting"
        ? t("กำลังเชื่อมต่อ…")
        : state === "ringing"
          ? t("กำลังเรียก…")
          : state === "in-call"
            ? t("กำลังสนทนา")
            : state === "failed"
              ? t("สายเสียงไม่พร้อม")
              : state === "ended"
                ? t("สิ้นสุดการโทร")
                : t("สายเสียง");
  const [expanded, setExpanded] = useState(false);
  const [popped, setPopped] = useState(false);
  const peerLabel = chat.name || peer;
  const selectedOutput = outputDevices.find((device) => device.id === outputTarget);
  const outputLabel = outputTarget === ""
    ? t("ค่าเริ่มต้น")
    : (selectedOutput?.description || selectedOutput?.name || t("ลำโพง"));
  // No animation in the second window: frames stop while the main window is minimized, and the card would stay invisible.
  const view = <motion.div className="call-backdrop" initial={popped ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={popped ? undefined : { opacity: 0 }}>
    <motion.div className={expanded || popped ? "call-card expanded" : "call-card"} initial={popped ? false : { scale: .94, y: 16 }} animate={{ scale: 1, y: 0 }} exit={popped ? undefined : { scale: .96, y: 10 }}>
      <button className="call-popout" type="button" aria-label={popped ? t("กลับไปหน้าต่างหลัก") : t("แยกสายเป็นอีกหน้าต่าง")} title={popped ? t("กลับไปหน้าต่างหลัก") : t("แยกสายเป็นอีกหน้าต่าง")} onClick={() => setPopped((value) => !value)}><PictureInPicture2 size={16}/></button>
      {popped ? null : <button className="call-expand" type="button" aria-label={expanded ? t("ย่อหน้าจอสาย") : t("ขยายหน้าจอสาย")} title={expanded ? t("ย่อหน้าจอสาย") : t("ขยายหน้าจอสาย")} onClick={() => setExpanded((value) => !value)}>{expanded ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}</button>}
      {videoCalls && videoLive ? <>{videoStalled ? <Avatar chat={chat} size="large" /> : null}<canvas className="call-remote-video" ref={attachVideoCanvas} style={videoStalled ? { display: "none" } : undefined} aria-label={t("วิดีโอจากอีกฝั่ง")} /></> : videoCalls && remoteVideoFrame ? <img className="call-remote-video" src={remoteVideoFrame} alt={t("วิดีโอจากอีกฝั่ง")} /> : <Avatar chat={chat} size="large" />}
      {videoCalls && videoLive && (videoEnabled || screenSharing) ? <video className={screenSharing ? "call-self-video" : "call-self-video mirrored"} ref={attachSelfPreview} autoPlay muted playsInline aria-label={t("ภาพที่คุณกำลังส่ง")} /> : null}
      <h2>{peerLabel}</h2>
      <p>{status}</p>
      {error ? <div className="call-note call-error" role="status" aria-live="polite">{td(error)}</div> : null}
      {state === "in-call" ? <div className="call-wave" aria-label={muted ? t("ปิดไมโครโฟน") : t("กำลังสนทนา")}><i/><i/><i/><i/><i/></div> : null}
      {state === "incoming" ? (
        <div className="call-actions">
          <button className="hangup" type="button" onClick={onReject}><Phone size={20}/><span>{t("ปฏิเสธ")}</span></button>
          <button type="button" disabled={!incomingSupported} title={incomingSupported ? t("รับเป็นสายเสียง") : t("ระบบรับสายยังไม่พร้อมบนเครื่องนี้")} onClick={onAccept}><Phone size={20}/><span>{incomingSupported ? t("รับเสียง") : t("รับสายยังไม่พร้อม")}</span></button>
          {onAcceptVideo ? <button type="button" disabled={!videoCalls || !incomingSupported} title={videoCalls ? t("รับเป็นวิดีโอคอล") : t("ปิดวิดีโอคอลอยู่ในตั้งค่าการโทร")} onClick={onAcceptVideo}><Video size={20}/><span>{t("รับวิดีโอ")}</span></button> : null}
        </div>
      ) : state === "failed" || state === "ended" ? (
        <button className="secondary-button" type="button" onClick={onClose}>{t("ปิด")}</button>
      ) : (
        <div className="call-actions">
          <button
            type="button"
            className={muted ? "active" : ""}
            disabled={!microphoneAvailable}
            title={microphoneAvailable ? (muted ? t("เปิดไมค์") : t("ปิดไมค์")) : t("ไม่พบไมโครโฟน · สายยังทำงานและฟังอีกฝั่งได้")}
            onClick={onMute}
          ><Mic size={19}/><span>{microphoneAvailable ? (muted ? t("เปิดไมค์") : t("ปิดไมค์")) : t("ไม่มีไมค์")}</span></button>
          <label className="call-device-picker" title={speakerAvailable && outputDevices.length ? t("เลือกอุปกรณ์เสียงออก") : t("ไม่พบลำโพง · สายยังเชื่อมต่อได้")}>
            <Volume2 size={19}/>
            <span>{speakerAvailable ? outputLabel : t("ไม่มีลำโพง")}</span>
            <select aria-label={t("อุปกรณ์เสียงออก")} value={outputTarget} onChange={(event) => onOutput(event.target.value)} disabled={!speakerAvailable || !outputDevices.length}>
              <option value="">{t("ค่าเริ่มต้น")}</option>
              {outputDevices.map((device) => <option key={device.id} value={device.id}>{device.description || device.name}</option>)}
            </select>
          </label>
          {videoCalls && state === "in-call" ? <>
            <button type="button" className={videoEnabled ? "active" : ""} disabled={!cameraAvailable || !(videoCapable || videoLive)} title={!(videoCapable || videoLive) ? t("LINE ยังไม่ได้เปิดช่องวิดีโอสำหรับสายนี้") : cameraAvailable ? (videoEnabled ? t("ปิดกล้อง") : t("เปิดกล้อง")) : t("ไม่พบกล้อง · สายยังทำงานต่อได้")} onClick={onToggleVideo}><Video size={19}/><span>{cameraAvailable ? (videoEnabled ? t("ปิดกล้อง") : t("เปิดกล้อง")) : t("ไม่มีกล้อง")}</span></button>
            <button type="button" className={screenSharing ? "active" : ""} disabled={!(videoLive || (screenAvailable && videoCapable))} title={!(videoCapable || videoLive) ? t("LINE ยังไม่ได้เปิดช่องวิดีโอสำหรับสายนี้") : screenAvailable || videoLive ? (screenSharing ? t("หยุดแชร์หน้าจอ") : t("แชร์หน้าจอ")) : t("แชร์หน้าจอไม่ได้บนระบบนี้")} onClick={onToggleScreen}><MonitorUp size={19}/><span>{screenSharing ? t("หยุดแชร์") : t("แชร์จอ")}</span></button>
            {!videoLive && screenAvailable && screenTargets.length > 1 && !screenSharing ? <label className="call-device-picker" title={t("เลือกหน้าจอที่จะแชร์")}><span>{screenTargets.find((target) => target.id === screenTarget)?.name ?? t("หน้าจอ")}</span><select aria-label={t("เลือกหน้าจอที่จะแชร์")} value={screenTarget} onChange={(event) => onScreenTarget(event.target.value)}>{screenTargets.map((target) => <option key={target.id} value={target.id}>{target.name}</option>)}</select></label> : null}
          </> : null}
          <button className="hangup" type="button" onClick={onClose}><Phone size={20}/><span>{t("วางสาย")}</span></button>
        </div>
      )}
      {videoCalls && state === "in-call" && !videoCapable && !videoLive ? <div className="call-note">{t("LINE ยังไม่ได้เปิดช่องวิดีโอสำหรับสายนี้")}</div> : null}

      <div className="call-note">
        {state === "incoming"
          ? t("LINE 1:1 · สายเรียกเข้า")
          : state === "in-call"
            ? t("สายเสียง 1:1")
            : "LINE 1:1"}
      </div>
    </motion.div>
  </motion.div>;
  return popped ? <PopoutWindow title={peerLabel} onClose={() => setPopped(false)}>{view}</PopoutWindow> : view;
}
