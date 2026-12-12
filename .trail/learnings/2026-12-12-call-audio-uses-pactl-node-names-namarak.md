---
title: Call audio uses pactl node names and PIPEWIRE_NODE
author: Namarak
date: 2026-12-12
branch: master
id: l-aee6777b
scope: repo
status: active
src: agent
---

## Decided
- Enumerate call audio devices with `pactl -f json list` plus `pactl info` (run with LC_ALL=C) and expose stable ids `input:<node.name>` / `output:<node.name>`. Keep the liney-audio ALSA/CPAL index enumeration as the fallback when pactl is unavailable.
- Open a named device by spawning liney-audio without `--device` and setting `PIPEWIRE_NODE` and `PULSE_SOURCE`/`PULSE_SINK` in the child environment. Keep `--device input:N` / `output:N` only for legacy numeric ids.
- `setInputTarget` now accepts `input:...`, rejects the wrong direction or a missing device instead of silently falling back, and `audio_input_selected` logs the real id.

## Tried and ruled out
- Setting only `PULSE_SOURCE` does not move capture: PipeWire's ALSA plugin ignored it and kept the default source. `PIPEWIRE_NODE` did move it (checked with `pactl list source-outputs`).
- Rebuilding liney-audio with libpulse was unnecessary for this fix. Its source is still recoverable from git history (`src-tauri/src/audio_helper.rs` at v0.1.x) if a native enumeration rewrite is ever needed.

## Watch out
- Flatpak sandboxes may not ship `pactl`, so they fall back to ALSA enumeration until a portal/permission path exists.
- `pactl info` labels are localised; do not parse them without pinning LC_ALL=C.
- `call.status.audio` is still gated on the liney-audio helper binary, not on pactl.
