import { expect, test } from "bun:test";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { relaunchAfterExit } from "./relaunch.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("the new copy starts only after the old process exits, with its arguments intact", async () => {
  const dir = mkdtempSync(join(tmpdir(), "liney-relaunch-"));
  const marker = join(dir, "started");
  const old = spawn("sleep", ["30"]);
  try {
    relaunchAfterExit({ pid: old.pid, command: "/bin/sh", args: ["-c", 'printf %s "$1" > "$0"', marker, "a b;c"] });
    await sleep(500);
    expect(existsSync(marker)).toBe(false);
    old.kill();
    for (let i = 0; i < 50 && !existsSync(marker); i++) await sleep(100);
    await sleep(100);
    expect(readFileSync(marker, "utf8")).toBe("a b;c");
  } finally {
    old.kill();
    rmSync(dir, { recursive: true, force: true });
  }
});
