import { describe, expect, test } from "bun:test";
import { retryTransient } from "./retry";

function transient(error: Error): boolean {
  return error.message.includes("status=404");
}

describe("retryTransient", () => {
  test("retries a transient failure and returns the successful result", async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const result = await retryTransient(async () => {
      calls += 1;
      if (calls < 3) throw new Error("Request internal failed: status=404");
      return "ok";
    }, {
      attempts: 3,
      baseDelayMs: 10,
      shouldRetry: transient,
      sleep: async (ms) => { sleeps.push(ms); },
    });

    expect(result).toBe("ok");
    expect(calls).toBe(3);
    expect(sleeps).toEqual([10, 20]);
  });

  test("rethrows a non-transient failure without another attempt", async () => {
    let calls = 0;
    await expect(retryTransient(async () => {
      calls += 1;
      throw new Error("NOT_AUTHORIZED_DEVICE");
    }, { attempts: 3, shouldRetry: transient, sleep: async () => undefined }))
      .rejects.toThrow("NOT_AUTHORIZED_DEVICE");
    expect(calls).toBe(1);
  });

  test("stops after the configured attempts", async () => {
    let calls = 0;
    const retries: number[] = [];
    await expect(retryTransient(async () => {
      calls += 1;
      throw new Error("Request internal failed: status=404");
    }, {
      attempts: 3,
      baseDelayMs: 1,
      shouldRetry: transient,
      onRetry: (_error, attempt) => { retries.push(attempt); },
      sleep: async () => undefined,
    })).rejects.toThrow("status=404");

    expect(calls).toBe(3);
    expect(retries).toEqual([1, 2]);
  });

  test("does not retry by default", async () => {
    let calls = 0;
    await expect(retryTransient(async () => {
      calls += 1;
      throw new Error("status=404");
    })).rejects.toThrow("status=404");
    expect(calls).toBe(1);
  });
});
