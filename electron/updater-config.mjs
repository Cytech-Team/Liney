/**
 * Pure update-feed resolution for Liney Electron.
 *
 * Renderer shows "Update feed is not configured" whenever the main process
 * reports `configured: false`. Packaged AppImage builds must resolve to the
 * baked-in GitHub Releases feed so auto-update works without manual env vars.
 * System packages (deb/rpm/flatpak) update via their package manager.
 */

const DEFAULT_OWNER = "Cytech-Team";
const DEFAULT_REPO = "Liney";

export function resolveUpdaterConfig({ isPackaged, appImagePath, packageKind = "", feedUrlEnv, updateChannelEnv }) {
  const displayChannel = updateChannelEnv === "stable" ? "stable" : "preview";
  const allowPrerelease = displayChannel === "preview";
  const kind = packageKind || (appImagePath ? "appimage" : "");

  if (!isPackaged) {
    return {
      configured: false,
      displayChannel,
      allowPrerelease,
      autoUpdaterChannel: null,
      packageKind: kind || null,
      reason: "Updates are disabled in development builds",
    };
  }

  if (kind === "flatpak") {
    return {
      configured: true,
      managed: false,
      displayChannel,
      allowPrerelease,
      autoUpdaterChannel: null,
      provider: "github",
      owner: DEFAULT_OWNER,
      repo: DEFAULT_REPO,
      installer: "release",
      packageKind: "flatpak",
      reason: null,
    };
  }

  if (kind === "deb" || kind === "rpm") {
    return {
      configured: true,
      provider: "github",
      owner: DEFAULT_OWNER,
      repo: DEFAULT_REPO,
      displayChannel,
      allowPrerelease,
      autoUpdaterChannel: null,
      installer: kind === "deb" ? "package" : "release",
      packageKind: kind,
      reason: null,
    };
  }

  if (kind !== "appimage") {
    if (kind) {
      return {
        configured: true,
        provider: "github",
        owner: DEFAULT_OWNER,
        repo: DEFAULT_REPO,
        displayChannel,
        allowPrerelease,
        autoUpdaterChannel: null,
        installer: "release",
        packageKind: kind,
        reason: null,
      };
    }
    return {
      configured: false,
      displayChannel,
      allowPrerelease,
      autoUpdaterChannel: null,
      packageKind: kind || null,
      reason: "Automatic updates require the AppImage package",
    };
  }

  const feedBase = String(feedUrlEnv || "").trim().replace(/\/+$/, "");
  if (feedBase) {
    return {
      configured: true,
      provider: "generic",
      url: `${feedBase}/${displayChannel}/`,
      displayChannel,
      allowPrerelease,
      autoUpdaterChannel: null,
      installer: "appimage",
      packageKind: "appimage",
      reason: null,
    };
  }

  return {
    configured: true,
    provider: "github",
    owner: DEFAULT_OWNER,
    repo: DEFAULT_REPO,
    displayChannel,
    allowPrerelease,
    autoUpdaterChannel: null,
    installer: "appimage",
    packageKind: "appimage",
    reason: null,
  };
}
