// The one window the renderer may open: an empty page it draws the call into.
export function isCallWindow({ url, frameName }) {
  return url === "about:blank" && /^liney-call-\d+$/.test(frameName);
}

export function allowCallWindow(win, openExternal, windowOptions) {
  win.webContents.setWindowOpenHandler((details) => {
    if (isCallWindow(details)) {
      return { action: "allow", overrideBrowserWindowOptions: { width: 420, height: 680, minWidth: 340, minHeight: 560, autoHideMenuBar: true, backgroundColor: "#121a26", ...windowOptions } };
    }
    if (/^https?:\/\//.test(details.url)) void openExternal(details.url);
    return { action: "deny" };
  });
  win.webContents.on("did-create-window", (child) => {
    child.setMenu(null);
    child.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    child.webContents.on("will-navigate", (event) => event.preventDefault());
    const closeWithParent = () => { if (!child.isDestroyed()) child.destroy(); };
    win.once("closed", closeWithParent);
    child.once("closed", () => win.removeListener("closed", closeWithParent));
  });
}
