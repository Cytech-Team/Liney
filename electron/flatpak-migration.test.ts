import { describe, expect, test } from "bun:test";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  CURRENT_FLATPAK_ID,
  LEGACY_FLATPAK_ID,
  PENDING_MIGRATION_FILE,
  getFlatpakMigrationStatus,
  runPendingFlatpakMigration,
  scheduleFlatpakMigration,
} from "./flatpak-migration.mjs";

function temporaryHome() {
  return mkdtempSync(join(tmpdir(), "liney-flatpak-migration-"));
}

function writeFile(path: string, content: string, mode?: number) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  if (mode !== undefined) chmodSync(path, mode);
}

describe("Flatpak data migration", () => {
  test("only offers migration inside the new Flatpak app id when old data exists", () => {
    const home = temporaryHome();
    try {
      const oldDir = join(home, ".var", "app", LEGACY_FLATPAK_ID);
      mkdirSync(oldDir, { recursive: true });

      expect(getFlatpakMigrationStatus({ env: {}, home }).available).toBe(false);
      expect(getFlatpakMigrationStatus({ env: { FLATPAK_ID: "com.example.Other" }, home }).available).toBe(false);

      const status = getFlatpakMigrationStatus({ env: { FLATPAK_ID: CURRENT_FLATPAK_ID }, home });
      expect(status.available).toBe(true);
      expect(status.oldPath).toBe(oldDir);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("does not treat a symlink at the legacy path as data to migrate", () => {
    const home = temporaryHome();
    try {
      const oldDir = join(home, ".var", "app", LEGACY_FLATPAK_ID);
      const outside = join(home, "outside");
      mkdirSync(oldDir, { recursive: true });
      mkdirSync(outside, { recursive: true });
      rmSync(oldDir, { recursive: true, force: true });
      symlinkSync(outside, oldDir);

      const status = getFlatpakMigrationStatus({ env: { FLATPAK_ID: CURRENT_FLATPAK_ID }, home });
      expect(status.available).toBe(false);
      expect(() => scheduleFlatpakMigration({ env: { FLATPAK_ID: CURRENT_FLATPAK_ID }, home })).toThrow();
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("schedules a pending migration without moving data yet", () => {
    const home = temporaryHome();
    try {
      const env = { FLATPAK_ID: CURRENT_FLATPAK_ID };
      const oldDir = join(home, ".var", "app", LEGACY_FLATPAK_ID);
      const newDir = join(home, ".var", "app", CURRENT_FLATPAK_ID);
      writeFile(join(oldDir, "data", "liney", "liney.sqlite"), "old-db");

      expect(scheduleFlatpakMigration({ env, home })).toEqual({ scheduled: true, oldPath: oldDir });
      expect(existsSync(join(newDir, PENDING_MIGRATION_FILE))).toBe(true);
      expect(readFileSync(join(oldDir, "data", "liney", "liney.sqlite"), "utf8")).toBe("old-db");
      expect(runPendingFlatpakMigration({ env: {}, home }).ran).toBe(false);
      expect(existsSync(join(newDir, PENDING_MIGRATION_FILE))).toBe(true);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("moves legacy data over new-app data, clears stale new-app files and replaces the old only on success", () => {
    const home = temporaryHome();
    try {
      const env = { FLATPAK_ID: CURRENT_FLATPAK_ID };
      const oldDir = join(home, ".var", "app", LEGACY_FLATPAK_ID);
      const newDir = join(home, ".var", "app", CURRENT_FLATPAK_ID);

      writeFile(join(oldDir, "data", "liney-electron-preview", "liney.sqlite"), "old-history", 0o600);
      writeFile(join(oldDir, "config", "liney", "credential.json"), '{"secret":true}', 0o600);
      writeFile(join(oldDir, "config", "Liney", "Local State"), "old-state");
      symlinkSync("liney-electron-preview/liney.sqlite", join(oldDir, "data", "link"));
      symlinkSync("stale-lock", join(oldDir, "config", "Liney", "SingletonLock"));

      writeFile(join(newDir, "data", "liney-electron-preview", "new-only.txt"), "remove-me");
      writeFile(join(newDir, "data", "liney-electron-preview", "liney.sqlite-wal"), "stale-wal");
      writeFile(join(newDir, "config", "Liney", "Local State"), "new-state");
      symlinkSync("current-lock", join(newDir, "config", "Liney", "SingletonLock"));

      scheduleFlatpakMigration({ env, home });
      const result = runPendingFlatpakMigration({ env, home });

      expect(result.ran).toBe(true);
      expect(result.status).toBe("migrated");
      expect("migratedFiles" in result && result.migratedFiles).toBe(3);
      expect("migratedSymlinks" in result && result.migratedSymlinks).toBe(1);
      expect("skippedEntries" in result && result.skippedEntries).toBe(1);
      expect(existsSync(oldDir)).toBe(false);
      expect(existsSync(join(newDir, PENDING_MIGRATION_FILE))).toBe(false);
      expect(readFileSync(join(newDir, "data", "liney-electron-preview", "liney.sqlite"), "utf8")).toBe("old-history");
      expect(readFileSync(join(newDir, "config", "liney", "credential.json"), "utf8")).toBe('{"secret":true}');
      expect(existsSync(join(newDir, "data", "liney-electron-preview", "new-only.txt"))).toBe(false);
      expect(existsSync(join(newDir, "data", "liney-electron-preview", "liney.sqlite-wal"))).toBe(false);
      expect(readFileSync(join(newDir, "config", "Liney", "Local State"), "utf8")).toBe("old-state");
      expect(readlinkSync(join(newDir, "data", "link"))).toBe("liney-electron-preview/liney.sqlite");
      expect(readlinkSync(join(newDir, "config", "Liney", "SingletonLock"))).toBe("current-lock");
      expect(statSync(join(newDir, "data", "liney-electron-preview", "liney.sqlite")).mode & 0o777).toBe(0o600);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("reports an error without deleting the old directory when the legacy directory is missing at startup", () => {
    const home = temporaryHome();
    try {
      const env = { FLATPAK_ID: CURRENT_FLATPAK_ID };
      const newDir = join(home, ".var", "app", CURRENT_FLATPAK_ID);
      mkdirSync(newDir, { recursive: true });
      writeFile(join(newDir, PENDING_MIGRATION_FILE), "{}");

      const result = runPendingFlatpakMigration({ env, home });
      expect(result.ran).toBe(true);
      expect(result.status).toBe("error");
      expect(result.error).toContain("not found");
      expect(existsSync(join(newDir, PENDING_MIGRATION_FILE))).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("does nothing when no migration was scheduled", () => {
    const home = temporaryHome();
    try {
      const result = runPendingFlatpakMigration({ env: { FLATPAK_ID: CURRENT_FLATPAK_ID }, home });
      expect(result.ran).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
