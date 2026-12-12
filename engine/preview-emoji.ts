export type PreviewEmoji = {
  start: number;
  end: number;
  productId: string;
  sticonId: string;
  resourceType: string;
};

const ASSET_ID = /^[0-9A-Za-z]{1,32}$/;

function replacementPayload(raw: unknown): unknown {
  let source = raw;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return undefined;
    }
  }
  const metadata = (source as { contentMetadata?: Record<string, unknown> } | undefined)?.contentMetadata;
  let replace: unknown = metadata?.REPLACE ?? metadata?.replace;
  if (typeof replace === "string") {
    try {
      replace = JSON.parse(replace);
    } catch {
      return undefined;
    }
  }
  return replace;
}

/**
 * Reads the LINE emoji ranges that a sidebar preview may draw as images.
 *
 * LINE sends emoji as placeholder text (for example "(pleading Moon)") plus
 * contentMetadata.REPLACE carrying the UTF-16 range and the sticon asset.
 * compactPreview collapses whitespace, which shifts those ranges, so only a
 * message made of nothing but emoji is accepted; partial ranges are dropped
 * rather than guessed.
 */
export function previewEmojiFromRaw(text: unknown, raw: unknown): PreviewEmoji[] {
  const source = String(text ?? "");
  if (!source) return [];
  const replace = replacementPayload(raw);
  const resources = (replace as { sticon?: { resources?: unknown } } | undefined)?.sticon?.resources;
  if (!Array.isArray(resources)) return [];
  const ranges: PreviewEmoji[] = [];
  for (const entry of resources) {
    const record = (entry ?? {}) as Record<string, unknown>;
    const start = Number(record.S);
    const end = Number(record.E);
    const productId = String(record.productId ?? "").trim();
    const sticonId = String(record.sticonId ?? "").trim();
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) continue;
    if (!ASSET_ID.test(productId) || !ASSET_ID.test(sticonId)) continue;
    ranges.push({
      start,
      end,
      productId,
      sticonId,
      resourceType: String(record.resourceType ?? "STATIC") || "STATIC",
    });
  }
  ranges.sort((left, right) => left.start - right.start);
  let cursor = 0;
  for (const range of ranges) {
    if (range.start !== cursor || range.end > source.length) return [];
    cursor = range.end;
  }
  return cursor === source.length ? ranges : [];
}
