import { expect, test } from "bun:test";
import { parseInlineEmoji } from "../src/lib/inline-emoji";

const text = "แพงมั้ย(pleading Moon)(pleading Moon)";
const first = text.indexOf("(");
const second = text.indexOf("(", first + 1);
const replace = JSON.stringify({ sticon: { resources: [
  { S: first, E: second, productId: "5ac1bfd5040ab15980c9b435", sticonId: "012", version: 1, resourceType: "STATIC" },
  { S: second, E: text.length, productId: "5ac1bfd5040ab15980c9b435", sticonId: "012", version: 1, resourceType: "STATIC" },
] } });

test("reads inline emoji ranges from contentMetadata.REPLACE", () => {
  const found = parseInlineEmoji(text, { contentMetadata: { REPLACE: replace } });
  expect(found.map((e) => [e.start, e.end, e.sticonId])).toEqual([[first, second, "012"], [second, text.length, "012"]]);
});

test("ignores malformed, out-of-range and unsafe entries", () => {
  expect(parseInlineEmoji(text, { contentMetadata: { REPLACE: "{bad" } })).toEqual([]);
  expect(parseInlineEmoji("ab", { contentMetadata: { REPLACE: replace } })).toEqual([]);
  const unsafe = JSON.stringify({ sticon: { resources: [{ S: 0, E: 2, productId: "../x", sticonId: "1" }] } });
  expect(parseInlineEmoji("ab", { contentMetadata: { REPLACE: unsafe } })).toEqual([]);
});
