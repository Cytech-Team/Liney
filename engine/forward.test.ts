import { expect, test } from "bun:test";
import {
  forwardMediaSource, forwardMetadata, forwardModeFor, forwardOutboxDraft, forwardPayload,
  forwardRejection, forwardRelation, forwardableContentType, planForwardTargets,
  sourceServerMessageId, sourceServiceCode, type ForwardSource,
} from "./forward";

const textSource: ForwardSource = {
  chatId: "u1", kind: "dm", messageId: "local-1", serverId: "srv-1", contentType: 0,
  raw: { text: "hello", contentMetadata: {} },
};

const bubble = { type: "bubble", body: { type: "box", layout: "vertical", contents: [] } };

test("text, sticker, emoji, flex and media are forwardable; call and chat events are not", () => {
  for (const type of [0, 1, 2, 3, 7, 14, 22]) expect(forwardableContentType(type)).toBe(true);
  for (const type of [6, 18, 17, 99]) expect(forwardableContentType(type)).toBe(false);
});

test("unsent and unsupported sources are rejected", () => {
  expect(forwardRejection({ contentType: 0, unsent: true })).toBe("unsent");
  expect(forwardRejection({ contentType: 6 })).toBe("unsupported");
  expect(forwardRejection({ contentType: 0 })).toBeUndefined();
});

test("server id wins over the local id", () => {
  expect(sourceServerMessageId({ messageId: "local-1", serverId: "srv-1" })).toBe("srv-1");
  expect(sourceServerMessageId({ messageId: "local-1" })).toBe("local-1");
});

test("service code follows the source chat", () => {
  expect(sourceServiceCode("dm")).toBe("TALK");
  expect(sourceServiceCode("group")).toBe("TALK");
  expect(sourceServiceCode("openchat")).toBe("SQUARE");
});

test("openchat attachments downgrade to copy, text-like payloads do not", () => {
  expect(forwardModeFor("dm", 1)).toBe("relation");
  expect(forwardModeFor("openchat", 0)).toBe("relation");
  expect(forwardModeFor("openchat", 22)).toBe("relation");
  expect(forwardModeFor("openchat", 1)).toBe("copy");
  expect(forwardModeFor("openchat", 14)).toBe("copy");
});

test("relation carries FORWARD and the source service", () => {
  expect(forwardRelation(textSource, "relation")).toEqual({
    relatedMessageId: "srv-1", messageRelationType: "FORWARD", relatedMessageServiceCode: "TALK",
  });
  expect(forwardRelation(textSource, "copy")).toBeUndefined();
});

test("relation metadata mirrors LINE clients", () => {
  expect(forwardMetadata(textSource, "relation")).toEqual({
    message_relation_type_code: "forward",
    message_relation_server_message_id: "srv-1",
    message_relation_service_code: "talk",
  });
  expect(forwardMetadata(textSource, "copy")).toEqual({});
});

test("text payload uses raw text", () => {
  expect(forwardPayload(textSource)).toEqual({ contentType: 0, text: "hello", contentMetadata: {} });
});

test("sticker payload keeps pack, id, version and option", () => {
  const sticker: ForwardSource = {
    ...textSource, contentType: 7, raw: { contentMetadata: { STKPKGID: "1", STKID: "2", STKVER: "3", STKOPT: "A", STKTXT: "[Sticker]" } },
  };
  expect(forwardPayload(sticker)?.contentMetadata).toEqual({ STKPKGID: "1", STKID: "2", STKVER: "3", STKTXT: "[Sticker]", STKOPT: "A" });
});

test("LINE emoji payload keeps the sticon replacement", () => {
  const emoji: ForwardSource = {
    ...textSource,
    raw: { text: "(liney)", contentMetadata: { REPLACE: '{"sticon":{"resources":[]}}', STICON_OWNERSHIP: '["p1"]' } },
  };
  expect(forwardPayload(emoji)).toEqual({
    contentType: 0, text: "(liney)",
    contentMetadata: { REPLACE: '{"sticon":{"resources":[]}}', STICON_OWNERSHIP: '["p1"]' },
  });
});

