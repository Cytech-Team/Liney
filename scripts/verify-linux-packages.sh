#!/usr/bin/env bash
set -euo pipefail

OUTPUT_DIR="$(realpath "${1:-release-electron}")"
VERSION="$(node -p 'require("./package.json").version')"
CHANNEL="${LINEY_RELEASE_CHANNEL:-preview}"
if [[ "$CHANNEL" == "stable" ]]; then
  ARTIFACT_PREFIX="Liney"
  DESKTOP_ID="dev.cytechteam.liney"
  PACKAGE_NAME="liney"
  INSTALL_DIR="Liney"
  EXECUTABLE="liney"
else
  ARTIFACT_PREFIX="Liney-Electron-Preview"
  DESKTOP_ID="dev.cytechteam.liney.electron-preview"
  PACKAGE_NAME="liney-preview"
  INSTALL_DIR="LineyPreview"
  EXECUTABLE="liney-preview"
fi
APP_ROOT="/opt/${INSTALL_DIR}"
DESKTOP_EXEC="Exec=${APP_ROOT}/${EXECUTABLE} %U"
APPIMAGE="$OUTPUT_DIR/${ARTIFACT_PREFIX}-${VERSION}-x86_64.AppImage"
DEB="$OUTPUT_DIR/${ARTIFACT_PREFIX}-${VERSION}-amd64.deb"
RPM="$OUTPUT_DIR/${ARTIFACT_PREFIX}-${VERSION}-x86_64.rpm"

for tool in file dpkg-deb rpm rpm2cpio cpio xvfb-run xdotool timeout ldd; do
  command -v "$tool" >/dev/null || {
    echo "Missing required package verification tool: $tool" >&2
    exit 1
  }
done

PACMAN="$OUTPUT_DIR/${ARTIFACT_PREFIX}-${VERSION}-x86_64.pacman"

for artifact in "$APPIMAGE" "$DEB" "$RPM" "$PACMAN"; do
  test -s "$artifact"
  file "$artifact"
done

PACKAGE_ROOT="$(mktemp -d)"
trap 'rm -rf "$PACKAGE_ROOT"' EXIT

# Update feed metadata for AppImage auto-update (GitHub Releases).
# electron-builder writes latest-linux.yml alongside the AppImage when
# build.publish points at Cytech-Team/Liney. The updater verifies SHA-512
# and signature from this file before downloading.
YML="$OUTPUT_DIR/latest-linux.yml"
test -s "$YML"
grep -Fq "version: $VERSION" "$YML"
grep -Fq "sha512" "$YML"
grep -Fq "$(basename "$PACMAN")" "$YML"
[[ "$CHANNEL" == "stable" ]] && PACMAN_NAME="liney-bin" || PACMAN_NAME="liney-preview"
bsdtar -xOf "$PACMAN" .PKGINFO | grep -Fqx "pkgname = ${PACMAN_NAME}"

# Validate package metadata without relying on a host RPM database.
[[ "$(dpkg-deb --field "$DEB" Package)" == "$PACKAGE_NAME" ]]
[[ "$(dpkg-deb --field "$DEB" Version)" == "$VERSION" ]]
[[ "$(dpkg-deb --field "$DEB" Architecture)" == "amd64" ]]
mkdir -p "$PACKAGE_ROOT/rpmdb"
rpm --dbpath "$PACKAGE_ROOT/rpmdb" --initdb
RPM_ID="$(rpm --dbpath "$PACKAGE_ROOT/rpmdb" -qp --queryformat '%{VERSION} %{ARCH}' "$RPM")"
[[ "$RPM_ID" == "${VERSION} x86_64" ]]
rpm --dbpath "$PACKAGE_ROOT/rpmdb" -qpl "$RPM" > "$PACKAGE_ROOT/rpm-files.txt"
grep -Fqx "${APP_ROOT}/${EXECUTABLE}" "$PACKAGE_ROOT/rpm-files.txt"
dpkg-deb --extract "$DEB" "$PACKAGE_ROOT/deb"
DEB_APP="$PACKAGE_ROOT/deb${APP_ROOT}/${EXECUTABLE}"
test -x "$DEB_APP"
test -s "$PACKAGE_ROOT/deb${APP_ROOT}/resources/app.asar"
test -x "$PACKAGE_ROOT/deb${APP_ROOT}/resources/app.asar.unpacked/electron/native/liney-media"
DESKTOP_FILE="$PACKAGE_ROOT/deb/usr/share/applications/${DESKTOP_ID}.desktop"
grep -Fqx "$DESKTOP_EXEC" "$DESKTOP_FILE" \
  || grep -Fqx "Exec=\"${APP_ROOT}/${EXECUTABLE}\" %U" "$DESKTOP_FILE"

