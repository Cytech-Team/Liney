import { expect, test } from "bun:test";
import { findContactByPhoneV3 } from "./adapter";

test("phone lookup falls back to the legacy Talk API when V3 is not capable", async () => {
  const calls: string[] = [];
  const client: any = {
    base: {
      relation: { findContactByPhoneV3: async () => { calls.push("v3"); throw new Error("API method not capable: 'findContactByPhoneV3'"); } },
      talk: { findContactsByPhone: async (v: { phones: string[] }) => { calls.push("legacy"); return { [v.phones[0]]: { mid: "u1" } }; } },
    },
  };
  expect(await findContactByPhoneV3(client, "+66800000000")).toEqual({ mid: "u1" });
  expect(calls).toEqual(["v3", "legacy"]);
});

test("other phone lookup errors are not swallowed", async () => {
  const client: any = { base: { relation: { findContactByPhoneV3: async () => { throw new Error("boom"); } }, talk: {} } };
  await expect(findContactByPhoneV3(client, "+66800000000")).rejects.toThrow("boom");
});
