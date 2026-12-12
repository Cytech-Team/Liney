import { describe, expect, test } from "bun:test";
import { chatPreviewParts } from "../src/lib/chat-preview";
import type { InlineEmoji } from "../src/lib/inline-emoji";

const emoji = (start: number, end: number, sticonId: string): InlineEmoji => ({
  start, end, productId: "670e0cce840a8236ddd4ee4c", sticonId, resourceType: "STATIC",
});

describe("chatPreviewParts", () => {
  test("replaces a whole-message emoji preview with one image", () => {
    const text = "(pleading Moon)";
    expect(chatPreviewParts(text, [emoji(0, text.length, "163")])).toEqual([
      { type: "emoji", emoji: emoji(0, text.length, "163") },
    ]);
  });

  test("keeps surrounding text and multiple emoji in order", () => {
    const text = "hi (moon)(star)";
    expect(chatPreviewParts(text, [emoji(3, 9, "1"), emoji(9, text.length, "2")])).toEqual([
      { type: "text", text: "hi " },
      { type: "emoji", emoji: emoji(3, 9, "1") },
      { type: "emoji", emoji: emoji(9, text.length, "2") },
    ]);
  });

  test("ignores ranges that do not fit the preview text", () => {
    expect(chatPreviewParts("short", [emoji(0, 99, "1")])).toEqual([{ type: "text", text: "short" }]);
    expect(chatPreviewParts("", [emoji(0, 1, "1")])).toEqual([]);
    expect(chatPreviewParts("plain", undefined)).toEqual([{ type: "text", text: "plain" }]);
  });

  test("drops overlapping ranges instead of duplicating text", () => {
    expect(chatPreviewParts("abcd", [emoji(0, 3, "1"), emoji(2, 4, "2")])).toEqual([
      { type: "emoji", emoji: emoji(0, 3, "1") },
      { type: "text", text: "d" },
    ]);
  });
});
