"use strict";

/**
 * Runtime configuration for the SearXNG search connector.
 *
 * Since 2026-12-01 the connector reaches the local SearXNG instance only over its Unix socket,
 * <home>/.local/state/trinc/run/searxng.sock (src/searxng-socket.js), which needs no address and no CA. The
 * HTTPS proxy on :8891 and the plaintext upstream on the port behind it are gone
 * (record: ops/security/searxng-uds-2026-12-01.md), so SEARXNG_BASE_URL no longer exists: it is ignored,
 * with one warning on stderr, because a leftover value names an address nothing serves. This stdio MCP
 * server binds no port and no socket of its own.
 *
 * @module config
 */

if (process.env.SEARXNG_BASE_URL) {
  // stderr only: stdout is the MCP JSON-RPC stream.
  process.stderr.write(
    "[searxng-search] SEARXNG_BASE_URL is ignored since 2026-12-01: SearXNG answers only on " +
      "<home>/.local/state/trinc/run/searxng.sock. Remove it from this server's registration.\n"
  );
}

/**
 * Parse a numeric env var, falling back to `def` on a non-finite/negative value (a typo like
 * `SEARXNG_SEARCH_TIMEOUT_MS=abc` → NaN), and on `0` unless `allowZero`. Guards AFTER `Number()`:
 * the old `Number(process.env.X || def)` only substituted the default for an UNSET var, so a garbage
 * value propagated as NaN and a literal "0" as 0 — either of which makes `setTimeout(fn, ms)` fire
 * immediately (breaking every request) or an `n > cap` truncation check fail open. Matches the
 * guard-after-Number pattern already used for extractConcurrency.
 */
function numEnv(raw, def, { allowZero = false } = {}) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return def;
  if (n === 0 && !allowZero) return def;
  return n;
}

