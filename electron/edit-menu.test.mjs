import { describe, expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import { contextMenuTemplate, EDIT_MENU_TEMPLATE, getEditActionCalls, hasNativeEditShortcuts, installFindShortcut, installNativeEditMenu, installNativeEditShortcuts, installQuitShortcut, resetEditActionCalls } from "./edit-menu.mjs";

describe("Electron native Edit menu", () => {
  test("registers explicit Control/Command accelerators for all four edit actions", () => {
    const items = EDIT_MENU_TEMPLATE[0].submenu;
    const expected = [
      ["Cut", "CommandOrControl+X"],
      ["Copy", "CommandOrControl+C"],
      ["Paste", "CommandOrControl+V"],
      ["Select All", "CommandOrControl+A"],
    ];
    for (const [label, accelerator] of expected) {
      const item = items.find((entry) => entry.label === label);
      expect(item?.accelerator).toBe(accelerator);
      expect(item?.registerAccelerator).toBe(true);
      expect(typeof item?.click).toBe("function");
    }
  });

  test("routes each accelerator to the focused webContents edit method", () => {
    resetEditActionCalls();
    const calls = [];
    const focusedWindow = {
      webContents: {
        isDestroyed: () => false,
        cut: () => calls.push("cut"),
        copy: () => calls.push("copy"),
        paste: () => calls.push("paste"),
        selectAll: () => calls.push("selectAll"),
      },
    };
    const items = EDIT_MENU_TEMPLATE[0].submenu;
    for (const label of ["Cut", "Copy", "Paste", "Select All"]) {
      items.find((item) => item.label === label).click({}, focusedWindow);
    }
    expect(calls).toEqual(["cut", "copy", "paste", "selectAll"]);
    expect(getEditActionCalls()).toEqual(["cut", "copy", "paste", "selectAll"]);
  });


  test("dispatches Ctrl/Meta+A/C/X/V before layout-dependent character handling", () => {
    resetEditActionCalls();
    const webContents = new EventEmitter();
    const calls = [];
    webContents.isDestroyed = () => false;
    webContents.cut = () => calls.push("cut");
    webContents.copy = () => calls.push("copy");
    webContents.paste = () => calls.push("paste");
    webContents.selectAll = () => calls.push("selectAll");
    webContents.undo = () => calls.push("undo");
    webContents.redo = () => calls.push("redo");
    const uninstall = installNativeEditShortcuts(webContents);
    const send = (input) => {
      let prevented = false;
      webContents.emit("before-input-event", { preventDefault: () => { prevented = true; } }, input);
      return prevented;
    };

    for (const code of ["KeyA", "KeyC", "KeyX", "KeyV", "KeyZ"]) {
      expect(send({ type: "keyDown", code, key: "ค", control: true })).toBe(true);
    }
    // Ctrl+Shift+Z and Ctrl+Y are redo; other shifted chords stay native.
    expect(send({ type: "keyDown", code: "KeyZ", key: "z", control: true, shift: true })).toBe(true);
    expect(send({ type: "keyDown", code: "KeyY", key: "y", control: true })).toBe(true);
    expect(calls).toEqual(["selectAll", "copy", "cut", "paste", "undo", "redo", "redo"]);
    expect(getEditActionCalls()).toEqual(["selectAll", "copy", "cut", "paste", "undo", "redo", "redo"]);
    expect(send({ type: "keyDown", code: "KeyA", key: "a", control: false, meta: false })).toBe(false);
    expect(send({ type: "keyDown", code: "KeyA", key: "a", control: true, shift: true })).toBe(false);
    expect(send({ type: "keyDown", code: "KeyC", key: "c", control: true, shift: true })).toBe(false);
    expect(send({ type: "keyDown", code: "Unidentified", key: "Process", control: true })).toBe(false);
    expect(send({ type: "keyUp", code: "KeyA", key: "a", control: true })).toBe(false);
    expect(calls).toHaveLength(7);

    uninstall();
    expect(webContents.listenerCount("before-input-event")).toBe(0);
  });

  test("installs File → Quit and keeps the Edit menu valid", () => {
    let installed;
    let quitCalls = 0;
    const fakeElectronMenu = {
      buildFromTemplate(template) {
        return { items: template.map((item) => ({ ...item, submenu: { items: item.submenu } })) };
      },
      setApplicationMenu(menu) {
        installed = menu;
      },
    };

    expect(installNativeEditMenu(fakeElectronMenu, { onQuit: () => { quitCalls += 1; } })).toBe(installed);
    const fileMenu = installed.items.find((item) => item.label === "File");
    const quit = fileMenu.submenu.items.find((item) => item.label === "Quit");
    expect(quit.accelerator).toBe("CommandOrControl+Q");
    expect(quit.registerAccelerator).toBe(true);
    quit.click();
    expect(quitCalls).toBe(1);
    expect(hasNativeEditShortcuts(installed)).toBe(true);
  });

  test("forwards Ctrl/Cmd+F to the find handler", () => {
    const webContents = new EventEmitter();
    let finds = 0;
    const uninstall = installFindShortcut(webContents, () => { finds += 1; });
    const send = (input) => {
      let prevented = false;
      webContents.emit("before-input-event", { preventDefault: () => { prevented = true; } }, input);
      return prevented;
    };
    expect(send({ type: "keyDown", code: "KeyF", key: "f", control: true })).toBe(true);
    expect(send({ type: "keyDown", code: "KeyF", key: "f", meta: true })).toBe(true);
    expect(send({ type: "keyDown", code: "KeyF", key: "f", control: true, shift: true })).toBe(false);
    expect(send({ type: "keyDown", code: "KeyG", key: "g", control: true })).toBe(false);
    expect(send({ type: "keyUp", code: "KeyF", key: "f", control: true })).toBe(false);
    expect(finds).toBe(2);
    uninstall();
    expect(webContents.listenerCount("before-input-event")).toBe(0);
  });

  test("routes Ctrl/Cmd+Q to quit and leaves other chords untouched", () => {
    const webContents = new EventEmitter();
    let quits = 0;
    const uninstall = installQuitShortcut(webContents, () => { quits += 1; });
    const send = (input) => {
      let prevented = false;
      webContents.emit("before-input-event", { preventDefault: () => { prevented = true; } }, input);
      return prevented;
    };
    expect(send({ type: "keyDown", code: "KeyQ", key: "q", control: true })).toBe(true);
    expect(send({ type: "keyDown", code: "KeyQ", key: "q", meta: true })).toBe(true);
    expect(send({ type: "keyDown", code: "KeyQ", key: "q", control: true, shift: true })).toBe(false);
    expect(send({ type: "keyDown", code: "KeyA", key: "a", control: true })).toBe(false);
    expect(send({ type: "keyUp", code: "KeyQ", key: "q", control: true })).toBe(false);
    expect(quits).toBe(2);
    uninstall();
    expect(webContents.listenerCount("before-input-event")).toBe(0);
  });

  test("fails closed when any accelerator is absent or unregistered", () => {
    expect(EDIT_MENU_TEMPLATE[0].submenu.find((item) => item.label === "Copy").click({}, {})).toBeUndefined();
    const incompleteMenu = {
      items: [{ label: "Edit", submenu: { items: [
        { label: "Copy", accelerator: "CommandOrControl+C", registerAccelerator: false, click() {} },
        { label: "Paste", accelerator: "CommandOrControl+V", registerAccelerator: true, click() {} },
      ] } }],
    };

    expect(hasNativeEditShortcuts(incompleteMenu)).toBe(false);
    expect(hasNativeEditShortcuts(null)).toBe(false);
  });
});

describe("context menu", () => {
  test("offers editing actions in fields, Copy for selections, nothing otherwise", () => {
    const labels = (params) => contextMenuTemplate(params).map((item) => item.label).filter(Boolean);
    expect(labels({ isEditable: true })).toEqual(["Cut", "Copy", "Paste", "Select All"]);
    expect(labels({ selectionText: "hello" })).toEqual(["Copy"]);
    expect(labels({ selectionText: "  " })).toEqual([]);
  });
});
