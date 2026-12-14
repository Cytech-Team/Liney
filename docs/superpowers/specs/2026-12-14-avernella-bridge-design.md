# Avernella Bridge Design

**Spec:** user requests in this session — "งั้นทำ avernella module แยกไปเลย", then "ก็ค่อยๆทำแยกออกมา". Decisions made in conversation: build a **separate GPL-3.0 module** around Avernella, gradually; Liney stays TLL-1.1 and is not modified in this phase. Everything below marked "my call" is the author's decision, checked against both codebases.

## Intent

Liney and Avernella each implement LINE's companion protocol, but Avernella (C17, GPL-3.0-or-later) already covers ground Liney does not: native one-to-one calls, an in-app LIFF browser with token injection, screen share, and a protocol surface read from LINE for Android 26.19.0.

This project makes the reusable part of that work available to Liney's ecosystem **without contaminating Liney's licence** and **without forking Avernella**: a small, separately distributed GPL-3.0 program that starts Avernella's existing worker and exposes a narrow, versioned API (CLI + library + JSON over stdio/IPC). Liney integration is explicitly a later, separate decision.

## What Avernella Is (evidence)

- `novesce/avernella`, GPL-3.0-or-later (`LICENSE`; README says "version 3 or later").
- Native Linux client in C17 with SDL2, Cairo, Pango, GLib, json-c, libcurl, OpenSSL 3. GCC 12+ only; kernel code style (`CLAUDE.md`).
- One executable, two processes: the UI (`ui.c` and `ui_*.c`) and `avernella --worker` (`main.c` → `worker()`). The UI starts the worker and talks to it over the worker's stdin/stdout (`docs/en/architecture.md`).
- Worker input: one JSON object per line, `{id:int, method:string, params:object}`; replies `{id, result}` or `{id, error:string}`; events are JSON objects with `event` and no `id` (`src/main.c` `handle()`, `line_emit()`, `line_event()`; `src/pair.c` emits `{"event":"qr","url":...}`).
- Worker output: newline-terminated JSON via `line_wire_send()`; a reply may carry one SCM_RIGHTS descriptor for a media lease (`src/media_io.c`, `src/media_io.h`).
- `dispatch()` in `src/main.c` exposes **142 methods** (counted from the `strcmp(method, ...)` table): `chats`, `friends`, `send`, `sendFile`, `callStart`/`callAccept`/`callFrame`/`callEnd`, `liffView`, `photo`, `history`, `square*`, `shared*`, and more. It is a UI backend, not a library API.
- There is no `libavernella` target and no public ABI; `make` builds the program only.
- LIFF: `liffView {url, chat?}` calls `issueLiffView` on `/LIFF1` and returns a page object whose URL already carries the LIFF tokens in the fragment (`src/liff.c`; `docs/en/liff.md`).
- Own state: `~/.local/state/avernella`, its own keyring, a Key Vault broker, Landlock/seccomp sandbox, and its own session file format.

## Hard Constraints

1. **One desktop session per LINE account.** Avernella's README: "Approval may replace an existing desktop session." LINE's own help says a PC is a sub device and a second login replaces the first. A bridge cannot run side by side with a signed-in Liney; the two would fight over the session.
2. **GPL-3.0-or-later vs TLL-1.1.** TLL-1.1 §3.3 forbids distributing a combined package whose component licences conflict. GPL-3.0 requires a combined work to be GPL. Only a genuinely separate program, communicating over a documented IPC boundary, keeps both licences intact (TLL §3.2; GPLv3 §5 aggregate).
3. **The worker protocol is internal and unversioned.** It is shaped for Avernella's own UI (`open_conversation`, history cache, image queue, media leases). Upstream can change it at any commit.
4. **Media leases need file descriptors.** `line_wire_send` passes SCM_RIGHTS descriptors. Over plain pipes a parent receives the JSON but not the descriptor, so image/video/voice bytes are unavailable in Phase 1.
5. **Separate authentication.** The worker signs in through its own QR/email flow and stores its own session; it cannot reuse Liney's SQLite or LINEJS session.

## Approaches Considered

