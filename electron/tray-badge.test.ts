import { expect, test } from "bun:test";
import { drawUnreadDot } from "./tray-badge.mjs";

test("draws the dot in the top-right corner without touching the source", () => {
  const source = Buffer.alloc(32 * 32 * 4);
  const out = drawUnreadDot(source, 32);
  const alpha = (buffer: Buffer, x: number, y: number) => buffer[(y * 32 + x) * 4 + 3];
  expect(alpha(out, 25, 6)).toBe(255);
  expect(alpha(out, 2, 29)).toBe(0);
  expect(alpha(source, 25, 6)).toBe(0);
});
