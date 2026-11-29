import { describe, expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import { EDIT_MENU_TEMPLATE, getEditActionCalls, hasNativeEditShortcuts, installNativeEditMenu, installNativeEditShortcuts, resetEditActionCalls } from "./edit-menu.mjs";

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

    for (const [code, action] of [["KeyA", "selectAll"], ["KeyC", "copy"], ["KeyX", "cut"], ["KeyV", "paste"], ["KeyZ", "undo"]]) {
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

  test("installs and validates the application Edit menu", () => {
    let installed;
    const fakeMenu = { items: [{ label: "Edit", submenu: { items: EDIT_MENU_TEMPLATE[0].submenu } }] };
    const fakeElectronMenu = {
      buildFromTemplate(template) {
        expect(template).toBe(EDIT_MENU_TEMPLATE);
        return fakeMenu;
      },
      setApplicationMenu(menu) {
        installed = menu;
      },
    };

    expect(installNativeEditMenu(fakeElectronMenu)).toBe(fakeMenu);
    expect(installed).toBe(fakeMenu);
    expect(hasNativeEditShortcuts(installed)).toBe(true);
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
