import type { ChatKind, OutboxRecord } from "./database";
import { parseFlexMessage } from "./flex";
import { messageFingerprint } from "./outbox";

export type ForwardSource = {
  chatId: string;
  kind: ChatKind;
  messageId: string;
  serverId?: string;
  contentType: number;
  raw?: unknown;
};

export type ForwardTarget = { chatId: string; kind: ChatKind };
export type ForwardMode = "relation" | "copy";
export type ForwardServiceCode = "TALK" | "SQUARE";

export type ForwardPayload = {
  contentType: number;
  text?: string;
  contentMetadata?: Record<string, string>;
};

export type ForwardRelation = {
  relatedMessageId: string;
  messageRelationType: "FORWARD";
  relatedMessageServiceCode: ForwardServiceCode;
};

export type ForwardMediaSource = {
  useE2EE: boolean;
  usePreview: false;
};

export const FORWARDABLE_CONTENT_TYPES = [0, 1, 2, 3, 7, 14, 22];

const MEDIA_CONTENT_TYPES = new Set([1, 2, 3, 14]);
const STICKER_METADATA_KEYS = ["STKPKGID", "STKID", "STKVER", "STKTXT", "STKOPT"];
const EMOJI_METADATA_KEYS = ["REPLACE", "STICON_OWNERSHIP"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Unwrap the live-message wrapper so composition works on history and events alike. */
function rawRecord(raw: unknown): Record<string, unknown> {
  if (!isRecord(raw)) return {};
  return isRecord(raw.raw) ? raw.raw : raw;
}

function metadataRecord(raw: unknown): Record<string, unknown> {
  const metadata = rawRecord(raw).contentMetadata;
  return isRecord(metadata) ? metadata : {};
}

function textValue(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text ? text : undefined;
}

function pick(metadata: Record<string, unknown>, keys: string[]): Record<string, string> {
  const picked: Record<string, string> = {};
  for (const key of keys) {
    const value = textValue(metadata[key]);
    if (value) picked[key] = value;
  }
  return picked;
}

export function forwardableContentType(contentType: number): boolean {
  return FORWARDABLE_CONTENT_TYPES.includes(Number(contentType));
}

export function forwardRejection(input: { contentType: number; unsent?: boolean }): "unsent" | "unsupported" | undefined {
  if (input.unsent) return "unsent";
  if (!forwardableContentType(input.contentType)) return "unsupported";
  return undefined;
}

export function sourceServerMessageId(source: Pick<ForwardSource, "messageId" | "serverId">): string {
  return String(source.serverId ?? source.messageId);
}

export function sourceServiceCode(kind: ChatKind): ForwardServiceCode {
  return kind === "openchat" ? "SQUARE" : "TALK";
}

export function forwardModeFor(targetKind: ChatKind, contentType: number): ForwardMode {
  // OpenChat attachments are created by the server from an OBS upload, so the
  // client cannot attach a relation to them.
  if (targetKind === "openchat" && MEDIA_CONTENT_TYPES.has(Number(contentType))) return "copy";
  return "relation";
}

export function forwardRelation(source: ForwardSource, mode: ForwardMode): ForwardRelation | undefined {
  if (mode !== "relation") return undefined;
  return {
    relatedMessageId: sourceServerMessageId(source),
    messageRelationType: "FORWARD",
    relatedMessageServiceCode: sourceServiceCode(source.kind),
  };
}

export function forwardMetadata(source: ForwardSource, mode: ForwardMode): Record<string, string> {
  if (mode !== "relation") return {};
  return {
    message_relation_type_code: "forward",
    message_relation_server_message_id: sourceServerMessageId(source),
    message_relation_service_code: sourceServiceCode(source.kind) === "SQUARE" ? "square" : "talk",
  };
}

export function forwardPayload(source: ForwardSource): ForwardPayload | undefined {
  const raw = rawRecord(source.raw);
  const metadata = metadataRecord(source.raw);
  const contentType = Number(source.contentType);

  if (contentType === 0) {
    const replace = textValue(metadata.REPLACE);
    if (replace && replace.includes("sticon")) {
      // LINE emoji bodies are encrypted as their placeholder text; keeping it
      // empty avoids leaking a product name into a recipient's chat.
      return { contentType: 0, text: typeof raw.text === "string" ? raw.text : "", contentMetadata: pick(metadata, EMOJI_METADATA_KEYS) };
    }
    // Preserve the user's exact text: indentation and blank lines are content.
    if (typeof raw.text !== "string" || !raw.text.trim()) return undefined;
    return { contentType: 0, text: raw.text, contentMetadata: {} };
  }

  if (contentType === 7) {
    return { contentType: 7, text: "[Sticker]", contentMetadata: pick(metadata, STICKER_METADATA_KEYS) };
  }

  if (contentType === 22) {
    const flex = parseFlexMessage(source.raw);
    if (!flex) return undefined;
    return {
      contentType: 22,
      contentMetadata: {
        FLEX_JSON: JSON.stringify(flex.contents),
        ...(flex.altText ? { ALT_TEXT: flex.altText } : {}),
        FLEX_VER: flex.version ?? "1",
        ...(flex.effectTag ? { EFFECT_TAG: flex.effectTag } : {}),
      },
    };
  }

  if (MEDIA_CONTENT_TYPES.has(contentType)) return { contentType, contentMetadata: {} };
  return undefined;
}

export function forwardMediaSource(raw: unknown): ForwardMediaSource {
  const source = rawRecord(raw);
  const chunks = source.chunks;
  const metadata = metadataRecord(raw);
  // An e2eeVersion marker without chunks means the object is ciphertext too;
  // refusing to read it from OBS is safer than forwarding encrypted bytes.
  const markedE2EE = textValue(metadata.e2eeVersion) === "2";
  return { useE2EE: (Array.isArray(chunks) && chunks.length > 0) || markedE2EE, usePreview: false };
}

export function planForwardTargets(
  source: ForwardSource,
  targets: ForwardTarget[],
): Array<{ target: ForwardTarget; mode: ForwardMode }> {
  return targets.map((target) => ({ target, mode: forwardModeFor(target.kind, source.contentType) }));
}

export function forwardOutboxDraft(
  source: ForwardSource,
  target: ForwardTarget,
  localId: string,
  createdAt: number,
  modeOverride?: ForwardMode,
): OutboxRecord | undefined {
  const payload = forwardPayload(source);
  if (!payload) return undefined;
  const mode = modeOverride ?? forwardModeFor(target.kind, payload.contentType);
  const relation = forwardRelation(source, mode);
  return {
    localId,
    chatId: target.chatId,
    kind: target.kind,
    contentType: payload.contentType,
    ...(payload.text !== undefined ? { text: payload.text } : {}),
    contentMetadata: payload.contentMetadata,
    ...(relation
      ? {
        relatedMessageId: relation.relatedMessageId,
        relationType: "forward" as const,
        relationServiceCode: relation.relatedMessageServiceCode,
      }
      : {}),
    fingerprint: messageFingerprint({
      chatId: target.chatId,
      kind: target.kind,
      contentType: payload.contentType,
      ...(payload.text !== undefined ? { text: payload.text } : {}),
      createdAt,
      relatedMessageId: relation?.relatedMessageId,
    }),
    status: "queued",
    attempts: 0,
    createdAt,
    updatedAt: createdAt,
  };
}
