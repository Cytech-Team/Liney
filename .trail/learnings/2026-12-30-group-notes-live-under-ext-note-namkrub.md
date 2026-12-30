---
title: "Group Notes live under /ext/note/nt, not LINEJS's /mh"
author: Namkrub
date: 2026-12-30
branch: fix/group-notes-route
cost: { minutes: 24, tokens: 75503 }
id: l-76cac4c7
scope: repo
status: active
src: agent
touches:
  - package-lock.json
  - package.json
  - packaging/flatpak/dev.cytechteam.Liney.metainfo.xml
  - packaging/flatpak/dev.cytechteam.Liney.stable.metainfo.xml
  - src/components/FlexMessage.tsx
  - tests/flex-layout.test.tsx
  - engine/linejs/social.test.ts
  - engine/linejs/social.ts
  - src/App.tsx
  - src/lib/i18n.tsx
---

## Decided
Issue #104: post list/get/create/update/delete for group rooms use /ext/note/nt (patched into LINEJS 3.6.14). OpenChat stays on /sn. Replies list posts in result.feeds[].post, a room with no Notes has only homeInfo, and paging needs both postId and updatedTime from scrollInfo.
## Tried and ruled out
/mh/api/v57/post/list.json: answers code 500 with a Japanese "temporary error" for every group tested.
## Watch out
list, get and paging were verified against a real account; create, update and delete were not. A LINEJS upgrade must keep the patch.
