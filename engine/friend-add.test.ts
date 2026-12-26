import { describe, expect, test } from "bun:test";
import { addFriendByUserIdResolved, findContactBySearchIdOrTicketV3 } from "./linejs/adapter";

function fakeClient(v3Error?: string) {
  const calls: Array<[string, unknown]> = [];
  const client = {
    base: {
      relation: {
        findContactBySearchIdOrTicketV3: async (options: unknown) => {
          calls.push(["v3", options]);
          if (v3Error) throw new Error(v3Error);
          return { mid: "u-v3" };
        },
        addFriendByMid: async (options: unknown) => { calls.push(["add", options]); },
      },
      talk: {
        findContactByUserid: async (options: unknown) => { calls.push(["talk", options]); return { mid: "u-talk" }; },
      },
    },
  };
  return { client: client as any, calls };
}

describe("add friend by LINE ID", () => {
  test("falls back to the Talk lookup when V3 is not allowed", async () => {
    const { client, calls } = fakeClient("API method not capable: 'findContactBySearchIdOrTicketV3'");
    expect(await findContactBySearchIdOrTicketV3(client, "@shop")).toEqual({ mid: "u-talk" });
    expect(calls).toEqual([["v3", { searchId: "@shop" }], ["talk", { searchId: "@shop" }]]);
  });

  test("keeps other lookup errors", async () => {
    const { client, calls } = fakeClient("not found");
    await expect(findContactBySearchIdOrTicketV3(client, "nobody")).rejects.toThrow("not found");
    expect(calls).toHaveLength(1);
  });

  test("adds the resolved contact without searching again", async () => {
    const { client, calls } = fakeClient();
    await addFriendByUserIdResolved(client, "u-talk", "someone");
    expect(calls).toEqual([["add", {
      mid: "u-talk",
      reference: '{"screen":"friendAdd:idSearch","spec":"native"}',
      trackingMetaType: 3,
      trackingMetaHint: "someone",
    }]]);
  });
});
