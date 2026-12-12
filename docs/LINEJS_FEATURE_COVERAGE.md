# LINEJS feature coverage (1:1 / group chat)

**Verification status.** Exercised live against real accounts (spare + one friend): friends/blocked/requests/pending
invites lists, session restore, phone lookup (V3 answers "API method not capable", so it falls back to
`talk.findContactsByPhone`), friend rename / favorite / mute / hide, block + unblock, group create, members, invite link,
cancel invitation, kick, group mute/hide, BGM get, announcements create/list/remove (LINE pins an *existing* message, and
group messages are E2EE so the pinned text comes from the caller), group leave, Birthday board read (`code: 0 "success"`).
Not working / unverified: Voom is blocked for desktop-login sessions: every Voom/Home REST call (feed, tab status, home profile; Android/iOS-style headers and all three channels tried, two different accounts) answers HTTP 500 and `issueChannelToken` for the newer home channel answers `WEBVIEW_NOT_ALLOWED`, so `voom.feed`/`voom.status` cannot work from this client type; `account.follow` is refused by LINE
("Follow service has been terminated"); `chat.bgm.set` is refused for this client type
(`INCOMPATIBLE_APP_VERSION` / "Client not capable"). Also verified live: friend remove, add by phone (re-adds the friend),
invite-link join. LIFF with a real app and Birthday card actions were not exercised live and rest on mock-client tests. Response shapes for populated Voom /
Birthday board data are still unknown.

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

## Video calls (experimental, off by default)

Audio 1:1 calls are wired end to end, including answering incoming calls. Video is available behind **Settings > Calls > Video call (experimental)**, which is off by default:

- Device selection: **Settings > Calls** exposes microphone, speaker and camera choices. `call.setInput`, `call.setOutput` and `call.setCamera` are applied before the next call, and the selections are persisted as `callInputDevice` / `callOutputDevice` / `callCameraDevice` with matching `*Auto` flags. Camera enumeration keeps capture nodes only (`/dev/videoN` whose sysfs `index` is 0), so UVC metadata nodes are not offered.
- Enabled by the switch: the chat-header and profile video buttons (`call.start` with kind `VIDEO`), "accept as video", the in-call camera toggle (`call.setVideo`), screen share with a target picker (`call.setScreenShare`, `call.screenTargets`) and the remote video frame.
- Engine: camera capture helper (V4L2 YUYV, H.264) and an H.264 receive path. Camera and screen availability come from `call.status`; missing hardware disables only its own control.
- **Upstream limit (checked against `@evex/linejs` 3.6.13 and the latest 3.6.14):** `PlanetTransport` exposes only `send()` / `receive()`. It has no `receiveMediaDetailed`, `receiveVideoMediaDetailed`, `sendVideo`, `videoReady` or `onVideoReady`, so the detailed RTP and video receive paths cannot work yet. Incoming audio therefore uses the plain Opus stream from `receive()` (the fallback shipped in v1.3.20). The video casts in `call-manager.ts` are placeholders for an API upstream has not published; video calls stay opt-in/experimental until it does.
- Verification: not validated by this project against a real second device. The UI only type-checks and builds; nothing has driven a video call end to end, which is why it stays opt-in (issue #50).
