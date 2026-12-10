import { expect, test } from "bun:test";
import { collectTexts } from "../src/components/LineServicesSettings";

test("collectTexts pulls readable strings from loose REST payloads and respects the limit", () => {
  const payload = { posts: [{ contents: { text: " hello " }, author: { displayName: "A" } }, { title: "T", id: "9" }] };
  expect(collectTexts(payload)).toEqual(["hello", "A", "T"]);
  expect(collectTexts({ items: Array.from({ length: 50 }, (_, i) => ({ text: `t${i}` })) }, 5)).toHaveLength(5);
  expect(collectTexts(null)).toEqual([]);
});
