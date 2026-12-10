# LINEJS feature coverage (1:1 / group chat)

**Verification status.** Nothing below has been exercised against a live LINE account. "Wired" means the engine
RPC exists and its request shape is unit-tested against a mock client; "UI" means the screen renders (checked in
Chromium with a stubbed bridge). Whether LINE's servers accept each call, and the exact shape of Voom / Birthday
board responses, is unverified. Live smoke-testing each row is the remaining release gate.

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
