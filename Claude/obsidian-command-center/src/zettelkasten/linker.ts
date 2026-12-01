import type { Vault } from "obsidian";
import {
  searchWithRetry,
  type SemanticHit,
  type SemanticSearch,
} from "../semantic-search/semantic-search.ts";
import type { VaultZettelkastenAPI } from "./engine/api.ts";

interface ZkToolResult {
  content?: Array<{ type: string; text: string }>;
  [key: string]: unknown;
}

export interface LinkingResults {
  crossDomain: ZkToolResult | null;
  echoChamber: ZkToolResult | null;
  semantic: ZkToolResult | null;
  orphans: ZkToolResult | null;
  serendipity: ZkToolResult | null;
}

/** No new attempt of the linker's search starts after this much time (one reranked attempt may take up to 45 s). */
export const SEARCH_BUDGET_MS = 90_000;

export interface SemanticLinkingOptions {
  /** The vault's display name, which scopes the search. */
  vault: string;
  threshold: number;
  maxResults: number;
  searchRetries: number;
}

// NOTE (2026-08-20): the stdio-subprocess linking lane (runZettelkastenLinking +
// subprocess/zettelkasten-client.ts) was RETIRED. Since 2026-12-01 the engine runs
// inside Command Center (src/zettelkasten/engine/), so there is no other plugin to
// find: the caller passes its own engine api. runVaultZKLinking is the only linking path.

/**
 * Run the five Zettelkasten analyses on one note and append the "Zettelkasten Graph Intelligence" section to it.
 * The plain semantic-search list ("Semantic Connections") runs concurrently. With search switched off or down it is
 * simply empty, and so are the analyses' related-note lists; the section still lands with whatever the model wrote.
 */
export async function runVaultZKLinking(
  zk: VaultZettelkastenAPI,
  synthesizerText: string,
  synthesizerNotePath: string,
  vault: Vault,
  search: SemanticSearch,
  searchOptions: SemanticLinkingOptions
): Promise<void> {
  const req = {
    noteContent: synthesizerText,
    notePath: synthesizerNotePath,
    options: { limit: 10, batchMode: false, writeReport: false },
  };

  // Start the semantic search concurrently. It is reranked because it is the one search here that applies a score
  // threshold: vault-search's default scores are 1/rank, so "score >= 0.5" would just keep the top two hits
  // (measured 2026-12-01). A reranked search is slow during a full re-index, so all retries share one budget
  // (SEARCH_BUDGET_MS). The note itself is dropped: its own text finds it first once it is indexed.
  const searchPromise: Promise<SemanticHit[]> = (async () => {
    if (!(await search.isHealthy())) return [];
    const hits = await searchWithRetry(
      search,
      synthesizerText.slice(0, 2000),
      { vault: searchOptions.vault, limit: searchOptions.maxResults + 1, rerank: true },
      searchOptions.threshold,
      searchOptions.searchRetries,
      undefined,
      SEARCH_BUDGET_MS
    );
    return hits.filter((h) => h.path !== synthesizerNotePath).slice(0, searchOptions.maxResults);
  })().catch(() => []);

  // Run all 5 analyses in parallel
  const [crossDomain, echoChamber, semantic, orphans, serendipity] =
    await Promise.allSettled([
      zk.crossDomain(req),
      zk.echoChamber(req),
      zk.semanticLinker(req),
      zk.orphanRescue(req),
      zk.serendipity(req),
    ]);

  const results: LinkingResults = {
    crossDomain: wrapVaultZKResult(crossDomain),
    echoChamber: wrapVaultZKResult(echoChamber),
    semantic: wrapVaultZKResult(semantic),
    orphans: wrapVaultZKResult(orphans),
    serendipity: wrapVaultZKResult(serendipity),
  };

  const searchHits = await searchPromise;

  const note = vault.getAbstractFileByPath(synthesizerNotePath);
  if (!note) return;

  const existingContent = await vault.read(note as any);
  const appendix = buildLinkingAppendix(results, searchHits);
  if (appendix) {
    await vault.modify(note as any, existingContent + "\n" + appendix);
  }
}

