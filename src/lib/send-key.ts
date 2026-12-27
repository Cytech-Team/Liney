/** Which key sends a chat message. Shift+Enter is always a new line. */
export type SendKey = "enter" | "ctrl-enter" | "alt-enter";

export function isSendShortcut(
  sendKey: SendKey,
  event: { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean },
): boolean {
  if (event.key !== "Enter" || event.shiftKey) return false;
  if (sendKey === "ctrl-enter") return event.ctrlKey || event.metaKey;
  if (sendKey === "alt-enter") return event.altKey;
  return true;
}
