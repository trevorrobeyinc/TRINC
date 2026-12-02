/**
 * The start of a search hit's text, with its YAML front matter left out and whitespace collapsed.
 *
 * A note's first chunk starts with its front matter, which reads as noise wherever the text is shown; a chunk that
 * is nothing but (unclosed) front matter gives "" so the caller shows no excerpt at all. Shared by the linker's
 * "Semantic Connections" list and the engine's suggestion rationales (2026-12-01: a Copilot agent test showed the
 * rationales were the target notes' front matter).
 */
export function excerptOf(chunk: string | null | undefined, max = 120): string {
  let text = (chunk ?? "").trim();
  if (text.startsWith("---")) {
    const end = text.indexOf("\n---", 3);
    if (end === -1) return "";
    text = text.slice(end + 4);
  }
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}