const CONFIG = Object.freeze({
  /** Per-request timeout (ms) when calling the SearXNG JSON API. */
  searchTimeoutMs: numEnv(process.env.SEARXNG_SEARCH_TIMEOUT_MS, 15000),

  /** Per-URL timeout (ms) when fetching a page for `extract` / `map`. */
  fetchTimeoutMs: numEnv(process.env.SEARXNG_FETCH_TIMEOUT_MS, 12000),

  /** Cap on extracted characters per page (keeps tool output LLM-sized). */
  maxExtractChars: numEnv(process.env.SEARXNG_MAX_EXTRACT_CHARS, 20000),

  /** Concurrency when extracting several URLs at once (clamped to a sane >=1 integer). */
  extractConcurrency: Math.max(
    1,
    Math.trunc(Number(process.env.SEARXNG_EXTRACT_CONCURRENCY)) || 4
  ),

  /**
   * Hostnames exempt from the `extract`/`map` SSRF guard (see src/ssrf.js). Comma-separated, and
   * matched against the HOSTNAME AS WRITTEN in the url — not the address it resolves to — because
   * that is what an operator can actually predict. Empty by default: no private/loopback target is
   * reachable unless deliberately named here, e.g.
   *   SEARXNG_EXTRACT_ALLOW_HOSTS="localhost,127.0.0.1"
   */
  extractAllowHosts: Object.freeze(
    String(process.env.SEARXNG_EXTRACT_ALLOW_HOSTS || "")
      .split(",")
      .map((h) => h.trim().toLowerCase().replace(/^\[/, "").replace(/\]$/, ""))
      .filter(Boolean)
  ),

  /** Browser-like UA so content sites don't reject the fetch outright. */
  userAgent:
    process.env.SEARXNG_USER_AGENT ||
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/126.0 Safari/537.36 searxng-search-mcp/1.0",

  /* -------- Robustness layer (all fail-soft; safe to leave at defaults) -------- */

  /** Search-response cache TTL (ms). 0 disables caching (allowZero). */
  cacheTtlMs: numEnv(process.env.SEARXNG_CACHE_TTL_MS, 300000, { allowZero: true }),

  /** Max cached search responses (FIFO eviction beyond this). */
  cacheMaxEntries: numEnv(process.env.SEARXNG_CACHE_MAX_ENTRIES, 500, { allowZero: true }),

  /** Total attempts for the SearXNG fetch (1 = no retry). Retries only transient 429/5xx/network. */
  retryAttempts: Math.max(1, Math.trunc(Number(process.env.SEARXNG_RETRY_ATTEMPTS ?? 3)) || 1),

  /** Retry backoff base / cap (ms). Full-jitter between attempts. */
  retryBaseMs: numEnv(process.env.SEARXNG_RETRY_BASE_MS, 400),
  retryCapMs: numEnv(process.env.SEARXNG_RETRY_CAP_MS, 8000),

  /* -------- Optional listwise reranking (OFF by default) -------- */

  /**
   * Enable listwise rerank. Default off, and there is no longer any default
   * endpoint: the local runtimes this used to target are gone (LM Studio
   * decommissioned 2026-07-16, Ollama removed 2026-07-23). To use rerank you
   * must now set BOTH SEARXNG_RERANK_ENDPOINT and SEARXNG_RERANK_MODEL
   * explicitly — that way the feature can never silently point at a dead or
   * reinstated local daemon.
   */
  rerankEnabled: /^(1|true|yes|on)$/i.test(String(process.env.SEARXNG_RERANK_ENABLED ?? "")),

  /** Rerank endpoint — no default; MUST be an explicit HTTPS endpoint. */
  rerankEndpoint: process.env.SEARXNG_RERANK_ENDPOINT || "",

  /** Rerank model id — no default; MUST be set explicitly. */
  rerankModel: process.env.SEARXNG_RERANK_MODEL || "",

  /** Hard timeout (ms) for a rerank call; on expiry we keep native ordering. */
  rerankTimeoutMs: numEnv(process.env.SEARXNG_RERANK_TIMEOUT_MS, 4000),

  /* -------- Relevance guard + engine fallback (2026-11-24) -------- */

  /**
   * When a general/news answer is not "ok" (see src/relevance.js), retry: first `docs_search` on any
   * registered doc site the query or include_domains names, then these engines one at a time (skipping
   * any the instance already queries by default). Off with SEARXNG_FALLBACK=0; a call that names its
   * own `engines` never falls back.
   */
  fallbackEnabled: !/^(0|false|no|off)$/i.test(String(process.env.SEARXNG_FALLBACK ?? "")),
  fallbackEngines: Object.freeze(
    String(process.env.SEARXNG_FALLBACK_ENGINES || "seznam,yandex,mwmbl")
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean)
  ),

  /** How long `search_health` reuses its last probe run (ms); 0 always probes afresh. */
  healthCacheTtlMs: numEnv(process.env.SEARXNG_HEALTH_CACHE_TTL_MS, 600000, { allowZero: true }),

  /* -------- docs_search / sitemap-aware map (2026-11-24) -------- */

  /** How long a site's url inventory (sitemaps, llms.txt, crawl seeds) is reused (ms). */
  docsInventoryTtlMs: numEnv(process.env.SEARXNG_DOCS_INVENTORY_TTL_MS, 86400000, { allowZero: true }),

  /** Caps per site: sitemaps followed, page urls kept, bytes per fetched sitemap / seed page. */
  docsMaxSitemaps: numEnv(process.env.SEARXNG_DOCS_MAX_SITEMAPS, 25),
  docsMaxUrls: numEnv(process.env.SEARXNG_DOCS_MAX_URLS, 20000),
  docsMaxBytes: numEnv(process.env.SEARXNG_DOCS_MAX_BYTES, 15000000),

  /** Candidate pages `docs_search` fetches and reads per call (the expensive step). */
  docsReadPages: numEnv(process.env.SEARXNG_DOCS_READ_PAGES, 6),
});

module.exports = { CONFIG, numEnv };
