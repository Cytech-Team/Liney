import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Loading an Official Account rebuilds every list derived from the chat directory,
// so the message loader must not depend on one of those lists by identity.
test("the message loader does not re-run when a chat list is rebuilt", () => {
  const source = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const loader = source.slice(source.indexOf('.request<LiveMessageResult[]>("message.list"'));
  const deps = loader.match(/return \(\) => window\.clearTimeout\(timer\);\s*\}, \[([^\]]*)\]\);/)?.[1];
  expect(deps).toContain("activeChatId");
  expect(deps).not.toMatch(/\b(callChats|allChats|liveChats|officialAccountChats|activePool)\b/);
});
