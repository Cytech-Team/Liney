import { describe, expect, test } from "bun:test";
import { AUTH_RESTORE_RETRY_DELAYS_MS, authRestoreRetryDelay } from "./auth-recovery";

describe("auth restore retry schedule", () => {
  test("starts quickly and grows with each attempt", () => {
    expect(authRestoreRetryDelay(1)).toBe(2_000);
    expect(authRestoreRetryDelay(2)).toBe(5_000);
    expect(authRestoreRetryDelay(3)).toBe(10_000);
    expect(authRestoreRetryDelay(4)).toBe(20_000);
    expect(authRestoreRetryDelay(5)).toBe(30_000);
    expect(authRestoreRetryDelay(6)).toBe(60_000);
  });

  test("caps at one minute instead of backing off forever", () => {
    expect(authRestoreRetryDelay(7)).toBe(60_000);
    expect(authRestoreRetryDelay(500)).toBe(AUTH_RESTORE_RETRY_DELAYS_MS.at(-1));
  });

  test("treats zero or negative attempt numbers as the first attempt", () => {
    expect(authRestoreRetryDelay(0)).toBe(2_000);
    expect(authRestoreRetryDelay(-4)).toBe(2_000);
  });
});
