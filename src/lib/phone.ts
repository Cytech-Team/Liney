/**
 * Phone number normalisation for "add friend by phone number".
 * LINE's lookup wants E.164 (+<country><number>); the library does no
 * normalisation, so it lives here.
 */
const DIAL_CODE_BY_LANGUAGE: Record<string, string> = { th: "66", "zh-TW": "886" };

export function defaultDialCode(language: string): string {
  return DIAL_CODE_BY_LANGUAGE[language] ?? "";
}

/** Returns an E.164 string, or null when the input cannot be normalised. */
export function normalizePhoneE164(input: string, defaultDial = ""): string | null {
  const trimmed = String(input ?? "").trim();
  if (!trimmed || !/^[+\d\s().-]+$/.test(trimmed)) return null;
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    // already international
  } else if (trimmed.startsWith("00")) {
    digits = digits.slice(2);
  } else if (defaultDial && digits.startsWith("0")) {
    digits = defaultDial + digits.replace(/^0+/, "");
  } else if (defaultDial && digits.startsWith(defaultDial) && digits.length > defaultDial.length + 6) {
    // e.g. 66812345678 typed without the plus
  } else {
    return null;
  }
  if (!/^[1-9]\d{6,14}$/.test(digits)) return null;
  return `+${digits}`;
}
