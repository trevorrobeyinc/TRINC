/**
 * Miyo-compatible request and response shapes for vault-search (pure functions, no I/O).
 *
 * Contract of record: Copilot-Everything/docs/OFFICIAL_MIYO_CONTRACT.md and the clients that call it
 * (the Copilot fork's src/miyo/MiyoClient.ts, Command Center's and vault-zettelkasten's miyo-client.ts,
 * the vault bridge's miyoSearchContext.ts, the engine's obsidian-bridge-mcp). Result paths are relative
 * to the vault root, as Miyo returned them. Erasable TypeScript only (node --test --experimental-strip-types).
 */
import * as path from "node:path";

export interface VaultConfig {
  /** Stable id; qmd collections are `<id>` (markdown) and `<id>-pdf` (PDFs). */
  id: string;
  /** Display name, also accepted as `vault` / `folder_name` (Copilot sends the vault name or path). */
  name: string;
  /** Absolute vault root. */
  root: string;
  /** Folders, relative to the root, that are never indexed (dot-folders and node_modules always are skipped). */
  ignore: string[];
  /** Index PDFs (through pdftotext) as a second collection. */
  pdf: boolean;
}

export interface MiyoFilter {
  field: string;
  gte?: number;
  lte?: number;
  gt?: number;
  lt?: number;
  equals?: string | number | boolean;
  containsAny?: string[];
}

export interface MiyoSearchResult {
  id: string;
  score: number;
  path: string;
  title: string | null;
  chunk_text: string | null;
  chunk_pos?: number;
  extension: string;
  mtime?: number;
  ctime?: number;
  tags?: string[];
  metadata?: Record<string, unknown>;
  embedding_model?: string | null;
  vault: string;
}

/** The fields of a qmd HybridQueryResult / SearchResult this module reads. */
export interface QmdHit {
  file?: string;
  filepath?: string;
  title?: string;
  bestChunk?: string;
  bestChunkPos?: number;
  body?: string;
  chunkPos?: number;
  score: number;
  docid?: string;
  metadata?: Record<string, unknown>;
}

export type Resolution<T> = { ok: true; value: T } | { ok: false; status: number; detail: string };

const MAX_QUERY_CHARS = 2_000;
const FILTER_NUMERIC_KEYS = ["gte", "lte", "gt", "lt"] as const;

/**
 * A vault PDF's text is cached as markdown at `<pdf cache>/<vault id>/<relative pdf path>.md`, and the
 * `<id>-pdf` collection indexes that cache. These two helpers map between the PDF and its sidecar.
 */
export function sidecarRelFor(pdfRel: string): string {
  return `${pdfRel}.md`;
}

export function pdfRelFromSidecar(sidecarRel: string): string {
  return sidecarRel.replace(/\.md$/i, "");
}

export function mdCollection(vault: VaultConfig): string {
  return vault.id;
}

export function pdfCollection(vault: VaultConfig): string | null {
  return vault.pdf ? `${vault.id}-pdf` : null;
}

export function collectionsOf(vaults: VaultConfig[]): string[] {
  const out: string[] = [];
  for (const v of vaults) {
    out.push(mdCollection(v));
    const pdf = pdfCollection(v);
    if (pdf !== null) out.push(pdf);
  }
  return out;
}

function normRoot(p: string): string {
  const resolved = path.resolve(p);
  return resolved.length > 1 && resolved.endsWith(path.sep) ? resolved.slice(0, -1) : resolved;
}

/** Match one client-supplied vault identifier (absolute path, display name or id) to a configured vault. */
export function matchVault(identifier: string, vaults: VaultConfig[]): VaultConfig | null {
  const id = identifier.trim();
  if (id === "") return null;
  if (path.isAbsolute(id)) {
    const want = normRoot(id);
    return vaults.find((v) => normRoot(v.root) === want) ?? null;
  }
  return vaults.find((v) => v.name === id || v.id === id || path.basename(v.root) === id) ?? null;
}

/**
 * Which vaults a request scopes to. Miyo's clients name the vault as `vault` (Copilot, Zettelkasten),
 * `folder_name` (Copilot's folder routes) or `folder_path` (Command Center); none means every vault.
 */
export function resolveVaults(body: Record<string, unknown>, vaults: VaultConfig[]): Resolution<VaultConfig[]> {
  for (const key of ["vault", "folder_name", "folder_path"]) {
    const raw = body[key];
    if (raw === undefined || raw === null || raw === "") continue;
    if (typeof raw !== "string") return { ok: false, status: 400, detail: `${key} must be a string` };
    const match = matchVault(raw, vaults);
    if (match === null) return { ok: false, status: 404, detail: `Unknown vault or folder: ${raw.slice(0, 200)}` };
    return { ok: true, value: [match] };
  }
  return { ok: true, value: vaults };
}

