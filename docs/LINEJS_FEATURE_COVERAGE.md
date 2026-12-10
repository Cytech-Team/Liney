# LINEJS feature coverage (1:1 / group chat)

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
| Accept / reject a group invitation | `acceptChatInvitation`, `rejectChatInvitation` | Wired RPC `group.invitation`; no UI (Liney does not list pending invitations yet) |
| Invite link / join by link | `reissueChatTicket`, `findChatByTicket`, `acceptChatInvitationByTicket` | Wired, UI (manage modal; Add friend tab "join by link") |
| Chat announcements | `talk.*ChatRoomAnnouncement(s)` | Wired, UI (group manage modal) |
| Blocked list | `getBlockedContactIds` | Wired, UI (friend manage modal) |
| Friend requests | `talk.getFriendRequests` | Wired, UI (Add friend tab "friend requests", accept = add by MID) |
| Follow / unfollow accounts | `talk.follow/unfollow` | Wired RPC `account.follow`; no UI |
| Chat room BGM | `getChatRoomBGMs`, `updateChatRoomBGM` | Wired RPCs `chat.bgm.get/set`; no UI (the info string is opaque LINE MUSIC data) |
| Voom feed | `client.voom.feed` | Wired RPC `voom.feed` (read-only); no UI |
| Birthday board | `client.birthdayBoard.*` | Wired RPC `birthday.board` (read-only: board id + cards); no UI |
| LIFF | `client.liff.getToken` | Wired RPC `liff.token` (reports only whether a token was issued); no UI |
| Chat-level hide on LINE for OpenChat | none | Local only |

Everything marked "best effort" falls back to local state if LINE rejects the call. None of the new
server calls have been exercised against a live account.
