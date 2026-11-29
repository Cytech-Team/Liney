import { describe, expect, test } from "bun:test";
import {
  echoMatches,
  isRetryableError,
  isUncertainSendError,
  messageFingerprint,
  outboxToMessage,
  retryDelayMs,
} from "./outbox";
import type { OutboxRecord } from "./database";

const record: OutboxRecord = {
  localId: "local-1",
  chatId: "u-peer",
  kind: "dm",
  contentType: 0,
  text: "hello",
  fingerprint: "fingerprint",
  status: "unknown",
  attempts: 1,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
};

describe("outbox reconciliation", () => {
  test("fingerprints repeated text by sequence and content metadata", () => {
    const first = messageFingerprint({ chatId: "u-peer", kind: "dm", contentType: 0, text: "hello", createdAt: record.createdAt, sequence: 0 });
    const second = messageFingerprint({ chatId: "u-peer", kind: "dm", contentType: 0, text: "hello", createdAt: record.createdAt, sequence: 1 });
    const image = messageFingerprint({ chatId: "u-peer", kind: "dm", contentType: 1, text: "hello", createdAt: record.createdAt, sequence: 0 });
    expect(first).not.toBe(second);
    expect(first).not.toBe(image);
    expect(messageFingerprint({
      chatId: "u-peer",
      kind: "dm",
      contentType: 0,
      text: "hello",
      createdAt: record.createdAt,
      relatedMessageId: "parent-1",
    })).not.toBe(messageFingerprint({
      chatId: "u-peer",
      kind: "dm",
      contentType: 0,
      text: "hello",
      createdAt: record.createdAt,
    }));
  });

  test("does not reconcile a same-text echo from another room", () => {
    expect(echoMatches(record, { chatId: "u-peer", kind: "dm", contentType: 0, text: "hello", createdTime: record.createdAt })).toBe(true);
    expect(echoMatches({ ...record, relatedMessageId: "parent-1" }, {
      chatId: "u-peer",
      kind: "dm",
      contentType: 0,
      text: "hello",
      relatedMessageId: "other-parent",
      createdTime: record.createdAt,
    })).toBe(false);
    expect(echoMatches(record, { chatId: "u-other", kind: "dm", contentType: 0, text: "hello", createdTime: record.createdAt })).toBe(false);
    expect(echoMatches(record, { chatId: "u-peer", kind: "dm", contentType: 1, text: "hello", createdTime: record.createdAt })).toBe(false);
    expect(echoMatches(record, { chatId: "u-peer", kind: "dm", contentType: 0, text: "different", createdTime: record.createdAt })).toBe(false);
    expect(echoMatches(record, { chatId: "u-peer", kind: "dm", contentType: 0, text: "hello", createdTime: record.createdAt + 60_000 })).toBe(false);
  });

  test("reconciles media by room, type, time and filename without text", () => {
    const media: OutboxRecord = {
      ...record,
      localId: "media-1",
      contentType: 2,
      text: undefined,
      filename: "clip.mp4",
    };
    expect(echoMatches(media, {
      chatId: "u-peer",
      kind: "dm",
      contentType: 2,
      filename: "clip.mp4",
      text: "วิดีโอ",
      createdTime: record.createdAt,
    })).toBe(true);
    expect(echoMatches(media, {
      chatId: "u-peer",
      kind: "dm",
      contentType: 2,
      filename: "other.mp4",
      createdTime: record.createdAt,
    })).toBe(false);
  });

  test("classifies transport failures and applies bounded backoff", () => {
    expect(isUncertainSendError(new Error("request timed out"))).toBe(true);
    expect(isRetryableError(new Error("HTTP 503 temporarily unavailable"))).toBe(true);
    expect(isUncertainSendError(new Error("invalid message content"))).toBe(false);
    expect(retryDelayMs(1)).toBeGreaterThanOrEqual(2_000);
    expect(retryDelayMs(99)).toBeLessThanOrEqual(69_000);
  });
});

describe("forward relation", () => {
  test("a forward echo does not match a reply record", () => {
    const reply = { ...record, relatedMessageId: "srv-1", relationType: "reply" as const };
    expect(echoMatches(reply, {
      chatId: reply.chatId, kind: reply.kind, contentType: 0, text: reply.text,
      relatedMessageId: "srv-1", relationType: "forward", createdTime: reply.createdAt,
    })).toBe(false);
  });

  test("a forward echo matches a forward record", () => {
    const forward = { ...record, relatedMessageId: "srv-1", relationType: "forward" as const };
    expect(echoMatches(forward, {
      chatId: forward.chatId, kind: forward.kind, contentType: 0, text: forward.text,
      relatedMessageId: "srv-1", relationType: "forward", createdTime: forward.createdAt,
    })).toBe(true);
  });

  test("a forward has no reply target, a reply does", () => {
    expect(outboxToMessage({ ...record, relationType: "forward", relatedMessageId: undefined }).replyToId).toBeUndefined();
    expect(outboxToMessage({ ...record, relationType: "forward", relatedMessageId: "srv-1" }).replyToId).toBeUndefined();
    expect(outboxToMessage({ ...record, relationType: "reply", relatedMessageId: "srv-1" }).replyToId).toBe("srv-1");
  });
});

describe("forward echo without a reply target", () => {
  test("a forward echo reconciles even though forward candidates carry no related id", () => {
    const forward = { ...record, relatedMessageId: "srv-1", relationType: "forward" as const };
    expect(echoMatches(forward, {
      chatId: forward.chatId, kind: forward.kind, contentType: 0, text: forward.text,
      relationType: "forward", createdTime: forward.createdAt,
    })).toBe(true);
  });
});
