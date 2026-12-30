---
title: "Decide 'is this a friend' from LINE contact status, not the friend list"
author: Namkrub
date: 2026-12-30
branch: master
cost: { minutes: 2, tokens: 51667 }
id: l-fff6b3ce
scope: repo
status: active
src: agent
---

## Decided
The non-friend chat notice (issue #115) asks the engine `friend.can_add`, which reads the contact status from getContactsV2.

## Tried and ruled out
Reusing the renderer's friend list (`profileIsFriend`): `friends.list` answers from the cached DM list first, which includes non-friends, so the notice would stay hidden.

## Watch out
A missing contact entry is treated as "not a friend". This was not verified against a real LINE account.
