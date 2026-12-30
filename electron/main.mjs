/**
 * Liney Electron shell. React UI and LINEJS are reused verbatim.
 * This is an isolated preview until live session, packaging and security QA pass.
 */
import { app, BrowserWindow, ipcMain, dialog, Notification, shell, clipboard, ClipboardItem, Menu, Tray, protocol, net, session, nativeImage, desktopCapturer } from "electron";
import updater from "electron-updater";
const { autoUpdater } = updater;
import { Worker } from "node:worker_threads";
import { createHash, randomUUID } from "node:crypto";
import { copyFile, writeFile, mkdir, rename, stat } from "node:fs/promises";
import { createWriteStream, existsSync, readFileSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile, execFileSync } from "node:child_process";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import semver from "semver";
import { contextMenuTemplate, getEditActionCalls, hasNativeEditShortcuts, installFindShortcut, installNativeEditMenu, installNativeEditShortcuts, installQuitShortcut, resetEditActionCalls } from "./edit-menu.mjs";
import { drawUnreadDot } from "./tray-badge.mjs";
import { resolveUpdaterConfig } from "./updater-config.mjs";
import {
  assetEntry, detectSystemPackage, parseLatestYml, selectLatestRelease, systemInstallCommand, updateAssetName,
} from "./package-updater.mjs";
import { relaunchAfterExit } from "./relaunch.mjs";
import { channelFromManifest, resolveRuntimePaths } from "./runtime-paths.mjs";
import { getFlatpakMigrationStatus, runPendingFlatpakMigration, scheduleFlatpakMigration } from "./flatpak-migration.mjs";
import { isPermittedNavigation } from "./navigation.mjs";
import { CONTENT_SECURITY_POLICY } from "./csp.mjs";
import { normalizeExternalUrl } from "./external-links.mjs";
import { autostartEntry } from "./autostart.mjs";
import { handleLineyMediaRequest } from "./media-protocol.mjs";
import { resolveDownloadFolder, uniqueDownloadPath } from "./download-paths.mjs";
import { assertSaveSize, cachedFilePath, sanitizeSuggestedName, savePayloadBytes } from "./save-file.mjs";

protocol.registerSchemesAsPrivileged([
  {scheme:"lineyapp",privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}},
  {scheme:"liney-media",privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}
]);
const base = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(base, "..");
const bundled = app.isPackaged;
// electron-builder writes `lineyChannel` into the packaged manifest, so a
// stable build does not depend on an environment variable the user must set.
function packagedBuildChannel() {
  if (!bundled) return "preview";
  try {
    const manifest = JSON.parse(readFileSync(path.join(app.getAppPath(), "package.json"), "utf8"));
    return channelFromManifest(manifest);
  } catch (error) {
    // A packaged build with an unreadable manifest must not fall back to the
    // preview directory, which may hold another install's refresh token.
    console.error("Liney manifest is unreadable; using the isolated stable channel:", error?.message || error);
    return "stable";
  }
}
const runtime = resolveRuntimePaths({
  isPackaged: bundled,
  buildChannel: packagedBuildChannel(),
  env: process.env,
  home: app.getPath("home"),
  xdgDataHome: process.env.XDG_DATA_HOME,
});
app.setName("Liney");
const appVersion = app.getVersion();
const stateDir = runtime.stateDir;
if (runtime.userDataDir) app.setPath("userData", stateDir);
process.umask(0o077);
const icon = path.join(root, "branding/icons/128x128.png");

// Two Liney windows sharing one data dir race on the same refresh token: the
// second process rotates it and the first one is silently logged out. The lock
// is scoped to userData, so dev/preview/stable still run side by side.
// The additional data lets the primary instance tell a newer AppImage apart
// from a second launch of the same build (#71): the lock would otherwise
// silently focus an old process and discard the build the user just started.
const primaryInstance = app.requestSingleInstanceLock({ version: appVersion });
if (!primaryInstance) app.quit();
let flatpakMigrationResult = null;
if (primaryInstance) {
  // Run before app ready / BrowserWindow creation so no Chromium profile or
  // engine database is open while the migrated files are swapped in.
  const pendingFlatpakMigration = runPendingFlatpakMigration({ env: process.env, home: app.getPath("home") });
  if (pendingFlatpakMigration.ran) {
    flatpakMigrationResult = pendingFlatpakMigration;
    if (pendingFlatpakMigration.status === "error") {
      console.error("Flatpak data migration failed:", pendingFlatpakMigration.error);
    }
  }
}

// Bundled helpers are executed by LINEJS's Node Worker, not by Chromium.
// When packaged, all five are unpacked next to app.asar, so we never depend
// on a previously installed /usr/bin/liney-* or a developer's build folder.
const nativeRoot = bundled && root.endsWith(".asar")
  ? root.slice(0,-5)+".asar.unpacked"
  : root;
const nativeDir = path.join(nativeRoot,"electron/native");
const helperNames = ["liney-media","liney-audio","liney-screen","liney-screen-wayland","liney-screen-x11"];
const helperVariables = {
  "liney-media":"LINEY_MEDIA_BINARY",
  "liney-audio":"LINEY_AUDIO_BINARY",
  "liney-screen":"LINEY_SCREEN_BINARY",
  "liney-screen-wayland":"LINEY_SCREEN_WAYLAND_BINARY",
  "liney-screen-x11":"LINEY_SCREEN_X11_BINARY"
};
function bundledHelperEnvironment() {
  const env={};
  for (const name of helperNames) {
    const filename=path.join(nativeDir,name);
    let details;
    try {details=statSync(filename);} catch {
      throw new Error("Required native helper missing from Liney package: "+name);
    }
    if (!details.isFile() || details.size<100000 || !(details.mode & 0o111))
      throw new Error("Native helper cannot execute: "+name);
    env[helperVariables[name]]=filename;
  }
  return env;
}
const windows = new Map();
let engine = null;
let engineStarting = null;
const pending = new Map();
let quitting = false;
let tray = null;
let closeToTray = false;
function quitApp() {
  // before-quit clears the flags as well; setting them here lets the quit
  // shortcut win even when the window-close handler would otherwise hide it.
  closeToTray = false;
  app.quit();
}
const appImagePath = process.env.APPIMAGE || process.env.LINEY_APPIMAGE;
const flatpakRuntime = existsSync("/.flatpak-info") || Boolean(process.env.FLATPAK_ID);
const installedPackageName = runtime.channel === "preview" ? "liney-preview" : "liney";
const detectedSystemPackage = flatpakRuntime
  ? ""
  : detectSystemPackage({ execFile: execFileSync, packageName: installedPackageName });
