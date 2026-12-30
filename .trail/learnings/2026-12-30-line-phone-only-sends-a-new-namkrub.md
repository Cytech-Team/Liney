---
title: LINE phone only sends a new full picture when asked its own way
author: Namkrub
date: 2026-12-30
branch: feat/video-receive-probe
id: l-930cf4f6
scope: repo
status: active
src: agent
touches:
  - electron/main.mjs
  - engine/call-manager.ts
  - engine/call-video-receive-probe.test.ts
  - engine/main.ts
  - "patches/@jsr%2Fevex__linejs@3.6.14.patch"
  - src/App.css
  - src/App.tsx
  - src/lib/vp8-camera.ts
---

## Decided
- In `engine/call-video-receive-probe.test.ts` terms, video repair after loss lives in the `video_probe.js` added by `patches/@jsr%2Fevex__linejs@3.6.14.patch`: send back the phone's own unencrypted RTCP picture request (PT 206, format 16) with the stream ids swapped.
## Tried and ruled out
- Standard PLI, a guessed FIR and an MC stream START: the phone sent no new keyframe.
## Watch out
- The phone sends that request only after our camera or screen (`src/lib/vp8-camera.ts`) has started, so there is nothing to copy before then.
