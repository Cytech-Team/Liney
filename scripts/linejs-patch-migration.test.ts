import { describe, expect, test } from "bun:test";
import { bunReportedPatchNoLongerApplies, migrateLinejsPatchEntry } from "./linejs-patch-migration";

const patched = {
  "lucide-react@1.41.0": "patches/lucide-react@1.41.0.patch",
  "@jsr/evex__linejs@3.6.15": "patches/@jsr%2Fevex__linejs@3.6.15.patch",
};

describe("LINEJS local patch migration", () => {
  test("re-keys and renames the LINEJS patch for the candidate version", () => {
    expect(migrateLinejsPatchEntry(patched, "3.6.15", "3.6.16")).toEqual({
      patchedDependencies: {
        "lucide-react@1.41.0": "patches/lucide-react@1.41.0.patch",
        "@jsr/evex__linejs@3.6.16": "patches/@jsr%2Fevex__linejs@3.6.16.patch",
      },
      previousPath: "patches/@jsr%2Fevex__linejs@3.6.15.patch",
      nextPath: "patches/@jsr%2Fevex__linejs@3.6.16.patch",
    });
  });

  test("returns null when Liney carries no local LINEJS patch", () => {
    expect(migrateLinejsPatchEntry(undefined, "3.6.15", "3.6.16")).toBeNull();
    expect(migrateLinejsPatchEntry({ "lucide-react@1.41.0": "patches/lucide-react@1.41.0.patch" }, "3.6.15", "3.6.16")).toBeNull();
  });

  test("rejects an unexpected patch filename or an existing target entry", () => {
    expect(() => migrateLinejsPatchEntry(
      { "@jsr/evex__linejs@3.6.15": "patches/linejs.patch" },
      "3.6.15",
      "3.6.16",
    )).toThrow("Unexpected LINEJS patch path");
    expect(() => migrateLinejsPatchEntry(
      {
        "@jsr/evex__linejs@3.6.15": "patches/@jsr%2Fevex__linejs@3.6.15.patch",
        "@jsr/evex__linejs@3.6.16": "patches/other.patch",
      },
      "3.6.15",
      "3.6.16",
    )).toThrow("already registered");
  });

  test("detects bun's patch no longer applies warning", () => {
    expect(bunReportedPatchNoLongerApplies(
      "warn: patches/@jsr%2Fevex__linejs@3.6.16.patch no longer applies (@jsr/evex__linejs is now 3.6.16)",
      "patches/@jsr%2Fevex__linejs@3.6.16.patch",
    )).toBe(true);
    expect(bunReportedPatchNoLongerApplies("427 packages installed", "patches/@jsr%2Fevex__linejs@3.6.16.patch")).toBe(false);
  });
});
