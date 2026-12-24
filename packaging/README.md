# Linux Packaging

Liney is packaged with Electron Builder. The desktop shell is Electron; no separate Rust desktop-shell build is involved.

## Build packages

```sh
npm ci
npm run electron:build:appimage
# AppImage, DEB and RPM
npm run electron:build
```

Artifacts are written to `release-electron/`. Native helpers are staged and SHA-256 verified by `scripts/electron-stage-helpers.mjs`.

## Flatpak

Flatpak is built from the Electron DEB; it does not use the retired Tauri bundle.

```sh
npm run electron:build:appimage # or build:deb to create the required DEB
npm run build:flatpak
```

Install the resulting `release-electron/Liney-Electron-Preview-<version>-x86_64.flatpak` with:

```sh
flatpak install --user ./release-electron/Liney-Electron-Preview-<version>-x86_64.flatpak
flatpak run dev.cytechteam.Liney
```

The build requires `flatpak`, `flatpak-builder`, and the Flathub GNOME 50 runtime/SDK. The Flatpak application ID is `dev.cytechteam.Liney`; preview and stable bundles use the `preview` and `stable` branches. The manifest grants network, desktop/audio, Secret Service, StatusNotifier, and PipeWire portal access; it does not grant unrestricted host filesystem access.

The Flatpak app ID is a new application identity. When `~/.var/app/com.cyoriasmp.liney` exists, Liney detects it in Settings → General and offers a button to replace the current app data with the old data and remove the old folder. The manifest grants `--filesystem=~/.var/app/com.cyoriasmp.liney` for that one-time migration.

Normal release builds stage the pinned prebuilt helper archive with `npm run electron:helpers`. For a from-source build (preparing the Flathub manifest), `npm run electron:helpers:source` compiles all five helpers from `native/` with Cargo; the liney-helpers crate is the MIT-licensed source restored from tag `v0.1.3` and ships its own `native/liney-helpers/LICENSE`.
