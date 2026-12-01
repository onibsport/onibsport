/**
 * The share-image designs (see lib/shareCard.tsx for how each one looks).
 * Kept apart from the renderer so the editor can import the list without
 * pulling in the image code.
 */
export const SHARE_DESIGNS = ["classic", "breaking", "transfer", "quote"] as const;
export type ShareDesign = (typeof SHARE_DESIGNS)[number];

export const SHARE_DESIGN_LABELS: Record<ShareDesign, string> = {
  classic: "Classic",
  breaking: "Breaking",
  transfer: "Transfer",
  quote: "Quote",
};

export function isShareDesign(value: unknown): value is ShareDesign {
  return typeof value === "string" && (SHARE_DESIGNS as readonly string[]).includes(value);
}

/**
 * The story's pull quote for the quote design: its first "> " line, with a
 * trailing "— Name" (or "- Name") taken as the speaker. Null when the story has
 * no quote, so the editor only offers the quote design when there is one.
 */
export function pullQuote(body: string): { text: string; by?: string } | null {
  const line = body
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.startsWith(">"));
  if (!line) return null;
  const raw = line.replace(/^>\s*/, "").trim();
  const match = raw.match(/^(.*?)\s*[—–-]{1,2}\s*([^—–\-"“”]{2,40})$/);
  const text = (match ? match[1] : raw).replace(/^["“”']+|["“”']+$/g, "").trim();
  if (text.length < 8) return null;
  return match ? { text, by: match[2].trim() } : { text };
}
