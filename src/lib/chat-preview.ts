import type { InlineEmoji } from "./inline-emoji";

export type ChatPreviewPart =
  | { type: "text"; text: string }
  | { type: "emoji"; emoji: InlineEmoji };

/**
 * Splits a sidebar preview into text and LINE emoji images. Ranges that do
 * not fit the preview text are ignored so a stale payload can never replace
 * the wrong characters.
 */
export function chatPreviewParts(text: unknown, emoji?: InlineEmoji[] | null): ChatPreviewPart[] {
  const source = String(text ?? "");
  const ranges = (Array.isArray(emoji) ? emoji : [])
    .filter((item) => Number.isInteger(item?.start) && Number.isInteger(item?.end)
      && item.start >= 0 && item.end > item.start && item.end <= source.length)
    .sort((left, right) => left.start - right.start);
  const parts: ChatPreviewPart[] = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) continue;
    if (range.start > cursor) parts.push({ type: "text", text: source.slice(cursor, range.start) });
    parts.push({ type: "emoji", emoji: range });
    cursor = range.end;
  }
  if (cursor < source.length) parts.push({ type: "text", text: source.slice(cursor) });
  return parts;
}
