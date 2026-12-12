import { describe, expect, test } from "bun:test";
import { chooseCallInput } from "../src/lib/call-output";

const device = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id, name, kind: "input" as const, ...extra,
});

describe("chooseCallInput", () => {
  test("keeps a saved microphone while it is present", () => {
    const devices = [device("usb", "USB Headset"), device("builtin", "Built-in Microphone")];
    expect(chooseCallInput(devices, "builtin")).toBe("builtin");
  });

  test("falls back to a headset when there is no saved choice", () => {
    const devices = [
      device("default", "default", { isDefault: true }),
      device("usb", "USB Headset Microphone"),
      device("hdmi", "HDMI Audio"),
    ];
    expect(chooseCallInput(devices)).toBe("usb");
  });

  test("uses the system default when no named input exists", () => {
    expect(chooseCallInput([device("default", "default", { isDefault: true })])).toBe("default");
    expect(chooseCallInput([], undefined)).toBe("");
    expect(chooseCallInput([device("mic", "Mic")], "")).toBe("");
  });
});
