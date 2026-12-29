---
title: Split the album preview error before guessing a fix for broken album photos
author: Namkrub
date: 2026-12-28
branch: master
cost: { minutes: 4, tokens: 149293 }
id: l-0b3c83e0
scope: repo
status: active
src: agent
touches:
  - package-lock.json
  - package.json
  - packaging/flatpak/dev.cytechteam.Liney.metainfo.xml
  - packaging/flatpak/dev.cytechteam.Liney.stable.metainfo.xml
  - engine/albums-preview.test.ts
  - engine/linejs/albums.ts
---

## Decided
Issue #102: one error covered both an empty download and an over-10 MB photo, so the cause could not be told apart. The two are now separate errors.
LINEJS `tryRefreshToken` assigns `client.authToken` before emitting `update:authtoken`, so comparing the event with the client's token dropped the save. Compare with the last token seen, and save after LINEJS has stored the new refresh token (`setImmediate`).

## Tried and ruled out
Nothing ruled out yet. No real album was available to reproduce it.
Saving synchronously in the event handler: LINEJS has not stored the new refresh token yet.

## Watch out
Unverified suspicion: the download always uses the `album/a` path and ignores the photo's `obsResourceId.sid`.
Found by reading code after a NOT_AUTHORIZED_DEVICE on restart, with no `auth.token.rotated` in a week of diagnostics. Not yet confirmed against a live token refresh.
