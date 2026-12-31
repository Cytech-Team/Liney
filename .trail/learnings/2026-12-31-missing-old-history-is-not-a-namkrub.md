---
title: "Missing old history is not a scroll trigger bug: short chats already auto-load"
author: Namkrub
date: 2026-12-31
branch: fix/issue-79-history-blocked
id: l-9e25bfdc
scope: repo
status: active
src: agent
touches:
  - engine/database.test.ts
  - engine/database.ts
  - engine/main.ts
  - src/App.tsx
---

## Decided
Blocked accounts are hidden from the chat list while blocked. History got diagnostics only (history.short, history.older_empty, history.older_error, history.older_skipped).

## Tried and ruled out
Renderer never asking for older messages in a chat too short to scroll: ruled out, ConversationView auto-requests when the list does not overflow. Reporter's log (issue #79) showed LINE returning zero messages with no error.

## Watch out
Why LINE returns nothing is still unknown. Do not promise a fix until a log from a build with the new events says where it stops.
