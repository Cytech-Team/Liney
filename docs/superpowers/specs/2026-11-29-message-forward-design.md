# Message Forward Design

**Spec:** user request in this session — "เพิ่มฟีเจอร์ส่งต่อหน่อย" with a screenshot of the message context menu on a Krungthai payment slip (flex message). Decisions made in conversation: approach **B (true forward with LINE relation markers, copy-forward fallback)** and **multi-select destinations**; everything else below is the author's call, already checked against the code.

## Intent

A received message often needs to go to another chat (a payment slip to a friend, a photo to a group). Liney's message menu offers reaction, reply, delete-for-me and unsend, but no forward, so the only workaround is copy-paste (loses cards, stickers, attachments) or saving and re-uploading files by hand.

LINE has no forward endpoint: the client re-sends the content with a relation marker pointing at the original message. This design copies that behaviour.

## Goals

- Forward one message from the message menu to one or more destination chats.
- Keep the content type intact: text, sticker, LINE emoji, flex card, image, video, audio, file.
- Send LINE's forward relation metadata when the server accepts it; fall back to a plain copy otherwise, and say so per target.
- Keep the renderer sandboxed: all network and file work stays in the engine.

## Non-Goals

- Multi-select of source messages (one message per forward action).
- A "forwarded items" inbox/folder.
- Cross-account forwarding.
- Forwarding call records, chat/system events (`contentType` 6, 18), unsent messages, or messages hidden by "ลบเฉพาะคุณ".

## Anti-Goals

- Never write raw chunks, tokens, local file paths or chat content into logs.
- Never claim a target carried relation markers when it fell back to a copy.
- Never block the composer or navigate away from the current chat while a forward runs.
- Never send `messages.text`: it is a localised display string ("สติกเกอร์", flex alt text). Text forwards use `raw.text`.

## Wire Shape To Reproduce

Required on the sent message (`SendMessage_args`):

```
relatedMessageId: <source server id, server_id ?? id>
messageRelationType: "FORWARD"            // wire value 0
relatedMessageServiceCode: "TALK" | "SQUARE"   // the SOURCE message's service
```

Optional parity with LINE clients, present on some real forwards only:

```
contentMetadata.message_relation_type_code: "forward"
contentMetadata.message_relation_server_message_id: <source server id>
contentMetadata.message_relation_service_code: "talk" | "square"
```

Evidence: this account's cache holds real forwards in both directions, text/image/video into talk chats and 20 rows into OpenChat (`toType:"SQUARE_CHAT"`). Relation service code follows the **source** message's service, not the destination's: a talk message forwarded into an OpenChat goes out with `TALK`.

## Constraints Found In The Code

1. LINEJS hardcodes the relation type: `talk.sendMessage` sets `messageRelationType:"REPLY"` whenever `relatedMessageId` is present (`node_modules/@evex/linejs/base/service/talk/mod.ts:~152`), and `SquareService sendMessage` does the same with `"SQUARE"` (`.../square/mod.ts:~156`). Forward markers therefore require building `LINEStruct.sendMessage_args` / `SquareService_sendMessage_args` and calling `client.request.request` from the adapter (`engine/linejs/adapter.ts:303-312` is the existing pass-through).
2. `message.send` sanitises `contentMetadata` down to mentions (`engine/main.ts:7280-7295`), so a forward cannot ride an existing RPC. The engine must build the outbox record itself, the way `message.sendSticker` does (`engine/main.ts:7344-7375`).
3. `sendRemoteMessage` only sets `e2ee:false` for stickers (`engine/main.ts:5639`); flex must join that condition because its payload is metadata, not body.
4. `OutboxRecord` (`engine/database.ts:68-88`) has no relation type, and `sendOutbox` writes `replyToId: record.relatedMessageId` (`engine/main.ts:5712`). A true forward would render in Liney as a quoted reply until an echo overwrote it.
5. Real forwards are E2EE (`chunks` + `e2eeVersion:"2"`). `sendTalkMessage` hides that negotiation (`main.ts:5635-5639`, retry-on-`E2EE` inside LINEJS); a raw send loses it and must encrypt explicitly (`client.base.e2ee.encryptE2EEMessage`, used at `adapter.ts:1414`).
6. Media forwarding needs decrypted bytes: `media.file.download` does **not** decrypt (`main.ts:7192-7216`), and most attachments in this DB are E2EE (all 4 videos, 275/314 images, 17/18 files). The E2EE path already exists as `downloadMediaByE2EE` (`engine/main.ts:1184`, `:1247`).
7. OpenChat media cannot carry a relation at all — `uploadObjTalk` only uploads the object and the server creates the message (`base/obs/mod.ts:170-215`). OpenChat attachments are copy-forward only.
8. Flex metadata: `contentMetadata.FLEX_JSON` is a JSON string, `FLEX_VER` in this DB is `u1`/`u2`/`u3`. Sending the raw metadata verbatim would drag `BOT_CHECK`, `BOT_ORIGIN`, `PUBLIC` and a foreign `seq` onto the new message.
9. Attachment reuse from cache is not always full quality: non-E2EE images are cached from the `/preview` object (`main.ts:1196`).
10. `MediaWorker` rejects anything over 25 MB (`engine/media-worker.ts:5,23,53`) — a large video or PDF forward fails per target.
11. `engine/main.ts` cannot be imported by tests (top-level prune at `:540`, stdin at `:7606`); pure composition must live in its own module to be testable.
12. The renderer reaches the engine only through `src/lib/desktop-api/` and the preload bridge; `contextIsolation` and `sandbox` stay on.

## Approaches Considered

