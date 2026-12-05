/** WiseNET timestamps are ISO-8601, except one published value with an extra hyphen. */
export function parseWiseNetTime(raw: string): { ms: number; repaired: boolean } {
  const original = raw.trim();
  let text = original;
  let repaired = false;
  if (text.length >= 12 && text[10] === "-" && text[11] === "T") {
    text = text.slice(0, 10) + text.slice(11);
    repaired = true;
  }
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) {
    throw new Error(`Unparseable WiseNET timestamp: ${original}`);
  }
  return { ms, repaired };
}
