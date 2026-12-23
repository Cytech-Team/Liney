#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"
VERSION=$(node -p 'require("./package.json").version')
CHANNEL="${1:-${LINEY_RELEASE_CHANNEL:-preview}}"
FLATPAK_DIR="packaging/flatpak"
REPO="release-electron/flatpak-repo"
BUILD_DIR=".flatpak-builder"

case "$CHANNEL" in
  stable)
    DEB="release-electron/Liney-${VERSION}-amd64.deb"
    MANIFEST="$FLATPAK_DIR/dev.cytechteam.liney.stable.yml"
    BRANCH="stable"
    SOURCE_NAME="Liney.deb"
    OUTPUT="release-electron/Liney-${VERSION}-x86_64.flatpak"
    ;;
  preview)
    DEB="release-electron/Liney-Electron-Preview-${VERSION}-amd64.deb"
    MANIFEST="$FLATPAK_DIR/dev.cytechteam.liney.yml"
    BRANCH="preview"
    SOURCE_NAME="Liney-Electron-Preview.deb"
    OUTPUT="release-electron/Liney-Electron-Preview-${VERSION}-x86_64.flatpak"
    ;;
  *)
    echo "Unknown channel: $CHANNEL (expected stable or preview)" >&2
    exit 1
    ;;
esac

SOURCE="$FLATPAK_DIR/$SOURCE_NAME"
if [ ! -s "$DEB" ]; then
  echo "Missing Electron DEB: $DEB" >&2
  echo "Run node scripts/electron-build.mjs $CHANNEL first." >&2
  exit 1
fi
for tool in flatpak flatpak-builder; do
  command -v "$tool" >/dev/null 2>&1 || { echo "Missing required tool: $tool" >&2; exit 1; }
done
cleanup() { rm -f "$SOURCE"; }
trap cleanup EXIT HUP INT TERM
rm -rf "$BUILD_DIR"
cp "$DEB" "$SOURCE"
flatpak-builder --verbose --disable-rofiles-fuse --default-branch="$BRANCH" --force-clean --repo="$REPO" "$BUILD_DIR" "$MANIFEST"
flatpak build-bundle "$REPO" "$OUTPUT" dev.cytechteam.liney "$BRANCH"
echo "Built $OUTPUT"
