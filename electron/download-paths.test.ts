import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveDownloadFolder, uniqueDownloadPath } from "./download-paths.mjs";

describe("download paths", () => {
  test("keeps a real Downloads folder", () => {
    const home = "/home/user";
    expect(resolveDownloadFolder({
      downloadsPath: join(home, "Downloads"),
      homePath: home,
      isDirectory: () => true,
      isWritable: () => true,
    })).toBe(join(home, "Downloads"));
  });

  test("falls back to ~/Downloads when XDG resolves downloads to the home folder", () => {
    const home = "/home/user";
    expect(resolveDownloadFolder({
      downloadsPath: home,
      homePath: home,
      isDirectory: (value) => value === join(home, "Downloads") || value === home,
      isWritable: () => true,
    })).toBe(join(home, "Downloads"));
  });

  test("uses the home folder only when no writable Downloads folder exists", () => {
    const home = "/home/user";
    expect(resolveDownloadFolder({
      downloadsPath: home,
      homePath: home,
      isDirectory: (value) => value === home,
      isWritable: (value) => value === home,
    })).toBe(home);
  });

  test("does not clobber an existing file", () => {
    const folder = mkdtempSync(join(tmpdir(), "liney-download-"));
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "report.png"), "x");
    expect(uniqueDownloadPath(folder, "report.png")).toBe(join(folder, "report-1.png"));
    writeFileSync(join(folder, "report-1.png"), "x");
    expect(uniqueDownloadPath(folder, "report.png")).toBe(join(folder, "report-2.png"));
  });
});