export function clampLimit(raw: unknown, fallback: number, max: number): number {
  const n = typeof raw === "string" ? Number(raw) : raw;
  if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(n)));
}

/** A search query: required, trimmed, single-line (qmd's keyword parser refuses newlines), bounded. */
export function parseQuery(raw: unknown): Resolution<string> {
  if (typeof raw !== "string") return { ok: false, status: 422, detail: "query must be a non-empty string" };
  const q = raw.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
  if (q === "") return { ok: false, status: 422, detail: "query must be a non-empty string" };
  return { ok: true, value: q.slice(0, MAX_QUERY_CHARS) };
}

export function parseFilters(raw: unknown): Resolution<MiyoFilter[]> {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) return { ok: false, status: 422, detail: "filters must be an array" };
  const out: MiyoFilter[] = [];
  for (const f of raw) {
    if (f === null || typeof f !== "object" || typeof (f as { field?: unknown }).field !== "string") {
      return { ok: false, status: 422, detail: "each filter needs a string field" };
    }
    const src = f as Record<string, unknown>;
    const filter: MiyoFilter = { field: String(src.field) };
    for (const k of FILTER_NUMERIC_KEYS) {
      if (src[k] === undefined) continue;
      if (typeof src[k] !== "number" || !Number.isFinite(src[k])) return { ok: false, status: 422, detail: `filter ${k} must be a number` };
      filter[k] = src[k] as number;
    }
    if (src.equals !== undefined) {
      if (!["string", "number", "boolean"].includes(typeof src.equals)) return { ok: false, status: 422, detail: "filter equals must be a scalar" };
      filter.equals = src.equals as string | number | boolean;
    }
    if (src.containsAny !== undefined) {
      if (!Array.isArray(src.containsAny) || !src.containsAny.every((x) => typeof x === "string")) {
        return { ok: false, status: 422, detail: "filter containsAny must be an array of strings" };
      }
      filter.containsAny = src.containsAny as string[];
    }
    out.push(filter);
  }
  return { ok: true, value: out };
}

function fieldValue(result: MiyoSearchResult, field: string): unknown {
  if (field === "mtime") return result.mtime;
  if (field === "ctime") return result.ctime;
  if (field === "extension") return result.extension;
  if (field === "tags") return result.tags;
  if (field === "path") return result.path;
  if (field === "title") return result.title;
  return result.metadata?.[field];
}

/** Post-filter in the shape Miyo accepted. A filter on a field the result lacks excludes it. */
export function passesFilters(result: MiyoSearchResult, filters: MiyoFilter[]): boolean {
  for (const f of filters) {
    const value = fieldValue(result, f.field);
    if (f.gte !== undefined || f.lte !== undefined || f.gt !== undefined || f.lt !== undefined) {
      if (typeof value !== "number") return false;
      if (f.gte !== undefined && !(value >= f.gte)) return false;
      if (f.lte !== undefined && !(value <= f.lte)) return false;
      if (f.gt !== undefined && !(value > f.gt)) return false;
      if (f.lt !== undefined && !(value < f.lt)) return false;
    }
    if (f.equals !== undefined && value !== f.equals) return false;
    if (f.containsAny !== undefined) {
      const have = Array.isArray(value) ? value.map(String) : typeof value === "string" ? [value] : [];
      if (!f.containsAny.some((x) => have.includes(x))) return false;
    }
  }
  return true;
}

/** qmd's virtual path "qmd://<collection>/<relative path>". */
export function parseVirtualPath(virtualPath: string): { collection: string; rel: string } | null {
  const m = /^qmd:\/\/([^/]+)\/(.+)$/.exec(virtualPath);
  return m === null ? null : { collection: m[1], rel: m[2] };
}

export function vaultForCollection(collection: string, vaults: VaultConfig[]): VaultConfig | null {
  return vaults.find((v) => mdCollection(v) === collection || pdfCollection(v) === collection) ?? null;
}

function tagsFrom(metadata: Record<string, unknown> | undefined): string[] | undefined {
  const raw = metadata?.tags;
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string" && raw.trim() !== "") return raw.split(/[,\s]+/).filter(Boolean);
  return undefined;
}

