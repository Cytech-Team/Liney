export type ChatListSection = "messages" | "friends" | "openchat" | "calls";
export type ChatListKind = "dm" | "group" | "openchat";

/** Only groups and OpenChat rooms can be left from the chat list context menu. */
export function canLeaveChatFromList(section: ChatListSection, kind: ChatListKind): boolean {
  return (section === "messages" || section === "openchat") && (kind === "group" || kind === "openchat");
}
