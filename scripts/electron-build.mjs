import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * electron-builder reads `${version}` and `${arch}` from the argument array.
 * They must never pass through a shell, which would expand them to empty.
 */
export function buildArgs(channel) {
  const args = ["--linux", "AppImage", "deb", "rpm", "pacman", "--publish", "never"];
  if (channel === "stable") {
    args.push(
      "--config.appId=dev.cytechteam.liney",
      "--config.extraMetadata.lineyChannel=stable",
      "--config.extraMetadata.desktopName=dev.cytechteam.liney",
      "--config.appImage.artifactName=Liney-${version}-${arch}.AppImage",
      "--config.deb.artifactName=Liney-${version}-${arch}.deb",
      "--config.rpm.artifactName=Liney-${version}-${arch}.rpm",
      "--config.linux.desktop.entry.StartupWMClass=dev.cytechteam.liney",
      // Same name as the AUR package, so `pacman -U` upgrades it in place.
      "--config.pacman.packageName=liney-bin",
      "--config.pacman.artifactName=Liney-${version}-x86_64.pacman",
    );
  } else {
    args.push(
      // Preview is a separate operating-system application so it can be
      // installed next to stable without replacing /opt/Liney.
      "--config.productName=LineyPreview",
      "--config.extraMetadata.name=liney-preview",
      "--config.extraMetadata.lineyChannel=preview",
      "--config.extraMetadata.desktopName=dev.cytechteam.liney.electron-preview",
      "--config.linux.executableName=liney-preview",
      "--config.deb.packageName=liney-preview",
      "--config.rpm.packageName=liney-preview",
      "--config.pacman.packageName=liney-preview",
      "--config.pacman.artifactName=Liney-Electron-Preview-${version}-x86_64.pacman",
    );
  }
  return args;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function main() {
  const channel = process.argv[2] === "stable" ? "stable" : "preview";
  console.log(`Building Liney ${channel} packages`);
  run("npm", ["run", "electron:engine"]);
  run("npm", ["run", "electron:web"]);
  run("npm", ["run", "electron:helpers"]);
  run(join(root, "node_modules", ".bin", "electron-builder"), buildArgs(channel));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
