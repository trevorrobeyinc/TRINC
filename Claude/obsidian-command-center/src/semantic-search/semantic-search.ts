/**
 * The one semantic-search interface in Command Center (2026-12-01, the Vault Zettelkasten merge).
 *
 * Before the merge there were three clients for one service: Command Center's Miyo client (post-run indexing
 * and the linker's "Semantic Connections" list), and Vault Zettelkasten's Miyo and Qdrant clients (the engine's
 * related-note lookups). Miyo was uninstalled on 2026-12-01; its replacement, vault-search, serves the same
 * Miyo-compatible routes on a Unix socket instead of HTTPS on :8743. Everything in this plugin that wants
 * related notes now asks this interface, and a backend is one class that implements it.
 *
 * The contract every implementation keeps: NO METHOD REJECTS. A backend that is down, missing or answering
 * badly resolves to `false`, `[]` or an all-missing index result, so an analysis degrades to "no related notes"
 * and never fails because search is gone. Paths in and out are vault-relative.
 *
 * Pure module (no obsidian import), so node --test loads it.
 */

/** One search hit, in the Miyo-compatible shape vault-search returns. Only `path` is guaranteed. */
export interface SemanticHit {
  /** Vault-relative path, e.g. "Notes/Idea.md". PDFs come back too ("Books/x.pdf"), with chunk_text from their text layer. */
  path: string;
  /** Rank-based (1/rank) on a plain vault-search search, relevance 0..1 on a reranked one, similarity-like on related. */
  score?: number;
  title?: string | null;
  chunk_text?: string | null;
  /** Modification time in ms since the epoch, when the backend knows it. */
  mtime?: number;
  vault?: string;
}

/** Which vault to search and how many hits to return. */
export interface SearchScope {
  /** The vault's display name (app.vault.getName()). */
  vault: string;
  limit: number;
  /**
   * search() only: ask for relevance scores (0..1) instead of the backend's default. vault-search's default
   * /v0/search scores are rank-based (1, 1/2, 1/3, ...: measured 2026-12-01), so a score threshold only means
   * something on a reranked search. Slower: about 2 s once the backend is idle, 20-30 s while it runs a full index
   * (28.5 s measured). A backend with only one kind of score ignores it; searchRelated ignores it (its scores are
   * similarities).
   */
  rerank?: boolean;
}

export interface IndexResult {
  indexed: string[];
  missing: string[];
}

export interface SemanticSearch {
  /** Short backend name for logs and the settings status line ("vault-search", "off"). */
  readonly backend: string;
  /** True when the backend answers its health check. */
  isHealthy(): Promise<boolean>;
  /** Notes semantically close to free text. */
  search(query: string, scope: SearchScope): Promise<SemanticHit[]>;
  /** Notes semantically close to an indexed note. A note the backend has not indexed yet gives []. */
  searchRelated(vaultRelativePath: string, scope: SearchScope): Promise<SemanticHit[]>;
  /** Indexed chunk texts of one note, in order. Optional: the engine reads the vault first and only asks this as a fallback. */
  chunksForFile?(vaultRelativePath: string): Promise<string[]>;
  /**
   * Ask the backend to index these notes now and wait until each is indexed or `waitMs` passes. Optional: a backend
   * with its own watcher may omit it, and the post-run chain then records its stage as skipped.
   */
  indexNotes?(vaultRelativePaths: string[], opts: { vault: string; waitMs: number; pollMs: number }): Promise<IndexResult>;
}

/** The backend used when semantic search is switched off: every lookup is empty and nothing is contacted. */
export const NO_SEMANTIC_SEARCH: SemanticSearch = Object.freeze({
  backend: "off",
  isHealthy: async () => false,
  search: async () => [],
  searchRelated: async () => [],
});

/**
 * A SemanticSearch that forwards each call to whatever `current()` returns at that moment, so a settings change
 * (search switched on or off) applies to the long-lived engine without rebuilding it.
 */
export function delegatingSearch(current: () => SemanticSearch): SemanticSearch {
  return {
    get backend() {
      return current().backend;
    },
    isHealthy: () => current().isHealthy(),
    search: (query, scope) => current().search(query, scope),
    searchRelated: (p, scope) => current().searchRelated(p, scope),
    chunksForFile: async (p) => (await current().chunksForFile?.(p)) ?? [],
    indexNotes: async (paths, opts) => {
      const impl = current();
      return impl.indexNotes ? impl.indexNotes(paths, opts) : { indexed: [], missing: [...paths] };
    },
  };
}

const defaultSleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Search, keep hits at or above `threshold`, and retry with backoff (1 s, 2 s, 4 s, capped at 4 s) while the
 * answer is empty: a freshly written note can be registered before its embeddings exist. Never rejects.
 *
 * `budgetMs` bounds the whole thing: no new attempt starts once that much time has passed. A timed-out search also
 * reads as empty, so without a budget a slow backend (a reranked search during a full re-index took 28.5 s on
 * 2026-12-01) would be retried at full timeout every time.
 */
export async function searchWithRetry(
  search: SemanticSearch,
  query: string,
  scope: SearchScope,
  threshold: number,
  retries: number,
  sleep: (ms: number) => Promise<void> = defaultSleep,
  budgetMs: number = Number.POSITIVE_INFINITY,
  now: () => number = Date.now
): Promise<SemanticHit[]> {
  const started = now();
  for (let attempt = 0; attempt <= retries; attempt++) {
    let hits: SemanticHit[] = [];
    try {
      hits = (await search.search(query, scope)).filter((h) => (h.score ?? 0) >= threshold);
    } catch {
      hits = []; // an implementation that broke the no-reject contract still cannot break the caller
    }
    if (hits.length > 0 || attempt === retries || now() - started >= budgetMs) return hits;
    await sleep(Math.min(1000 * 2 ** attempt, 4000));
  }
  return [];
}
