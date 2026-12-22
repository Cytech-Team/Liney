<div align="center">

> **Disclaimer:** Liney uses **LINEJS**, an unofficial implementation of LINE's protocol. It is not an official LINE client or protocol implementation. Compatibility may be incomplete or unstable, and experimental features are not guaranteed to work.

<img src="public/liney-logo.png" alt="Liney — a penguin hugging a chat bubble" width="370">

<h1>Liney</h1>

**LINE for Linux.**
*Chat closer on Linux.*

<p>
  <a href="#development-requirements"><img src="https://img.shields.io/badge/Platform-Linux-1EC87E?style=for-the-badge&logo=linux&logoColor=white" alt="Platform: Linux"></a>
  <a href="#what-liney-is"><img src="https://img.shields.io/badge/Desktop-React_%2B_Electron-182B29?style=for-the-badge&logo=electron&logoColor=9FEAF9" alt="Desktop UI: React and Electron"></a>
  <a href="#engine-rpc"><img src="https://img.shields.io/badge/Engine-Bun_%2B_TypeScript-182B29?style=for-the-badge&logo=typescript&logoColor=5FE6B0" alt="Engine: Bun and TypeScript"></a>
</p>

<p>
  <a href="#current-implementation"><img src="https://img.shields.io/badge/Status-In_Development-2C7A5B?style=flat-square" alt="Status: In development"></a>
  <a href="https://github.com/Cytech-Team/Liney/releases/latest"><img src="https://img.shields.io/github/v/release/Cytech-Team/Liney?style=flat-square&amp;color=26BF75&amp;label=release" alt="Latest release"></a>
  <a href="#license"><img src="https://img.shields.io/badge/License-TLL--1.1-26BF75?style=flat-square" alt="License: TLL-1.1"></a>
  <a href="#license"><img src="https://img.shields.io/badge/Source-Available-23383A?style=flat-square" alt="Source available; TLL-1.1 license"></a>
  <a href="#build-and-release"><img src="https://img.shields.io/badge/Packages-AppImage_%7C_DEB_%7C_RPM_%7C_Flatpak-23383A?style=flat-square" alt="Packages: AppImage, DEB, RPM and Flatpak"></a>
</p>

<a href="https://liney.namnarak.in.th">Website</a> ·
<a href="https://github.com/Cytech-Team/Liney/releases">Downloads</a> ·
<a href="#current-implementation">Features</a> ·
<a href="#security-and-local-data">Privacy &amp; Security</a> ·
<a href="#development-requirements">Development</a> ·
<a href="#star-history">Star History</a>

</div>

<!-- CYTECH_README_REFRESH:START -->
<p align="center"><sub>Independent LINE client for Linux</sub></p>

<p align="center"><a href="#why-liney-exists">Why Liney exists</a> &nbsp;·&nbsp; <a href="#what-liney-is">What Liney is</a> &nbsp;·&nbsp; <a href="#current-implementation">Current implementation</a> &nbsp;·&nbsp; <a href="#security-and-local-data">Security and local data</a> &nbsp;·&nbsp; <a href="https://github.com/Cytech-Team/Liney/issues">Issues</a> &nbsp;·&nbsp; <a href="https://github.com/Cytech-Team/Liney/releases">Releases</a></p>

<!-- CYTECH_README_REFRESH:END -->

---

Liney is an independent Linux desktop client for LINE. The UI is React running
inside Electron (Chromium); the protocol engine is TypeScript, built with Bun
and run as a worker in the Electron main process. Local state lives in SQLite,
and LINE traffic goes through LINEJS. The application connects to LINE directly
from the user's device; Liney does not operate a relay server or collect
messages through a central backend.

Liney is developed and maintained under **Cytech Team Development**.

> Liney is unofficial software. It is not affiliated with, authorized by,
> endorsed by, sponsored by, or officially associated with LY Corporation or
> the official LINE application. Its use may not comply with LINE's Terms of
> Service (TOS); read the warning shown before login and use it at your own
> risk.

