import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LineyDatabase } from "./database";

describe("LineyDatabase", () => {
  test("repairs old Flex previews from the latest non-hidden message only", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-flex-preview-test-"));
    const db = new LineyDatabase(join(root, "liney.sqlite"));
    const accountId = "test";
    for (const id of ["melody", "shopping", "text-room", "no-alt"]) {
      db.upsertChat(accountId, { id, kind: "dm", name: id, preview: "Flex message" });
    }
    db.upsertMessage(accountId, {
      id: "melody-flex", chatId: "melody", kind: "dm", text: "Flex message",
      contentType: 22, isMine: false, createdTime: 200,
      raw: { contentMetadata: { ALT_TEXT: "เมโลดี้เพลงมาแรง", FLEX_JSON: "{}" } },
    });
    db.upsertMessage(accountId, {
      id: "shopping-flex", chatId: "shopping", kind: "dm", text: "Flex message",
      contentType: 22, isMine: false, createdTime: 200,
      raw: { contentMetadata: { ALT_TEXT: "ช้อปสินค้าลดราคา" } },
    });
    db.upsertMessage(accountId, {
      id: "text-newer", chatId: "text-room", kind: "dm", text: "ข้อความปกติ",
      contentType: 0, isMine: false, createdTime: 250,
    });
    db.upsertMessage(accountId, {
      id: "no-alt-flex", chatId: "no-alt", kind: "dm", text: "Flex message",
      contentType: 22, isMine: false, createdTime: 150,
      raw: { contentMetadata: { FLEX_JSON: "{}" } },
    });
    expect(db.restoreFlexPreviewsFromHistory(accountId)).toBe(3);
    const byId = new Map(db.listChats(accountId).map((chat) => [chat.id, chat]));
    expect(byId.get("melody")?.preview).toBe("เมโลดี้เพลงมาแรง");
    expect(byId.get("shopping")?.preview).toBe("ช้อปสินค้าลดราคา");
    expect(byId.get("text-room")?.preview).toBe("Flex message");
    expect(byId.get("no-alt")?.preview).toBe("การ์ดข้อความ");
    expect(db.restoreFlexPreviewsFromHistory(accountId)).toBe(0);
  });

  test("attaches the emoji a preview is made of and ignores hidden newer messages", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-preview-emoji-test-"));
    const db = new LineyDatabase(join(root, "liney.sqlite"));
    const accountId = "test";
    const product = "670e0cce840a8236ddd4ee4c";
    const text = "(pleading Moon)";
    const emojiRaw = { contentMetadata: { REPLACE: JSON.stringify({ sticon: { resources: [
      { S: 0, E: text.length, productId: product, sticonId: "163", version: 1, resourceType: "STATIC" },
    ] } }) } };
    db.upsertChat(accountId, { id: "emoji", kind: "dm", name: "emoji", preview: text });
    db.upsertChat(accountId, { id: "text", kind: "dm", name: "text", preview: "hello" });
    db.upsertMessage(accountId, {
      id: "m-emoji", chatId: "emoji", kind: "dm", text, contentType: 0, isMine: false,
      createdTime: 200, raw: emojiRaw,
    });
    const byId = new Map(db.listChats(accountId).map((chat) => [chat.id, chat]));
    expect(byId.get("emoji")?.previewEmoji).toEqual([
      { start: 0, end: text.length, productId: product, sticonId: "163", resourceType: "STATIC" },
    ]);
    expect(byId.get("text")?.previewEmoji).toBeUndefined();

    db.upsertMessage(accountId, {
      id: "m-hidden", chatId: "emoji", kind: "dm", text: "ข้อความล่าสุดที่ซ่อน", contentType: 0,
      isMine: false, createdTime: 300,
    });
    db.hideMessageForMe(accountId, "emoji", "dm", "m-hidden");
    expect(db.listChats(accountId).find((chat) => chat.id === "emoji")?.previewEmoji?.length).toBe(1);
  });


  test("keeps recent stickers and emoji when the message cache is pruned", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-recent-catalog-test-"));
    const db = new LineyDatabase(join(root, "liney.sqlite"));
    const accountId = "test";
    db.upsertChat(accountId, { id: "room", kind: "dm", name: "room", preview: "hi" });
    for (let i = 0; i < 20; i += 1) {
      db.upsertMessage(accountId, {
        id: `m${i}`, chatId: "room", kind: "dm", text: "hi", contentType: 0,
        isMine: false, createdTime: i + 1,
      });
    }
    db.upsertMessage(accountId, {
      id: "sticker-old", chatId: "room", kind: "dm", text: "[Sticker]", contentType: 7,
      isMine: false, createdTime: 5,
      raw: { contentMetadata: { STKPKGID: "100", STKID: "200", STKVER: "2" } },
    });
    const emojiText = "(pleading Moon)";
    const productId = "670e0cce840a8236ddd4ee4c";
    db.upsertMessage(accountId, {
      id: "emoji-old", chatId: "room", kind: "dm", text: emojiText, contentType: 0,
      isMine: false, createdTime: 6,
      raw: { contentMetadata: { REPLACE: JSON.stringify({ sticon: { resources: [
        { S: 0, E: emojiText.length, productId, sticonId: "163", version: 1, resourceType: "STATIC" },
      ] } }) } },
    });

    // First read backfills from history, then the table owns the data.
    expect(db.listRecentStickers(accountId).map((s) => `${s.packageId}:${s.stickerId}`)).toEqual(["100:200"]);
    expect(db.listRecentEmoji(accountId).map((e) => `${e.productId}:${e.sticonId}`)).toEqual([`${productId}:163`]);

    db.recordRecentSticker(accountId, { packageId: "300", stickerId: "400", version: "1", isMine: true, usedAt: 100 });
    db.recordRecentSticker(accountId, { packageId: "500", stickerId: "600", version: "1", isMine: true, usedAt: 200 });
    let stickers = db.listRecentStickers(accountId);
    expect(stickers.map((s) => `${s.packageId}:${s.stickerId}`)).toEqual(["500:600", "300:400", "100:200"]);
    expect(stickers[0].owned).toBe(true);
    expect(stickers[2].owned).toBe(false);

    // Pruning the message cache must not remove the durable recents.
    db.pruneMessageCache(accountId, { maxPerChat: 3, maxTotal: 10, keepPerChat: 1 });
    stickers = db.listRecentStickers(accountId);
    expect(stickers.map((s) => `${s.packageId}:${s.stickerId}`)).toEqual(["500:600", "300:400", "100:200"]);
    expect(db.listRecentEmoji(accountId)).toHaveLength(1);

    // Reusing a sticker dedupes, and Sticker Arranging is never a sendable recent.
    db.recordRecentSticker(accountId, { packageId: "500", stickerId: "600", version: "1", isMine: true, usedAt: 300 });
    db.recordRecentSticker(accountId, { packageId: "30563", stickerId: "651698630", isMine: true, usedAt: 400 });
    const keys = db.listRecentStickers(accountId).map((s) => `${s.packageId}:${s.stickerId}`);
    expect(keys.filter((key) => key === "500:600")).toHaveLength(1);
    expect(keys).not.toContain("30563:651698630");

    // An explicit history clear removes the derived recents too.
    db.deleteHistory(accountId);
    expect(db.listRecentStickers(accountId)).toEqual([]);
    expect(db.listRecentEmoji(accountId)).toEqual([]);
  });


  test("the blocked list is replaced, not merged, and leaves other scopes alone", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-blocked-"));
    const db = new LineyDatabase(join(root, "liney.sqlite"));
    db.setHiddenItem("a", "chat", "u1", true);
    db.replaceHiddenItems("a", "blocked", ["u1", "u2"]);
    db.replaceHiddenItems("a", "blocked", ["u2"]);
    expect(db.listHiddenItems("a", "blocked").map((item) => item.id)).toEqual(["u2"]);
    expect(db.listHiddenItems("a", "chat").map((item) => item.id)).toEqual(["u1"]);
    db.close();
  });

  test("searches one chat's cached messages, newest first, and escapes LIKE wildcards", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-search-test-"));
    const db = new LineyDatabase(join(root, "liney.sqlite"));
    const accountId = "test";
    const rows = [
      { id: "m1", chatId: "room", text: "hello world", createdTime: 10, isMine: false },
      { id: "m2", chatId: "room", text: "Hello again", createdTime: 20, isMine: true },
      { id: "m3", chatId: "other", text: "hello elsewhere", createdTime: 30, isMine: false },
      { id: "m4", chatId: "room", text: "100% done", createdTime: 40, isMine: false },
      { id: "m5", chatId: "room", text: "a_b", createdTime: 50, isMine: false },
      { id: "m6", chatId: "room", text: "hidden hello", createdTime: 60, isMine: false },
    ];
    for (const row of rows) db.upsertMessage(accountId, { ...row, kind: "dm", contentType: 0 });
    db.hideMessageForMe(accountId, "room", "dm", "m6");

    expect(db.searchMessages(accountId, "room", "hello").map((message) => message.id)).toEqual(["m2", "m1"]);
    expect(db.searchMessages(accountId, "room", "100%").map((message) => message.id)).toEqual(["m4"]);
    expect(db.searchMessages(accountId, "room", "a_b").map((message) => message.id)).toEqual(["m5"]);
    expect(db.searchMessages(accountId, "room", "a%b")).toEqual([]);
    expect(db.searchMessages(accountId, "room", "   ")).toEqual([]);
  });

  test("a placeholder 1:1 name is repaired from the peer's incoming message, never from our own", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-peer-name-test-"));
    const db = new LineyDatabase(join(root, "liney.sqlite"));
    db.upsertChat("a", { id: "u-ghost", kind: "dm", name: "LINE User" });
    db.upsertChat("a", { id: "u-named", kind: "dm", name: "Kept" });
    const base = { kind: "dm" as const, preview: "hi", createdTime: 10 };
    db.recordMessageActivity("a", { ...base, chatId: "u-ghost", name: "Me", isMine: true });
    expect(db.listChats("a").find((c) => c.id === "u-ghost")?.name).toBe("LINE User");
    db.recordMessageActivity("a", { ...base, chatId: "u-ghost", name: "Somchai", isMine: false });
    db.recordMessageActivity("a", { ...base, chatId: "u-named", name: "Other", isMine: false });
    const names = Object.fromEntries(db.listChats("a").map((c) => [c.id, c.name]));
    expect(names).toEqual({ "u-ghost": "Somchai", "u-named": "Kept" });
  });

  test("stores chats, history, outbox and sync state transactionally", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-db-test-"));
    const database = new LineyDatabase(join(root, "data", "liney.sqlite"));
    database.upsertAccount("default", { mid: "u-me", displayName: "Me" });
    database.upsertChat("default", { id: "u-peer", kind: "dm", name: "Peer", unread: 2 });
    database.recordMessageActivity("default", {
      chatId: "u-peer",
      kind: "dm",
      preview: "live message",
      createdTime: 1_700_000_000_010,
      isMine: false,
    });
    expect(database.listChats("default")[0]).toMatchObject({
      preview: "live message",
      unread: 3,
      lastMessageTime: 1_700_000_000_010,
    });
    database.recordMessageActivity("default", {
      chatId: "u-peer",
      kind: "dm",
      preview: "live message",
      createdTime: 1_700_000_000_010,
      isMine: false,
      isNew: false,
    });
    expect(database.listChats("default")[0]?.unread).toBe(3);
    database.recordMessageActivity("default", {
      chatId: "u-peer",
      kind: "dm",
      preview: "edited old message",
      createdTime: 1_699_999_999_999,
      isMine: false,
      isNew: false,
    });
    expect(database.listChats("default")[0]).toMatchObject({
      preview: "live message",
      unread: 3,
      lastMessageTime: 1_700_000_000_010,
    });
    database.markChatRead("default", "u-peer");
    expect(database.listChats("default")[0]?.unread).toBe(0);
    database.setTrackedChatActivity("default", "u-peer", {
      preview: "tracked metadata event",
      createdTime: 1_700_000_000_020,
      unread: 4,
    });
    expect(database.listChats("default")[0]).toMatchObject({
      preview: "tracked metadata event",
      unread: 4,
      lastMessageTime: 1_700_000_000_020,
      historyState: "unavailable",
    });
    database.upsertMessage("default", {
      id: "local-1",
      chatId: "u-peer",
      kind: "dm",
      text: "hello",
      filename: "hello.txt",
      isMine: true,
      createdTime: 1_700_000_000_000,
      reactions: [{ type: 2, count: 1, mine: true }],
      replyToId: "parent-1",
      status: "sending",
      raw: { id: "raw-1", contentType: "NONE" },
    });
    database.reconcileMessage("default", "local-1", {
      id: "server-1",
      chatId: "u-peer",
      kind: "dm",
      text: "hello",
      isMine: true,
      createdTime: 1_700_000_000_000,
      status: "sent",
    }, "server-1");

    const messages = database.listMessages("default", "u-peer");
    expect(messages).toHaveLength(1);
    expect(messages[0]?.id).toBe("server-1");
    expect(messages[0]?.status).toBe("sent");
    expect(messages[0]?.filename).toBe("hello.txt");
    expect(messages[0]?.reactions).toEqual([{ type: 2, count: 1, mine: true }]);
    expect(messages[0]?.replyToId).toBe("parent-1");
    expect(database.getMessageSource("default", "server-1", "u-peer", "dm")).toMatchObject({
      chatId: "u-peer",
      kind: "dm",
      raw: { id: "raw-1", contentType: "NONE" },
    });
    database.upsertMessage("default", {
      id: "official-1",
      chatId: "u-peer",
      kind: "dm",
      text: "ประกาศจากบัญชีทางการ",
      isMine: false,
      isOfficialAccount: true,
      createdTime: 1_700_000_000_005,
      status: "sent",
    });
    expect(database.getMessage("default", "u-peer", "official-1")?.isOfficialAccount).toBe(true);
    database.upsertMessage("default", {
      id: "official-1",
      chatId: "u-peer",
      kind: "dm",
      text: "ประกาศจากบัญชีทางการ",
      isMine: false,
      isOfficialAccount: false,
      createdTime: 1_700_000_000_005,
      status: "sent",
    });
    expect(database.getMessage("default", "u-peer", "official-1")?.isOfficialAccount).toBe(true);

    database.upsertMessage("default", {
      id: "hidden-1",
      chatId: "u-peer",
      kind: "dm",
      text: "only visible before local delete",
      isMine: false,
      createdTime: 1_700_000_000_020,
      status: "sent",
    });
    database.hideMessageForMe("default", "u-peer", "dm", "hidden-1");
    expect(database.isMessageHidden("default", "u-peer", "dm", "hidden-1")).toBe(true);
    expect(database.listMessages("default", "u-peer")).toHaveLength(2);

    database.markMessageUnsent("default", "u-peer", "server-1");
    expect(database.listMessages("default", "u-peer")[0]).toMatchObject({
      id: "server-1",
      text: "ยกเลิกข้อความแล้ว",
      unsent: true,
      status: "sent",
    });
    expect(database.getMessage("default", "u-peer", "server-1")?.reactions).toBeUndefined();

    database.saveOutbox("default", {
      localId: "local-2",
      chatId: "u-peer",
      kind: "dm",
      contentType: 0,
      text: "retry",
      durationMs: 1_200,
      fingerprint: "fp",
      status: "unknown",
      attempts: 1,
      createdAt: 1_700_000_000_001,
      updatedAt: 1_700_000_000_001,
      relatedMessageId: "server-1",
    });
    expect(database.listPendingOutbox("default")).toMatchObject([{
      localId: "local-2",
      durationMs: 1_200,
      relatedMessageId: "server-1",
    }]);
    database.setSyncState("default", { key: "dm:u-peer", generation: 3, status: "ready", cursor: "cursor-3" });
    expect(database.getSyncState("default", "dm:u-peer")?.generation).toBe(3);
    database.recordProtocolEvent("default", {
      eventKey: "rev:160",
      source: "talk-system",
      opType: "UPDATE_SERVICE_CHAT",
      revision: "160",
      createdTime: 1_700_000_000_030,
      param1: "service",
      raw: { type: 160, param1: "service" },
    });
    expect(database.listProtocolEvents("default")).toMatchObject([{
      eventKey: "rev:160",
      opType: "UPDATE_SERVICE_CHAT",
      revision: "160",
      param1: "service",
    }]);
    expect(database.listChats("default")[0]?.id).toBe("u-peer");
    expect(database.stats("default")).toEqual({ chats: 1, messages: 2, pending: 1 });
    expect(statSync(join(root, "data", "liney.sqlite")).mode & 0o777).toBe(0o600);

    database.clearHistory("default");
    expect(database.stats("default")).toEqual({ chats: 1, messages: 0, pending: 0 });
    database.close();
  });

  test("deleteChat forgets a left room, its messages and pending outbox", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-delete-chat-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));
    database.upsertChat("default", { id: "c-left", kind: "group", name: "Left" });
    database.upsertChat("default", { id: "c-keep", kind: "group", name: "Keep" });
    for (const chatId of ["c-left", "c-keep"]) {
      database.upsertMessage("default", {
        id: `msg-${chatId}`,
        chatId,
        kind: "group",
        text: "hello",
        isMine: false,
        createdTime: 1,
      });
    }
    database.saveOutbox("default", {
      localId: "pending-left",
      chatId: "c-left",
      kind: "group",
      contentType: 0,
      text: "queued",
      fingerprint: "fp-left",
      status: "queued",
      attempts: 0,
      createdAt: 1,
      updatedAt: 1,
    });

    database.deleteChat("default", "c-left");

    expect(database.listChats("default").map((chat) => chat.id)).toEqual(["c-keep"]);
    expect(database.listMessages("default", "c-left")).toEqual([]);
    expect(database.listMessages("default", "c-keep")).toHaveLength(1);
    expect(database.getOutbox("default", "pending-left")).toBeNull();
    database.close();
  });

  test("clearHistory removes deleted message text from the database files", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-clear-history-test-"));
    const path = join(root, "liney.sqlite");
    const database = new LineyDatabase(path);
    database.upsertChat("default", { id: "u-peer", kind: "dm", name: "Peer" });
    database.upsertMessage("default", {
      id: "secret-1",
      chatId: "u-peer",
      kind: "dm",
      text: "SENTINEL-PRIVATE-MESSAGE",
      isMine: true,
      createdTime: 1_700_000_000_000,
      status: "sent",
    });

    database.clearHistory("default");

    let raw = readFileSync(path).toString("latin1");
    if (existsSync(`${path}-wal`)) raw += readFileSync(`${path}-wal`).toString("latin1");
    expect(raw).not.toContain("SENTINEL-PRIVATE-MESSAGE");

    database.close();
    raw = readFileSync(path).toString("latin1");
    if (existsSync(`${path}-wal`)) raw += readFileSync(`${path}-wal`).toString("latin1");
    expect(raw).not.toContain("SENTINEL-PRIVATE-MESSAGE");
  });

  test("finds accounts by MID and rekeys legacy data without merging accounts", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-account-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));
    database.upsertAccount("default", { mid: "u-first", displayName: "First" });
    database.upsertChat("default", { id: "u-peer", kind: "dm", name: "Peer" });

    expect(database.findAccountIdByMid("u-first")).toBe("default");
    expect(database.rekeyAccount("default", "account:first")).toBe(true);
    expect(database.findAccountIdByMid("u-first")).toBe("account:first");
    expect(database.listChats("account:first")).toHaveLength(1);
    expect(database.listChats("default")).toHaveLength(0);

    database.upsertAccount("account:second", { mid: "u-second", displayName: "Second" });
    expect(database.rekeyAccount("account:first", "account:second")).toBe(false);
    expect(database.listChats("account:first")).toHaveLength(1);
    database.clearAccount("account:first");
    expect(database.getAccount("account:first")).toBeNull();
    expect(database.listChats("account:first")).toHaveLength(0);
    database.close();
  });

  test("keeps explicit never-chatted rows in the conversation list", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-stale-chat-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));
    database.upsertChat("default", {
      id: "u-stale",
      kind: "dm",
      name: "Stale contact",
      lastMessageTime: 1_700_000_000_000,
      historyState: "new",
    });
    database.upsertChat("default", {
      id: "u-preview",
      kind: "dm",
      name: "Recent contact",
      preview: "hello",
      lastMessageTime: 1_700_000_000_001,
    });

    expect(database.listConversationChats("default").map((chat) => chat.id)).toEqual(["u-preview", "u-stale"]);
    expect(database.listConversationChats("default")[1]).toMatchObject({
      historyState: "new",
    });
    database.close();
  });

  test("keeps link previews persistent and bounded by LRU", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-link-preview-cache-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));

    database.saveLinkPreview("default", "https://example.com/one", { title: "One", siteName: "example.com" }, 2);
    database.saveLinkPreview("default", "https://example.com/two", { title: "Two", siteName: "example.com" }, 2);
    expect(database.getLinkPreview("default", "https://example.com/one")).toMatchObject({ title: "One" });
    database.saveLinkPreview("default", "https://example.com/three", { title: "Three", siteName: "example.com" }, 2);

    expect(database.getLinkPreview("default", "https://example.com/one")).toMatchObject({ title: "One" });
    expect(database.getLinkPreview("default", "https://example.com/three")).toMatchObject({ title: "Three" });
    expect(database.getLinkPreview("default", "https://example.com/two")).toBeNull();
    database.close();
  });

  test("prunes durable message cache without deleting pending rows", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-cache-prune-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));

    for (const chatId of ["u-a", "u-b", "u-c"]) {
      database.upsertChat("default", { id: chatId, kind: "dm", name: chatId });
      for (let index = 0; index < 10; index += 1) {
        database.upsertMessage("default", {
          id: `${chatId}-${index}`,
          chatId,
          kind: "dm",
          text: `message ${index}`,
          isMine: false,
          createdTime: 1_700_000_000_000 + index,
          status: "sent",
        });
      }
    }
    database.upsertMessage("default", {
      id: "pending-1",
      chatId: "u-a",
      kind: "dm",
      text: "still sending",
      isMine: true,
      createdTime: 1_700_000_000_100,
      status: "sending",
    });

    const result = database.pruneMessageCache("default", {
      maxPerChat: 5,
      maxTotal: 12,
      keepPerChat: 2,
    });

    expect(result.removed).toBeGreaterThan(0);
    expect(database.getMessage("default", "u-a", "pending-1")?.status).toBe("sending");
    expect(database.listMessages("default", "u-a", 100).some((message) => message.id === "u-a-9")).toBe(true);
    expect(database.listMessages("default", "u-b", 100).some((message) => message.id === "u-b-9")).toBe(true);
    expect(database.listMessages("default", "u-c", 100).some((message) => message.id === "u-c-9")).toBe(true);
    expect(database.stats("default").messages).toBeLessThanOrEqual(13);
    database.close();
  });

  test("lists visible CALL messages without mixing in other content", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-call-history-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));
    database.upsertMessage("default", {
      id: "call-1",
      chatId: "u-peer",
      kind: "dm",
      text: "Call History : 11000 millisecs, Result: 16",
      isMine: false,
      createdTime: 1_700_000_000_000,
      contentType: 6,
      raw: {
        id: "call-1",
        contentType: "CALL",
        contentMetadata: { DURATION: "11000", RESULT: "NORMAL", CAUSE: "16" },
      },
    });
    database.upsertMessage("default", {
      id: "text-1",
      chatId: "u-peer",
      kind: "dm",
      text: "ข้อความปกติ",
      isMine: false,
      createdTime: 1_700_000_000_001,
      contentType: 0,
    });

    expect(database.listMessagesByContentType("default", 6)).toMatchObject([{
      id: "call-1",
      contentType: 6,
      raw: { contentType: "CALL" },
    }]);
    database.hideMessageForMe("default", "u-peer", "dm", "call-1");
    expect(database.listMessagesByContentType("default", 6)).toEqual([]);
    database.close();
  });
});

