# LINEJS feature coverage (1:1 / group chat)

**Verification status.** Live check on a spare account, read-only calls only: `friend.blocked_list`,
`group.pending_invites`, `friend.requests` and `friends.list` work against LINE; session restore works. Birthday board
answers `code: 0 "success"` (not 200) and returned an empty board for an account without one. `voom.feed` answered
HTTP 500 ("temporary error") on every try, so it is unverified and may need a different endpoint. Everything that writes
(block, kick, invite link, announcements, hide/mute, BGM, follow, birthday cards, add by phone) has NOT been exercised live
and rests on mock-client tests. Response shapes for populated Voom / Birthday board data are still unknown.

Compared against `@evex/linejs` 3.6.13 (`Namnarak/linejs` fork is identical). "Wired" means an engine RPC
exists behind `LineJsAdapter`; "UI" means the React app exposes it.

| Feature | LINEJS | Liney |
|---|---|---|
| Friend rename / favourite / mute | `User.*` (needs `getContactsV3`, broken) | Wired via `updateContactSetting` directly, UI |
| Friend hide / remove | `User.setHidden`; remove = raw `CONTACT_SETTING_DELETE` | Wired, UI (friend row context menu) |
| Block / unblock / blocked list | `talk.blockContact`, `unblockContact`, `getBlockedContactIds` | Wired, UI (friend manage modal); list RPC has no UI |
| Add friend by ID / MID / phone | `relation.*` | Wired, UI |
| Chat hide | `talk.setChatHiddenStatus` | Wired (best effort) + local `hidden_items`, UI |
| Group mute | `talk.updateChat(NOTIFICATION_SETTING)` | Wired (best effort) + local flag, UI |
| Group members / kick / cancel invite | `talk.getChat`, `deleteOtherFromChat`, `cancelChatInvitation` | Wired, UI (group manage modal) |
| Accept / reject a group invitation | `getAllChatMids`, `acceptChatInvitation`, `rejectChatInvitation` | Wired, UI (Settings → LINE services) |
| Invite link / join by link | `reissueChatTicket`, `findChatByTicket`, `acceptChatInvitationByTicket` | Wired, UI (manage modal; Add friend tab "join by link") |
| Chat announcements | `talk.*ChatRoomAnnouncement(s)` | Wired, UI (group manage modal) |
| Blocked list | `getBlockedContactIds` | Wired, UI (friend manage modal) |
| Friend requests | `talk.getFriendRequests` | Wired, UI (Add friend tab "friend requests", accept = add by MID) |
| Follow / unfollow accounts | `talk.follow/unfollow` | Wired, UI (friend manage modal and Settings → LINE services) |
| Chat room BGM | `getChatRoomBGMs`, `updateChatRoomBGM` | Wired, UI shows/clears the current BGM ; setting takes a LINE MUSIC id pasted by the user |
| Voom feed | `client.voom.feed` | Wired, read-only UI (Settings → LINE services) |
| Birthday board | `client.birthdayBoard.*` | Wired, read-only UI (Settings → LINE services); can celebrate, send and like cards via `birthday.action` |
| LIFF | `client.liff.getToken` | Wired, UI reports whether a token was issued; the token itself is never shown or logged |
| Chat-level hide on LINE for OpenChat | none: the Square service only has `hideSquareMemberContents` (hides a member's posts), no chat-level hide | Local only (this is the full extent of what LINEJS offers) |

Everything marked "best effort" falls back to local state if LINE rejects the call. None of the new
server calls have been exercised against a live account.
