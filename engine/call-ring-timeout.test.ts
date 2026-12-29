import { afterAll, expect, jest, test } from "bun:test";
import { CallManager, INCOMING_RING_TIMEOUT_MS } from "./call-manager";

// Keep this fake call out of the real diagnostic log. Read at write time, unlike the log path.
const diagnostics = process.env.LINEY_CALL_DIAGNOSTICS;
process.env.LINEY_CALL_DIAGNOSTICS = "0";
afterAll(() => {
  jest.useRealTimers();
  if (diagnostics === undefined) delete process.env.LINEY_CALL_DIAGNOSTICS;
  else process.env.LINEY_CALL_DIAGNOSTICS = diagnostics;
});

test("an unanswered incoming call stops ringing", async () => {
  jest.useFakeTimers();
  const events: string[] = [];
  const calls = new CallManager((event) => events.push(event.type));
  calls.rememberIncoming({ callMid: "call-1", from: "u1", kind: "AUDIO" });
  jest.advanceTimersByTime(INCOMING_RING_TIMEOUT_MS - 1);
  expect(events).toEqual(["call.incoming"]);
  jest.advanceTimersByTime(1);
  jest.useRealTimers();
  await new Promise((done) => setTimeout(done, 20));
  expect(events).toContain("call.ended");
});
