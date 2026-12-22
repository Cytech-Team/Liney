import semver from "semver";
import yaml from "js-yaml";

/**
 * Helpers for updating native packages. electron-updater only replaces
 * AppImages; DEB/RPM installs need the matching release asset and the system
 * package manager, and Flatpak updates belong to Flathub (issue follow-up).
 */

export function normalizeVersion(value) {
  const match = /^v?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)$/.exec(String(value ?? "").trim());
  return match ? match[1] : "";
}

export function updateAssetName(kind, version) {
  const normalized = normalizeVersion(version);
  if (!normalized) return "";
  if (kind === "deb") return `Liney-${normalized}-amd64.deb`;
  if (kind === "rpm") return `Liney-${normalized}-x86_64.rpm`;
  if (kind === "appimage") return `Liney-${normalized}-x86_64.AppImage`;
  return "";
}

export function selectLatestRelease(releases, { channel = "stable", currentVersion = "" } = {}) {
  const current = normalizeVersion(currentVersion);
  return (Array.isArray(releases) ? releases : [])
    .filter((release) => release && !release.draft)
    .map((release) => ({ ...release, version: normalizeVersion(release.tag_name) }))
    .filter((release) => release.version)
    .filter((release) => channel === "preview" || !release.prerelease)
    .filter((release) => !current || semver.gt(release.version, current))
    .sort((left, right) => semver.rcompare(left.version, right.version))[0] ?? null;
}

export function parseLatestYml(text) {
  let parsed;
  try {
    parsed = yaml.load(String(text ?? ""));
  } catch {
    return { version: "", files: [] };
  }
  const files = Array.isArray(parsed?.files) ? parsed.files : [];
  return {
    version: normalizeVersion(parsed?.version),
    files: files
      .map((file) => ({
        url: String(file?.url ?? ""),
        sha512: String(file?.sha512 ?? ""),
        size: Number(file?.size ?? 0),
      }))
      .filter((file) => file.url),
  };
}

export function assetEntry(latest, name) {
  return (latest?.files ?? []).find((file) => file.url === name) ?? null;
}

export function systemInstallCommand(kind, filePath, tool = "auto") {
  if (kind === "deb") {
    return { command: "pkexec", args: ["apt-get", "install", "-y", filePath] };
  }
  if (kind === "rpm") {
    if (tool === "zypper") return { command: "pkexec", args: ["zypper", "--non-interactive", "install", filePath] };
    if (tool === "rpm") return { command: "pkexec", args: ["rpm", "-Uvh", filePath] };
    return { command: "pkexec", args: ["dnf", "install", "-y", filePath] };
  }
  return null;
}

/** Detect an installed DEB/RPM package; AppImage and Flatpak are detected by the shell. */
export function detectSystemPackage({ execFile, packageName = "liney" } = {}) {
  if (typeof execFile !== "function") return "";
  const installed = (command, args) => {
    try {
      execFile(command, args, { stdio: "ignore", timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  };
  if (installed("dpkg-query", ["-W", "-f=${Status}", packageName])) return "deb";
  if (installed("rpm", ["-q", packageName])) return "rpm";
  // Arch: the AUR `liney-bin` package (or a local PKGBUILD) owns the files.
  for (const name of [packageName, `${packageName}-bin`]) {
    if (installed("pacman", ["-Q", name])) return "pacman";
  }
  return "";
}

/** AUR RPC v5 info URL for one package. */
export function aurInfoUrl(packageName) {
  return `https://aur.archlinux.org/rpc/v5/info?arg[]=${encodeURIComponent(packageName)}`;
}

/** Upstream version from an AUR RPC info response ("1:1.3.30-2" -> "1.3.30"). */
export function parseAurVersion(response) {
  const result = Array.isArray(response?.results) ? response.results[0] : null;
  const raw = String(result?.Version ?? "").replace(/^\d+:/, "").replace(/-\d+$/, "");
  return normalizeVersion(raw);
}
