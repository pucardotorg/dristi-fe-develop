/**
 * Plain text from a fragment of stored HTML — for a value the backend keeps as rich text
 * (a prayer, a notice) that a summary shows as prose rather than as a document.
 *
 * Block boundaries become line breaks so "(a) … (b) …" does not run together, every
 * remaining tag is dropped, and the common HTML entities are decoded. Regex-based rather
 * than DOM-based so it runs the same on the server, in a test, and in the browser.
 */
export function htmlToText(html: string): string {
  if (!html) return "";
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(?:p|div|li|h[1-6]|tr)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  const decoded = withBreaks
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
  return decoded
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}