// Diagnostic override for support and headless tests; normal launches never
// need it because the package can be detected from APPIMAGE/dpkg/rpm/flatpak.
const packageKindOverride = String(process.env.LINEY_PACKAGE_KIND || "").trim();
const packageKind = ["appimage", "deb", "rpm", "flatpak", "pacman"].includes(packageKindOverride)
  ? packageKindOverride
  : flatpakRuntime
    ? "flatpak"
    : String(appImagePath || "").trim()
      ? "appimage"
      : detectedSystemPackage;
const updaterConfig = resolveUpdaterConfig({
  isPackaged: app.isPackaged,
  // Wrappers that extract the AppImage do not always export APPIMAGE; the
  // update target already accepts LINEY_APPIMAGE, so the config must too (#71).
  appImagePath,
  packageKind,
  feedUrlEnv: process.env.LINEY_UPDATE_FEED_URL,
  updateChannelEnv: process.env.LINEY_UPDATE_CHANNEL || runtime.channel,
});
const updateChannel = updaterConfig.displayChannel;
let updateState = {
  status: "idle",
  channel: updateChannel,
  version: app.getVersion(),
  packageKind: updaterConfig.packageKind ?? null,
  managed: Boolean(updaterConfig.managed),
  availableVersion: null,
  releaseNotes: "",
  percent: 0,
  error: null,
};
let updateConfigured = false;
function flatpakMigrationStatus() {
  return getFlatpakMigrationStatus({ env: process.env, home: app.getPath("home"), result: flatpakMigrationResult });
}
function publishUpdateState(patch) {
  updateState = {
    ...updateState,
    ...patch,
    channel: updateChannel,
    version: app.getVersion(),
    packageKind: updaterConfig.packageKind ?? null,
    managed: Boolean(updaterConfig.managed),
  };
  broadcast("liney:desktop:event", { name: "liney:updater:event", payload: updateState });
}
function notifiedUpdateVersion() {
  try {
    const value = JSON.parse(readFileSync(path.join(app.getPath("userData"), "update-notified.json"), "utf8"));
    return typeof value?.version === "string" ? value.version : "";
  } catch {
    return "";
  }
}

async function rememberNotifiedUpdate(version) {
  try {
    await writeFile(path.join(app.getPath("userData"), "update-notified.json"), JSON.stringify({ version }), { mode: 0o600 });
  } catch {
    // A failed marker only means the user may see the notice again.
  }
}

function configureUpdater() {
  // DEB/RPM builds use the release asset + system package manager instead of
  // electron-updater, which only knows how to replace an AppImage.
  if (updaterConfig.installer === "package") return true;
  if (!updaterConfig.configured) return false;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = updaterConfig.allowPrerelease;
  // Keep autoUpdater.channel as default (latest) so both GitHub and generic
  // feeds resolve `latest-linux.yml`. Setting it to "preview"/"stable" would
  // make electron-updater look for `preview-linux.yml` which electron-builder
  // never generates. Preview/Stable separation comes from GitHub stable vs
  // prerelease tags (allowPrerelease) or from the generic URL subfolder.
  if (updaterConfig.provider === "generic" && updaterConfig.url) {
    autoUpdater.setFeedURL({ provider: "generic", url: updaterConfig.url });
  }
  // Default GitHub provider needs no setFeedURL: electron-builder bakes
  // `app-update.yml` (owner Cytech-Team, repo Liney) into the packaged app.
  autoUpdater.on("checking-for-update", () => publishUpdateState({ status: "checking", error: null }));
  autoUpdater.on("update-available", info => {
    const releaseNotes = typeof info.releaseNotes === "string" ? info.releaseNotes : Array.isArray(info.releaseNotes) ? info.releaseNotes.map(note => note.note || "").join("\n") : "";
    publishUpdateState({ status: "available", availableVersion: info.version, releaseNotes, percent: 0 });
    // One notice per version: a dismissed update must not pop up on every
    // launch, while a newer release still gets its own notice.
    if (Notification.isSupported() && notifiedUpdateVersion() !== String(info.version)) {
      const toast = new Notification({
        title: "Liney update available",
        body: `Version ${info.version} is ready. Click to open the update panel.`,
      });
      toast.on("click", () => {
        const win = windows.get("main");
        if (win && !win.isDestroyed()) {
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
          win.webContents.send("liney:desktop:event", { name: "liney:open-updater", payload: {} });
        }
      });
      toast.show();
      void rememberNotifiedUpdate(String(info.version));
    }
  });
  autoUpdater.on("update-not-available", () => publishUpdateState({ status: "current", availableVersion: null, releaseNotes: "", percent: 0, error: null }));
  autoUpdater.on("download-progress", progress => publishUpdateState({ status: "downloading", percent: Math.max(0, Math.min(100, Math.round(progress.percent || 0))) }));
  autoUpdater.on("update-downloaded", info => publishUpdateState({ status: "downloaded", availableVersion: info.version, percent: 100, error: null }));
  autoUpdater.on("error", error => publishUpdateState({ status: "error", availableVersion: null, releaseNotes: "", error: String(error?.message || error).slice(0, 500) }));
  updateConfigured = true;
  return true;
}
async function checkForUpdates() {
  if (updaterConfig.installer === "package") return checkPackageUpdate();
  if (!updateConfigured) {
    const reason = updaterConfig.reason || "Update feed is not configured";
    publishUpdateState({ status: "unconfigured", error: reason });
    return updateState;
  }
  publishUpdateState({ status: "checking", error: null });
  await autoUpdater.checkForUpdates();
  return updateState;
}

let packageUpdate = null;