describe("E2EE pending recovery index", () => {
  test("returns only encrypted placeholders and stops returning recovered messages", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-e2ee-recovery-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));
    const base = {
      chatId: "u-peer", kind: "dm" as const, isMine: false,
      createdTime: 1_700_000_000_000, contentType: 0,
    };
    database.upsertMessage("default", { ...base, id: "pending", text: "ข้อความเข้ารหัส — ไม่สามารถถอดรหัสได้", raw: {
      id: "pending", contentType: 0, lineyE2eeDecodeError: true,
    } });
    database.upsertMessage("default", { ...base, id: "ready", text: "hello", raw: { id: "ready", contentType: 0 } });
    database.upsertMessage("default", { ...base, id: "fake", text: "like placeholder", raw: { id: "fake", lineyE2eeDecodeError: false } });
    expect(database.listPendingE2EEMessages("default").map((message) => message.id)).toEqual(["pending"]);
    database.upsertMessage("default", { ...base, id: "pending", text: "decrypted", raw: {
      id: "pending", contentType: 0, text: "decrypted",
    } });
    expect(database.listPendingE2EEMessages("default")).toEqual([]);
    database.close();
  });

  test("includes legacy undecrypted history rows that never carried the flag", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-e2ee-legacy-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));
    const base = {
      chatId: "u-peer", kind: "dm" as const, isMine: false,
      createdTime: 1_700_000_000_000, contentType: 0,
    };
    database.upsertMessage("default", { ...base, id: "legacy", text: "ข้อความใหม่", raw: {
      id: "legacy", contentType: "NONE", chunks: ["Y2h1bms="], contentMetadata: { e2eeVersion: "2" },
    } });
    database.upsertMessage("default", { ...base, id: "decrypted", text: "hello", raw: {
      id: "decrypted", contentType: "NONE", chunks: ["Y2h1bms="], contentMetadata: { e2eeVersion: "2" },
    } });
    database.upsertMessage("default", { ...base, id: "recalled", text: "ข้อความใหม่", raw: {
      id: "recalled", contentType: "NONE", chunks: ["Y2h1bms="], contentMetadata: { e2eeVersion: "2", UNSENT: "true" },
    } });

    expect(database.listPendingE2EEMessages("default").map((message) => message.id)).toEqual(["legacy"]);
    database.close();
  });

  test("marks recalled history messages as unsent instead of empty bubbles", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-recall-repair-test-"));
    const database = new LineyDatabase(join(root, "liney.sqlite"));
    const base = {
      chatId: "u-peer", kind: "dm" as const, isMine: false,
      createdTime: 1_700_000_000_000, contentType: 0,
    };
    database.upsertMessage("default", { ...base, id: "recalled", text: "ข้อความใหม่", raw: {
      id: "recalled", contentType: "NONE", contentMetadata: { UNSENT: "true" },
    } });
    database.upsertMessage("default", { ...base, id: "normal", text: "hello", raw: {
      id: "normal", contentType: 0, contentMetadata: { UNSENT: "false" },
    } });

    expect(database.markRecalledHistoryMessages("default")).toBe(1);
    expect(database.getMessage("default", "u-peer", "recalled")).toMatchObject({
      text: "ยกเลิกข้อความแล้ว",
      unsent: true,
    });
    expect(database.getMessage("default", "u-peer", "normal")).toMatchObject({ text: "hello", unsent: false });
    database.close();
  });

  test("recent stickers list sent ones first, de-duplicated; hidden items round-trip", () => {
    const root = mkdtempSync(join(tmpdir(), "liney-recent-sticker-test-"));
    const db = new LineyDatabase(join(root, "liney.sqlite"));
    const accountId = "test";
    db.upsertChat(accountId, { id: "room", kind: "dm", name: "room", preview: "" });
    const sticker = (id: string, stickerId: string, isMine: boolean, createdTime: number) =>
      db.upsertMessage(accountId, {
        id, chatId: "room", kind: "dm", text: "", contentType: 7, isMine, createdTime,
        raw: { contentMetadata: { STKPKGID: "100", STKID: stickerId, STKVER: "1" } },
      });
    sticker("m1", "1", true, 100);
    sticker("m2", "2", false, 400);
    sticker("m3", "3", true, 300);
    sticker("m4", "1", true, 500);
    expect(db.listRecentStickers(accountId, 10).map((item) => item.stickerId)).toEqual(["1", "3", "2"]);
    expect(db.listRecentStickers(accountId, 2).map((item) => item.stickerId)).toEqual(["1", "3"]);

    db.setHiddenItem(accountId, "chat", "room", true);
    db.setHiddenItem(accountId, "mute", "room", true);
    expect(db.listHiddenItems(accountId, "chat").map((item) => item.id)).toEqual(["room"]);
    expect(db.listHiddenItems(accountId, "mute").map((item) => item.id)).toEqual(["room"]);
    db.setHiddenItem(accountId, "chat", "room", false);
    expect(db.listHiddenItems(accountId, "chat")).toEqual([]);
    expect(db.listHiddenItems(accountId, "friend")).toEqual([]);
  });
});
