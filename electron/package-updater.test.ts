import { describe, expect, test } from "bun:test";
import {
  assetEntry, detectSystemPackage, normalizeVersion, parseLatestYml, selectLatestRelease,
  systemInstallCommand, updateAssetName,
} from "./package-updater.mjs";

const latest = `version: 1.3.25
files:
  - url: Liney-1.3.25-x86_64.AppImage
    sha512: appimage-sha
    size: 100
  - url: Liney-1.3.25-amd64.deb
    sha512: deb-sha
    size: 200
  - url: Liney-1.3.25-x86_64.rpm
    sha512: rpm-sha
    size: 300
path: Liney-1.3.25-x86_64.AppImage
sha512: appimage-sha`;

describe("package updater helpers", () => {
  test("names the asset that matches the installed package kind", () => {
    expect(updateAssetName("deb", "1.3.25")).toBe("Liney-1.3.25-amd64.deb");
    expect(updateAssetName("rpm", "v1.3.25")).toBe("Liney-1.3.25-x86_64.rpm");
    expect(updateAssetName("appimage", "1.3.25")).toBe("Liney-1.3.25-x86_64.AppImage");
    expect(updateAssetName("snap", "1.3.25")).toBe("");
    expect(updateAssetName("deb", "not-a-version")).toBe("");
    expect(normalizeVersion("v1.3.25")).toBe("1.3.25");
  });

  test("selects the newest allowed release above the running version", () => {
    const releases = [
      { tag_name: "v1.3.24", draft: false, prerelease: false },
      { tag_name: "v1.3.25", draft: false, prerelease: false },
      { tag_name: "v1.4.0-beta.1", draft: false, prerelease: true },
      { tag_name: "v9.9.9", draft: true, prerelease: false },
    ];
    expect(selectLatestRelease(releases, { channel: "stable", currentVersion: "1.3.24" })?.version).toBe("1.3.25");
    expect(selectLatestRelease(releases, { channel: "preview", currentVersion: "1.3.25" })?.version).toBe("1.4.0-beta.1");
    expect(selectLatestRelease(releases, { channel: "stable", currentVersion: "1.3.25" })).toBeNull();
    expect(selectLatestRelease(releases, { channel: "stable", currentVersion: "1.3.25" })?.prerelease ?? false).toBe(false);
  });

  test("parses the electron-builder update manifest", () => {
    const parsed = parseLatestYml(latest);
    expect(parsed.version).toBe("1.3.25");
    expect(assetEntry(parsed, "Liney-1.3.25-amd64.deb")).toEqual({ url: "Liney-1.3.25-amd64.deb", sha512: "deb-sha", size: 200 });
    expect(assetEntry(parsed, "Liney-1.3.25-x86_64.rpm")?.sha512).toBe("rpm-sha");
    expect(assetEntry(parsed, "missing")).toBeNull();
    expect(parseLatestYml("not: [valid").files).toEqual([]);
  });

  test("builds privileged install commands for deb and rpm", () => {
    expect(systemInstallCommand("deb", "/tmp/liney.deb")).toEqual({
      command: "pkexec", args: ["apt-get", "install", "-y", "/tmp/liney.deb"],
    });
    expect(systemInstallCommand("rpm", "/tmp/liney.rpm")).toEqual({
      command: "pkexec", args: ["dnf", "install", "-y", "/tmp/liney.rpm"],
    });
    expect(systemInstallCommand("rpm", "/tmp/liney.rpm", "zypper")).toEqual({
      command: "pkexec", args: ["zypper", "--non-interactive", "install", "/tmp/liney.rpm"],
    });
    expect(systemInstallCommand("rpm", "/tmp/liney.rpm", "rpm")).toEqual({
      command: "pkexec", args: ["rpm", "-Uvh", "/tmp/liney.rpm"],
    });
    expect(systemInstallCommand("appimage", "/tmp/liney.AppImage")).toBeNull();
  });

  test("detects an installed deb or rpm package", () => {
    const query = (succeeds) => (_command, args, _opts) => {
      if (succeeds(args)) return;
      throw new Error("not installed");
    };
    expect(detectSystemPackage({ execFile: query((args) => args.includes("liney")) })).toBe("deb");
    expect(detectSystemPackage({
      execFile: () => { throw new Error("not installed"); },
    })).toBe("");
    expect(detectSystemPackage({
      execFile: (command, args) => {
        if (command === "pacman" && args.includes("liney-bin")) return;
        throw new Error("missing");
      },
    })).toBe("pacman");
    expect(detectSystemPackage({
      execFile: (command, args) => {
        if (command === "rpm" && args.includes("liney")) return;
        throw new Error("missing");
      },
    })).toBe("rpm");
    expect(detectSystemPackage({})).toBe("");
  });

  test("names and installs pacman and Flatpak updates", () => {
    expect(updateAssetName("pacman", "1.3.31")).toBe("Liney-1.3.31-x86_64.pacman");
    expect(updateAssetName("flatpak", "1.3.31")).toBe("Liney-1.3.31-x86_64.flatpak");
    expect(systemInstallCommand("pacman", "/tmp/liney.pacman")).toEqual({
      command: "pkexec", args: ["pacman", "-U", "--noconfirm", "/tmp/liney.pacman"],
    });
    expect(systemInstallCommand("flatpak", "/tmp/liney.flatpak")).toBeNull();
  });
});