function execFileAsync(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, options, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

function commandAvailable(name) {
  try {
    execFileSync("which", [name], { stdio: "ignore", timeout: 3_000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Release the instance lock before the updated build starts. Without this the
 * relaunched AppImage sees the old process as primary and exits, which looked
 * like "the Update button closed Liney" (follow-up to #71/#72).
 */
function prepareUpdateRestart() {
  quitting = true;
  closeToTray = false;
  destroyTray();
  try {
    app.releaseSingleInstanceLock();
  } catch {
    // Not holding the lock (or already released) is fine.
  }
}

function updateHeaders() {
  return { "User-Agent": `Liney/${appVersion}`, Accept: "application/vnd.github+json" };
}

async function fetchUpdateText(url) {
  const response = await net.fetch(url, { headers: updateHeaders(), redirect: "follow" });
  if (!response.ok) throw new Error(`Update feed returned HTTP ${response.status}`);
  return response.text();
}

async function readLatestManifest(url) {
  const latest = parseLatestYml(await fetchUpdateText(url));
  if (!latest.version) throw new Error("Update manifest is invalid");
  return latest;
}

function githubRepoBase() {
  return `https://github.com/${updaterConfig.owner || "Cytech-Team"}/${updaterConfig.repo || "Liney"}`;
}

function githubAssetUrl(tag, name) {
  return `${githubRepoBase()}/releases/download/${tag}/${encodeURIComponent(name)}`;
}

async function checkPackageUpdate() {
  publishUpdateState({ status: "checking", error: null });
  try {
    let version = "";
    let releaseNotes = "";
    let manifestUrl = "";
    let assetName = "";
    let asset = null;
    let downloadUrl = "";
    let tag = "";
    if (updaterConfig.provider === "generic" && updaterConfig.url) {
      manifestUrl = `${updaterConfig.url}latest-linux.yml`;
      const latest = await readLatestManifest(manifestUrl);
      if (!semver.gt(latest.version, appVersion)) {
        packageUpdate = null;
        publishUpdateState({ status: "current", availableVersion: null, releaseNotes: "", percent: 0, error: null });
        return updateState;
      }
      version = latest.version;
      tag = `v${version}`;
      assetName = updateAssetName(updaterConfig.packageKind, version);
      asset = assetEntry(latest, assetName);
      downloadUrl = /^https?:\/\//i.test(asset?.url ?? "")
        ? asset.url
        : `${updaterConfig.url}${encodeURIComponent(assetName)}`;
    } else {
      const api = `https://api.github.com/repos/${updaterConfig.owner || "Cytech-Team"}/${updaterConfig.repo || "Liney"}/releases?per_page=40`;
      const response = await net.fetch(api, { headers: updateHeaders() });
      if (!response.ok) throw new Error(`GitHub releases returned HTTP ${response.status}`);
      const release = selectLatestRelease(await response.json(), {
        channel: updaterConfig.displayChannel,
        currentVersion: appVersion,
      });
      if (!release) {
        packageUpdate = null;
        publishUpdateState({ status: "current", availableVersion: null, releaseNotes: "", percent: 0, error: null });
        return updateState;
      }
      version = release.version;
      tag = release.tag_name || `v${version}`;
      releaseNotes = String(release.body ?? "");
      assetName = updateAssetName(updaterConfig.packageKind, version);
      manifestUrl = `${githubRepoBase()}/releases/download/${tag}/latest-linux.yml`;
      const latest = await readLatestManifest(manifestUrl);
      asset = assetEntry(latest, assetName);
      downloadUrl = githubAssetUrl(tag, assetName);
    }
    if (!asset) throw new Error(`No ${assetName || "update asset"} in the release manifest`);
    packageUpdate = { version, releaseNotes, asset, url: downloadUrl, file: null };
    publishUpdateState({
      status: "available",
      availableVersion: version,
      releaseNotes,
      percent: 0,
      error: null,
    });
    return updateState;
  } catch (error) {
    packageUpdate = null;
    publishUpdateState({ status: "error", availableVersion: null, error: String(error?.message || error).slice(0, 500) });
    return updateState;
  }
}

async function downloadVerified(url, destination, expectedSha, expectedSize, onProgress) {
  if (!expectedSha) throw new Error("Update manifest has no SHA-512 checksum");
  const response = await net.fetch(url, { headers: updateHeaders(), redirect: "follow" });
  if (!response.ok || !response.body) throw new Error(`Download failed (HTTP ${response.status})`);
  const total = Number(response.headers.get("content-length") || expectedSize || 0);
  let received = 0;
  const hash = createHash("sha512");
  const meter = new Transform({
    transform(chunk, _encoding, callback) {
      received += chunk.length;
      hash.update(chunk);
      if (total > 0) onProgress(Math.min(99, Math.round((received / total) * 100)));
      callback(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(response.body), meter, createWriteStream(destination, { mode: 0o600 }));
  } catch (error) {
    try { unlinkSync(destination); } catch { /* partial file */ }
    throw error;
  }
  const digest = hash.digest("base64");
  if (expectedSha && digest !== expectedSha) {
    try { unlinkSync(destination); } catch { /* partial file */ }
    throw new Error("Update checksum did not match the release manifest");
  }
  if (expectedSize && received !== expectedSize) {
    try { unlinkSync(destination); } catch { /* partial file */ }
    throw new Error("Update size did not match the release manifest");
  }
  return received;
}

async function downloadPackageUpdate() {
  if (!packageUpdate || updateState.status !== "available") {
    throw new Error("No verified package update is available to download");
  }
  const folder = path.join(stateDir, "updates");
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const destination = path.join(folder, path.basename(packageUpdate.asset.url));
  const temporary = destination + ".part";
  try { unlinkSync(temporary); } catch { /* absent */ }
  publishUpdateState({ status: "downloading", percent: 0, error: null });
  await downloadVerified(
    packageUpdate.url,
    temporary,
    packageUpdate.asset.sha512,
    packageUpdate.asset.size,
    (percent) => publishUpdateState({ status: "downloading", percent }),
  );
  await rename(temporary, destination);
  packageUpdate.file = destination;
  publishUpdateState({ status: "downloaded", availableVersion: packageUpdate.version, percent: 100, error: null });
  return updateState;
}

async function installPackageUpdate() {
  if (!packageUpdate?.file) throw new Error("Update has not been downloaded and verified");
  // The sandbox cannot install a bundle itself; the portal opens it in the
  // software center and the user confirms there.
  if (updaterConfig.packageKind === "flatpak") {
    const failure = await shell.openPath(packageUpdate.file);
    if (failure) {
      publishUpdateState({ status: "error", error: `Could not open the Flatpak bundle: ${failure}` });
      throw new Error(failure);
    }
    return true;
  }
  let tool = "auto";
  if (updaterConfig.packageKind === "rpm") {
    tool = commandAvailable("dnf") ? "dnf" : commandAvailable("zypper") ? "zypper" : "rpm";
  }
  const command = systemInstallCommand(updaterConfig.packageKind, packageUpdate.file, tool);
  if (!command) throw new Error("This package type cannot be installed in-app");
  try {
    await execFileAsync(command.command, command.args, { timeout: 15 * 60_000 });
  } catch (error) {
    const detail = String(error?.stderr || error?.message || error).trim().slice(0, 500);
    publishUpdateState({ status: "error", error: `Package installation failed: ${detail}` });
    throw error;
  }
  prepareUpdateRestart();
  relaunchAfterExit();
  app.quit();
  return true;
}

function broadcast(type, payload) {
  for (const win of windows.values()) {
    if (!win.isDestroyed()) win.webContents.send(type, payload);
  }
}

let unreadCount = 0;
// Held so a chat's notifications can be withdrawn once it is read; docks such
// as Ubuntu's count the ones still listed by the desktop.
const messageNotifications = new Map();

function trayImage() {
  if (!unreadCount) return icon;
  const size = 32;
  const base = nativeImage.createFromPath(icon).resize({ width: size, height: size });
  return nativeImage.createFromBitmap(drawUnreadDot(base.toBitmap(), size), { width: size, height: size });
}

function setUnreadState(count, readChatIds) {
  const next = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  for (const chatId of Array.isArray(readChatIds) ? readChatIds : []) {
    for (const toast of messageNotifications.get(String(chatId)) ?? []) toast.close();
    messageNotifications.delete(String(chatId));
  }
  const dotChanged = Boolean(next) !== Boolean(unreadCount);
  unreadCount = next;
  app.setBadgeCount(next);
  if (dotChanged && tray && !tray.isDestroyed()) tray.setImage(trayImage());
}

function destroyTray() {
  if (!tray) return;
  try { tray.destroy(); } catch (error) {
    console.warn("Unable to destroy Liney system tray:", error?.message || error);
  } finally {
    tray = null;
  }
}

function createTray() {
  if (tray && !tray.isDestroyed()) return true;
  try {
    const nextTray = new Tray(trayImage());
    // A stale close-to-tray process is otherwise invisible; the tooltip is the
    // one place a user can see which build is holding the instance lock (#71).
    nextTray.setToolTip(`Liney ${appVersion}`);
    nextTray.setContextMenu(Menu.buildFromTemplate([
      { label: "Open Liney", click: () => {
        const win = windows.get("main");
        if (win && !win.isDestroyed()) {
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
        }
      } },
      { type: "separator" },
      { label: "Quit", click: quitApp }
    ]));
    nextTray.on("click", () => {
      const win = windows.get("main");
      if (win && !win.isDestroyed()) {
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
      }
    });
    nextTray.on("double-click", () => {
      const win = windows.get("main");
      if (win && !win.isDestroyed()) {
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
      }
    });
    tray = nextTray;
    return true;
  } catch (error) {
    tray = null;
    console.error("Liney system tray is unavailable; close-to-tray has been disabled:", error?.stack || error);
    return false;
  }
}
function engineRejectAll(reason) {
  for (const entry of pending.values()) {
    clearTimeout(entry.timer);
    entry.reject(new Error(reason));
  }
  pending.clear();
}
async function ensureEngine() {
  if (engine && engine.threadId !== -1) return;
  if (engineStarting) return engineStarting;
  engineStarting = (async () => {
    await mkdir(stateDir, {recursive:true,mode:0o700});
    const location = path.join(nativeRoot, "electron/dist/engine.mjs");
    if (!existsSync(location)) throw new Error("LINEJS Engine bundle missing. Run npm run electron:engine");
    const worker = new Worker(location, {
      env: {...process.env, ...bundledHelperEnvironment(), LINEY_DATA_DIR:stateDir, LINEY_CREDENTIAL_NAMESPACE:runtime.credentialNamespace},
    });
    engine = worker;
    worker.on("message", (packet) => {
      if (packet && typeof packet.type === "string" && !packet.id) broadcast("liney:engine:event", packet);
      if (!packet || typeof packet.id !== "string") return;
      const entry = pending.get(packet.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(packet.id);
      if (packet.ok === false) {
        const error = new Error(String(packet.error?.message || "LINE engine rejected request"));
        error.code = String(packet.error?.code || "ENGINE_ERROR");
        entry.reject(error);
      } else entry.resolve(packet.result);
    });
    worker.on("error", (error) => {
      console.error("LINEJS worker startup/runtime error:", error?.stack || error);
      broadcast("liney:engine:event", {type:"engine.error",message:String(error.message)});
      engineRejectAll("LINEJS worker failed");
    });
    worker.on("exit", (code) => {
      if (engine === worker) engine = null;
      engineRejectAll("LINEJS worker exited ("+code+")");
      if (!quitting) broadcast("liney:engine:event", {type:"engine.closed",code});
    });
    await requestEngine("ping",{},12000);
  })().finally(() => {engineStarting=null;});
  return engineStarting;
}
function requestEngine(method, params={}, timeout=15000) {
  if (!engine || engine.threadId === -1) return Promise.reject(new Error("LINEJS worker unavailable"));
  if (typeof method !== "string" || method.length>100 || !/^[a-z0-9_.-]+$/i.test(method)) return Promise.reject(new Error("Invalid LINEJS method"));
  const id = randomUUID();
  return new Promise((resolve,reject) => {
    const timer = setTimeout(()=>{pending.delete(id);reject(new Error("LINEJS request timed out: "+method));}, Math.min(Math.max(timeout,1000),900000));
    pending.set(id,{resolve,reject,timer});
    try {engine.postMessage({id,version:1,method,params});}
    catch(error){clearTimeout(timer);pending.delete(id);reject(error);}
  });
}
async function stopEngine() {
  if (!engine || engine.threadId === -1) return;
  const current=engine;engine=null;
  current.postMessage({type:"liney:shutdown"});
  await Promise.race([
    new Promise(resolve=>current.once("exit",resolve)),
    new Promise(resolve=>setTimeout(resolve,1500))
  ]);
  if(current.threadId!==-1) await current.terminate();
}
function loadApp(win, pathQuery="") {
  const file = path.join(root,"dist/index.html");
  const dev = process.env.LINEY_ELECTRON_DEV_URL;
  if(dev) return win.loadURL(dev + (pathQuery || ""));
  if(!existsSync(file)) throw new Error("React production build missing; run npm run electron:web");
  return win.loadURL("lineyapp://app/index.html" + (pathQuery ? "?" + pathQuery.replace(/^\?/,"") : ""));
}
function createWindow(label="main", opts={}) {
  const win = new BrowserWindow({
    autoHideMenuBar:true,
    width:opts.width||1160,height:opts.height||760,
    minWidth:opts.minWidth||740,minHeight:opts.minHeight||520,
    title: opts.title||"Liney",icon,
    backgroundColor:"#101318",show:false,
    webPreferences:{
      preload:path.join(base,"preload.cjs"),
      contextIsolation:true,
      nodeIntegration:false,
      sandbox:true,
      webSecurity:true,
      devTools:!bundled
    }
  });
  // Keep the Edit menu available for native editing and handle keyboard chords
  // at the Electron input boundary, even though the visible menu bar is hidden.
  win.setMenuBarVisibility(false);
  // autoHideMenuBar still lets Alt reveal the default menu bar. Removing the
  // window menu means there is nothing for Alt to open.
  win.setMenu(null);
  installNativeEditShortcuts(win.webContents);
  win.webContents.on("context-menu", (_event, params) => {
    const items = contextMenuTemplate(params, win.webContents);
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
  installQuitShortcut(win.webContents, quitApp);
  if (label === "main") {
    installFindShortcut(win.webContents, () => {
      win.webContents.send("liney:desktop:event", { name: "liney:find", payload: {} });
    });
  }
  // Keep the running version visible in the title bar; the renderer owns the
  // rest of the title, so append instead of replacing it.
  win.on("page-title-updated", (event, title) => {
    event.preventDefault();
    win.setTitle(`${title} · ${appVersion}`);
  });
  windows.set(label,win);
  win.on("closed",()=>windows.delete(label));
  win.on("close",event=>{
    if(label==="main" && closeToTray && !quitting){event.preventDefault();win.hide();}
  });
  win.once("ready-to-show",()=>{win.show();win.webContents.send("liney:desktop:event",{name:"liney:window-created",payload:{label}});});
  if(label==="main" && process.env.LINEY_ELECTRON_SMOKE==="1") {
    const cspViolations=[];
    win.webContents.on("console-message",(_event,detailsOrLevel,message)=>{
      const details=typeof detailsOrLevel==="object"&&detailsOrLevel!==null?detailsOrLevel:null;
      const text=details?String(details.message??""):String(message??"");
      if(/content security policy/i.test(text)) cspViolations.push(text.slice(0,300));
    });
    win.webContents.once("did-finish-load",()=>{
      setTimeout(async()=>{
        try{
          const checks=await win.webContents.executeJavaScript(`({
            authDialog: Boolean(document.querySelector(".auth-modal")),
            logoLoaded: Boolean(document.querySelector(".auth-brand img")?.naturalWidth),
            bridge: Boolean(window.lineyDesktop),
          })`);
          const skipShortcutInput = process.env.LINEY_ELECTRON_SMOKE_SKIP_SHORTCUT_INPUT === "1";
          const nativeEditShortcuts = skipShortcutInput ? null : await verifyNativeEditShortcuts(win);
          await ensureEngine();
          const pong=await requestEngine("ping");
          const helpers=bundledHelperEnvironment();
          const appMenu=Menu.getApplicationMenu();
          const editMenu=appMenu?.items?.find(item=>item.label==="Edit");
          const editItems=(editMenu?.submenu?.items ?? []).map(item=>({label:item.label,role:item.role,accelerator:item.accelerator,registerAccelerator:item.registerAccelerator}));
          const outcome={...checks,nativeHelpers:Object.keys(helpers).length,menuHidden:!win.isMenuBarVisible(),nativeEditMenu:hasNativeEditShortcuts(appMenu),editItems,nativeEditShortcuts,shortcutInputSkipped:skipShortcutInput,cspViolations:cspViolations.length,enginePong:Boolean(pong),renderer:"React original",system:"Electron"};
          console.log("LINEY_ELECTRON_SMOKE_RESULT="+JSON.stringify(outcome));
          const shortcutsPassed=skipShortcutInput || Object.values(nativeEditShortcuts).every(Boolean);
          app.exit(checks.authDialog && checks.logoLoaded && checks.bridge && outcome.nativeHelpers===5 && outcome.menuHidden && outcome.nativeEditMenu && shortcutsPassed && cspViolations.length===0 && Boolean(pong) ? 0 : 3);
        }catch(e){console.error("LINEY_ELECTRON_SMOKE_ERROR="+(e?.stack || String(e)));app.exit(4);}
      },1000);
    });
  }
  win.webContents.setWindowOpenHandler(({url})=>{
    if(/^https?:\/\//.test(url)) void shell.openExternal(url);
    return {action:"deny"};
  });
  win.webContents.on("will-navigate",(event,url)=>{
    if(!isPermittedNavigation(url, process.env.LINEY_ELECTRON_DEV_URL)) event.preventDefault();
  });
  loadApp(win,opts.query||"").catch(error=>{console.error("React UI load failed:",error.message);});
  return win;
}
const avatarFolder = path.join(stateDir,"notification-avatars");
const avatarPath = key => path.join(avatarFolder,key+".png");
function isTrustedSender(event) {
  const frameUrl = event?.senderFrame?.url || "";
  return isPermittedNavigation(frameUrl, process.env.LINEY_ELECTRON_DEV_URL);
}

/**
 * Every renderer IPC entry point is restricted to the app frame. Without this
 * a navigated or embedded frame would inherit the full engine/desktop bridge.
 */
function handleIpc(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrustedSender(event)) throw new Error("Untrusted renderer sender");
    return handler(event, ...args);
  });
}

async function runDesktopCommand(command,args={},owner=null) {
  switch(command) {
    case "save_file": {
      const suggested = sanitizeSuggestedName(args?.suggestedName || `liney-${Date.now()}.png`);
      const folder = resolveDownloadFolder({
        downloadsPath: app.getPath("downloads"),
        homePath: app.getPath("home"),
      });
      const cached = args?.path ? cachedFilePath(args.path, stateDir) : null;
      const options = {
        title: "Save file",
        defaultPath: uniqueDownloadPath(folder, suggested),
        properties: ["createDirectory", "showOverwriteConfirmation"],
      };
      const result = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options);
      if (result.canceled || !result.filePath) return { saved: false, canceled: true };
      if (cached) {
        await copyFile(cached, result.filePath);
        return { saved: true, path: result.filePath };
      }
      const bytes = assertSaveSize(await savePayloadBytes(args, (url) => session.defaultSession.fetch(url)));
      await writeFile(result.filePath, bytes, { mode: 0o600 });
      return { saved: true, path: result.filePath };
    }
    case "updater_state":
      return updateState;
    case "flatpak_migration_status":
      return flatpakMigrationStatus();
    case "migrate_flatpak_data": {
      const status = flatpakMigrationStatus();
      if (!status.available) return status;
      scheduleFlatpakMigration({ env: process.env, home: app.getPath("home") });
      setTimeout(async () => {
        try {
          await stopEngine();
        } catch {
          // The app is about to quit; the worker exits with this process.
        }
        // The pending migration runs before the window is created on the next
        // start, so Chromium and the engine never have files open while data
        // is being replaced.
        app.quit();
      }, 200);
      return { ...status, scheduled: true };
    }
    case "check_for_updates":
      return checkForUpdates();
    case "download_update":
      if (updaterConfig.installer === "package") return downloadPackageUpdate();
      if (!updateConfigured || updateState.status !== "available") throw new Error("No verified update is available to download");
      publishUpdateState({ status: "downloading", percent: 0, error: null });
      await autoUpdater.downloadUpdate();
      return updateState;
    case "install_update":
      if (updaterConfig.installer === "package") return installPackageUpdate();
      if (!updateConfigured || updateState.status !== "downloaded") throw new Error("Update has not been downloaded and verified");
      prepareUpdateRestart();
      autoUpdater.quitAndInstall(false, true);
      return true;
    case "open_path": {
      // Only files Liney downloaded into its own cache can be opened from the
      // renderer; never hand shell.openPath an arbitrary path.
      const target = cachedFilePath(args.path, stateDir);
      const failure = await shell.openPath(target);
      if (failure) throw new Error(failure);
      return true;
    }
    case "set_close_to_tray": {      if (args.enabled) {
        // Never hide the only window unless Electron successfully created a
        // native tray icon. Electron selects the host integration for the
        // current OS/desktop; LINEY does not depend on a KDE-specific API.
        closeToTray = createTray();
      } else {
        closeToTray = false;
        destroyTray();
      }
      return { enabled: closeToTray };
    }
    case "set_autostart": {
      const enabled = Boolean(args.enabled);
      const autostartDir = path.join(app.getPath("home"), ".config", "autostart");
      const autostartFile = path.join(autostartDir, "dev.cytechteam.liney.desktop");
      if (!enabled) {
        try { unlinkSync(autostartFile); } catch { /* already absent */ }
        return { enabled: false };
      }
      const target = String(process.env.APPIMAGE || process.env.LINEY_APPIMAGE || process.execPath || "").trim();
      if (!target || !existsSync(target)) throw new Error("Liney executable path is unavailable for autostart");
      await mkdir(autostartDir, { recursive: true, mode: 0o700 });
      await writeFile(autostartFile, autostartEntry(target), { mode: 0o600 });
      return { enabled: true };
    }
    case "notify_message":
    case "notify_call": {
      // Clicking the toast focuses the main window
      // and delivers the chat/call target to the renderer. Dropping chatId /
      // messageId here used to make notification clicks a no-op on Electron.
      const isCall = command === "notify_call";
      const target = isCall
        ? { peer: String(args.peer || ""), callId: String(args.callId || "") }
        : { chatId: String(args.chatId || ""), messageId: String(args.messageId || "") };
      const hasTarget = Object.values(target).every((value) => value.length > 0 && value.length <= 256);
      const eventName = isCall ? "liney://call-notification-open" : "liney://notification-open";
      if (Notification.isSupported()) {
        const options = { title: String(args.title || "Liney").slice(0, 150), body: String(args.body || "").slice(0, 1000) };
        if (typeof args.sound === "boolean") options.silent = !args.sound;
        const avatarKey = String(args.avatarKey || "");
        if (!isCall && /^[a-f0-9]{64}$/.test(avatarKey)) {
          const cached = avatarPath(avatarKey);
          try {
            if (existsSync(cached)) options.icon = cached;
          } catch { /* fall back to the default app icon */ }
        }
        const toast = new Notification(options);
        toast.on("click", () => {
          const win = windows.get("main");
          if (!win || win.isDestroyed()) return;
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
          if (hasTarget) win.webContents.send("liney:desktop:event", { name: eventName, payload: target });
        });
        if (!isCall && hasTarget) {
          const shown = messageNotifications.get(target.chatId) ?? [];
          messageNotifications.set(target.chatId, [...shown, toast].slice(-20));
        }
        toast.show();
      }
      return null;
    }
    case "set_unread_state": {
      setUnreadState(Number(args.count), args.readChatIds);
      return null;
    }
    case "open_external_url": {
      const href=normalizeExternalUrl(args.url);
      await shell.openExternal(href);return null;
    }
    case "read_clipboard_image": {
      const im=clipboard.readImage();
      if (im.isEmpty()) return {base64:"",mime:"image/png",filename:"clipboard.png"};
      return {base64:im.toPNG().toString("base64"),mime:"image/png",filename:"clipboard.png"};
    }
    case "notification_avatar_cached": {
      const key=String(args.key||"");
      if(!/^[a-f0-9]{64}$/.test(key)) return false;
      try{await stat(avatarPath(key));return true;}catch{return false;}
    }
    case "store_notification_avatar": {
      const key=String(args.key||"");const data=String(args.dataUrl||"");
      if(!/^[a-f0-9]{64}$/.test(key)||!/^data:image\/(?:png|jpeg|webp);base64,/.test(data)||data.length>4200000) throw new Error("Invalid avatar");
      const bytes=Buffer.from(data.slice(data.indexOf(",")+1),"base64");
      if(bytes.length>3100000) throw new Error("Avatar too large");
      await mkdir(avatarFolder,{recursive:true,mode:0o700});
      await writeFile(avatarPath(key),bytes,{mode:0o600});return null;
    }
    case "start_call_tone":
    case "stop_call_tone":
      // TODO: port original native tone player. Never play fake call audio.
      return null;
    default:throw new Error("Unsupported desktop command: "+command);
  }
}
async function verifyNativeEditShortcuts(win) {
  let stage = "show-window";
  win.show();
  win.focus();
  stage = "snapshot-clipboard";
  const previousClipboard = await clipboard.read();
  const restorableClipboardItems = await Promise.all(previousClipboard
    .filter((item) => item.types.length > 0)
    .map(async (item) => {
      const entries = await Promise.all(item.types.map(async (type) => [type, await item.getType(type)]));
      return new ClipboardItem(Object.fromEntries(entries));
    }));
  resetEditActionCalls();
  const fieldId = "liney-native-edit-shortcut-smoke";
  stage = "find-electron-x11-window";
  const windowIds = execFileSync("xdotool", ["search", "--onlyvisible", "--pid", String(process.pid)], {
    encoding: "utf8",
    timeout: 3000,
  }).trim().split(/\s+/).filter(Boolean);
  if (windowIds.length === 0) throw new Error(`No visible X11 window found for Electron PID ${process.pid}`);
  const x11WindowId = windowIds[windowIds.length - 1];
  const x11WindowNames = windowIds.map((id) => ({
    id,
    name: execFileSync("xdotool", ["getwindowname", id], { encoding: "utf8", timeout: 3000 }).trim(),
  }));
  execFileSync("xdotool", ["windowraise", x11WindowId], { stdio: "ignore", timeout: 3000 });
  execFileSync("xdotool", ["windowfocus", "--sync", x11WindowId], { stdio: "ignore", timeout: 3000 });
  const focusedX11Window = execFileSync("xdotool", ["getwindowfocus"], { encoding: "utf8", timeout: 3000 }).trim();
  const beforeInputEvents = [];
  const beforeInputListener = (_event, input) => {
    if (input.type === "keyDown") beforeInputEvents.push({ key: input.key, code: input.code, control: input.control, meta: input.meta, shift: input.shift });
  };
  win.webContents.on("before-input-event", beforeInputListener);
  const sendChord = (key) => {
    // Send through X11 to the focused Electron window, like a physical keyboard.
    execFileSync("xdotool", ["key", "--clearmodifiers", `ctrl+${key.toLowerCase()}`], {
      stdio: "ignore",
      timeout: 3000,
    });
  };
  const fieldSelector = "document.getElementById(" + JSON.stringify(fieldId) + ")";
  const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const waitFor = async (read, predicate, attempts = 40) => {
    let latest;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      latest = await read();
      if (predicate(latest)) return latest;
      await delay(25);
    }
    return latest;
  };
  try {
    stage = "create-test-textarea";
    const createFieldScript = [
      "(() => {",
      "  const field = document.createElement('textarea');",
      "  field.id = " + JSON.stringify(fieldId) + ";",
      "  field.value = 'liney-native-edit-test';",
      "  field.setAttribute('aria-hidden', 'true');",
      "  field.style.cssText = 'position:fixed;left:0;top:0;width:160px;height:40px;opacity:0.01;z-index:2147483647';",
      "  document.body.appendChild(field);",
      "  field.focus();",
      "  return { activeElementId: document.activeElement?.id, hasFocus: document.hasFocus() };",
      "})()",
    ].join("\n");
    await win.webContents.executeJavaScript(createFieldScript);

    stage = "focus-test-textarea";
    await win.webContents.executeJavaScript(fieldSelector + ".focus()");
    stage = "send-ctrl-a";
    sendChord("A");
    stage = "verify-ctrl-a";
    const selectionScript = "(() => { const field = " + fieldSelector + "; return field.selectionStart === 0 && field.selectionEnd === field.value.length; })()";
    const allSelected = await waitFor(
      () => win.webContents.executeJavaScript(selectionScript),
      Boolean,
    );

    stage = "send-ctrl-c";
    sendChord("C");
    stage = "wait-for-copy";
    const copiedText = await waitFor(() => clipboard.readText(), (value) => value === "liney-native-edit-test");
    const copied = copiedText === "liney-native-edit-test";
    const selectionAfterCopy = await win.webContents.executeJavaScript(
      "(() => { const field = " + fieldSelector + "; return { start: field.selectionStart, end: field.selectionEnd, value: field.value }; })()",
    );

    stage = "send-ctrl-x";
    sendChord("X");
    stage = "verify-ctrl-x";
    const cut = await waitFor(
      () => win.webContents.executeJavaScript(fieldSelector + ".value === ''"),
      Boolean,
    );

    stage = "write-paste-clipboard";
    await clipboard.writeText("liney-native-paste-test");
    stage = "send-ctrl-v";
    sendChord("V");
    stage = "verify-ctrl-v";
    const pasted = await waitFor(
      () => win.webContents.executeJavaScript(fieldSelector + ".value === 'liney-native-paste-test'"),
      Boolean,
    );

    const menuActionCalls = getEditActionCalls();
    const focusState = await win.webContents.executeJavaScript(
      "({ activeElementId: document.activeElement?.id, hasFocus: document.hasFocus() })",
    );
    return {
      selectAll: allSelected,
      copy: copied,
      copiedText: String(copiedText ?? ""),
      selectionAfterCopy,
      copyMenuAction: menuActionCalls.includes("copy"),
      cut,
      paste: pasted,
      menuActionCalls,
      x11WindowIds: windowIds,
      x11WindowNames,
      x11WindowId,
      focusedX11Window,
      beforeInputEvents,
      focusState,
    };
  } catch (error) {
    throw new Error("Native edit shortcut smoke failed at " + stage + ": " + (error?.stack || error));
  } finally {
    win.webContents.removeListener("before-input-event", beforeInputListener);
    try {
      await win.webContents.executeJavaScript(fieldSelector + "?.remove()");
    } finally {
      await clipboard.clear();
      if (restorableClipboardItems.length > 0) await clipboard.write(restorableClipboardItems);
    }
  }
}

app.whenReady().then(async()=>{
  if (!primaryInstance) return;
  // Keep standard Edit roles for native text controls; the menu bar remains hidden per window.
  installNativeEditMenu(Menu, { onQuit: quitApp });
  // Screen share in a call. On Wayland the system shows its own picker and returns the choice.
  // shortcut: on X11 this shares the first screen; offer a picker when someone needs another one.
  session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
    // An empty answer refuses the request, and Electron may throw while doing so.
    const answer = (streams) => { try { callback(streams); } catch { /* refused */ } };
    desktopCapturer.getSources({ types: ["screen", "window"] })
      .then(([source]) => answer(source ? { video: source } : {}))
      .catch(() => answer({}));
  });
  // Without a will-download handler Electron cancels renderer downloads, so
  // "Save image" from the viewer and editor silently did nothing. Write them
  // to the user's Downloads folder with a non-clobbering name.
  session.defaultSession.on("will-download", (_event, item) => {
    const suggested = String(item.getFilename() || `liney-${Date.now()}`);
    // Downloads and Save As must agree on the folder, and the confirmation
    // must name the path that was actually written (#73).
    const folder = resolveDownloadFolder({
      downloadsPath: app.getPath("downloads"),
      homePath: app.getPath("home"),
    });
    const target = uniqueDownloadPath(folder, suggested);
    item.setSavePath(target);
    item.once("done", (_doneEvent, state) => {
      broadcast("liney:desktop:event", { name: "liney:download:done", payload: { state, path: target } });
    });
  });
  protocol.handle("lineyapp",async request=>{
    const url=new URL(request.url);
    if(url.hostname!=="app")return new Response("Unknown app host",{status:403});
    let urlPath;
    try {urlPath=decodeURIComponent(url.pathname);}catch{return new Response("Invalid path",{status:400});}
    const filename=path.resolve(root,"dist","."+urlPath);
    const folder=path.resolve(root,"dist")+path.sep;
    if(filename!==path.resolve(root,"dist/index.html") && !filename.startsWith(folder))
      return new Response("Forbidden",{status:403});
    const response=await net.fetch(new URL("file://"+filename).toString());
    const headers=new Headers(response.headers);
    headers.set("X-Content-Type-Options","nosniff");
    headers.set("Referrer-Policy","no-referrer");
    // The document owns the renderer tree; subresources inherit the policy.
    if(filename===path.resolve(root,"dist/index.html"))
      headers.set("Content-Security-Policy",CONTENT_SECURITY_POLICY);
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  });
  // Locally cached chat videos. The engine writes <stateDir>/video-cache and
  // hands the renderer only an opaque token, never a filesystem path.
  protocol.handle("liney-media",(request)=>handleLineyMediaRequest({
    request,
    folder:path.join(stateDir,"video-cache"),
  }));
  handleIpc("liney:engine:start",async()=>{await ensureEngine();return true;});
  handleIpc("liney:engine:request",async(_event,method,params,timeout)=>{
    await ensureEngine();
    return requestEngine(method,params,timeout);
  });
  handleIpc("liney:engine:stop",()=>stopEngine());
  handleIpc("liney:desktop:command",(event,command,args)=>runDesktopCommand(command,args,BrowserWindow.fromWebContents(event.sender)));
  handleIpc("liney:desktop:dialog",async(event,options={})=>{
    const owner=BrowserWindow.fromWebContents(event.sender);
    const opts={properties:options.multiple?["openFile","multiSelections"]:["openFile"]};
    if(options.directory) opts.properties=["openDirectory"];
    const result=await dialog.showOpenDialog(owner,opts);
    if(result.canceled)return null;
    return options.multiple?result.filePaths:result.filePaths[0]||null;
  });
  handleIpc("liney:desktop:window",async(_event,cmd,label,options)=>{
    if(cmd==="exists"){const existing=windows.get(label);return Boolean(existing&&!existing.isDestroyed());}
    if(cmd==="create"){if(windows.has(label))return true;createWindow(label,options);return true;}
    const win=windows.get(label);
    if(!win)return false;
    if(cmd==="show"){win.show();return true;}
    if(cmd==="focus"){win.focus();return true;}
    if(cmd==="close"){win.close();return true;}
    return false;
  });
  handleIpc("liney:desktop:emit",(_event,label,name,payload)=>{
    const win=windows.get(label);
    if(win&&!win.isDestroyed())win.webContents.send("liney:desktop:event",{name,payload});
    return Boolean(win);
  });
  if (process.env.LINEY_ELECTRON_TEST_NOENGINE !== "1") {
    // Don't start LINEJS without user action; the React UI starts it when ready.
  }
  configureUpdater();
  createWindow();
  if (updateConfigured || updaterConfig.installer === "package") {
    setTimeout(() => { void checkForUpdates().catch(() => {}); }, 30000);
  }
});
app.on("second-instance",(_event,_argv,_workingDirectory,additionalData)=>{
  if (!primaryInstance) return;
  const win = windows.get("main");
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  } else if (app.isReady()) {
    createWindow();
  }
  const incomingVersion = String(additionalData?.version ?? "").trim();
  if (incomingVersion && incomingVersion !== appVersion) {
    const details = {
      type: "info",
      buttons: ["OK"],
      defaultId: 0,
      message: `Liney ${appVersion} is already running`,
      detail: `This launch is Liney ${incomingVersion}. Quit the running app (Ctrl+Q or the tray menu) before starting the new build.`,
    };
    const owner = win && !win.isDestroyed() ? win : undefined;
    const shown = owner ? dialog.showMessageBox(owner, details) : dialog.showMessageBox(details);
    void shown.catch(() => {});
  }
});
app.on("window-all-closed",()=>{if(!closeToTray)app.quit();});
app.on("before-quit",()=>{quitting=true;closeToTray=false;destroyTray();});
app.on("will-quit",()=>{if(engine)void stopEngine();});
