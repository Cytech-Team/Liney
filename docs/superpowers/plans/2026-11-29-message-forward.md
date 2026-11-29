# Message Forward Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Forward one message (text, sticker, LINE emoji, flex card, image, video, audio, file) from Liney's message menu to one or more chats, carrying LINE's forward relation markers with a copy-forward fallback.

**Architecture:** The engine resolves the source message from SQLite, composes the payload per content type, and fans out one outbox record per target. Forward markers need a raw thrift send because LINEJS hardcodes the `REPLY` relation; text/emoji/flex go through `sendTalkForward`, attachments through the existing E2EE media path extended with a relation type, OpenChat through `sendSquareForward`. The renderer only calls one RPC (`message.forward`) from a multi-select chat picker.

**Tech Stack:** React 19 + TypeScript, Electron, Bun tests, SQLite, `@evex/linejs` 3.6.5.

**Spec:** `docs/superpowers/specs/2026-11-29-message-forward-design.md`

## Global Constraints

- Renderer stays sandboxed (`contextIsolation=true`, `sandbox=true`); it talks to the engine only through the typed bridge and never touches Node, files or LINEJS.
- Never log `chunks`, tokens, chat text, or local file paths.
- Never send `messages.text` (localised display string); text forwards use `raw.text`.
- All new UI strings need Thai, English and zh-TW entries in `src/lib/i18n.tsx`; Thai is the key.
- Outgoing attachments stay under the existing 25 MB `MediaWorker` limit; the failure must surface per target, never as a silent hang.
- Tests run with `bun test <file>`; lint with `npm run lint` (oxlint).
- OpenChat attachments cannot carry a relation (OBS upload only); they always forward as copy.
- `engine/main.ts` is not importable in tests (top-level DB prune + stdin); all pure logic must live in `engine/forward.ts`.

## Review Focus

- A message the user deleted for themselves or unsent must never be forwarded: hidden from the menu, rejected by `forwardRejection` (tested in Task 2), and re-checked in the handler (Task 6).
- An E2EE attachment must arrive as real media, never ciphertext: `forwardMediaSource` must select the E2EE download and never the `/preview` object (tested in Task 2, implemented in Task 6).
- A true forward must not render as a quoted reply in Liney's own chat list, and its echo must reconcile instead of duplicating (Task 1 tests).
- A batch where one target fails (file expired, over 25 MB, blocked chat) must still send the others and report each result: `planForwardTargets` plans every target up front (Task 2), the loop reports per target (Task 6), and the live scenario is walked in Task 8.
- Forwarding into an OpenChat must produce a valid message: relation for text-like payloads, copy for attachments (Task 2 tests).

---

### Task 1: Outbox relation type

**Files:**
- Modify: `engine/database.ts` (`OutboxRecord` near :68, migration near :321, outbox insert near :1439, outbox row read)
- Modify: `engine/outbox.ts` (`EchoCandidate`, `echoMatches` near :59, `outboxToMessage` near :70)
- Modify: `engine/main.ts` (`sendOutbox` reconcile/upsert near :5702-5717, media branch near :5760-5780)
- Test: `engine/outbox.test.ts` (extend)

**Interfaces:**
- Produces:
  - `OutboxRecord.relationType?: "reply" | "forward"` (persisted in a new `outbox.relation_type` column)
  - `EchoCandidate.relationType?: "reply" | "forward"`
  - `echoMatches` rejects a candidate whose relation type differs from the record's
  - `outboxToMessage` emits `replyToId` only for `reply`

- [ ] **Step 1: Write the failing tests**

Append to `engine/outbox.test.ts`, reusing its existing minimal-record helper:

```ts
test("a forward echo does not match a reply record", () => {
  const record = { ...baseRecord(), relatedMessageId: "srv-1", relationType: "reply" as const };
  expect(echoMatches(record, { chatId: record.chatId, kind: record.kind, contentType: 0, text: record.text, relationType: "forward" })).toBe(false);
});

test("a forward echo matches a forward record", () => {
  const record = { ...baseRecord(), relatedMessageId: "srv-1", relationType: "forward" as const };
  expect(echoMatches(record, { chatId: record.chatId, kind: record.kind, contentType: 0, text: record.text, relationType: "forward" })).toBe(true);
});

test("a forward has no reply target, a reply does", () => {
  expect(outboxToMessage({ ...baseRecord(), relationType: "forward", relatedMessageId: undefined }).replyToId).toBeUndefined();
  expect(outboxToMessage({ ...baseRecord(), relationType: "forward", relatedMessageId: "srv-1" }).replyToId).toBeUndefined();
  expect(outboxToMessage({ ...baseRecord(), relationType: "reply", relatedMessageId: "srv-1" }).replyToId).toBe("srv-1");
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `bun test engine/outbox.test.ts`
Expected: FAIL — `relationType` is not part of the types and forwards still emit `replyToId`.

- [ ] **Step 3: Implement**

- `database.ts`: add `relationType` to `OutboxRecord`; add `relation_type TEXT` through the existing `PRAGMA table_info(outbox)` + `ALTER TABLE` pattern; include it in the outbox insert parameter list and the row→record mapper.
- `outbox.ts`: add `relationType` to `EchoCandidate`; in `echoMatches`, after the `relatedMessageId` check, add `if (candidate.relationType !== undefined && candidate.relationType !== (record.relationType ?? "reply")) return false;`; in `outboxToMessage` emit `replyToId` only when `record.relationType !== "forward"`.
- `main.ts`: in `sendOutbox` (and the media outbox branch) write `replyToId: record.relationType === "forward" ? undefined : record.relatedMessageId` in both `reconcileMessage` and `upsertMessage`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `bun test engine/outbox.test.ts engine/database.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add engine/database.ts engine/outbox.ts engine/main.ts engine/outbox.test.ts
git commit -m "feat(engine): persist outbox relation type so forwards are not replies"
```

---

### Task 2: Forward composition module

**Files:**
- Create: `engine/forward.ts`
- Test: `engine/forward.test.ts`

**Interfaces:**
- Consumes: `ChatKind`, `OutboxRecord` from `engine/database.ts`; `parseFlexMessage` from `engine/flex.ts`; `messageFingerprint` from `engine/outbox.ts`; `relationType` from Task 1.
- Produces (used by Tasks 3, 6):
  - `type ForwardSource = { chatId: string; kind: ChatKind; messageId: string; serverId?: string; contentType: number; raw?: unknown }`
  - `type ForwardTarget = { chatId: string; kind: ChatKind }`
  - `type ForwardMode = "relation" | "copy"`
  - `type ForwardPayload = { contentType: number; text?: string; contentMetadata?: Record<string, string> }`
  - `type ForwardRelation = { relatedMessageId: string; messageRelationType: "FORWARD"; relatedMessageServiceCode: "TALK" | "SQUARE" }`
  - `forwardableContentType(contentType: number): boolean`
  - `forwardRejection(input: { contentType: number; unsent?: boolean }): "unsent" | "unsupported" | undefined`
  - `sourceServerMessageId(source: Pick<ForwardSource, "messageId" | "serverId">): string`
  - `sourceServiceCode(kind: ChatKind): "TALK" | "SQUARE"`
  - `forwardModeFor(targetKind: ChatKind, contentType: number): ForwardMode`
  - `forwardRelation(source: ForwardSource, mode: ForwardMode): ForwardRelation | undefined`
  - `forwardMetadata(source: ForwardSource, mode: ForwardMode): Record<string, string>`
  - `forwardPayload(source: ForwardSource): ForwardPayload | undefined`
  - `forwardMediaSource(raw: unknown): { useE2EE: boolean; usePreview: false }`
  - `planForwardTargets(source: ForwardSource, targets: ForwardTarget[]): Array<{ target: ForwardTarget; mode: ForwardMode }>`
  - `forwardOutboxDraft(source: ForwardSource, target: ForwardTarget, localId: string, createdAt: number): OutboxRecord | undefined`

- [ ] **Step 1: Write the failing tests**

Create `engine/forward.test.ts`:

```ts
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

