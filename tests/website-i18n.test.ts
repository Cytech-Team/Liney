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

const THAI = /[฀-๿]/;
const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
const decode = (text: string) => text.replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

test("every Thai string on the translated pages has an English and Traditional Chinese entry", () => {
  const legal = new Set(["privacy.html", "terms.html", "license.html", "notice.html"]);
  const pages = ["index", "features", "technology", "roadmap", "download", "404", "privacy", "terms", "license", "notice"];
  const missing: string[] = [];
  for (const page of pages) {
    let html = readFileSync(new URL(`../website/${page}.html`, import.meta.url), "utf8");
    html = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "");
    // Legal bodies stay Thai on purpose; only their header, footer and meta are translated.
    if (legal.has(`${page}.html`)) html = html.replace(/<main[\s\S]*?<\/main>/, "");
    const found: string[] = [];
    for (const match of html.matchAll(/\b(?:aria-label|alt|title|content)="([^"]*)"/g)) found.push(match[1]);
    for (const match of html.matchAll(/>([^<]+)</g)) found.push(match[1]);
    for (const raw of found) {
      const text = normalize(decode(raw));
      if (THAI.test(text) && !(text in data.en)) missing.push(`${page}: ${text.slice(0, 60)}`);
    }
  }
  expect(missing).toEqual([]);
});
