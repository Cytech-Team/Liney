---
title: "1:1 video sends with the SSRC from the answer's field 61"
author: Namkrub
date: 2026-12-30
branch: feat/video-receive-probe
id: l-da6cd21b
scope: repo
status: active
src: agent
touches:
  - engine/call-manager.ts
  - engine/linejs/adapter.ts
  - engine/main.ts
  - "patches/@jsr%2Fevex__linejs@3.6.14.patch"
  - src/App.css
  - src/App.tsx
  - src/lib/i18n.tsx
  - src/liney-desktop-refresh.css
---

## Decided
- Video is EVS3-wrapped VP8 in the LINEJS patch; the renderer decodes and encodes it with WebCodecs.
- When we place the call, our video transmit SSRC is field 61 of the answer's V stream. When we are called, it is field 11 of our own answer.
- The data (D) stream is offered disabled for video calls. The phone still shares its screen over PDTP, which Liney cannot read.
## Tried and ruled out
- Using our offer's field 61 as the SSRC: the phone showed no camera picture and ignored every keyframe request.
- Hardware VP8 decoding: it stopped with "Decoding error" on frames that arrived complete.
## Watch out
- Lost packets smear the picture until a keyframe. The phone ignored resend requests; it is not verified that keyframe requests work.
- The descriptor facts came from reading Avernella's source (GPL); no code was copied, but this is not strictly clean-room.
- A scripted cleanup once deleted sendFrame while tests stayed green; keep the send round-trip test.
