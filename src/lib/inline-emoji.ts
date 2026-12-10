export type InlineEmoji = { start: number; end: number; productId: string; sticonId: string; resourceType: string };

/**
 * LINE sends emoji as a placeholder in the text (for example "(pleading Moon)")
 * plus contentMetadata.REPLACE, whose sticon.resources give the UTF-16 range
 * (S/E) each placeholder covers and the emoji asset to draw there.
 */
export function parseInlineEmoji(text: unknown, raw: unknown): InlineEmoji[] {
  let source = raw;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return [];
    }
  }
  const metadata = (source as { contentMetadata?: Record<string, unknown> } | undefined)?.contentMetadata;
  let replace: unknown = metadata?.REPLACE ?? metadata?.replace;
  if (typeof replace === "string") {
    try {
      replace = JSON.parse(replace);
    } catch {
      return [];
    }
  }
  const resources = (replace as { sticon?: { resources?: unknown } } | undefined)?.sticon?.resources;
  if (!Array.isArray(resources)) return [];
  const length = String(text ?? "").length;
  return resources
    .flatMap((entry): InlineEmoji[] => {
      const record = (entry ?? {}) as Record<string, unknown>;
      const start = Number(record.S);
      const end = Number(record.E);
      const productId = String(record.productId ?? "").trim();
      const sticonId = String(record.sticonId ?? "").trim();
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > length) return [];
      if (!/^[0-9A-Za-z]{1,32}$/.test(productId) || !/^[0-9A-Za-z]{1,32}$/.test(sticonId)) return [];
      return [{ start, end, productId, sticonId, resourceType: String(record.resourceType ?? "STATIC") || "STATIC" }];
    })
    .sort((left, right) => left.start - right.start);
}
