import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../website/i18n.js", import.meta.url), "utf8");
const match = source.match(/var DATA = (\{[\s\S]*?\n  \});/);
const data = new Function(`return ${match![1]}`)() as Record<string, Record<string, string>>;
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(",");

test("website dictionaries cover English and Traditional Chinese with identical keys", () => {
  expect(Object.keys(data).sort()).toEqual(["en", "zh-TW"]);
  expect(Object.keys(data.en).sort()).toEqual(Object.keys(data["zh-TW"]).sort());
  expect(Object.keys(data.en).length).toBeGreaterThan(200);
});

test("translations are non-empty, keep placeholders and contain no Thai", () => {
  for (const lang of ["en", "zh-TW"]) {
    for (const [key, value] of Object.entries(data[lang])) {
      expect(value.trim().length).toBeGreaterThan(0);
      expect(placeholders(value)).toBe(placeholders(key));
      expect(/[฀-๿]/.test(value)).toBe(false);
    }
  }
});
