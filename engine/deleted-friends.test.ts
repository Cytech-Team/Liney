import { expect, test } from "bun:test";
import { contactsByDeletion } from "./deleted-friends";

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
