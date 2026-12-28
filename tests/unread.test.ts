import { describe, expect, test } from "bun:test";
import { readChatIds, reconcileUnread } from "../src/lib/unread";

describe("unread reconciliation", () => {
  test("a current snapshot can lower the count", () => {
    expect(reconcileUnread({ unread: 0, lastMessageTime: 100 }, { unread: 5, lastMessageTime: 100 })).toBeUndefined();
    expect(reconcileUnread({ unread: 2, lastMessageTime: 200 }, { unread: 5, lastMessageTime: 100 })).toBe(2);
  });

  test("an older snapshot keeps the live count", () => {
    expect(reconcileUnread({ unread: 0, lastMessageTime: 100 }, { unread: 1, lastMessageTime: 200 })).toBe(1);
  });

  test("messages already read locally stay read", () => {
    expect(reconcileUnread({ unread: 3, lastMessageTime: 100 }, undefined, 100)).toBeUndefined();
  });

  test("reports chats that became read", () => {
    expect(readChatIds(["a", "b"], ["b", "c"])).toEqual(["a"]);
  });
});