/**
 * Convert an engine result (Promise.allSettled) into the ZkToolResult shape
 * that buildLinkingAppendix expects.
 */
function wrapVaultZKResult(
  settled: PromiseSettledResult<{ ok: boolean; content: string }>
): ZkToolResult | null {
  if (settled.status === "fulfilled" && settled.value?.ok) {
    return { content: [{ type: "text", text: settled.value.content }] };
  }
  return null;
}

export function buildLinkingAppendix(
  results: LinkingResults,
  searchHits: SemanticHit[]
): string {
  const sections: string[] = [];

  sections.push("\n---\n");
  sections.push("## Zettelkasten Graph Intelligence\n");

  if (results.crossDomain) {
    sections.push("### Cross-Domain Connections\n");
    sections.push(extractText(results.crossDomain));
    sections.push("");
  }

  if (results.echoChamber) {
    sections.push("### Blind Spots & Counter-Evidence\n");
    sections.push(extractText(results.echoChamber));
    sections.push("");
  }

  if (results.semantic) {
    sections.push("### Semantic Relationships\n");
    sections.push(extractText(results.semantic));
    sections.push("");
  }

  if (results.orphans) {
    sections.push("### Orphan Rescue Proposals\n");
    sections.push(extractText(results.orphans));
    sections.push("");
  }

  if (results.serendipity) {
    sections.push("### Serendipitous Connections\n");
    sections.push(extractText(results.serendipity));
    sections.push("");
  }

  // Plain semantic-search connections
  if (searchHits.length > 0) {
    sections.push("### Semantic Connections\n");
    sections.push(
      `> ${searchHits.length} vault notes found via semantic similarity\n`
    );
    for (const r of searchHits) {
      // Link by path and label by the note's own name, never the backend's title (2026-12-01): vault-search
      // reports a note's first heading as its title, which for a Super-Summarize note is "Keywords".
      const target = r.path.replace(/\.md$/, "");
      const name = noteNameFromPath(r.path);
      const link = target === name ? `[[${target}]]` : `[[${target}|${name}]]`;
      const excerpt = excerptOf(r.chunk_text);
      const excerptSuffix = excerpt ? ` — "${excerpt}..."` : "";
      sections.push(
        `- ${link} (similarity: ${(r.score ?? 0).toFixed(2)})${excerptSuffix}`
      );
    }
    sections.push("");
  }

  // Check if we have any content at all
  const hasZk = [
    results.crossDomain,
    results.echoChamber,
    results.semantic,
    results.orphans,
    results.serendipity,
  ].some((r) => r !== null);
  const hasSearch = searchHits.length > 0;

  return hasZk || hasSearch ? sections.join("\n") : "";
}

/**
 * Extract readable text from a ZK tool result.
 * MCP tool results typically come as { content: [{ type: "text", text: "..." }] }.
 */
function extractText(result: ZkToolResult): string {
  if (result.content && Array.isArray(result.content)) {
    return result.content
      .filter((c) => c.type === "text" && c.text)
      .map((c) => c.text)
      .join("\n\n");
  }
  if (typeof result === "string") return result;
  try {
    return "```json\n" + JSON.stringify(result, null, 2) + "\n```";
  } catch {
    return "(analysis result could not be rendered)";
  }
}

function noteNameFromPath(filePath: string): string {
  const parts = filePath.split("/");
  const fileName = parts[parts.length - 1] || "";
  return fileName.replace(/\.md$/, "");
}

/**
 * The first 120 characters of a search hit's text, with its YAML front matter left out and whitespace collapsed.
 * A note's first chunk starts with its front matter, which reads as noise in the list; a chunk that is nothing
 * but (unclosed) front matter gives "" so the line carries no excerpt at all.
 */
function excerptOf(chunk: string | null | undefined): string {
  let text = (chunk ?? "").trim();
  if (text.startsWith("---")) {
    const end = text.indexOf("\n---", 3);
    if (end === -1) return "";
    text = text.slice(end + 4);
  }
  return text.replace(/\s+/g, " ").trim().slice(0, 120);
}
