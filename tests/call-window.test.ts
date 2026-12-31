import { expect, test } from "bun:test";
import { isCallWindow } from "../electron/call-window.mjs";

test("only the empty call window may be opened", () => {
  expect(isCallWindow({ url: "about:blank", frameName: "liney-call-1" })).toBe(true);
  expect(isCallWindow({ url: "about:blank", frameName: "other" })).toBe(false);
  expect(isCallWindow({ url: "https://example.com/", frameName: "liney-call-1" })).toBe(false);
});
