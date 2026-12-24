import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const flatpakDir = join(root, "packaging/flatpak");
const APP_ID = "dev.cytechteam.Liney";
const OLD_APP_ID = "com.cyoriasmp.liney";

const channels = [
  {
    manifest: "dev.cytechteam.Liney.yml",
    desktop: "dev.cytechteam.Liney.desktop",
    metainfo: "dev.cytechteam.Liney.metainfo.xml",
    wmClass: "dev.cytechteam.liney.electron-preview",
    command: "liney-electron-preview",
  },
  {
    manifest: "dev.cytechteam.Liney.stable.yml",
    desktop: "dev.cytechteam.Liney.stable.desktop",
    metainfo: "dev.cytechteam.Liney.stable.metainfo.xml",
    wmClass: "dev.cytechteam.liney",
    command: "liney-electron",
  },
];

function read(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

describe("Flatpak packaging", () => {
  for (const channel of channels) {
    test(`${channel.manifest} uses ${APP_ID} and installs matching metadata`, () => {
      const manifestPath = join(flatpakDir, channel.manifest);
      expect(existsSync(manifestPath)).toBe(true);
      const manifest = readFileSync(manifestPath, "utf8");

      expect(manifest).toContain(`app-id: ${APP_ID}`);
      expect(manifest).toContain(`command: ${channel.command}`);
      expect(manifest).toContain(`/app/share/applications/${APP_ID}.desktop`);
      expect(manifest).toContain(`/app/share/icons/hicolor/512x512/apps/${APP_ID}.png`);
      expect(manifest).toContain(`/app/share/metainfo/${APP_ID}.metainfo.xml`);
      expect(manifest).toContain(`path: ${channel.desktop}`);
      expect(manifest).toContain(`path: ${channel.metainfo}`);
      expect(manifest).toContain(`--filesystem=~/.var/app/${OLD_APP_ID}`);
      expect(manifest.replace(`--filesystem=~/.var/app/${OLD_APP_ID}`, "")).not.toContain(OLD_APP_ID);

      const desktop = readFileSync(join(flatpakDir, channel.desktop), "utf8");
      expect(desktop).toContain(`Icon=${APP_ID}`);
      expect(desktop).toContain(`StartupWMClass=${channel.wmClass}`);
      expect(desktop).toContain(`Exec=${channel.command} %U`);

      const metainfo = readFileSync(join(flatpakDir, channel.metainfo), "utf8");
      expect(metainfo).toContain(`<id>${APP_ID}</id>`);
      expect(metainfo).toContain(`<launchable type="desktop-id">${APP_ID}.desktop</launchable>`);
    });
  }

  test("build script selects the new manifests and bundles the new app ID", () => {
    const script = read("./scripts/build-flatpak.sh");

    expect(script).toContain("dev.cytechteam.Liney.stable.yml");
    expect(script).toContain("dev.cytechteam.Liney.yml");
    expect(script).toContain(`flatpak build-bundle "$REPO" "$OUTPUT" ${APP_ID} "$BRANCH"`);
    expect(script).not.toContain(OLD_APP_ID);
  });

  test("release workflow verifies and runs the new app ID", () => {
    const workflow = read("./.github/workflows/release.yml");

    expect(workflow).toContain(`flatpak info --show-ref ${APP_ID}`);
    expect(workflow).toContain(`flatpak info --show-metadata ${APP_ID}`);
    expect(workflow).toContain(`grep -Fx 'name=${APP_ID}'`);
    expect(workflow).toContain(`${APP_ID} >"$LOG" 2>&1`);
    expect(workflow).toContain(`flatpak uninstall --user --noninteractive --assumeyes ${APP_ID}`);
    expect(workflow).not.toContain(OLD_APP_ID);
  });

  test("documentation and website commands use the new app ID", () => {
    for (const path of ["packaging/README.md", "website/release.js"]) {
      const content = read(path);
      expect(content).toContain(`flatpak run ${APP_ID}`);
      expect(content).not.toContain(`flatpak run ${OLD_APP_ID}`);
    }
  });

  test("the Flathub draft is aligned with the new app ID", () => {
    const draft = read("./packaging/flatpak/flathub/dev.cytechteam.Liney.yml");

    expect(draft).toContain(`app-id: ${APP_ID}`);
    expect(draft).toContain(`install -Dm644 liney-src/packaging/flatpak/${APP_ID}.stable.desktop /app/share/applications/${APP_ID}.desktop`);
    expect(draft).toContain(`install -Dm644 liney-src/packaging/flatpak/${APP_ID}.stable.metainfo.xml /app/share/metainfo/${APP_ID}.metainfo.xml`);
    expect(draft).toContain(`--filesystem=~/.var/app/${OLD_APP_ID}`);
    expect(draft.replace(`--filesystem=~/.var/app/${OLD_APP_ID}`, "")).not.toContain(OLD_APP_ID);
  });

  test("metainfo declares the TLL-1.1 license and current release history", () => {
    const version = JSON.parse(read("package.json")).version;
    for (const channel of channels) {
      const metainfo = read(`packaging/flatpak/${channel.metainfo}`);
      expect(metainfo).toContain("<project_license>LicenseRef-TLL-1.1=https://github.com/Cytech-Team/Liney/blob/master/LICENSE</project_license>");
      expect(metainfo).toContain(`<release version="${version}"`);
      expect(metainfo).not.toContain("LicenseRef-proprietary");
      expect(metainfo).not.toContain('version="0.1.5"');
    }
  });

  test("native helpers have complete source-build prerequisites for a Flathub build", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["electron:helpers:source"]).toBe("sh scripts/build-native-helpers.sh");
    for (const crate of ["liney-helpers", "liney-screen-wayland", "liney-screen-x11"]) {
      expect(existsSync(join(root, "native", crate, "Cargo.toml"))).toBe(true);
    }
    const script = read("scripts/build-native-helpers.sh");
    for (const binary of ["liney-media", "liney-audio", "liney-screen", "liney-screen-wayland", "liney-screen-x11"]) {
      expect(script).toContain(binary);
    }
    expect(read("native/liney-helpers/Cargo.toml")).toContain('license = "MIT"');
    expect(read("native/liney-helpers/LICENSE")).toContain("MIT License");
  });

  test("Flathub draft tells maintainers it cannot be submitted as-is", () => {
    const readme = read("packaging/flatpak/flathub/README.md");
    expect(readme).toContain("Do not submit");
    expect(readme).toContain("AI-generated");
    expect(readme).toContain("built entirely from source");
  });

  test("no old Flatpak app identity remains in CI, build script, website or package metadata", () => {
    const files = [
      ".github/workflows/release.yml",
      "scripts/build-flatpak.sh",
      "website/release.js",
      ...channels.flatMap((channel) => [
        `packaging/flatpak/${channel.desktop}`,
        `packaging/flatpak/${channel.metainfo}`,
      ]),
    ];

    for (const file of files) {
      expect(read(file), file).not.toContain(OLD_APP_ID);
    }
  });
});
