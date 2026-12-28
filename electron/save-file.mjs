/**
 * Pure helpers for the Save As path. The Electron dialog itself is host UI;
 * everything that decides bytes, names and limits is tested here (#73).
 */
import path from "node:path";

/** A renderer-supplied path is only trusted inside Liney's own download cache. */
export function cachedFilePath(value, stateDir) {
  const target = path.resolve(String(value ?? ""));
  if (!target.startsWith(path.resolve(stateDir, "file-cache") + path.sep)) throw new Error("Path is outside the Liney file cache");
  return target;
}

export const MAX_SAVE_BYTES = 50 * 1024 * 1024;

export function sanitizeSuggestedName(value) {
  return String(value ?? "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .slice(0, 160)
    .trim() || "liney.png";
}

export function decodeDataUrl(value) {
  const match = /^data:([^;,]*)(;[^,]*)?,([\s\S]*)$/.exec(String(value ?? ""));
  if (!match) throw new Error("Invalid data URL");
  const payload = match[3] || "";
  return /;base64/i.test(match[2] || "")
    ? Buffer.from(payload, "base64")
    : Buffer.from(decodeURIComponent(payload), "utf8");
}

/** Bytes for Save As: renderer bytes, a data URL, or a URL the app already renders. */
export async function savePayloadBytes(args, fetchUrl) {
  if (args?.data instanceof Uint8Array) return Buffer.from(args.data);
  if (Array.isArray(args?.data)) return Buffer.from(args.data);
  const url = String(args?.url ?? "").trim();
  if (!url) throw new Error("No file data to save");
  if (url.startsWith("data:")) return decodeDataUrl(url);
  if (url.startsWith("liney-media:") || url.startsWith("https://")) {
    if (typeof fetchUrl !== "function") throw new Error("File source is unavailable");
    const response = await fetchUrl(url);
    if (!response?.ok) throw new Error(`Cannot read file (HTTP ${response?.status ?? "error"})`);
    return Buffer.from(await response.arrayBuffer());
  }
  throw new Error("Unsupported file source");
}

export function assertSaveSize(bytes) {
  if (!bytes?.length) throw new Error("No file data to save");
  if (bytes.length > MAX_SAVE_BYTES) throw new Error("File is too large to save");
  return bytes;
}