## Why Liney exists

LINE is part of everyday communication for many people in Thailand and
elsewhere: work, meetings, school, family, friends, communities, customer
support, and business communication all commonly happen there.

For a Linux user, "just use another messenger" is often not a practical
answer. Liney exists to make access to the people and communities that depend
on LINE less dependent on Windows, Wine, virtual machines, or fragile desktop
workarounds.

The project was also inspired by the idea behind Line-GTK: Linux users should
be able to have a client that feels like it belongs on Linux. Liney is an
independent project and is not affiliated with the Line-GTK maintainers.

There is a small personal motivation too: the author does not particularly
like Windows, and has had enough experiences of it breaking a computer. A
Linux-native client seemed like a better use of that frustration.

## What Liney is

Liney is an interactive desktop client. It uses LINEJS as the protocol and
communication layer, then adds a native Linux UI, local persistence, secure
credential handling, synchronization, media workers, notifications, and a
versioned engine RPC boundary.

LINEJS describes itself as a JavaScript library for creating LINE SelfBots.
Liney uses that library as the backend of an interactive client. Liney is not
intended to be a spam tool, mass-messaging system, account farm, or general
automation framework.

![Liney application architecture](docs/architecture.svg)

<sub>The React + Electron desktop UI talks to the Bun-built TypeScript engine over
versioned JSONL IPC. The engine owns SQLite state, credential-wallet access,
media workers and Linux desktop integration, and connects to LINE through the
LINEJS adapter. See <a href="docs/ARCHITECTURE.md">docs/ARCHITECTURE.md</a>.</sub>

## Current implementation

- QR login, email/password login, and session restore through the local engine.
- Email/password login includes LINE's device-verification PIN flow when the
  service requests one; Liney clears the password from the UI immediately and
  never stores it in localStorage, the session file, or the credential wallet.
- Secret Service or KWallet storage for persistent credentials.
- Session-only fallback when a wallet is unavailable; refresh credentials are
  not written to plaintext files in that mode.
- SQLite message history with WAL mode, foreign keys, indexes, deduplication,
  per-room sync state, and explicit local history clearing.
- Full synchronization of profile data, friends, Talk, OpenChat, unread,
  pinned/favorite state, and recent history where the current LINEJS path
  exposes the data.
- Versioned JSONL RPC with request IDs, structured errors, retry metadata, and
  engine events.
- Optimistic message sending through an outbox with queued, sending, sent,
  failed, and unknown states.
- Timeout reconciliation before retrying a message, so a request that may
  already have reached LINE is checked before sending again.
- Worker-based media upload/download paths, bounded file handling, temporary
  opaque media references, progress, cancellation, and a disk preview cache.
- Native tray, close-to-tray, desktop notification, reconnect, and startup
  integration on supported Linux desktops.
- 1:1 calls use LINEJS PLANET and Opus with Liney's native audio helper.
  Incoming answering and video transport remain experimental, while camera,
  microphone, speaker, and screen-share availability are isolated capabilities:
  missing hardware disables only that control and does not block joining a call.

- Friends and chats: add friends by LINE ID, phone number (E.164) or invite
  link; review friend requests; rename, favorite, mute, hide, remove, block and
  unblock friends; hide or mute individual chats locally (a hidden chat returns
  when a newer message arrives).
- Groups: create groups, copy the invite link, list members and invitees, kick
  members, cancel invitations, accept or decline pending invitations, and pin
  an existing message as the group announcement.
- Stickers: a "Recent" pack, and the picker can stay open while sending.
- Settings > LINE services: pending invitations, official-account follow,
  read-only Voom feed and Birthday board (celebrate, card, like, delete), and
  LIFF token issuing.
- Media attach accepts files on network shares, removable media and symlinked
  home directories under the configured allowed roots (25 MB limit).

