import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  renameSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";

export const LEGACY_FLATPAK_ID = "com.cyoriasmp.liney";
export const CURRENT_FLATPAK_ID = "dev.cytechteam.Liney";
export const PENDING_MIGRATION_FILE = ".liney-flatpak-migration-pending";

// Electron/Chromium single-instance plumbing belongs to the running app, not
// the data being migrated; overwriting it would break the current instance.
const SKIPPED_NAMES = new Set(["SingletonLock", "SingletonSocket", "SingletonCookie"]);

function isDirectoryWithoutSymlink(target) {
  try {
    return lstatSync(target).isDirectory();
  } catch {
    return false;
  }
}

export function resolveFlatpakMigrationPaths({ env = {}, home } = {}) {
  const enabled = Boolean(home) && String(env?.FLATPAK_ID || "") === CURRENT_FLATPAK_ID;
  const oldDir = home ? join(home, ".var", "app", LEGACY_FLATPAK_ID) : "";
  const newDir = home ? join(home, ".var", "app", CURRENT_FLATPAK_ID) : "";
  const markerPath = newDir ? join(newDir, PENDING_MIGRATION_FILE) : "";
  return { enabled, oldDir, newDir, markerPath };
}

export function getFlatpakMigrationStatus({ env = {}, home, result = null } = {}) {
  const paths = resolveFlatpakMigrationPaths({ env, home });
  return {
    available: paths.enabled && isDirectoryWithoutSymlink(paths.oldDir),
    oldPath: paths.oldDir,
    result: result ?? null,
  };
}

export function scheduleFlatpakMigration({ env = {}, home } = {}) {
  const paths = resolveFlatpakMigrationPaths({ env, home });
  if (!paths.enabled) {
    throw new Error(`Flatpak migration is only available inside ${CURRENT_FLATPAK_ID}`);
  }
  if (!isDirectoryWithoutSymlink(paths.oldDir)) {
    throw new Error("Legacy Flatpak data directory was not found");
  }
  mkdirSync(paths.newDir, { recursive: true, mode: 0o700 });
  writeFileSync(paths.markerPath, JSON.stringify({ scheduledAt: new Date().toISOString() }), { mode: 0o600 });
  return { scheduled: true, oldPath: paths.oldDir };
}

function ensureDirectory(dir) {
  try {
    const existing = lstatSync(dir);
    if (existing.isDirectory()) return;
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Directory does not exist yet.
  }
  mkdirSync(dir, { recursive: true, mode: 0o700 });
}

function removeDirectoryAt(target) {
  try {
    if (lstatSync(target).isDirectory()) rmSync(target, { recursive: true, force: true });
  } catch {
    // Target does not exist.
  }
}

function temporaryPath(dest) {
  return `${dest}.liney-migration-${process.pid}-${randomUUID()}.tmp`;
}

function replaceFile(source, dest, sourceStat, stats) {
  ensureDirectory(dirname(dest));
  removeDirectoryAt(dest);
  const temp = temporaryPath(dest);
  try {
    copyFileSync(source, temp);
    chmodSync(temp, sourceStat.mode & 0o777);
    renameSync(temp, dest);
  } catch (error) {
    try {
      rmSync(temp, { force: true });
    } catch {
      // Best-effort cleanup of the temporary copy.
    }
    throw error;
  }
  stats.migratedFiles += 1;
  stats.bytes += sourceStat.size;
}

function replaceSymlink(source, dest, stats) {
  ensureDirectory(dirname(dest));
  removeDirectoryAt(dest);
  const target = readlinkSync(source);
  const temp = temporaryPath(dest);
  try {
    symlinkSync(target, temp);
    renameSync(temp, dest);
  } catch (error) {
    try {
      rmSync(temp, { force: true });
    } catch {
      // Best-effort cleanup of the temporary symlink.
    }
    throw error;
  }
  stats.migratedSymlinks += 1;
}

function clearDirectoryPreservingLocks(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIPPED_NAMES.has(entry.name)) continue;
    const target = join(dir, entry.name);
    if (lstatSync(target).isDirectory()) {
      clearDirectoryPreservingLocks(target);
      try {
        if (readdirSync(target).length === 0) rmSync(target, { recursive: true, force: true });
      } catch {
        // Leave any directory that disappeared or still holds a lock file.
      }
    } else {
      rmSync(target, { force: true });
    }
  }
}

function copyTree(sourceDir, destDir, stats) {
  ensureDirectory(destDir);
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    if (SKIPPED_NAMES.has(entry.name)) {
      stats.skippedEntries += 1;
      continue;
    }
    const source = join(sourceDir, entry.name);
    const dest = join(destDir, entry.name);
    const sourceStat = lstatSync(source);
    if (sourceStat.isDirectory()) {
      copyTree(source, dest, stats);
    } else if (sourceStat.isSymbolicLink()) {
      replaceSymlink(source, dest, stats);
    } else if (sourceStat.isFile()) {
      replaceFile(source, dest, sourceStat, stats);
    } else {
      stats.skippedEntries += 1;
    }
  }
}

export function migrateFlatpakData({ oldDir, newDir }) {
  if (!oldDir || !newDir) throw new Error("Migration paths are required");
  if (oldDir === newDir) throw new Error("Legacy and current data directories must differ");
  if (!isDirectoryWithoutSymlink(oldDir)) throw new Error("Legacy Flatpak data directory was not found");
  let newDirStat;
  try {
    newDirStat = lstatSync(newDir);
  } catch {
    // The current app directory may not have been created yet.
  }
  if (newDirStat && !newDirStat.isDirectory()) {
    throw new Error("Current Flatpak data directory is not a real directory");
  }

  const stats = { migratedFiles: 0, migratedSymlinks: 0, skippedEntries: 0, bytes: 0 };
  if (newDirStat) clearDirectoryPreservingLocks(newDir);
  copyTree(oldDir, newDir, stats);
  rmSync(oldDir, { recursive: true, force: true });
  return stats;
}

export function runPendingFlatpakMigration({ env = {}, home } = {}) {
  const paths = resolveFlatpakMigrationPaths({ env, home });
  if (!paths.enabled) return { ran: false };
  if (!existsSync(paths.markerPath)) return { ran: false };

  try {
    unlinkSync(paths.markerPath);
  } catch (error) {
    return {
      ran: true,
      status: "error",
      error: String(error?.message || error).slice(0, 500),
      oldPath: paths.oldDir,
    };
  }

  if (!isDirectoryWithoutSymlink(paths.oldDir)) {
    return {
      ran: true,
      status: "error",
      error: "Legacy Flatpak data directory was not found",
      oldPath: paths.oldDir,
    };
  }

  try {
    const summary = migrateFlatpakData({ oldDir: paths.oldDir, newDir: paths.newDir });
    return { ran: true, status: "migrated", oldPath: paths.oldDir, ...summary };
  } catch (error) {
    return {
      ran: true,
      status: "error",
      error: String(error?.message || error).slice(0, 500),
      oldPath: paths.oldDir,
    };
  }
}