- **A. Clean-room LIFF window inside Liney** — `issueLiffToken` → launch URL → Electron `BrowserWindow` with a document-start script. Solves polls and LINE-app links with no GPL and no second session. Rejected **for this project** because the user chose the Avernella module; it remains the recommended Liney-side fix for polls and is not blocked by this work.
- **B. Binary bridge (chosen)** — a separate GPL-3.0 program that spawns the upstream `avernella --worker` and exposes a narrow API. No Avernella code is copied in this phase; the boundary is the process and the JSON protocol.
- **C. C extraction into a library** — pull `thrift.c`, `transport.c`, `sealing.c`, `obs_http.c` into `libavernella` with a stable C API, then wrap it. Deferred: it multiplies maintenance and licence surface; only start it if Phase 1 cannot reach a needed method. It stays inside the GPL repository.

## Goals (Phase 1)

- A standalone repository `avernella-bridge` under GPL-3.0-or-later, with SPDX headers and a README that states the separate-program boundary.
- Discover the upstream binary: `AVERNELLA_BIN`, then `avernella` on `PATH`, then `/usr/local/bin/avernella`; refuse Avernella < 0.1.
- A worker client: spawn `--worker`, newline-JSON codec with a line-size cap, request ids, per-request timeout, event stream, orderly shutdown, and a bounded restart policy.
- Relay sign-in without persisting secrets: `login` starts QR pairing; `{"event":"qr","url":...}` is rendered in the terminal (or emitted as JSON with `--json`); nothing is written to disk.
- Read-only calls: `chats`, `friends`, `myProfile`, and `liffView`.
- CLI: `doctor`, `login`, `logout`, `chats`, `friends`, `me`, `liff <url> [--chat <id>]`, `events`.
- Tests that need no LINE account: a fake worker script that speaks the protocol, plus unit tests for framing, timeouts, error mapping, shutdown and redaction.
- Documentation: protocol summary, security notes, and the licence boundary.

## Non-Goals

- Replacing LINEJS in Liney, or changing Liney's engine, UI, SQLite, outbox or calls.
- Running while Liney is signed in.
- Sending messages, uploading media, calls, screen share, OpenChat, or the Square surface.
- Bundling an `avernella` binary into Liney's AppImage/DEB/RPM.
- Copying Avernella source into Liney or into the Liney repository.
- A stable upstream API guarantee; the bridge pins what it supports.

## Anti-Goals

- Never log or persist QR payloads, LIFF access tokens, session tokens, message contents or profile data.
- Never print a LIFF launch URL (tokens live in its fragment) to stdout by default; write it to a `0600` file when asked.
- Never auto-login, auto-replace a desktop session, or retry an auth refusal.
- Never present the bridge as usable at the same time as a signed-in Liney.
- Never claim GPL isolation while linking Avernella code into one process or shipping one combined binary.

## Design

### Repository and licence

Separate repository `avernella-bridge` (my call), not a folder inside Liney. The Liney repository and its build outputs stay TLL-1.1 and contain no GPL code. The bridge's LICENSE is GPL-3.0-or-later; `NOTICE` names Avernella and states that the bridge is an independent program that starts it, not a derivative of its UI.

### Process model

```
CLI / library (this repo, GPL-3.0)        upstream Avernella (GPL-3.0, unmodified)
┌──────────────────────────────┐          ┌──────────────────────────────┐
│ argv / stdin                 │  spawn   │ avernella --worker            │
│  → newline JSON requests  ───┼─────────▶│ stdin                         │
│  ◀── newline JSON replies ───┼──────────│ stdout                        │
│  ◀── events {event:...}  ────┼──────────│ (stderr = diagnostics)        │
└──────────────────────────────┘          └──────────────────────────────┘
```

The bridge never links Avernella. It is a parent process with two pipes. A future Liney integration would use the same boundary (a socket), not a shared library.

### Wire handling

- Requests: `{"id":1,"method":"chats","params":{}}` + `\n`. Ids are per-process integers; one in flight per id; replies are matched by id and an unmatched reply is an error event, not a crash.
- Replies: `{"id":1,"result":{...}}` or `{"id":1,"error":"..."}`. An empty result means success with no value.
- Events: `{"event":"qr","url":"..."}`; the command that triggered them decides how to render.
- Line cap: 8 MiB (my call). A longer line fails the request and kills the worker, because a desynchronised stream is worse than a restart.
- Timeouts: 20 s default. `login` never times out (the user may take minutes to scan); it ends on success, refusal, child exit or `Ctrl+C`. On any other timeout the bridge sends `SIGTERM`, waits 3 s, then `SIGKILL`, and reports a typed timeout.
- Stderr is captured into a bounded ring (last 64 lines), never echoed with payload data.

