import { expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import afterPack from "../scripts/electron-after-pack.mjs";
import pkg from "../package.json";

test("packaged files lose group/world write bits", async () => {
  const root = await mkdtemp(join(tmpdir(), "liney-pack-"));
  try {
    await mkdir(join(root, "locales"));
    const files = [["liney", 0o777], ["locales/th.pak", 0o666], ["keep", 0o755]] as const;
    for (const [name, mode] of files) {
      await writeFile(join(root, name), "x");
      await chmod(join(root, name), mode);
    }
    await chmod(join(root, "locales"), 0o777);
    await symlink("liney", join(root, "link"));

    await afterPack({ appOutDir: root });

    const mode = async (name: string) => (await stat(join(root, name))).mode & 0o777;
    expect(await mode("liney")).toBe(0o755);
    expect(await mode("locales/th.pak")).toBe(0o644);
    expect(await mode("locales")).toBe(0o755);
    expect(await mode("keep")).toBe(0o755);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("electron-builder runs the hook", () => {
  expect(pkg.build.afterPack).toBe("./scripts/electron-after-pack.mjs");
});
