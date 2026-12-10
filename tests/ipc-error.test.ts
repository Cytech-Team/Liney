import { expect, test } from "bun:test";
import { ipcErrorMessage } from "../src/lib/ipc-error";

test("strips the Electron IPC wrapper from engine errors", () => {
  expect(ipcErrorMessage(new Error("Error invoking remote method 'liney:engine:request': Error: ABUSE_BLOCK")))
    .toBe("ABUSE_BLOCK");
  expect(ipcErrorMessage("plain")).toBe("plain");
});
