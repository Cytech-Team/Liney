import { describe, expect, test } from "bun:test";
import { isSendShortcut, type SendKey } from "../src/lib/send-key";

const press = (mods: Partial<Record<"shiftKey" | "ctrlKey" | "metaKey" | "altKey", boolean>> = {}, key = "Enter") =>
  ({ key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...mods });

describe("send shortcut", () => {
  test("Enter mode sends on Enter", () => {
    expect(isSendShortcut("enter", press())).toBe(true);
    expect(isSendShortcut("enter", press({ ctrlKey: true }))).toBe(true);
    expect(isSendShortcut("enter", press({}, "a"))).toBe(false);
  });

  test("Ctrl+Enter and Alt+Enter leave plain Enter as a new line", () => {
    expect(isSendShortcut("ctrl-enter", press())).toBe(false);
    expect(isSendShortcut("ctrl-enter", press({ ctrlKey: true }))).toBe(true);
    expect(isSendShortcut("alt-enter", press())).toBe(false);
    expect(isSendShortcut("alt-enter", press({ altKey: true }))).toBe(true);
    expect(isSendShortcut("alt-enter", press({ ctrlKey: true }))).toBe(false);
  });

  test("Shift+Enter never sends", () => {
    for (const mode of ["enter", "ctrl-enter", "alt-enter"] satisfies SendKey[]) {
      expect(isSendShortcut(mode, press({ shiftKey: true, ctrlKey: true, altKey: true }))).toBe(false);
    }
  });
});