The application reports capabilities enabled by the running engine and keeps
the `liveValidated` flag separate for real two-account verification. A
feature that is not implemented is shown as disabled rather than as a mock
interaction.

## Security and local data

Liney has no central message relay. Authentication and message data stay on
the local device unless LINE itself or a user-selected external service is
involved.

Data directories are separated by release channel so two builds never rotate
the same LINE token:

```text
~/.local/share/liney                    # stable packages
~/.local/share/liney-electron-preview   # preview packages
~/.local/share/liney-electron-dev       # unpackaged development runs
```

The engine creates the directory with mode `0700` and private files with mode
`0600`, uses atomic replacement for JSON state, and starts with a restrictive
umask. The database and session state do not intentionally contain refresh
credentials when the wallet path is available. A wallet-unavailable login is
session-only and does not persist the token to disk.

The following legacy files are migrated or quarantined when found:

```text
auth.json
linejs-session.json
```

`history.clear` is separate from logout. Clearing local history removes local
messages, outbox records, and media cache; it does not delete messages from
LINE. Logout clears local session and wallet credentials but is not a history
wipe.

For isolated development or testing, set `LINEY_DATA_DIR` to a private
directory. Never put `auth.json`, `linejs-session.json`, access tokens, or
refresh tokens into source control, bug reports, screenshots, or release
archives.

## Development requirements

Building Liney from source requires Node.js 22+, Bun 1.4+ (CI pins 1.4.4), and
the Linux libraries needed by Electron and the optional native helpers. Source
builds currently target Linux x86_64. Prebuilt packages do not need Node.js or
Bun.

Liney follows a **prebuilt-helper, system-aware** runtime model. Native helpers
are staged during packaging from pinned, checksum-verified release assets; they
are not compiled on the build host:

- `liney-media` owns camera capture/encoding and system keyring integration.
- `liney-audio` owns microphone, speaker, resampling, and call tones.
- `liney-screen` owns XDG Desktop Portal/PipeWire screen capture.
- `liney-screen-wayland` owns direct Wayland capture through
  `ext-image-copy-capture-v1`, with `wlr-screencopy-v1` fallback.
- `liney-screen-x11` owns native X11 capture without PipeWire: XShm fast
  capture with core GetImage fallback, RandR/Xinerama monitor discovery,
  XComposite mapped-window capture, XDamage dirty-region refresh, XFixes cursor
  compositing, and desktop/monitor/window/region targets.
- `liney-engine` owns LINEJS, call transport, storage, sync, and capability
  fallback behavior.

Native helper staging currently supports x86_64 only; packaging fails on other
architectures instead of shipping mismatched binaries.

The main application does not require GStreamer, FFmpeg, `pw-cat`, `grim`,
`slurp`, or `secret-tool`. Audio follows the user's system-default
input/output. When `pactl` is available (PipeWire and PulseAudio both provide
it), Settings → Calls lists the same named sinks and sources as the desktop
sound settings and remembers the stable node name instead of a list index;
without it, Liney falls back to ALSA device enumeration.
Camera uses native V4L2 plus bundled OpenH264. Screen sharing is selected by
runtime capability rather than desktop name: Portal/PipeWire is preferred;
Wayland can fall back to `ext-image-copy-capture-v1` and then
`wlr-screencopy-v1`; a real X11 session can fall back to native X11 capture.
The X11 backend prefers XShm and falls back to core GetImage if XShm is
unavailable. Optional XDamage, XComposite, XFixes, RandR, and Xinerama support
improves efficiency or target selection without becoming launch requirements.
Mapped X11 windows can be shared directly; minimized/unmapped windows are not
promised because X11 does not guarantee backing pixels for them. Liney
deliberately does not use an XWayland root window as a fake Wayland desktop
capture. If one capability cannot run, only that capability is disabled; the
rest of Liney continues to work.

Start the desktop app (React + Electron):

