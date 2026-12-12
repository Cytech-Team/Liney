import { accessSync, constants, existsSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * app.getPath("downloads") falls back to $HOME when ~/.config/user-dirs.dirs
 * is missing (minimal desktops, containers, some NixOS setups). A save button
 * must not claim "Downloads" while writing into the home directory (#73).
 */
export function resolveDownloadFolder({
  downloadsPath,
  homePath,
  isDirectory = (value) => {
    try { return statSync(value).isDirectory(); } catch { return false; }
  },
  isWritable = (value) => {
    try { accessSync(value, constants.W_OK); return true; } catch { return false; }
  },
} = {}) {
  const home = String(homePath || "").trim();
  const downloads = String(downloadsPath || "").trim();
  const candidates = [];
  if (downloads && downloads !== home) candidates.push(downloads);
  if (home) candidates.push(join(home, "Downloads"), home);
  for (const candidate of candidates) {
    if (isDirectory(candidate) && isWritable(candidate)) return candidate;
  }
  return home || downloads || process.cwd();
}

/** Non-clobbering name: report.png -> report-1.png -> report-2.png. */
export function uniqueDownloadPath(folder, filename, exists = existsSync) {
  const safe = String(filename || "").trim() || `liney-${Date.now()}`;
  const extension = /.[0-9A-Za-z]{1,8}$/.exec(safe)?.[0] ?? "";
  const base = extension ? safe.slice(0, -extension.length) : safe;
  let target = join(folder, safe);
  let index = 1;
  while (exists(target)) {
    target = join(folder, `${base}-${index}${extension}`);
    index += 1;
  }
  return target;
}
