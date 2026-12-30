---
title: "Left groups: confirm with LINE's membership list before forgetting one"
author: Namkrub
date: 2026-12-30
branch: release/1.3.47
cost: { minutes: 2, tokens: 109358 }
id: l-556e1647
scope: repo
status: active
src: agent
---

## Decided
Issue #107: leaving a ghost group can fail with ILLEGAL_ARGUMENT (also EMPTY_GROUP, NOT_A_MEMBER). leaveGroup checks getAllChatMids and treats a "c" group that is neither member nor invited as already left.
## Tried and ruled out
Treating ILLEGAL_ARGUMENT itself as "gone": too vague, the next step deletes local history.
## Watch out
Not verified against a real ghost group. Ghost groups may still be listed from message boxes, including again after restart.