```sh
bun install
bun run doctor          # checks Node, npm, Bun, file and patchelf
bun run engine:build    # bundle the engine worker
bun run electron:web    # build the renderer into dist/
bun run dev             # launch Electron; loads local files, no localhost server
```

Optional development extras:

```sh
bun run electron:helpers   # stage checksum-verified native helpers (x86_64)
bun run dev:web            # Vite HMR server on http://localhost:5173
LINEY_ELECTRON_DEV_URL=http://localhost:5173 bun run dev
```

Build distributable packages:

```sh
bun run build                    # preview AppImage, DEB and RPM
bun run electron:build:stable    # stable AppImage, DEB and RPM
bun run build:flatpak            # Flatpak bundle (run after a package build)
```

The internals stay cleanly separated: `src/` (React UI) talks to the engine
worker only through the Electron preload bridge and versioned JSONL RPC, and
the engine owns all LINEJS, SQLite, sync, and media logic.

## Web experience vs. public website

The main public product website is the static site under [website/](website/),
served through Cloudflare Pages at https://liney.namnarak.in.th. The same static
build is also published to GitHub Pages at
https://cytech-team.github.io/Liney/ by `.github/workflows/github-pages.yml`.
It includes product information, downloads and the current development status.

The React / Vite frontend under src/ powers the desktop app; browser builds
are developer previews only, not a LINE Web client. The public Web App was
discontinued in October 2026. The former /app route redirects to the
desktop download page. The website never processes LINE sessions or chats.

For the public website build and deploy instructions, see
[website/README.md](website/README.md).

## Engine RPC

The engine speaks a versioned JSONL RPC. Under Electron the same
request/response/event schema travels over the worker message port; the stdio
transport remains available for tests and headless runs. Every request and
response uses protocol version `1` and a caller-owned request ID.

```json
{"id":"req-1","version":1,"method":"message.list","params":{"chatId":"..."}}
{"id":"req-1","version":1,"ok":true,"result":{"messages":[]}}
{"type":"sync.progress","version":1,"payload":{"chatId":"...","done":3,"total":12}}
```

Core methods include:

```text
auth.qr.start       auth.password.start  auth.restore       auth.logout
sync.start          sync.cancel       sync.status       chat.list
message.list        message.send      message.retry
message.react       message.unsend    message.forward      message.read_state
media.preview       media.send        chat.markRead
call.start          call.accept       call.reject
call.end            call.setMuted      call.status
call.devices        call.setOutput
friends.list        friend.find_by_phone  friend.add_by_phone  friend.requests
friend.hide         friend.remove        friend.block        friend.unblock
friend.rename       friend.favorite      friend.mute
group.members       group.kick           group.invite_link   group.join_by_link
group.announce      group.announcements  group.unannounce    chat.set_hidden
chat.set_muted      sticker.recently_used
account.follow      voom.status          voom.feed           birthday.board
birthday.action     liff.token           call.history        capabilities
auth.reconnect      asset.preview        link.preview
```

`docs/LINEJS_FEATURE_COVERAGE.md` lists every LINEJS capability, whether it is
wired and exposed in the UI, and what has been verified against LINE.

## Checks

Run the automated checks from the project root:

```sh
bun test
bun run lint
bun run verify:release   # full gate: doctor, website, tests, lint, engine + renderer builds
```

The repository includes unit tests for storage migration, SQLite behavior,
message normalization, media handling, outbox reconciliation, call gating,
and the engine RPC contract.

## Build and release

GitHub Actions builds and publishes Linux x86_64 packages through
`.github/workflows/release.yml`:

1. A release gate runs the source tests, lint, website build, engine bundle and
   renderer production build.
2. AppImage, DEB and RPM are built, then smoke-tested on a virtual display.
3. A Flatpak bundle is built from the DEB.
4. Assets are attached to the GitHub Release for a `v*` tag. Exactly
   `vMAJOR.MINOR.PATCH` is treated as stable; other tags are prereleases.

