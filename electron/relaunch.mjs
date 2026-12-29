import { spawn } from "node:child_process";

/**
 * Start this app again once `pid` has exited. Not app.relaunch(): Chromium
 * starts that copy with no_new_privs, so its next `pkexec` update fails with
 * "pkexec must be setuid root". Waiting keeps two engines off one LINE session.
 */
export function relaunchAfterExit({ pid = process.pid, command = process.execPath, args = process.argv.slice(1) } = {}) {
  const script = 'while kill -0 "$1" 2>/dev/null; do sleep 0.2; done; shift; exec "$@"';
  spawn("/bin/sh", ["-c", script, "sh", String(pid), command, ...args], { detached: true, stdio: "ignore" }).unref();
}
