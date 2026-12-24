#!/bin/sh
# Build all five native helpers from source into electron/native.
# Extra arguments go to cargo, e.g. --offline.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
mkdir -p "$root/electron/native"
build() {
  crate=$1
  shift
  cargo build --release --locked --manifest-path "$root/native/$crate/Cargo.toml" \
    --target-dir "$root/native/$crate/target" "$@"
}
build liney-helpers "$@"
build liney-screen-wayland "$@"
build liney-screen-x11 "$@"
for name in liney-media liney-audio liney-screen; do
  install -m755 "$root/native/liney-helpers/target/release/$name" "$root/electron/native/$name"
done
for name in liney-screen-wayland liney-screen-x11; do
  install -m755 "$root/native/$name/target/release/$name" "$root/electron/native/$name"
done
