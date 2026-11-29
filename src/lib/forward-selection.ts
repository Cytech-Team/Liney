import type { Chat } from "../data/mock";

export type ForwardCandidate = {
  id: string;
  name: string;
  kind: Chat["kind"];
  subtitle?: string;
};

export function forwardCandidates(
  chats: Chat[],
  friends: Chat[],
  options: { currentChatId: string; showOpenChat: boolean },
): ForwardCandidate[] {
  const seen = new Set<string>();
  const items: ForwardCandidate[] = [];
  for (const chat of [...friends, ...chats]) {
    if (!chat?.id || seen.has(chat.id)) continue;
    if (chat.id === options.currentChatId) continue;
    if (chat.kind === "openchat" && !options.showOpenChat) continue;
    seen.add(chat.id);
    items.push({
      id: chat.id,
      name: chat.name,
      kind: chat.kind,
      ...(chat.subtitle ? { subtitle: chat.subtitle } : {}),
    });
  }
  return items;
}

export function filterForwardCandidates(items: ForwardCandidate[], query: string): ForwardCandidate[] {
  const needle = query.trim().toLocaleLowerCase("th");
  if (!needle) return items;
  return items.filter((item) => `${item.name} ${item.subtitle ?? ""}`.toLocaleLowerCase("th").includes(needle));
}

export function toggleForwardTarget(selected: string[], chatId: string): string[] {
  if (!chatId) return selected;
  return selected.includes(chatId) ? selected.filter((id) => id !== chatId) : [...selected, chatId];
}