The workflow currently publishes x86_64 artifacts only. No portable TAR.GZ is
produced. The Flatpak bundle is a self-hosted download, not a Flathub listing,
and PKGBUILD files in this repository are not AUR listings. A `liney-bin`
package exists on the AUR; novesce publishes it on the team's behalf because AUR
is closed to new account registrations, so its version may lag behind GitHub
Releases.

Preview and stable builds use separate application identities and data
directories, so they can be installed side by side. AppImage builds update
through `electron-updater` and the release feed. DEB, RPM and pacman builds download the
matching release package, verify its SHA-512 against `latest-linux.yml` and
install it through `pkexec` + the system package manager, then restart into the
new version. A Flatpak build downloads
and verifies the release bundle, then opens it in the software center. The
updater releases the single-instance lock before restarting, so the new build is
not discarded by the old process.

Local helpers:

```sh
npm run electron:dev              # launch Electron from an existing build
npm run electron:build:preview    # preview AppImage, DEB and RPM
npm run electron:build:stable     # stable AppImage, DEB and RPM
npm run build:flatpak             # Flatpak from the preview DEB (run after build)
npm run web:dev                   # Vite renderer only
npm run web:build                 # renderer only
npm run engine:build              # bundle the engine worker
npm run electron:helpers          # stage native helpers (x86_64)
bun run release:local             # local AppImage + DEB + SHA256SUMS
```

Release bundles must never contain credentials or a user's session.

## Public website

