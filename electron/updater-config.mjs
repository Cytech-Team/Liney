/**
 * Pure update-feed resolution for Liney Electron.
 *
 * Renderer shows "Update feed is not configured" whenever the main process
 * reports `configured: false`. Packaged AppImage builds must resolve to the
 * baked-in GitHub Releases feed so auto-update works without manual env vars.
 * DEB/RPM update through the in-app package updater; Flatpak is managed by Flathub, and
 * pacman/AUR installs only report AUR updates (the user runs yay/paru).
 */

const DEFAULT_OWNER = "Cytech-Team";
const DEFAULT_REPO = "Liney";
export const AUR_PACKAGE = "liney-bin";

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
      configured: false,
      managed: true,
      displayChannel,
      allowPrerelease,
      autoUpdaterChannel: null,
      packageKind: "flatpak",
      reason: "Flatpak updates are handled by Flathub or your software center",
    };
  }

  if (kind === "pacman") {
    // The AUR `liney-bin` package owns the files. Never write over them: the
    // app only reports when the AUR has a newer version and shows the command
    // to run with yay/paru (AUR helpers must not run as root).
    return {
      configured: true,
      displayChannel,
      allowPrerelease: false,
      autoUpdaterChannel: null,
      installer: "aur",
      packageKind: "pacman",
      aurPackage: AUR_PACKAGE,
      updateCommand: `yay -Syu ${AUR_PACKAGE}`,
      reason: null,
    };
  }

  if (kind === "deb" || kind === "rpm") {
    const feedBase = String(feedUrlEnv || "").trim().replace(/\/+$/, "");
    return feedBase
      ? {
          configured: true,
          provider: "generic",
          url: `${feedBase}/${displayChannel}/`,
          displayChannel,
          allowPrerelease,
          autoUpdaterChannel: null,
          installer: "package",
          packageKind: kind,
          reason: null,
        }
      : {
          configured: true,
          provider: "github",
          owner: DEFAULT_OWNER,
          repo: DEFAULT_REPO,
          displayChannel,
          allowPrerelease,
          autoUpdaterChannel: null,
          installer: "package",
          packageKind: kind,
          reason: null,
        };
  }

  if (kind !== "appimage") {
    return {
      configured: false,
      displayChannel,
      allowPrerelease,
      autoUpdaterChannel: null,
      packageKind: kind || null,
      reason: "This install was not recognised as AppImage, DEB or RPM. Update it with the tool you installed it with, or download the latest release",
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