test("text payload uses raw text, never the display string", () => {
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
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `bun test engine/forward.test.ts`
Expected: FAIL — cannot resolve `./forward`.

- [ ] **Step 3: Implement `engine/forward.ts`**

- `forwardableContentType`: `[0, 1, 2, 3, 7, 14, 22].includes(contentType)`.
- `forwardRejection`: `unsent` first, then `unsupported` when not forwardable.
- `forwardPayload` by content type:
  - `0`: metadata `REPLACE` present and containing `"sticon"` → emoji payload `{ contentType: 0, text: raw.text ?? "(liney)", contentMetadata: pick(REPLACE, STICON_OWNERSHIP) }`; otherwise `{ contentType: 0, text: raw.text.trim(), contentMetadata: {} }`, or `undefined` when the text is empty.
  - `7`: `{ contentType: 7, text: "[Sticker]", contentMetadata: pick(STKPKGID, STKID, STKVER, STKTXT, STKOPT) }`.
  - `22`: `parseFlexMessage(source.raw)` → `undefined` when absent, else `{ contentType: 22, contentMetadata: { FLEX_JSON: JSON.stringify(flex.contents), ...(altText && { ALT_TEXT: altText }), FLEX_VER: flex.version ?? "1", ...(effectTag && { EFFECT_TAG: effectTag }) } }`.
  - `1 | 2 | 3 | 14`: `{ contentType, contentMetadata: {} }`.
  - anything else: `undefined`.
- `forwardMediaSource`: `{ useE2EE: Array.isArray(raw.chunks) && raw.chunks.length > 0, usePreview: false }`, unwrapping `raw.raw` like the existing parsers do.
- `forwardOutboxDraft`: `mode = forwardModeFor(target.kind, payload.contentType)`; return an `OutboxRecord` with `status: "queued"`, `attempts: 0`, `updatedAt: createdAt`, `fingerprint: messageFingerprint({ chatId: target.chatId, kind: target.kind, contentType, text, createdAt, relatedMessageId })`, the payload fields, and for `relation` mode `relatedMessageId` + `relationType: "forward"`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `bun test engine/forward.test.ts`
Expected: PASS (16 tests).

- [ ] **Step 5: Commit**

```bash
git add engine/forward.ts engine/forward.test.ts
git commit -m "feat(engine): compose LINE forward payloads, targets and outbox drafts"
```

---

### Task 3: Detect received forwards

**Files:**
- Modify: `engine/linejs/adapter.ts` (near `replyTargetMessageId` :639)
- Modify: `engine/main.ts` (message normalisers near :3279 and the history normaliser; `EchoCandidate` producer)
- Modify: `src/App.tsx` (`LiveMessageResult`, `mapLiveMessageResult`, message bubble, icon import)
- Modify: `src/data/mock.ts` (`Message.forwarded?`)
- Modify: `src/App.css` (`.message-forwarded-label`)
- Test: `engine/linejs/adapter.test.ts` (append)

**Interfaces:**
- Produces: `isForwardedMessage(raw: unknown): boolean`; `Message.forwarded?: boolean`; `LiveMessageResult.forwarded?: boolean`; echo candidates now carry `relationType`.

- [ ] **Step 1: Write the failing tests**

```ts
test("forwarded messages are detected from either wire shape", () => {
  expect(isForwardedMessage({ relatedMessageId: "1", messageRelationType: "FORWARD" })).toBe(true);
  expect(isForwardedMessage({ relatedMessageId: "1", messageRelationType: 0 })).toBe(true);
  expect(isForwardedMessage({ relatedMessageId: "1", messageRelationType: "REPLY" })).toBe(false);
  expect(isForwardedMessage({ contentMetadata: { message_relation_type_code: "forward" } })).toBe(true);
  expect(isForwardedMessage({ relatedMessageId: "1" })).toBe(false);
  expect(isForwardedMessage(undefined)).toBe(false);
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `bun test engine/linejs/adapter.test.ts`
Expected: FAIL — `isForwardedMessage` is not exported.

- [ ] **Step 3: Implement**

- Adapter: `isForwardedMessage` unwraps `raw.raw ?? raw`; true when `messageRelationType` is `"FORWARD"` or `0` **with** a non-empty `relatedMessageId`, or when `contentMetadata.message_relation_type_code === "forward"`.
- `main.ts`: add `forwarded: LineJsAdapter.isForwardedMessage(raw) || undefined` beside `replyToId: relatedMessageId(raw)` in both normalisers; set `relationType: forwarded ? "forward" : "reply"` wherever `EchoCandidate` values are built.
- `src/App.tsx`: `forwarded?: boolean` on `LiveMessageResult`, pass through `mapLiveMessageResult`, and render `{message.forwarded ? <span className="message-forwarded-label">{t("ส่งต่อ")}</span> : null}` above the bubble text.
- `src/data/mock.ts`: `forwarded?: boolean` on `Message`.
- `src/App.css`: `.message-forwarded-label { font-size: 11px; opacity: .6; margin-bottom: 2px; }` using existing tokens, no hard-coded colour.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `bun test engine/linejs/adapter.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add engine/linejs/adapter.ts engine/linejs/adapter.test.ts engine/main.ts src/App.tsx src/App.css src/data/mock.ts
git commit -m "feat: label received forwarded messages"
```

---

### Task 4: Raw forward send in the adapter

**Files:**
- Modify: `engine/linejs/adapter.ts` (new exports beside `sendTalkMessage` :1229)
- Test: `engine/linejs/adapter.test.ts` (append)

**Interfaces:**
- Produces:
  - `sendTalkForward(client, options: { to: string; text?: string; contentType: number; contentMetadata?: Record<string, string>; relatedMessageId: string; relatedMessageServiceCode: "TALK" | "SQUARE"; e2ee: boolean }): Promise<unknown>`
  - `sendSquareForward(client, options: { squareChatMid: string; text?: string; contentType: number; contentMetadata?: Record<string, string>; relatedMessageId: string; relatedMessageServiceCode: "TALK" | "SQUARE" }): Promise<unknown>`

- [ ] **Step 1: Write the failing tests**

```ts
function captureClient(calls: Array<{ method: string; fields: unknown[] }>) {
  const record = (method: string) => async (fields: unknown[]) => { calls.push({ method, fields }); return { ok: true }; };
  return {
    base: {
      getReqseq: async () => 12,
      talk: { protocolType: "TALK", requestPath: "/S4", request: { request: record("sendMessage") } },
      square: { protocolType: "SQUARE", requestPath: "/SQ1", request: { request: record("sendMessage") } },
      e2ee: { encryptE2EEMessage: async () => ["chunk-a"] },
    },
  } as any;
}

/** Walk LINEJS thrift arguments: nested arrays [type, fieldId, value]. */
function findValue(fields: any, id: number): any {
  if (!Array.isArray(fields)) return undefined;
  for (const entry of fields) {
    if (!Array.isArray(entry)) continue;
    if (entry[1] === id) return entry[2];
    const nested = findValue(entry[2], id);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

test("talk forward sends FORWARD with the source service", async () => {
  const calls: Array<{ method: string; fields: unknown[] }> = [];
  await sendTalkForward(captureClient(calls), {
    to: "u1", text: "hi", contentType: 0, relatedMessageId: "srv-1",
    relatedMessageServiceCode: "TALK", e2ee: false,
  });
  expect(calls[0].method).toBe("sendMessage");
  const message = findValue(calls[0].fields, 1);
  expect(findValue(message, 22)).toBe(0);
  expect(findValue(message, 21)).toBe("srv-1");
  expect(findValue(message, 24)).toBe(1);
});

test("square forward uses the square request path and keeps the source service", async () => {
  const calls: Array<{ method: string; fields: unknown[] }> = [];
  await sendSquareForward(captureClient(calls), {
    squareChatMid: "c1", text: "hi", contentType: 0, relatedMessageId: "srv-1", relatedMessageServiceCode: "TALK",
  });
  expect(calls[0].method).toBe("sendMessage");
  const message = findValue(calls[0].fields, 1);
  expect(findValue(message, 22)).toBe(0);
  expect(findValue(message, 24)).toBe(1);
});

test("an E2EE forward carries chunks and E2EE metadata", async () => {
  const calls: Array<{ method: string; fields: unknown[] }> = [];
  await sendTalkForward(captureClient(calls), {
    to: "u1", text: "hi", contentType: 0, relatedMessageId: "srv-1", relatedMessageServiceCode: "TALK", e2ee: true,
  });
  const message = findValue(calls[0].fields, 1);
  expect(findValue(message, 20)).toEqual(["chunk-a"]);
  expect(JSON.stringify(message)).toContain("e2eeMark");
});
```

Adjust the field ids in the square test if the square struct numbers differ; assert the relation fields you can see, not a guess.

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `bun test engine/linejs/adapter.test.ts`
Expected: FAIL — the two functions are not exported.

- [ ] **Step 3: Implement**

Import `LINEStruct` from `@evex/linejs/thrift`. `sendTalkForward`:

```ts
const talk = (client as any).base.talk;
const metadata: Record<string, string> = { ...(options.contentMetadata ?? {}) };
const message: Record<string, unknown> = {
  to: options.to, text: options.text, contentType: options.contentType, contentMetadata: metadata,
  relatedMessageId: options.relatedMessageId,
  messageRelationType: "FORWARD",
  relatedMessageServiceCode: options.relatedMessageServiceCode,
};
if (options.e2ee) {
  message.chunks = await (client as any).base.e2ee.encryptE2EEMessage(options.to, options.text ?? " ", options.contentType);
  Object.assign(metadata, { e2eeVersion: "2", contentType: String(options.contentType || 0), e2eeMark: "2" });
}
return request(client, LINEStruct.sendMessage_args({ seq: await getReqseq(client), message }),
  "sendMessage", talk.protocolType, true, talk.requestPath);
```

`sendSquareForward` mirrors LINEJS's own square send (`base/service/square/mod.ts:139-167`) with `SquareService_sendMessage_args`, `reqSeq: await (client as any).base.getReqseq("sq")`, `squareMessageRevision: 4`, and the same `messageRelationType: "FORWARD"` + `relatedMessageServiceCode` pair.

Never route these through `sendTalkMessage` or the square `sendMessage`: both rewrite the relation to `REPLY`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `bun test engine/linejs/adapter.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add engine/linejs/adapter.ts engine/linejs/adapter.test.ts
git commit -m "feat(engine): send messages with a FORWARD relation"
```

---

### Task 5: Media forwards with a relation

**Files:**
- Modify: `engine/linejs/adapter.ts` (`sendTalkMediaE2EE` :1334)
- Test: `engine/linejs/adapter.test.ts` (append)

**Interfaces:**
- Consumes: the raw send path from Task 4.
- Produces: `sendTalkMediaE2EE(client, options)` gains `relation?: { relatedMessageId: string; relatedMessageServiceCode: "TALK" | "SQUARE" }`. Without it, behaviour is unchanged.

- [ ] **Step 1: Write the failing test**

```ts
test("media forward replaces the reply relation with FORWARD", async () => {
  const calls: Array<{ method: string; fields: unknown[] }> = [];
  await sendTalkMediaE2EE(captureClient(calls), {
    to: "u1", oType: "image", data: new Blob(["x"]), filename: "a.jpg",
    relation: { relatedMessageId: "srv-1", relatedMessageServiceCode: "TALK" },
  });
  const message = findValue(calls.at(-1)!.fields, 1);
  expect(findValue(message, 22)).toBe(0);
  expect(findValue(message, 21)).toBe("srv-1");
});
```

This needs the OBS upload stubs already used by the existing media adapter tests; reuse them rather than adding new fakes.

- [ ] **Step 2: Run the test and confirm it fails**

Run: `bun test engine/linejs/adapter.test.ts`
Expected: FAIL — `relation` is not accepted and no FORWARD marker is sent.

- [ ] **Step 3: Implement**

Keep the existing chunk/upload build. When `relation` is present, send the built message through the raw `sendMessage_args` path with `messageRelationType: "FORWARD"` and `relatedMessageServiceCode: relation.relatedMessageServiceCode`; otherwise keep `sendTalkMessage`. Preserve the sender-key retry: on `isTalkSenderKeyError`, `updateE2EESenderKey`, rebuild, resend through the same path.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `bun test engine/linejs/adapter.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add engine/linejs/adapter.ts engine/linejs/adapter.test.ts
git commit -m "feat(engine): allow FORWARD relation on E2EE media sends"
```

---

### Task 6: `message.forward` RPC

**Files:**
- Modify: `engine/main.ts` (`sendRemoteMessage` :5621, `sendRemoteMedia` :5644, new handler near `message.send` :7272, capabilities :6368)
- Modify: `engine/protocol/protocol.ts` (`RPC_METHODS` :48)

**Interfaces:**
- Consumes: everything from Tasks 1–5.
- Produces: `message.forward` → `{ results: Array<{ chatId: string; ok: boolean; forwardedAs?: "relation" | "copy"; error?: string }> }`; capability `"forward"`.

- [ ] **Step 1: Implement the handler in `engine/main.ts`**

```ts
if (method === "message.forward") {
  if (!client) throw new Error("not authenticated");
  const params = request?.params ?? {};
  const sourceChatId = String(params.sourceChatId ?? "").trim();
  const messageId = String(params.messageId ?? "").trim();
  const sourceKind = outboxKind(params.kind, sourceChatId);
  const targets = Array.isArray(params.targets) ? params.targets as Array<Record<string, unknown>> : [];
  if (!sourceChatId || !messageId || targets.length === 0) {
    throw new Error("sourceChatId, messageId and targets are required");
  }

  const stored = database.getMessage(ACCOUNT_ID, sourceChatId, messageId);
  if (!stored) throw new Error("ไม่พบข้อความนี้ในเครื่อง");
  const rejection = forwardRejection({ contentType: stored.contentType, unsent: stored.unsent });
  if (rejection === "unsent") throw new Error("ข้อความนี้ถูกยกเลิกแล้ว");
  if (rejection === "unsupported") throw new Error("ข้อความประเภทนี้ส่งต่อไม่ได้");

  const source: ForwardSource = {
    chatId: sourceChatId, kind: sourceKind, messageId: stored.id,
    serverId: stored.serverId, contentType: stored.contentType, raw: stored.raw,
  };
  const payload = forwardPayload(source);
  if (!payload) throw new Error("ไม่พบเนื้อหาของข้อความนี้ในเครื่อง");

  const mediaBytes = payload.contentType === 1 || payload.contentType === 2 || payload.contentType === 3 || payload.contentType === 14
    ? await resolveForwardMediaBytes(source)   // helper in main.ts, see below
    : undefined;

  const results: Array<{ chatId: string; ok: boolean; forwardedAs?: "relation" | "copy"; error?: string }> = [];
  for (const { target, mode } of planForwardTargets(source, targets.map((item) => ({
    chatId: String(item?.chatId ?? "").trim(),
    kind: outboxKind(item?.kind, String(item?.chatId ?? "")),
  })))) {
    if (!target.chatId) { results.push({ chatId: "", ok: false, error: "chatId is required" }); continue; }
    const localId = crypto.randomUUID();
    const sendOnce = async (mode: "relation" | "copy") => { /* draft, save, send, cleanup */ };
    try {
      await sendOnce(mode);
      results.push({ chatId: target.chatId, ok: true, forwardedAs: mode });
    } catch (error) {
      if (mode === "relation" && !isRetryableError(error) && !isUncertainSendError(error)) {
        try { await sendOnce("copy"); results.push({ chatId: target.chatId, ok: true, forwardedAs: "copy" }); continue; }
        catch (copyError) { results.push({ chatId: target.chatId, ok: false, error: errorInfo(copyError).message }); continue; }
      }
      results.push({ chatId: target.chatId, ok: false, error: errorInfo(error).message });
    }
  }
  emit({ id, ok: true, result: { results } });
  return;
}
```

`sendOnce` rules:
- Build the draft with `forwardOutboxDraft(source, target, localId, Date.now())` plus `forwardMetadata(source, mode)` merged into `contentMetadata` for metadata-only payloads.
- Attachments: write `mediaBytes` to `mediaTempPath(localId)` (one file per target so the outbox can delete it), set `filePath`, `filename`, `mime` from the content type, and `durationMs` from `mediaDurationMs(source.raw)`.
- `database.saveOutbox` → `database.upsertMessage` (`replyToId: undefined`, plus `raw: { contentType, contentMetadata, text }` so the optimistic row renders the card/sticker immediately) → `sendOutbox` for metadata payloads, `sendMediaOutbox` for attachments.
- On failure remove the outbox row (`database.deleteOutbox`) so the startup retry loop cannot resend a message the user was told failed.
- When `resolveForwardMediaBytes` fails because LINE no longer serves the object, throw the existing copy `"ไฟล์นี้หมดอายุแล้ว · LINE เก็บไฟล์ไว้ประมาณ 7 วัน"` (`src/lib/i18n.tsx:765`) instead of the raw download error, so `td()` renders it in all three languages.

`resolveForwardMediaBytes(source)`: `forwardMediaSource(source.raw)` decides the path — `useE2EE` → `LineJsAdapter.downloadMediaByE2EE(client, raw)` then `Buffer.from(await blob.arrayBuffer())`; otherwise `LineJsAdapter.downloadMessageData(client, { messageId: sourceServerMessageId(source), isSquare: source.kind === "openchat" })` for the full object. Never request the preview.

- [ ] **Step 2: Route forwards through the Task 4/5 senders**

- `sendRemoteMessage`: when `record.relationType === "forward"`, call `sendTalkForward` (talk) or `sendSquareForward` (openchat) with `relatedMessageServiceCode: sourceServiceCode(record.kind)`, `e2ee: record.contentType === 0`, and the record's metadata. Otherwise keep `sendTalkMessage`.
- `sendRemoteMedia`: when forwarding to a talk chat, pass `relation: { relatedMessageId, relatedMessageServiceCode: sourceServiceCode(record.kind) }` into `sendTalkMediaE2EE`.
- The standalone `e2ee: false` condition becomes `record.contentType === 7 || record.contentType === 22`.
- `RPC_METHODS` gains `"message.forward"`; capabilities `features` gains `"forward"`.

- [ ] **Step 3: Run the engine suites**

Run: `bun test engine/forward.test.ts engine/outbox.test.ts engine/linejs/adapter.test.ts engine/rpc-contract.test.ts`
Expected: PASS.

- [ ] **Step 4: Lint and type check**

Run: `npm run lint && npx tsc -b`
Expected: PASS with no new warnings.

- [ ] **Step 5: Commit**

```bash
git add engine/main.ts engine/protocol/protocol.ts
git commit -m "feat(engine): add message.forward RPC with per-target results"
```

---

### Task 7: Destination picker and menu entry

**Files:**
- Create: `src/lib/forward-selection.ts`
- Create: `src/components/ForwardModal.tsx`
- Modify: `src/App.tsx` (icon import block, `Conversation` props, message menu, modal mount)
- Modify: `src/App.css` (`.forward-modal`)
- Modify: `src/lib/i18n.tsx` (Thai keys, `ENGLISH_TRANSLATIONS`, `ZH_TW_TRANSLATIONS`)
- Test: `tests/forward-selection.test.ts`

**Interfaces:**
- Consumes: `lineyEngine.request("message.forward", { sourceChatId, kind, messageId, targets })`.
- Produces:
  - `type ForwardCandidate = { id: string; name: string; kind: Chat["kind"]; subtitle?: string }`
  - `forwardCandidates(chats: Chat[], friends: Chat[], options: { currentChatId: string; showOpenChat: boolean }): ForwardCandidate[]`
  - `filterForwardCandidates(items: ForwardCandidate[], query: string): ForwardCandidate[]`
  - `toggleForwardTarget(selected: string[], chatId: string): string[]`

- [ ] **Step 1: Write the failing tests**

```ts
test("friends and chats are deduped and the current chat is hidden", () => {
  const chats = [{ id: "u1", name: "A", kind: "dm" }, { id: "c1", name: "G", kind: "group" }] as any[];
  const friends = [{ id: "u1", name: "A", kind: "dm" }, { id: "u2", name: "B", kind: "dm" }] as any[];
  expect(forwardCandidates(chats, friends, { currentChatId: "c1", showOpenChat: true }).map((item) => item.id)).toEqual(["u1", "u2"]);
});

test("openchat is hidden when the setting is off", () => {
  const chats = [{ id: "o1", name: "Open", kind: "openchat" }] as any[];
  expect(forwardCandidates(chats, [], { currentChatId: "u9", showOpenChat: false })).toEqual([]);
});

test("search matches name and subtitle case-insensitively", () => {
  const items = [{ id: "u1", name: "Nagi", kind: "dm", subtitle: "Design" }] as any[];
  expect(filterForwardCandidates(items, "design")).toHaveLength(1);
  expect(filterForwardCandidates(items, "zzz")).toHaveLength(0);
});

test("toggle adds and removes without duplicates", () => {
  expect(toggleForwardTarget([], "u1")).toEqual(["u1"]);
  expect(toggleForwardTarget(["u1"], "u1")).toEqual([]);
  expect(toggleForwardTarget(["u1"], "u2")).toEqual(["u1", "u2"]);
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `bun test tests/forward-selection.test.ts`
Expected: FAIL — cannot resolve `../src/lib/forward-selection`.

- [ ] **Step 3: Implement**

- `src/lib/forward-selection.ts`: merge `friends` then `chats`, dedupe by `id`, drop `currentChatId`, drop `openchat` unless `showOpenChat`, return `{ id, name, kind, subtitle }`.
- `src/components/ForwardModal.tsx`: props `{ sourceChatId: string; sourceKind: Chat["kind"]; messageId: string; chats: Chat[]; friends: Chat[]; showOpenChat: boolean; onClose: () => void }`. Search input, checkbox rows, footer button `t("ส่ง {{count}} แชต", { count })` disabled at zero, busy state while the RPC runs, then a result list: `t("ส่งแล้ว {{count}} แชต")` plus one line per failure. Reuse `.new-chat-modal` class names and `NewChatModal`'s `Escape` handling (`src/App.tsx:7014`).
- `src/App.tsx`: import `Forward` from `lucide-react`; add `onForward(message)` to `Conversation` props; render the menu button after reply and before delete only when `activeMenuMessage.status === "sent" && !activeMenuMessage.unsent`; hold `const [forwardTarget, setForwardTarget] = useState<Message | null>(null)`; mount `<ForwardModal ... />` in the same `AnimatePresence` block as `NewChatModal`.
- `src/lib/i18n.tsx`: `"ส่งต่อ": "Forward"` / `"轉發"`, plus `"ส่งต่อข้อความ"`, `"ค้นหาแชตหรือเพื่อน"`, `"ส่ง {{count}} แชต"`, `"ส่งแล้ว {{count}} แชต"`, `"ส่งต่อไม่สำเร็จ"`.
- `src/App.css`: `.forward-modal` modelled on `.new-chat-modal` with existing spacing/radius tokens.

- [ ] **Step 4: Run the tests, lint and type check**

Run: `bun test tests/forward-selection.test.ts && npm run lint && npx tsc -b`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/forward-selection.ts tests/forward-selection.test.ts src/components/ForwardModal.tsx src/App.tsx src/App.css src/lib/i18n.tsx
git commit -m "feat: forward a message to one or more chats from the message menu"
```

---

### Task 8: Live verification and coverage doc

**Files:**
- Modify: `docs/LINEJS_FEATURE_COVERAGE.md`

- [ ] **Step 1: Build and run**

Run: `npm run engine:build && npm run web:build`, then launch Liney on the account that holds the Krungthai slip.
Expected: app starts, chats load from cache.

- [ ] **Step 2: Walk the scenarios**

- Forward the Krungthai slip (flex) to a DM and a group; the card renders on the receiving side and the source chat shows no reply artefact.
- Forward a plain text message to two chats; both arrive, and each result reports `relation`.
- Forward an E2EE image; the recipient sees a real image, not ciphertext.
- Forward an attachment into an OpenChat; it arrives, reported as `copy`, with no relation error logged.
- The forward menu item is absent on an unsent message and on a "delete for me" message, and a direct `message.forward` call for one is rejected.
- A received forwarded message shows the "ส่งต่อ" label.
- An attachment over 25 MB fails that target only, with the limit named, and the other targets still send.

- [ ] **Step 3: Record coverage**

Add to `docs/LINEJS_FEATURE_COVERAGE.md`: `| Message forward (relation + copy fallback) | Implemented | Text, sticker, LINE emoji, flex, media; OpenChat attachments forward as copy |`.

- [ ] **Step 4: Run the full gate**

Run: `npm test && npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add docs/LINEJS_FEATURE_COVERAGE.md
git commit -m "docs: record message forward support"
```