mkdir -p "$PACKAGE_ROOT/rpm"
rpm2cpio "$RPM" | (cd "$PACKAGE_ROOT/rpm" && cpio -idm --quiet)
RPM_APP="$PACKAGE_ROOT/rpm${APP_ROOT}/${EXECUTABLE}"
test -x "$RPM_APP"
test -s "$PACKAGE_ROOT/rpm${APP_ROOT}/resources/app.asar"

for payload in deb rpm; do
  NATIVE="$PACKAGE_ROOT/$payload${APP_ROOT}/resources/app.asar.unpacked/electron/native"
  for helper in liney-media liney-audio liney-screen liney-screen-wayland liney-screen-x11; do
    test -x "$NATIVE/$helper"
    ldd "$NATIVE/$helper" > "$PACKAGE_ROOT/${payload}-${helper}.ldd" 2>&1
    ! grep -q 'not found' "$PACKAGE_ROOT/${payload}-${helper}.ldd"
  done
  "$NATIVE/liney-media" --liney-keyring-probe > "$PACKAGE_ROOT/${payload}-keyring.json"
  grep -q '"available":' "$PACKAGE_ROOT/${payload}-keyring.json"
done

# Nothing shipped may be group/world-writable: these files are root-owned under /opt.
assert_not_shared_writable() {
  local writable
  writable="$(find "$1" -perm /022 ! -type l -print)"
  if [[ -n "$writable" ]]; then
    echo "$2 payload has group/world-writable entries:" >&2
    head -n 20 <<<"$writable" >&2
    exit 1
  fi
}
mkdir -p "$PACKAGE_ROOT/pacman"
bsdtar -xpf "$PACMAN" -C "$PACKAGE_ROOT/pacman"
assert_not_shared_writable "$PACKAGE_ROOT/pacman/opt" pacman
assert_not_shared_writable "$PACKAGE_ROOT/deb/opt" deb
assert_not_shared_writable "$PACKAGE_ROOT/rpm/opt" rpm

run_smoke() {
  local label="$1"
  local logfile="$PACKAGE_ROOT/${label}.log"
  shift
  local data_dir="$PACKAGE_ROOT/data-${label}"
  mkdir -m 700 "$data_dir"

  echo "=== Smoke test: ${label} ==="
  set +e
  LINEY_DATA_DIR="$data_dir" \
    LINEY_DISABLE_AUTO_RESTORE=1 \
    LINEY_ELECTRON_SMOKE=1 \
    timeout -k 2s 60s xvfb-run -a --server-args='-screen 0 1280x800x24' \
      env -u WAYLAND_DISPLAY -u WAYLAND_SOCKET "$@" --no-sandbox --ozone-platform=x11 >"$logfile" 2>&1
  local status=$?
  set -e
  cat "$logfile"
  if [[ "$status" -ne 0 ]]; then
    echo "${label} smoke test exited with status ${status}" >&2
    return "$status"
  fi

  for marker in \
    '"authDialog":true' \
    '"logoLoaded":true' \
    '"menuHidden":true' \
    '"nativeEditMenu":true' \
    '"selectAll":true' \
    '"copy":true' \
    '"cut":true' \
    '"paste":true' \
    '"nativeHelpers":5' \
    '"cspViolations":0' \
    '"enginePong":true'; do
    grep -Fq "$marker" "$logfile" || {
      echo "${label} smoke test did not report ${marker}" >&2
      return 1
    }
  done
}

# Extract the AppImage without requiring FUSE, then smoke-test its real binary.
mkdir -p "$PACKAGE_ROOT/appimage"
(
  cd "$PACKAGE_ROOT/appimage"
  "$APPIMAGE" --appimage-extract >/dev/null
)
assert_not_shared_writable "$PACKAGE_ROOT/appimage/squashfs-root" AppImage
run_smoke appimage "$PACKAGE_ROOT/appimage/squashfs-root/${EXECUTABLE}"

# Exercise the executable and resources from the actual DEB archive without
# installing anything into the CI runner.
run_smoke deb "$DEB_APP"

# Extract the RPM payload without installing it into the CI runner.
run_smoke rpm "$RPM_APP"

echo "All AppImage, DEB and RPM package checks passed for ${VERSION} (${CHANNEL})."
