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
| Group kick / cancel invite / accept / reject invite | `talk.deleteOtherFromChat`, `cancelChatInvitation`, `acceptChatInvitation`, `rejectChatInvitation` | Wired RPCs (`group.kick`, `group.cancel_invite`, `group.invitation`); no UI yet (needs a member list) |
| Invite link / join by link | `talk.reissueChatTicket`, `findChatByTicket`, `acceptChatInvitationByTicket` | Wired; invite link UI in group manage modal; join-by-link has no UI yet |
| Chat announcements | `talk.*ChatRoomAnnouncement(s)` | Wired, UI (group manage modal) |
| Chat room BGM | `Chat.getBgm/setBgm` | Not wired |
| Friend requests list | `talk.getFriendRequests` | Not wired |
| Follow / unfollow Official Accounts | `talk.follow/unfollow` | Not wired |
| Voom feed, Birthday board, LIFF | `Voom`, `BirthdayBoard`, `Liff` | Not wired |
| Chat-level hide on LINE for OpenChat | none | Local only |

Everything marked "best effort" falls back to local state if LINE rejects the call. None of the new
server calls have been exercised against a live account.