test("flex payload is rebuilt from the normalised document, not raw bot metadata", () => {
  const flex: ForwardSource = {
    ...textSource, contentType: 22,
    raw: {
      contentType: "FLEX",
      contentMetadata: {
        FLEX_JSON: JSON.stringify(bubble), ALT_TEXT: "ใบเสร็จ", FLEX_VER: "u2", EFFECT_TAG: "down",
        BOT_CHECK: "1", BOT_ORIGIN: "x", PUBLIC: "1", seq: "99",
      },
    },
  };
  const payload = forwardPayload(flex);
  expect(payload?.contentType).toBe(22);
  expect(JSON.parse(String(payload?.contentMetadata?.FLEX_JSON))).toEqual(bubble);
  expect(payload?.contentMetadata).toEqual({ FLEX_JSON: JSON.stringify(bubble), ALT_TEXT: "ใบเสร็จ", FLEX_VER: "u2", EFFECT_TAG: "down" });
});

test("an empty text message has no payload", () => {
  expect(forwardPayload({ ...textSource, raw: { text: "   " } })).toBeUndefined();
});

test("E2EE media resolves from chunks and never from a preview object", () => {
  expect(forwardMediaSource({ chunks: [{ a: 1 }], contentMetadata: { OID: "x" } })).toEqual({ useE2EE: true, usePreview: false });
  expect(forwardMediaSource({ contentMetadata: { OID: "x" } })).toEqual({ useE2EE: false, usePreview: false });
  expect(forwardMediaSource(undefined)).toEqual({ useE2EE: false, usePreview: false });
});

test("every target is planned up front, even when one of them downgrades", () => {
  const image: ForwardSource = { ...textSource, contentType: 1, raw: {} };
  expect(planForwardTargets(image, [
    { chatId: "u2", kind: "dm" },
    { chatId: "c1", kind: "openchat" },
  ])).toEqual([
    { target: { chatId: "u2", kind: "dm" }, mode: "relation" },
    { target: { chatId: "c1", kind: "openchat" }, mode: "copy" },
  ]);
});

test("drafts mark forwards and drop the relation for copy targets", () => {
  const draft = forwardOutboxDraft(textSource, { chatId: "u2", kind: "dm" }, "fwd-1", 1000);
  expect(draft?.relationType).toBe("forward");
  expect(draft?.relatedMessageId).toBe("srv-1");
  expect(draft?.chatId).toBe("u2");
  expect(draft?.status).toBe("queued");

  const image: ForwardSource = { ...textSource, contentType: 1, raw: {} };
  const copy = forwardOutboxDraft(image, { chatId: "c1", kind: "openchat" }, "fwd-2", 1000);
  expect(copy?.relationType).toBeUndefined();
  expect(copy?.relatedMessageId).toBeUndefined();
});

test("an explicit copy mode strips the relation for a talk target", () => {
  const draft = forwardOutboxDraft(textSource, { chatId: "u2", kind: "dm" }, "fwd-copy", 3000, "copy");
  expect(draft?.relationType).toBeUndefined();
  expect(draft?.relatedMessageId).toBeUndefined();
  expect(draft?.contentMetadata).toEqual({});
});

test("the draft persists the SOURCE service code, not the target's", () => {
  const draft = forwardOutboxDraft(textSource, { chatId: "c1", kind: "openchat" }, "fwd-svc", 4000);
  expect(draft?.relationServiceCode).toBe("TALK");
  const squareSource: ForwardSource = { ...textSource, kind: "openchat" };
  expect(forwardOutboxDraft(squareSource, { chatId: "u2", kind: "dm" }, "fwd-svc2", 4000)?.relationServiceCode).toBe("SQUARE");
});

test("text payload keeps leading and trailing whitespace", () => {
  expect(forwardPayload({ ...textSource, raw: { text: "  hi\n" } })?.text).toBe("  hi\n");
});

test("an emoji without a raw text does not leak a product string", () => {
  const emoji: ForwardSource = {
    ...textSource,
    raw: { contentMetadata: { REPLACE: '{"sticon":{"resources":[]}}' } },
  };
  expect(forwardPayload(emoji)?.text).toBe("");
});

test("an e2eeVersion marker without chunks still resolves through E2EE", () => {
  expect(forwardMediaSource({ contentMetadata: { e2eeVersion: "2", OID: "x" } })).toEqual({ useE2EE: true, usePreview: false });
});
