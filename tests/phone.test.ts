import { describe, expect, test } from "bun:test";
import { normalizePhoneE164 } from "../src/lib/phone";

describe("normalizePhoneE164", () => {
  test("local and international forms agree", () => {
    expect(normalizePhoneE164("0812345678", "66")).toBe("+66812345678");
    expect(normalizePhoneE164("+66 81-234-5678", "66")).toBe("+66812345678");
    expect(normalizePhoneE164("0066812345678")).toBe("+66812345678");
    expect(normalizePhoneE164("66812345678", "66")).toBe("+66812345678");
  });
  test("rejects ambiguous or invalid numbers", () => {
    expect(normalizePhoneE164("0812345678")).toBeNull();
    expect(normalizePhoneE164("abc", "66")).toBeNull();
    expect(normalizePhoneE164("+0123", "66")).toBeNull();
    expect(normalizePhoneE164("", "66")).toBeNull();
  });
});
