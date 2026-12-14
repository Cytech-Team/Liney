# Avernella Bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A separate GPL-3.0 module that starts Avernella's worker and exposes a typed, testable API plus a CLI.

**Architecture:** The bridge is a parent process that spawns `avernella --worker` and speaks newline-delimited JSON over its stdin/stdout. Nothing links Avernella; the process boundary is the licence boundary. A decoder, a request/response client, a narrow API and a CLI are built in that order, each covered by a fake worker.

**Tech Stack:** TypeScript on Node 22 (ESM), `bun test` for tests, `bun build --target=node` for the published CLI, zero runtime dependencies.

**Spec:** `/home/namkrub/liney/docs/superpowers/specs/2026-12-14-avernella-bridge-design.md`

## Global Constraints

- Licence: GPL-3.0-or-later for every file, SPDX header `GPL-3.0-or-later`; repo is `/home/namkrub/avernella-bridge`.
- No Avernella source is copied; only the protocol facts in the spec.
- Line cap 8 MiB; default request timeout 20 s; `login` has no timeout; SIGTERM then 3 s then SIGKILL.
- Never log or persist QR payloads, LIFF launch URLs, tokens, message contents or profile data. LIFF URL only to a new `0600` file.
- Node 22, ESM, no runtime dependencies. `bun test` must pass offline.
- Phase 1 methods only: `login`, `logout`, `chats`, `friends`, `myProfile`, `liffView`, `trim_memory`.

## Review Focus

- A worker that writes a single line larger than the cap must fail the request and stop the child, never grow memory or resync.
- A timed-out request must leave no child behind and must reject every waiter.
- A reply whose id matches nothing must be surfaced as a protocol error, not silently dropped.
- A missing or too-old Avernella binary must produce an actionable message, not a spawn ENOENT stack.
- Login output must never print the QR URL in `--json` mode or write it anywhere.

---

### Task 1: Repository scaffold and line codec

**Files:**
- Create: `package.json`, `tsconfig.json`, `.gitignore`, `LICENSE`, `NOTICE`, `README.md`
- Create: `src/protocol.ts`, `tests/protocol.test.ts`

**Interfaces:**
- Produces: `MAX_LINE_BYTES`, `encodeRequest(id: number, method: string, params?: Record<string, unknown>): string`, `class LineDecoder { push(chunk: Buffer): string[]; }`, `type WorkerReply = { id: number; result?: unknown; error?: string }`, `type WorkerEvent = { event: string; [key: string]: unknown }`.

- [ ] **Step 1: Initialise the repo and licence files** — `git init`, GPL-3.0 text from gnu.org, `package.json` with `"type": "module"`, scripts `test`, `build`, `typecheck`.
- [ ] **Step 2: Write the failing test** — split lines across chunks, CRLF trimming, empty lines ignored, a line over 8 MiB throws `LineTooLongError`, and `encodeRequest` emits one trailing newline.
- [ ] **Step 3: Run it** — `bun test tests/protocol.test.ts` fails with module not found.
- [ ] **Step 4: Implement `src/protocol.ts`** — a `Buffer` accumulator, `indexOf(0x0a)` loop, cap check before and after append.
- [ ] **Step 5: Run it** — passes.
- [ ] **Step 6: Commit** — `chore: scaffold avernella-bridge with the line codec`.

### Task 2: Binary discovery and doctor probe

