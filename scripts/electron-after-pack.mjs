import { chmod, lstat, readdir } from "node:fs/promises";
import { join } from "node:path";

/**
 * The Electron runtime can arrive from node_modules with group/world write
 * bits (0777 / 0666). electron-builder copies those modes into the DEB, RPM,
 * pacman and AppImage payloads, which leaves root-owned files under /opt that
 * any local user can overwrite. Strip the bits before anything is packed.
 */
export async function stripSharedWrite(path) {
  const info = await lstat(path);
  if (info.isSymbolicLink()) return;
  if (info.mode & 0o022) await chmod(path, info.mode & 0o7755);
  if (!info.isDirectory()) return;
  for (const name of await readdir(path)) await stripSharedWrite(join(path, name));
}

export default async function afterPack(context) {
  await stripSharedWrite(context.appOutDir);
}