### Narrow method surface (Phase 1)

| Bridge call | Worker method(s) | Notes |
|---|---|---|
| `doctor` | `--help` (no worker) + spawn probe | version, path, hash, state dir present |
| `login` | `login` | QR event relayed; loop ends on success/refusal |
| `logout` | `logout` | does not touch Liney |
| `chats` | `chats` | read-only directory |
| `friends` | `friends` | read-only |
| `me` | `myProfile` | read-only |
| `liff` | `liffView` | returns launch URL + size + app name |
| `events` | — | prints events as JSON, for debugging |

Every other method in `dispatch()` is out of scope until a spec says otherwise.

### CLI behaviour

- `avernella-bridge doctor [--json]` — binary path, `--help` output, SHA-256, whether `--worker` starts and answers `{"method":"trim_memory"}` within 5 s, and the state directory.
- `avernella-bridge login` — prints the QR as blocks in the terminal (no image), then status lines; `Ctrl+C` ends the child.
- `avernella-bridge liff <url> --chat <id> --out page.url` — calls `liffView`, writes the launch URL to a new `0600` file (refuses to overwrite), prints only the host and app name.
- `avernella-bridge --json ...` — machine-readable output for a future Liney integration; JSON never contains tokens (the `liff` URL is the exception and only with `--out`).

### Security

- Child environment is reduced to `HOME`, `PATH`, `XDG_*`, `LANG`, `LC_*`; credentials are never injected.
- The bridge does not read Avernella's session file, keyring or state.
- QR URLs and LIFF launch URLs are treated as secrets: redaction tests cover both.
- The bridge sends nothing to LINE; it only speaks to the child process.

### Testing

- `tests/fake-worker.ts` — a script that implements the framing, replies to `chats`/`myProfile`/`liffView`, emits a `qr` event, and can be told to hang, crash or desynchronise.
- Unit tests: framing (split lines, CRLF, oversized line), id matching, timeout kill path, restart policy, redaction, `0600` file creation, `doctor` on a missing binary.
- Manual live check (not CI): QR sign-in against a real account, `chats`, one LIFF URL. Documented as manual because it needs an account and replaces a desktop session.

### Version pinning and drift

- `README` pins the tested upstream commit and date.
- `doctor` prints the upstream commit only when the binary reports it; otherwise the SHA-256 so a user can identify the build.
- The protocol table above is the compatibility contract. A method that disappears fails loudly with `UNSUPPORTED_BY_AVERNELLA`.

### Distribution

- Source repository; users build/install Avernella themselves (its README covers `make && sudo make install`).
- The bridge is not shipped inside Liney artifacts. If it is ever shipped alongside them, it must remain a separate executable with GPL notices and corresponding source, and this spec must be revisited.
- Phase 2 (Liney integration) is a separate spec, because it also decides Liney's licence future and which engine wins.

## Phases

1. **P1 (this spec):** standalone responder + CLI + tests, no Liney changes.
2. **P2 (separate spec):** decide how Liney uses it — full engine replacement (Liney becomes GPL-3.0-compatible) or nothing. Not started.
3. **P3 (separate spec):** C extraction into `libavernella` if P1 hits a method the worker does not expose.

## Risks

- **Upstream protocol drift** — pinned commit, fake-worker tests, loud failures.
- **Session replacement** — the bridge is a second desktop login. Documented; `login` warns before pairing.
- **Sandbox/vault surprises** — the worker starts a vault broker and applies Landlock/seccomp; a spawn under a different parent may behave differently. `doctor` and P1's first manual run exist to surface this before any Liney work.
- **Licence boundary erosion** — any future "just call the function directly" change moves the work into combined-work territory. The anti-goals are the guard.
- **Account risk** — same as any third-party client; noted in the README.

## My Calls (check these while reading)

- Separate repository, not a package inside Liney.
- TypeScript on Node 22, `bun test` — matches Liney's tooling and keeps the bridge small.
- No Avernella binary redistribution.
- No code extraction in P1.
- 8 MiB line cap, 20 s default timeout, 3 s SIGTERM grace.
- `--json` output never carries tokens; the LIFF URL only goes to a `0600` file.