**Files:**
- Create: `src/discovery.ts`, `tests/discovery.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `type BinaryInfo = { path: string; version: string; sha256: string }`, `discoverBinary(env?: NodeJS.ProcessEnv): string` (throws `AvernellaNotFoundError`), `readVersion(path: string): Promise<string>` (parses `avernella X.Y` from `--help`), `assertSupported(version: string): void` (rejects < 0.1).

- [ ] **Step 1: Write the failing test** — env override wins; PATH lookup; missing binary message; `--help` parsing; `0.0.9` rejected, `0.1` accepted.
- [ ] **Step 2: Run it** — fails.
- [ ] **Step 3: Implement `src/discovery.ts`** — `existsSync` + `X_OK`, walk `PATH`, `execFile` for help, `createHash("sha256")` stream.
- [ ] **Step 4: Run it** — passes.
- [ ] **Step 5: Commit** — `feat: discover and validate the avernella binary`.

### Task 3: Worker client

**Files:**
- Create: `src/worker.ts`, `tests/worker.test.ts`, `tests/fake-worker.ts`

**Interfaces:**
- Consumes: `encodeRequest`, `LineDecoder`, `WorkerReply`.
- Produces: `class AvernellaWorker { constructor(options: { binary: string; env?: NodeJS.ProcessEnv; lineTimeoutMs?: number }); start(): Promise<void>; call<T>(method: string, params?: Record<string, unknown>, options?: { timeoutMs?: number }): Promise<T>; onEvent(listener: (event: WorkerEvent) => void): () => void; stop(): Promise<void>; readonly pid: number | undefined; }` and `AvernellaWorkerError` with `code: "TIMEOUT" | "EXIT" | "PROTOCOL" | "WORKER"`.

- [ ] **Step 1: Write the failing test** — fake worker echoes `result`; `{error}` maps to `WORKER`; an event reaches `onEvent`; a hanging method rejects `TIMEOUT` and the child exits; an unknown id raises `PROTOCOL`; an oversized line kills the child; `stop()` is idempotent.
- [ ] **Step 2: Run it** — fails.
- [ ] **Step 3: Implement `src/worker.ts`** — spawn with `stdio: ["pipe","pipe","pipe"]`, pending map keyed by id, one timer per request, `kill("SIGTERM")` + 3 s + `SIGKILL`, reject all on exit, stderr ring of 64 lines.
- [ ] **Step 4: Run it** — passes.
- [ ] **Step 5: Commit** — `feat: spawn and drive the avernella worker`.

### Task 4: Narrow API and sign-in relay

**Files:**
- Create: `src/api.ts`, `tests/api.test.ts`

**Interfaces:**
- Consumes: `AvernellaWorker`.
- Produces: `class AvernellaBridge { constructor(worker: AvernellaWorker); doctor(): Promise<DoctorReport>; login(onQr: (url: string) => void): Promise<void>; logout(): Promise<void>; chats(): Promise<unknown>; friends(): Promise<unknown>; me(): Promise<unknown>; liffView(url: string, chat?: string): Promise<{ url: string; size?: string; name?: string }>; }`.

- [ ] **Step 1: Write the failing test** — `login` relays `qr` events to the callback and resolves when the worker replies; `liffView` returns the page object; `doctor` calls `trim_memory` and reports the version.
- [ ] **Step 2: Run it** — fails.
- [ ] **Step 3: Implement `src/api.ts`** — thin method mapping, one `onEvent` subscription for `qr`, no retries.
- [ ] **Step 4: Run it** — passes.
- [ ] **Step 5: Commit** — `feat: expose the phase-1 bridge API`.

### Task 5: CLI

**Files:**
- Create: `src/cli.ts`, `bin/avernella-bridge.mjs`, `tests/cli.test.ts`

**Interfaces:**
- Consumes: `AvernellaBridge`, `discoverBinary`.
- Produces: `runCli(argv: string[], io: { stdout: (s: string) => void; stderr: (s: string) => void }): Promise<number>` and the `doctor | login | logout | chats | friends | me | liff | events` commands, `--json` on every command.

- [ ] **Step 1: Write the failing test** — `doctor` prints path/version; `--json` is valid JSON; `liff --out` creates a `0600` file and refuses to overwrite; `login --json` never contains the QR URL; unknown command exits 2.
- [ ] **Step 2: Run it** — fails.
- [ ] **Step 3: Implement `src/cli.ts`** — a hand-rolled parser (no dependencies), the `--out` writer with `mode: 0o600, flag: "wx"`, and terminal QR rendering as block characters.
- [ ] **Step 4: Run it** — passes.
- [ ] **Step 5: Commit** — `feat: add the avernella-bridge CLI`.

### Task 6: Build, documentation and real-binary smoke

**Files:**
- Modify: `README.md`, `package.json`
- Create: `docs/protocol.md`, `docs/security.md`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Add the build** — `bun build src/cli.ts --target=node --outfile dist/cli.mjs`; `node dist/cli.mjs --help` exits 0.
- [ ] **Step 2: Document the protocol table and security rules**, including the licence boundary and the single-PC-session warning.
- [ ] **Step 3: Build Avernella from source** and run `node dist/cli.mjs doctor --json` against the real binary; record the output in the README as the manual smoke result.
- [ ] **Step 4: Run the whole suite** — `bun test && bunx tsc --noEmit`.
- [ ] **Step 5: Commit** — `docs: publish the bridge protocol and smoke result`.