The public landing page, current feature status and download guide are in
[website/](website/). The published site is
[Liney Website](https://liney.namnarak.in.th), linking directly to
this repository's **actual published GitHub Release assets**.

- [Download and installation](https://liney.namnarak.in.th/download.html)
  discovers the AppImage, DEB, RPM and Flatpak assets that are actually
  published for the selected architecture.
- [Safety Notice](website/notice.html), [Privacy](website/privacy.html),
  [Terms](website/terms.html) and [License](website/license.html).
- The site uses the public GitHub releases/latest API to find uploaded files,
  never constructing a download link for missing formats.
- Windows/macOS ports and Liney Lite are *ideas under consideration*, not
  released editions or promised features.

Cloudflare Pages builds production on the master branch from the `website/`
root using `node build.mjs` and serves `website/dist`; the GitHub Pages workflow
publishes the same build as a mirror.
The build fingerprints stylesheet and JavaScript assets to prevent HTML/CSS
version skew from Cloudflare or browser caches. See [website/README.md](website/README.md).
The website is informational only; it does not process LINE sessions.
Never enter LINE credentials on a mirror or untrusted download page.

The Terms and Privacy pages are project drafts, not legal advice. Review them
for the applicable jurisdiction before treating them as binding legal documents.

## Known boundaries

Liney relies on an unofficial implementation of LINE's protocols. It may
break when LINE changes its services, and its use may violate LINE's Terms of
Service or other applicable policies. There is no guarantee that an account
will remain unrestricted, that login will continue to work, or that every
feature will match the official client.

Users are responsible for deciding whether to use Liney and for the accounts
they use with it. Do not use an account that you cannot afford to lose. The
project does not encourage spam, abuse, bypassing security controls, or
interference with LINE services.

Call support still depends on an unofficial LINE protocol implementation and
must be live-validated with real accounts after transport changes. Audio,
incoming answering, and video negotiation are kept separate from local hardware
capabilities: no camera means no local camera feed, no microphone means silence
from the local side, no speaker means no local playback, and an unavailable
screen-capture environment disables only screen sharing. Group calls and
LiveTalk are not advertised.

Some LINEJS features are wired but refused by LINE for desktop-type sessions:
Voom feed and status answer HTTP 500, following official accounts is reported
as terminated, and setting a chat background music returns "Client not
capable". Birthday-board card actions and LIFF with a real app have only been
checked against mocks. These limits come from LINE, not from Liney.

## Relationship with LINE and future cooperation

Liney is intended to remain visually distinguishable from official LINE
branding. The penguin mascot and original Liney artwork are project branding;
LINE names, marks, characters, and official artwork belong to their respective
owners.

If LINE, LY Corporation, or an authorized representative has concerns about
branding, protocol use, security, distribution, features, official notices,
advertising, or legal matters, please contact:

**namnarak@namnarak.in.th**

Cytech Team Development is willing to discuss reasonable changes, a safer
implementation, migration to an official API or SDK, authorized notices or
advertising, cooperation, or a request to modify, restrict, or discontinue
distribution. See [LICENSE](LICENSE) for Liney's source-code license. It does
not grant rights to LINE/LY Corporation's marks, content, or services, and it
does not replace the terms that apply to LINE services.

## License

Liney's original source code is provided under **The Liney License 1.1
(TLL-1.1)**, a custom **source-available license** (SPDX identifier:
`LicenseRef-TLL-1.1`). See [LICENSE](LICENSE) for the complete terms.

TLL-1.1 allows use, study, modification, forks, and redistribution subject to
its conditions. Redistributed Liney-covered parts must include corresponding
source code under TLL-1.1, preserve notices, and clearly identify changes.
The license also distinguishes official Liney branding, LINE/LY Corporation
rights, and third-party dependencies. It is **not an OSI-approved open-source
license** and should not be described as MIT or GPL.

Permissions granted for earlier copies distributed under other licenses
(including TLL-1.0 and MIT) are not retroactively revoked by this licensing
update. Contributions require explicit acceptance of Section 6; see
[CONTRIBUTING.md](CONTRIBUTING.md) and
[CORPORATE-CONTRIBUTOR-AGREEMENT.md](CORPORATE-CONTRIBUTOR-AGREEMENT.md).
Third-party libraries and bundled components remain under their own licenses.
Review the full license and applicable dependency notices before redistribution.

## Distribution

Validated Linux release artifacts are generated with:

```sh
bun run release:local
```

This runs the unit tests and lint, builds the preview AppImage and DEB, then
writes them with a `SHA256SUMS` file to `release/`. It does not build RPM or
Flatpak; use `npm run build:rpm` or `npm run build:flatpak` for those.

Tags matching the application version (for example `v1.3.14`) run the release
gate in GitHub Actions on x86_64 and attach the verified artifacts to the
GitHub Release automatically.

## Development & Update Cycle

Liney follows a continuous, production-based development workflow. Updates may be released frequently while fixes and improvements are being worked through.

- **Bug fixing:** Reported issues are investigated and changes are implemented.
- **Production testing:** Changes may be tested directly in the production environment rather than in a separate staging environment.
- **Frequent updates:** When updates appear close together, this generally means the fix-test-deploy cycle is ongoing: changes are made, tested in production, adjusted if needed, and deployed again.
- **Iterative fixes:** An issue may need several update cycles before it is fully resolved.

**An update does not guarantee that a reported bug has been completely fixed.** Testing in production also does not guarantee that every bug or regression will be detected. Likewise, **Stable does not mean bug-free**.

<!-- CYTECH_STAR_HISTORY:START -->

## Star History

<a href="https://github.com/Cytech-Team/Liney/stargazers">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Cytech-Team/Liney/refs/heads/master/assets/star-history-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Cytech-Team/Liney/refs/heads/master/assets/star-history-light.svg" />
    <img alt="Star history for Cytech-Team/Liney" src="https://raw.githubusercontent.com/Cytech-Team/Liney/refs/heads/master/assets/star-history-light.svg" width="1100" />
  </picture>
</a>

<sub>Updated automatically from GitHub's dated stargazers. Only currently starred accounts are included.</sub>

<!-- CYTECH_STAR_HISTORY:END -->