- **A. Copy-forward** — re-send content with no relation. Small, works with today's send paths, but no recipient-side marker and LINE's own UI never produces it.
- **B. True forward (chosen)** — reproduce the relation above, on top of the existing content paths, with a copy fallback on rejection.
- **C. Draft into composer** — rejected: extra draft state, and it does not answer "send this to three chats".

## Design

### Engine API

One RPC, so the renderer never composes protocol payloads:

```
message.forward {
  sourceChatId, kind,                   // where the message came from
  messageId,                            // local id of the source message
  targets: [{ chatId, kind }]           // dm | group | openchat
}
-> { results: [{ chatId, ok, forwardedAs: "relation" | "copy", error? }] }
```

The engine fans out per target, sequentially, and reports each target's outcome. Partial success is normal and must not fail the whole call. Add `"message.forward"` to `RPC_METHODS` (`engine/protocol/protocol.ts:48`) and `"forward"` to the capabilities `features` list (`engine/main.ts:6368`).

### Content mapping

| Source | How the source payload is obtained | Send path |
|---|---|---|
| Text (0) | `raw.text` | outbox text record, E2EE body built explicitly |
| Sticker (7) | `raw.contentMetadata` (STKPKGID/STKID/STKVER/STKOPT) | sticker record + relation, `e2ee:false` |
| LINE emoji | `raw.contentMetadata` | emoji record + relation, `e2ee:false` |
| Flex (22) | rebuilt subset: `FLEX_JSON`, `ALT_TEXT`, `FLEX_VER`, `EFFECT_TAG` from the normalised flex data | flex record + relation, `e2ee:false` |
| Image (1) / video (2) / audio (3) / file (14) | decrypted bytes: E2EE via `downloadMediaByE2EE`, else the full object (never the cached `/preview`) | media outbox per target + relation (talk only) |
| Anything else | — | rejected before sending, with a clear message |

- Media keeps `FILE_SIZE` and `DURATION` where present. The filename travels in the OBS upload parameter, not metadata.
- OpenChat targets: talk-sourced messages forward with `relatedMessageServiceCode:"TALK"` via the square raw send. OpenChat attachments fall back to copy-forward.
- Media files are staged into a per-target path under `media-upload-tmp` (the outbox deletes owned temp files after each send, so a shared path would die after the first destination).

### Outbox and echo

- Add `relationType?: "reply" | "forward"` to `OutboxRecord` plus a `relation_type` column (same `ALTER TABLE` pattern as `database.ts:321-326`), defaulting to `reply` when `relatedMessageId` is set and no type is given.
- `sendOutbox` writes `replyToId` only for `reply`; forward rows stay unreplied in the UI.
- Echo matching extends `echoMatches` (`engine/outbox.ts:59-63`) to compare relation type so a forward echo reconciles instead of duplicating.
- On a target failure the outbox record is deleted before reporting, so the startup/network retry loop (`main.ts:5849-5867`) does not silently resend a message the user was told failed.

### E2EE for forwards

Text, sticker and emoji forwards build the E2EE body explicitly (`encryptE2EEMessage`) and reuse the sender-key retry shape of `sendTalkMessage` (`adapter.ts:1229-1257`). Metadata-only types (sticker, emoji, flex) send with `e2ee:false`. Attachment forwards reuse the existing `sendTalkMediaE2EE` chunk builder, extended with a relation type instead of the hardcoded REPLY.

### UI

- Menu item "ส่งต่อ" with the `Forward` icon, after "ตอบกลับ" and before "ลบเฉพาะคุณ", shown only for `status === "sent"` non-unsent messages.
- Destination modal modelled on `NewChatModal` (`src/App.tsx:7014`, CSS `.new-chat-modal`): recent chats + friends with search, deduped, current chat hidden, OpenChat listed only when the `openchat` setting is on, multi-select, footer button "ส่ง N แชต".
- After sending: per-chat results in the modal ("ส่งแล้ว 2 แชต", failures listed), modal stays until dismissed. The current chat is not switched.
- Received messages carrying the forward marker get a small "ส่งต่อ" label above the bubble, accepting either `raw.messageRelationType === "FORWARD"` or `contentMetadata.message_relation_type_code === "forward"`.

### Failure handling

- Marker rejected by the server (non-network, non-timeout) → retry once without relation metadata, report `forwardedAs:"copy"`.
- Attachment over 25 MB → per-target error naming the limit.
- Expired/unavailable attachment → reuse the existing copy "ไฟล์นี้หมดอายุแล้ว · LINE เก็บไฟล์ไว้ประมาณ 7 วัน" (`src/lib/i18n.tsx:765`).
- Timeout/network error → target reported failed, record removed, no automatic batch retry.

### Copy and configuration

- New strings in Thai, English and zh-TW (`src/lib/i18n.tsx`); Thai is the key.
- No new permissions, no new native helpers.

## What Is Left To The Builder

- Picker layout, spacing and empty/loading states — follow `.new-chat-modal`.
- Exact splitting of pure composition into a testable module (suggest `engine/forward.ts`) since `main.ts` cannot be imported by tests.
- Whether to expose a standalone flex-send RPC for other features; out of scope here.

## Verification

- Unit (`engine/forward.test.ts`): relation payload composition for talk and square, source service code selection, source-id choice (`server_id ?? id`), flex JSON round-trip, sticker/emoji metadata carry-over, unsupported types rejected, openchat attachment downgrade to copy.
- Unit (`engine/outbox.test.ts` extension): echo matching distinguishes reply from forward.
- Adapter test: raw send path sets `FORWARD` and does not set `REPLY`.
- Renderer test: picker selection, dedupe, disabled state, button copy.
- Manual: forward text to two chats; forward the Krungthai slip to NamKrub and confirm the card renders; forward an E2EE image; forward into an OpenChat; confirm the label on a received forward.
