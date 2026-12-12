import { describe, expect, test } from "bun:test";
import { previewEmojiFromRaw } from "./preview-emoji";

const PRODUCT = "670e0cce840a8236ddd4ee4c";
const first = "(pleading Moon)";
const second = "(smiling Moon)";
const text = first + second;
const replace = JSON.stringify({
  sticon: {
    resources: [
      { S: 0, E: first.length, productId: PRODUCT, sticonId: "163", version: 1, resourceType: "STATIC" },
      { S: first.length, E: text.length, productId: PRODUCT, sticonId: "200", version: 1, resourceType: "STATIC" },
    ],
  },
});

describe("previewEmojiFromRaw", () => {
  test("reads a whole-message emoji preview from REPLACE", () => {
    expect(previewEmojiFromRaw(text, { contentMetadata: { REPLACE: replace } })).toEqual([
      { start: 0, end: first.length, productId: PRODUCT, sticonId: "163", resourceType: "STATIC" },
      { start: first.length, end: text.length, productId: PRODUCT, sticonId: "200", resourceType: "STATIC" },
    ]);
  });

  test("accepts REPLACE already parsed into an object", () => {
    const parsed = JSON.parse(replace);
    expect(previewEmojiFromRaw(first, { contentMetadata: { REPLACE: { sticon: { resources: parsed.sticon.resources.slice(0, 1) } } } }).length).toBe(1);
  });

  test("rejects mixed text and emoji because collapsed whitespace shifts the ranges", () => {
    expect(previewEmojiFromRaw("hello " + first, { contentMetadata: { REPLACE: replace } })).toEqual([]);
  });

  test("rejects gaps, overlaps, out-of-range and unsafe entries", () => {
    expect(previewEmojiFromRaw(text, { contentMetadata: { REPLACE: "{bad" } })).toEqual([]);
    expect(previewEmojiFromRaw(text, { contentMetadata: { REPLACE: JSON.stringify({ sticon: { resources: [] } }) } })).toEqual([]);
    const gap = JSON.stringify({ sticon: { resources: [{ S: 0, E: 5, productId: PRODUCT, sticonId: "1" }] } });
    expect(previewEmojiFromRaw(text, { contentMetadata: { REPLACE: gap } })).toEqual([]);
    const overlap = JSON.stringify({ sticon: { resources: [
      { S: 0, E: 8, productId: PRODUCT, sticonId: "1" },
      { S: 6, E: text.length, productId: PRODUCT, sticonId: "2" },
    ] } });
    expect(previewEmojiFromRaw(text, { contentMetadata: { REPLACE: overlap } })).toEqual([]);
    const unsafe = JSON.stringify({ sticon: { resources: [{ S: 0, E: text.length, productId: "../x", sticonId: "1" }] } });
    expect(previewEmojiFromRaw(text, { contentMetadata: { REPLACE: unsafe } })).toEqual([]);
  });

  test("returns nothing without message text or metadata", () => {
    expect(previewEmojiFromRaw("", { contentMetadata: { REPLACE: replace } })).toEqual([]);
    expect(previewEmojiFromRaw(text, null)).toEqual([]);
  });
});
