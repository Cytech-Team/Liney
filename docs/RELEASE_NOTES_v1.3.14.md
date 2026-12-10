## Liney 1.3.14

Friends, chats and groups get a large round of management features, several long-standing bugs are fixed, and the remaining LINEJS capabilities are now wired behind the adapter. Closes #39, #40, #41, #42, #43, #44, #45 and #46.

### New: friends
- **Add a friend by phone number.** Numbers are normalised to international (E.164) format and previewed before you confirm (#45).
- **Friend requests** can be reviewed and accepted from the Add-friend dialog.
- **Join a group from an invite link** in the same dialog.
- **Hide or remove a friend** from the friend row menu; removing asks for confirmation (#42).
- **Rename, favourite and mute** a friend. Renaming works again (#46).
- **Block and unblock**, with a list of blocked friends in the chat management dialog.

### New: chats
- **Hide a chat** from the list; it comes back automatically when a newer message arrives. A "hidden" filter shows hidden chats (#43).
- **Mute a single chat.** Muted chats show a crossed bell and do not raise desktop notifications (#39).

### New: groups
- Members and invitees list, **kick members**, **cancel invitations**, **copy the invite link**.
- **Group announcements:** pin the latest message as the announcement, list and remove announcements.
- Accept or decline pending group invitations from Settings.

### New: stickers
- A **Recent** pack shows the stickers you sent last (#41).
- The sticker picker **stays open after sending** so you can send several in a row. Press Esc or click outside to close it (#44).

### New: Settings > LINE services
- Pending group invitations, follow an official account, a read-only Voom feed, the Birthday board (celebrate, send a card, like, delete) and LIFF token issuing.
- See `docs/LINEJS_FEATURE_COVERAGE.md` for what each LINEJS capability does and what was verified.

### Fixed
- **Attaching files** from network shares, removable media (`/media`, `/mnt`, `/run/media/<user>`), gvfs mounts and symlinked home directories now works. Empty files, non-regular files and files over 25 MB get specific error messages (#40).
- **Phone lookup** works again: LINE refuses the newer lookup API ("API method not capable"), so Liney falls back to the older one automatically.
- **Group announcements** now pin an existing message, which is what LINE requires, and send the announcement id as a number.
- **Whitespace-only messages** are no longer sent.
- **LINE refusals are explained.** Rate limits, features unsupported on desktop and blocked services show a readable message instead of a raw protocol error.

### Known limits (set by LINE, not Liney)
- **Voom feed and status** answer HTTP 500 for desktop-type sessions.
- **Following official accounts** is reported by LINE as terminated.
- **Chat background music** can be read but not set ("Client not capable").
- **Birthday-board card actions and LIFF with a real app** were only checked against mocks.

### Verification
449 automated tests pass; typecheck, lint and the Electron release gate pass. The engine was exercised against live LINE on two accounts (friends, groups, announcements, blocking, hide/mute, messages, reactions, unsend). The UI itself was not driven against the live engine in this round.

### Downloads
AppImage, DEB, RPM and Flatpak for x86_64.

**Full Changelog**: https://github.com/Cytech-Team/Liney/compare/v1.3.13...v1.3.14
