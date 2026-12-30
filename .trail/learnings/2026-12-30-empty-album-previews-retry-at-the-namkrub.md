---
title: "Empty album previews: retry at the photo's own obsResourceId location"
author: Namkrub
date: 2026-12-30
branch: fix/album-preview-empty
cost: { minutes: 1, tokens: 28677 }
id: l-88504889
scope: repo
status: active
src: agent
touches:
  - engine/deleted-friends.test.ts
  - engine/deleted-friends.ts
  - engine/main.ts
  - src/App.css
  - src/App.tsx
  - src/components/NotFriendBanner.tsx
  - src/lib/i18n.tsx
---

## Decided
Issue #102: when `album/a/{oid}` returns no bytes, fetch `{svc}/{sid}/{oid}` from the photo's obsResourceId. The "preview is empty" error now names svc/sid and resource type.

## Tried and ruled out
Nothing confirmed. No real album reproduced it.

## Watch out
The fallback is a guess. If the reporter's error shows `album/a`, the cause is something else.
