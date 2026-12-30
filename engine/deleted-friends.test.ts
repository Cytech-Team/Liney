import { expect, test } from "bun:test";
import { canAddContact, contactsByDeletion } from "./deleted-friends";

test("offers to add only contacts that are neither friends nor blocked", () => {
  for (const status of [undefined, 0, 3, 5, "RECOMMEND", "DELETED"]) expect(canAddContact(status)).toBe(true);
  for (const status of [1, 2, 4, 6, "FRIEND", "DELETED_BLOCKED"]) expect(canAddContact(status)).toBe(false);
});

test("splits removed contacts from friends and skips unknown ones", async () => {
  const status: Record<string, unknown> = { a: "FRIEND", b: "DELETED", c: 6 };
  const result = await contactsByDeletion(["a", "b", "c", "d"], async (batch) => ({
    contacts: Object.fromEntries(batch.filter((mid) => mid in status).map((mid) => [mid, { contact: { status: status[mid] } }])),
  }));
  expect(result).toEqual({ deleted: ["b", "c"], active: ["a"] });
});

test("a failed lookup marks nobody", async () => {
  expect(await contactsByDeletion(["a"], async () => { throw new Error("offline"); })).toEqual({ deleted: [], active: [] });
});