/** Shape one qmd hit as a Miyo search result. Returns null for a hit outside every configured vault. */
export function toMiyoResult(hit: QmdHit, vaults: VaultConfig[], embeddingModel: string | null): MiyoSearchResult | null {
  const parsed = parseVirtualPath(hit.file ?? hit.filepath ?? "");
  if (parsed === null) return null;
  const vault = vaultForCollection(parsed.collection, vaults);
  if (vault === null) return null;
  const rel = parsed.collection === pdfCollection(vault) ? pdfRelFromSidecar(parsed.rel) : parsed.rel;
  const chunk = hit.bestChunk ?? hit.body ?? null;
  const pos = hit.bestChunkPos ?? hit.chunkPos;
  return {
    id: `${hit.docid ?? rel}${typeof pos === "number" ? `#${pos}` : ""}`,
    score: Number.isFinite(hit.score) ? Number(hit.score.toFixed(6)) : 0,
    path: rel,
    title: hit.title ?? null,
    chunk_text: chunk,
    ...(typeof pos === "number" ? { chunk_pos: pos } : {}),
    extension: path.extname(rel).replace(/^\./, "").toLowerCase(),
    ...(tagsFrom(hit.metadata) !== undefined ? { tags: tagsFrom(hit.metadata) } : {}),
    ...(hit.metadata && Object.keys(hit.metadata).length > 0 ? { metadata: hit.metadata } : {}),
    embedding_model: embeddingModel,
    vault: vault.name,
  };
}

/** Keep the best-scoring hit per file, in score order (qmd can return several chunks of one note). */
export function bestPerFile(results: MiyoSearchResult[]): MiyoSearchResult[] {
  const seen = new Map<string, MiyoSearchResult>();
  for (const r of results) {
    const key = `${r.vault}\u0000${r.path}`;
    const prev = seen.get(key);
    if (prev === undefined || r.score > prev.score) seen.set(key, r);
  }
  return [...seen.values()].sort((a, b) => b.score - a.score);
}

/** A vault-relative path from a client: no absolute paths, no traversal, no NUL. */
export function parseRelativePath(raw: unknown): Resolution<string> {
  if (typeof raw !== "string" || raw.trim() === "") return { ok: false, status: 422, detail: "file_path must be a non-empty string" };
  const p = raw.trim().replace(/\\/g, "/").replace(/^\.\//, "");
  if (p.includes("\u0000") || path.isAbsolute(p) || p.split("/").includes("..")) {
    return { ok: false, status: 422, detail: "file_path must be relative to the vault and stay inside it" };
  }
  return { ok: true, value: p };
}

/** True when `candidate` (already realpath-resolved) is inside one of the roots (also resolved). */
export function insideRoots(candidate: string, roots: string[]): boolean {
  return roots.some((root) => {
    const r = normRoot(root);
    return candidate === r || candidate.startsWith(r + path.sep);
  });
}

export function isPdfPath(p: string): boolean {
  return path.extname(p).toLowerCase() === ".pdf";
}

export interface RerankContext {
  /** The client's `rerank` field, or undefined when it sent none (every Miyo-era client sends none). */
  explicit: boolean | undefined;
  /** Results the client asked for (1..maxLimit). */
  limit: number;
  /** True while the background indexer is embedding: the reranker then shares the GPU with it. */
  indexing: boolean;
  /** config/vaults.json `rerankDefault`. */
  rerankDefault: boolean;
  /** Whether the reranker model file is present (when false, reranking is impossible). */
  rerankAvailable: boolean;
}

/**
 * Whether one POST /v0/search request runs the local reranker over its candidates.
 *
 * Measured on 2026-12-01 (40 candidates, ~3.5 KB chunks, Metal): reranked queries took 18-20 s while the
 * indexer was embedding, plain hybrid queries 0.5-0.9 s. Reranked scores read like relevance (0..1); plain
 * hybrid scores are rank-based (1, 1/2, 1/3, ...), which threshold-filtering clients may misread.
 * Command Center's Miyo client times out after 5 s; the engine's read-back allows 90 s.
 */
export function decideRerank(ctx: RerankContext): boolean {
  if (!ctx.rerankAvailable) return false;
  // Open design choice: requests that do not say (explicit === undefined) follow the config default today.
  // `limit` and `indexing` are passed so a later policy can, for example, skip reranking while the indexer
  // holds the GPU, or rerank only small result sets.
  return ctx.explicit ?? ctx.rerankDefault;
}

/**
 * The query text used to find notes related to one note: its title, then the start of its body with
 * front matter, wiki-link brackets and runs of whitespace stripped, capped at `maxChars`.
 */
export function relatedQueryText(title: string | null, body: string, maxChars = 1_500): string {
  const withoutFrontMatter = body.replace(/^---\n[\s\S]*?\n---\n?/, "");
  const cleaned = withoutFrontMatter
    .replace(/!\[\[[^\]]*\]\]/g, " ")
    .replace(/\[\[([^\]|]*)(\|[^\]]*)?\]\]/g, "$1")
    .replace(/[#>*_`~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const head = title && title.trim() !== "" ? `${title.trim()}. ` : "";
  return (head + cleaned).slice(0, maxChars).trim();
}
