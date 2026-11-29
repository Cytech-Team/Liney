import { expect, test } from "bun:test";
import { filterForwardCandidates, forwardCandidates, toggleForwardTarget } from "../src/lib/forward-selection";

test("friends and chats are deduped and the current chat is hidden", () => {
  const chats = [{ id: "u1", name: "A", kind: "dm" }, { id: "c1", name: "G", kind: "group" }] as any[];
  const friends = [{ id: "u1", name: "A", kind: "dm" }, { id: "u2", name: "B", kind: "dm" }] as any[];
  expect(forwardCandidates(chats, friends, { currentChatId: "c1", showOpenChat: true }).map((item) => item.id)).toEqual(["u1", "u2"]);
});

test("openchat is hidden when the setting is off", () => {
  const chats = [{ id: "o1", name: "Open", kind: "openchat" }] as any[];
  expect(forwardCandidates(chats, [], { currentChatId: "u9", showOpenChat: false })).toEqual([]);
});

test("search matches name and subtitle case-insensitively", () => {
  const items = [{ id: "u1", name: "Nagi", kind: "dm", subtitle: "Design" }] as any[];
  expect(filterForwardCandidates(items, "design")).toHaveLength(1);
  expect(filterForwardCandidates(items, "zzz")).toHaveLength(0);
});

test("toggle adds and removes without duplicates", () => {
  expect(toggleForwardTarget([], "u1")).toEqual(["u1"]);
  expect(toggleForwardTarget(["u1"], "u1")).toEqual([]);
  expect(toggleForwardTarget(["u1"], "u2")).toEqual(["u1", "u2"]);
});
