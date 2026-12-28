import { describe, expect, test } from "bun:test";
import { assertSaveSize, cachedFilePath, decodeDataUrl, MAX_SAVE_BYTES, sanitizeSuggestedName, savePayloadBytes } from "./save-file.mjs";

describe("save file helpers", () => {
  test("decodes base64 and percent-encoded data URLs", () => {
    expect([...decodeDataUrl("data:image/png;base64,AQID")]).toEqual([1, 2, 3]);
    expect([...decodeDataUrl("data:text/plain,hello%20world")]).toEqual([...Buffer.from("hello world")]);
    expect(() => decodeDataUrl("not-a-data-url")).toThrow();
  });

  test("accepts renderer bytes and arrays", async () => {
    expect([...(await savePayloadBytes({ data: new Uint8Array([4, 5]) }))]).toEqual([4, 5]);
    expect([...(await savePayloadBytes({ data: [6, 7] }))]).toEqual([6, 7]);
  });

  test("fetches URLs the app already renders through the injected fetch", async () => {
    let requested = "";
    const bytes = await savePayloadBytes({ url: "liney-media://image/1" }, async (url) => {
      requested = url;
      return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([9]).buffer };
    });
    expect([...bytes]).toEqual([9]);
    expect(requested).toBe("liney-media://image/1");
    await expect(savePayloadBytes({ url: "file:///etc/passwd" }, async () => ({ ok: true }))).rejects.toThrow();
    await expect(savePayloadBytes({ url: "https://example.com/a.png" }, async () => ({ ok: false, status: 404 }))).rejects.toThrow();
    await expect(savePayloadBytes({ url: "" })).rejects.toThrow();
  });

  test("sanitizes names and enforces the size cap", () => {
    expect(sanitizeSuggestedName("../../etc/passwd")).toBe("..-..-etc-passwd");
    expect(sanitizeSuggestedName("")).toBe("liney.png");
    expect(assertSaveSize(Buffer.alloc(8)).length).toBe(8);
    expect(() => assertSaveSize(Buffer.alloc(MAX_SAVE_BYTES + 1))).toThrow();
    expect(() => assertSaveSize(Buffer.alloc(0))).toThrow();
  });
});

test("cachedFilePath only accepts files inside the download cache", () => {
  expect(cachedFilePath("/state/file-cache/a.pdf", "/state")).toBe("/state/file-cache/a.pdf");
  expect(() => cachedFilePath("/state/file-cache/../auth.json", "/state")).toThrow();
  expect(() => cachedFilePath("/etc/passwd", "/state")).toThrow();
});
