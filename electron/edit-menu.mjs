/**
 * Keep Chromium's native text-edit actions registered even though Liney hides
 * the menu bar. Explicit accelerators avoid Electron's platform-specific
 * default registration behavior for the built-in cut/copy/paste roles.
 */
export const EDIT_MENU_TEMPLATE = [
  {
    label: "Edit",
    submenu: [
      { role: "undo" },
      { role: "redo" },
      { type: "separator" },
      {
        label: "Cut",
        accelerator: "CommandOrControl+X",
        registerAccelerator: true,
        click: (_item, focusedWindow) => runEditAction("cut", focusedWindow?.webContents),
      },
      {
        label: "Copy",
        accelerator: "CommandOrControl+C",
        registerAccelerator: true,
        click: (_item, focusedWindow) => runEditAction("copy", focusedWindow?.webContents),
      },
      {
        label: "Paste",
        accelerator: "CommandOrControl+V",
        registerAccelerator: true,
        click: (_item, focusedWindow) => runEditAction("paste", focusedWindow?.webContents),
      },
      { role: "delete" },
      { type: "separator" },
      {
        label: "Select All",
        accelerator: "CommandOrControl+A",
        registerAccelerator: true,
        click: (_item, focusedWindow) => runEditAction("selectAll", focusedWindow?.webContents),
      },
    ],
  },
];

const REQUIRED_EDIT_ACCELERATORS = [
  ["Cut", "CommandOrControl+X"],
  ["Copy", "CommandOrControl+C"],
  ["Paste", "CommandOrControl+V"],
  ["Select All", "CommandOrControl+A"],
];

const editActionCalls = [];

function runEditAction(action, webContents) {
  editActionCalls.push(action);
  if (!webContents || (typeof webContents.isDestroyed === "function" && webContents.isDestroyed())) return;
  switch (action) {
    case "cut": webContents.cut(); break;
    case "copy": webContents.copy(); break;
    case "paste": webContents.paste(); break;
    case "selectAll": webContents.selectAll(); break;
    case "undo": webContents.undo(); break;
    case "redo": webContents.redo(); break;
  }
}

const EDIT_KEY_ACTIONS = new Map([
  ["KeyA", "selectAll"],
  ["KeyC", "copy"],
  ["KeyX", "cut"],
  ["KeyV", "paste"],
  ["KeyZ", "undo"],
  ["KeyY", "redo"],
]);

/**
 * Handle the four standard editing chords at Electron's per-window input
 * boundary. Using KeyboardEvent.code keeps the shortcuts independent of the
 * active keyboard layout or IME-produced character while leaving composition
 * and ordinary text input untouched.
 */
export function installNativeEditShortcuts(webContents) {
  const onBeforeInput = (event, input) => {
    if (input.type !== "keyDown" || input.alt || (!input.control && !input.meta)) return;
    const action = input.code === "KeyZ" && input.shift
      ? "redo"
      : EDIT_KEY_ACTIONS.get(input.code);
    // Shift is only meaningful for redo; every other shifted chord stays native.
    if (input.shift && input.code !== "KeyZ") return;
    if (!action) return;
    event.preventDefault();
    runEditAction(action, webContents);
  };
  webContents.on("before-input-event", onBeforeInput);
  return () => webContents.removeListener("before-input-event", onBeforeInput);
}

export function resetEditActionCalls() {
  editActionCalls.length = 0;
}

export function getEditActionCalls() {
  return [...editActionCalls];
}

/**
 * The application menu is hidden, but it still carries the accelerators.
 * A File → Quit item gives users a discoverable exit when the tray is hidden
 * or the window is closed to tray.
 */
export function applicationMenuTemplate({ onQuit } = {}) {
  const template = [];
  if (typeof onQuit === "function") {
    template.push({
      label: "File",
      submenu: [
        {
          label: "Quit",
          accelerator: "CommandOrControl+Q",
          registerAccelerator: true,
          click: () => onQuit(),
        },
      ],
    });
  }
  template.push(...EDIT_MENU_TEMPLATE);
  return template;
}

export function installNativeEditMenu(Menu, options = {}) {
  const menu = Menu.buildFromTemplate(applicationMenuTemplate(options));
  Menu.setApplicationMenu(menu);
  return menu;
}

/**
 * Right-click items for Chromium's "context-menu" event. Returns an empty list
 * where there is nothing to act on, so no menu is shown.
 */
export function contextMenuTemplate(params, webContents) {
  const flags = params?.editFlags ?? {};
  const item = (label, action, enabled) => ({ label, enabled: enabled !== false, click: () => runEditAction(action, webContents) });
  if (params?.isEditable) {
    return [
      item("Cut", "cut", flags.canCut),
      item("Copy", "copy", flags.canCopy),
      item("Paste", "paste", flags.canPaste),
      { type: "separator" },
      item("Select All", "selectAll", flags.canSelectAll),
    ];
  }
  return params?.selectionText?.trim() ? [item("Copy", "copy", flags.canCopy)] : [];
}

/**
 * Ctrl/Cmd+F at the per-window input boundary. Chromium can consume the
 * find-in-page chord before the renderer sees a keydown, so the main process
 * forwards it explicitly instead of relying on the DOM.
 */
export function installFindShortcut(webContents, onFind) {
  const onBeforeInput = (event, input) => {
    if (input.type !== "keyDown" || input.alt || input.shift) return;
    if (!input.control && !input.meta) return;
    if (input.code !== "KeyF") return;
    event.preventDefault();
    onFind();
  };
  webContents.on("before-input-event", onBeforeInput);
  return () => webContents.removeListener("before-input-event", onBeforeInput);
}

/**
 * Ctrl/Cmd+Q at the per-window input boundary. The window menu is removed
 * (win.setMenu(null)), so menu accelerators are not enough on every host.
 */
export function installQuitShortcut(webContents, onQuit) {
  const onBeforeInput = (event, input) => {
    if (input.type !== "keyDown" || input.alt || input.shift) return;
    if (!input.control && !input.meta) return;
    if (input.code !== "KeyQ") return;
    event.preventDefault();
    onQuit();
  };
  webContents.on("before-input-event", onBeforeInput);
  return () => webContents.removeListener("before-input-event", onBeforeInput);
}

export function hasNativeEditShortcuts(menu) {
  const editMenu = menu?.items?.find((item) => item.label === "Edit");
  const items = editMenu?.submenu?.items ?? [];
  return REQUIRED_EDIT_ACCELERATORS.every(([label, accelerator]) => (
    items.some((item) => (
      item.label === label
      && item.accelerator === accelerator
      && item.registerAccelerator === true
      && typeof item.click === "function"
    ))
  ));
}
