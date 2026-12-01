/**
 * SemanticSearch over vault-search (2026-12-01): the local, qmd-based Miyo replacement built in
 * Claude/trinc-vault-search. It serves Miyo's routes and JSON on the 0600 Unix socket
 * <home>/.local/state/trinc/run/vault-search.sock, with no TCP listener and no token (the socket's mode and the
 * 0700 run directory are the gate, as for the bridges). This client replaces both old Miyo clients and the
 * Qdrant client.
 *
 * Routes used (vault-search src/server.ts; contract confirmed by the vault-search session, 2026-12-01):
 *   GET  /v0/health                              -> {status: "ok", ready, ...} (status is "ok" whenever it serves)
 *   POST /v0/search          {query, vault, limit, rerank?} -> {results: [{path, score, title, chunk_text, vault}]}
 *        Scores are rank-based (1, 1/2, 1/3, ...) unless rerank is true, which gives relevance 0..1 but is slower
 *        (about 2 s idle, 28.5 s measured during a full index), so reranked searches get their own longer timeout.
 *   POST /v0/search/related  {file_path, vault, limit} -> {results: [{path, score, title, vault}]}; 404 = not indexed
 *   POST /v0/scan            {}                         -> re-runs the whole index cycle (coalesced: started|queued)
 *   GET  /v0/folder/files?vault=&file_path=&limit=     -> {files: [{path}], total}
 * An unknown vault is a 404 and a bad path a 422; like every non-200, both read as "no results" here.
 *
 * Every request goes through the socket helper's requestOverSocket: it checks the exact path and the socket's
 * owner and mode before connecting, and pins the connection to the socket, so no code path here can reach TCP.
 * A missing socket (vault-search not running) throws ENOENT inside the helper before anything is sent; like
 * every other failure, it becomes "no results" here (the SemanticSearch contract: never reject).
 */
import type { ClientRequest, IncomingMessage } from "node:http";
import { requestOverSocket, socketPathFor } from "../bridge/uds-listener.ts";
import type { IndexResult, SearchScope, SemanticHit, SemanticSearch } from "./semantic-search.ts";

export const VAULT_SEARCH_SOCKET = "vault-search.sock";

/** A reply bigger than this is dropped, not parsed: a search answer is a few KB, so anything this large is wrong. */
const MAX_REPLY_BYTES = 4 * 1024 * 1024;

export interface VaultSearchClientOptions {
  /** Per-request timeout for plain searches and related lookups; a first query can load the local models (default 20 s). */
  searchTimeoutMs?: number;
  /** Per-request timeout for a reranked search (default 45 s; vault-search took 28.5 s during a full index, ~2 s idle). */
  rerankTimeoutMs?: number;
  /** Per-request timeout for health, scan and index polls (default 5 s). */
  quickTimeoutMs?: number;
  /** Home directory the socket path derives from (tests pass a temp home). */
  home?: string;
}

interface Reply {
  status: number;
  json: unknown;
}

export class VaultSearchClient implements SemanticSearch {
  readonly backend = "vault-search";
  private readonly searchTimeoutMs: number;
  private readonly rerankTimeoutMs: number;
  private readonly quickTimeoutMs: number;
  private readonly home: string | undefined;

  constructor(opts: VaultSearchClientOptions = {}) {
    this.searchTimeoutMs = opts.searchTimeoutMs ?? 20_000;
    this.rerankTimeoutMs = opts.rerankTimeoutMs ?? 45_000;
    this.quickTimeoutMs = opts.quickTimeoutMs ?? 5_000;
    this.home = opts.home;
  }

  async isHealthy(): Promise<boolean> {
    const r = await this.call("GET", "/v0/health", undefined, this.quickTimeoutMs);
    return r?.status === 200 && (r.json as { status?: unknown } | null)?.status === "ok";
  }

  async search(query: string, scope: SearchScope): Promise<SemanticHit[]> {
    if (!query.trim()) return [];
    const body: Record<string, unknown> = { query, vault: scope.vault, limit: scope.limit };
    if (scope.rerank) body.rerank = true;
    const r = await this.call("POST", "/v0/search", body, scope.rerank ? this.rerankTimeoutMs : this.searchTimeoutMs);
    return hitsFrom(r);
  }

