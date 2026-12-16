import { describe, expect, test } from "bun:test";
import { canLeaveChatFromList } from "../src/lib/chat-context-menu";

describe("chat list leave action", () => {
  test("shows leave for groups and OpenChat rooms in chat and OpenChat tabs", () => {
    expect(canLeaveChatFromList("messages", "group")).toBe(true);
    expect(canLeaveChatFromList("messages", "openchat")).toBe(true);
    expect(canLeaveChatFromList("openchat", "openchat")).toBe(true);
  });

  test("does not show leave for direct chats, friends or call history", () => {
    expect(canLeaveChatFromList("messages", "dm")).toBe(false);
    expect(canLeaveChatFromList("openchat", "dm")).toBe(false);
    expect(canLeaveChatFromList("friends", "group")).toBe(false);
    expect(canLeaveChatFromList("calls", "openchat")).toBe(false);
  });
});
