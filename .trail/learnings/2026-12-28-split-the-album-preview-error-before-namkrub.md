---
title: Split the album preview error before guessing a fix for broken album photos
author: Namkrub
date: 2026-12-28
branch: master
cost: { minutes: 3, tokens: 110776 }
id: l-0b3c83e0
scope: repo
status: active
src: agent
---

## Decided
Issue #102: one error covered both an empty download and an over-10 MB photo, so the cause could not be told apart. The two are now separate errors.

## Tried and ruled out
Nothing ruled out yet. No real album was available to reproduce it.

## Watch out
Unverified suspicion: the download always uses the `album/a` path and ignores the photo's `obsResourceId.sid`.