  async searchRelated(vaultRelativePath: string, scope: SearchScope): Promise<SemanticHit[]> {
    if (!vaultRelativePath) return [];
    const r = await this.call(
      "POST",
      "/v0/search/related",
      { file_path: vaultRelativePath, vault: scope.vault, limit: scope.limit },
      this.searchTimeoutMs
    );
    return hitsFrom(r);
  }

  async indexNotes(
    vaultRelativePaths: string[],
    opts: { vault: string; waitMs: number; pollMs: number }
  ): Promise<IndexResult> {
    const remaining = new Set(vaultRelativePaths);
    const scan = await this.call("POST", "/v0/scan", {}, this.quickTimeoutMs);
    if (scan?.status !== 200) return { indexed: [], missing: [...remaining] };
    const deadline = Date.now() + Math.max(0, opts.waitMs);
    while (remaining.size > 0) {
      for (const p of [...remaining]) {
        const q = new URLSearchParams({ vault: opts.vault, file_path: p, limit: "1" });
        const r = await this.call("GET", `/v0/folder/files?${q.toString()}`, undefined, this.quickTimeoutMs);
        const files = (r?.json as { files?: unknown } | null)?.files;
        if (r?.status === 200 && Array.isArray(files) && files.length > 0) remaining.delete(p);
      }
      if (remaining.size === 0 || Date.now() >= deadline) break;
      await new Promise((res) => setTimeout(res, Math.max(50, opts.pollMs)));
    }
    return { indexed: vaultRelativePaths.filter((p) => !remaining.has(p)), missing: [...remaining] };
  }

  /** One request over the socket. Resolves to null on any failure (missing socket, refusal, timeout, bad JSON). */
  private call(method: "GET" | "POST", path: string, body: unknown, timeoutMs: number): Promise<Reply | null> {
    return new Promise((resolve) => {
      let done = false;
      const finish = (value: Reply | null): void => {
        if (done) return;
        done = true;
        resolve(value);
      };
      const payload = body === undefined ? undefined : JSON.stringify(body);
      const headers: Record<string, string> = { Accept: "application/json" };
      if (payload !== undefined) {
        headers["Content-Type"] = "application/json";
        headers["Content-Length"] = String(Buffer.byteLength(payload));
      }
      let req: ClientRequest;
      try {
        req = requestOverSocket(
          socketPathFor(VAULT_SEARCH_SOCKET, this.home),
          VAULT_SEARCH_SOCKET,
          { method, path, headers, timeout: timeoutMs },
          this.home
        );
      } catch {
        finish(null); // ENOENT (not running) or SOCKET_UNTRUSTED: nothing was sent
        return;
      }
      req.on("timeout", () => req.destroy(new Error("vault-search timeout")));
      req.on("error", () => finish(null));
      req.on("close", () => finish(null));
      req.on("response", (res: IncomingMessage) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_REPLY_BYTES) {
            req.destroy(new Error("vault-search reply too large"));
            return;
          }
          chunks.push(c);
        });
        res.on("end", () => {
          let json: unknown = null;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch {
            json = null;
          }
          finish({ status: res.statusCode ?? 0, json });
        });
        res.on("error", () => finish(null));
      });
      req.end(payload);
    });
  }
}

/** The `results` array of a 200 reply, keeping only well-formed hits. Anything else is []. */
export function hitsFrom(reply: Reply | null): SemanticHit[] {
  if (!reply || reply.status !== 200) return [];
  const results = (reply.json as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  const hits: SemanticHit[] = [];
  for (const r of results) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.path !== "string" || o.path === "") continue;
    hits.push({
      path: o.path,
      ...(typeof o.score === "number" && Number.isFinite(o.score) ? { score: o.score } : {}),
      ...(typeof o.title === "string" ? { title: o.title } : {}),
      ...(typeof o.chunk_text === "string" ? { chunk_text: o.chunk_text } : {}),
      ...(typeof o.mtime === "number" ? { mtime: o.mtime } : {}),
      ...(typeof o.vault === "string" ? { vault: o.vault } : {}),
    });
  }
  return hits;
}
