/**
 * vault-search: local vault semantic search behind a Miyo-compatible HTTP API, served ONLY on the Unix
 * socket <home>/.local/state/trinc/run/vault-search.sock (run directory 0700, socket 0600). The search
 * engine is qmd (@tobilu/qmd): keyword (FTS5) + vector (sqlite-vec) retrieval with local reranking, all
 * models running in this process through node-llama-cpp. Runs under launchd (com.trevorrobey.vault-search),
 * independent of Obsidian, so the research engine's read-back works with Obsidian closed.
 *
 * Network posture: no TCP listener (the shared socket helper only binds a path), and no outbound
 * connections (egress-guard.ts, imported first). Models are absolute file paths; a missing embedding
 * model refuses startup (exit 78) rather than downloading.
 */
import "./egress-guard.ts";
import * as fs from "node:fs";
import * as http from "node:http";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { egressBlockedCount } from "./egress-guard.ts";
import { listenHttpOnSocket, socketPathFor, type UdsListener } from "../../../Copilot-Everything/bridges/obsidian-copilot-bridge/src/server/udsListener.ts";
import { refuseBrowserRequest } from "../../../Copilot-Everything/bridges/obsidian-copilot-bridge/src/server/browserGuard.ts";
import { ensurePrivateDir, isIgnoredRel, loadConfig, qmdIgnoreGlobs, type ServiceConfig } from "./config.ts";
import * as api from "./miyo-api.ts";
import { extractPdfText, pdftotextAvailable } from "./pdf.ts";
import { pdfFailureCount, syncPdfSidecars, type PdfSyncResult } from "./pdf-sync.ts";

type Qmd = typeof import("@tobilu/qmd");
type Store = Awaited<ReturnType<Qmd["createStore"]>>;
type Json = Record<string, unknown>;
interface Reply {
  status: number;
  body: Json;
}

const EX_CONFIG = 78;
const MAX_BODY_BYTES = 1024 * 1024;
const APP_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function log(event: string, fields: Json = {}): void {
  process.stdout.write(`${JSON.stringify({ ts: new Date().toISOString(), event, ...fields })}\n`);
}

function isGguf(file: string): boolean {
  try {
    const fd = fs.openSync(file, "r");
    try {
      const buf = Buffer.alloc(4);
      fs.readSync(fd, buf, 0, 4, 0);
      return buf.toString("latin1") === "GGUF";
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

function packageVersion(rel: string): string {
  try {
    return String(JSON.parse(fs.readFileSync(path.join(APP_DIR, rel), "utf8")).version);
  } catch {
    return "unknown";
  }
}

function errText(err: unknown): string {
  return String((err as Error)?.message ?? err).slice(0, 300);
}

// ---------------------------------------------------------------------------------------------------
// Indexer: PDF sidecars, then qmd update (scan) and embed. One run at a time; a request during a run
// marks it dirty and it runs again once.

class Indexer {
  running = false;
  dirty = false;
  ready = false;
  lastRun: Json | null = null;
  lastError: string | null = null;
  private abort = new AbortController();

  constructor(private readonly cfg: ServiceConfig, private readonly store: Store) {}

  request(reason: string): "started" | "queued" {
    if (this.running) {
      this.dirty = true;
      return "queued";
    }
    void this.loop(reason);
    return "started";
  }

  stop(): void {
    this.abort.abort();
  }

  private async loop(reason: string): Promise<void> {
    this.running = true;
    try {
      do {
        this.dirty = false;
        await this.once(reason);
        reason = "dirty";
      } while (this.dirty && !this.abort.signal.aborted);
    } finally {
      this.running = false;
    }
  }

  private async once(reason: string): Promise<void> {
    const started = Date.now();
    const signal = this.abort.signal;
    try {
      const pdf: PdfSyncResult[] = [];
      for (const v of this.cfg.vaults) if (v.pdf) pdf.push(await syncPdfSidecars(v, this.cfg.pdfCacheDir, signal));
      const update = await this.store.update({ signal });
      const embed = await this.store.embed({ signal });
      this.ready = true;
      this.lastError = null;
      this.lastRun = { reason, started_at: new Date(started).toISOString(), ms: Date.now() - started, pdf, update, embed: summarizeEmbed(embed) };
      log("index_run", this.lastRun);
    } catch (err) {
      this.lastError = errText(err);
      log("index_error", { reason, error: this.lastError, ms: Date.now() - started });
    }
  }
}

function summarizeEmbed(e: unknown): Json {
  if (e === null || typeof e !== "object") return {};
  const out: Json = {};
  for (const [k, v] of Object.entries(e as Json)) if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") out[k] = v;
  return out;
}

// ---------------------------------------------------------------------------------------------------
// HTTP helpers

function readJson(req: http.IncomingMessage): Promise<Json> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("request body too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (text === "") return resolve({});
      try {
        const parsed = JSON.parse(text);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(Object.assign(new Error("request body must be a JSON object"), { status: 400 }));
          return;
        }
        resolve(parsed as Json);
      } catch {
        reject(Object.assign(new Error("request body is not valid JSON"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function send(res: http.ServerResponse, reply: Reply): void {
  const body = JSON.stringify(reply.body);
  res.writeHead(reply.status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

const fail = (status: number, detail: string): Reply => ({ status, body: { detail } });

function fromResolution<T>(r: api.Resolution<T>): Reply | null {
  return r.ok ? null : fail(r.status, r.detail);
}

// ---------------------------------------------------------------------------------------------------

async function main(): Promise<void> {
  const cfg = loadConfig(APP_DIR);
  ensurePrivateDir(cfg.dataDir);
  ensurePrivateDir(cfg.pdfCacheDir);
  for (const v of cfg.vaults) {
    ensurePrivateDir(path.join(cfg.pdfCacheDir, v.id));
    if (!fs.existsSync(v.root)) {
      log("vault_missing", { vault: v.name });
      process.exit(EX_CONFIG);
    }
  }
  if (!isGguf(cfg.models.embed)) {
    log("model_missing", { model: "embed", path: cfg.models.embed, hint: "place the verified GGUF there; this service never downloads models" });
    process.exit(EX_CONFIG);
  }
  const rerankAvailable = isGguf(cfg.models.rerank);
  if (!rerankAvailable) log("model_missing", { model: "rerank", path: cfg.models.rerank, effect: "searches run without reranking" });

  // qmd reads these at import time: set them first. The generation model is a missing file on purpose.
  process.env.XDG_CACHE_HOME = path.join(cfg.dataDir, "cache");
  process.env.QMD_EMBED_MODEL = cfg.models.embed;
  process.env.QMD_RERANK_MODEL = rerankAvailable ? cfg.models.rerank : cfg.models.generateSentinel;
  process.env.QMD_GENERATE_MODEL = cfg.models.generateSentinel;
  ensurePrivateDir(process.env.XDG_CACHE_HOME);

  const qmd: Qmd = await import("@tobilu/qmd");
  const collections: Record<string, { path: string; pattern: string; ignore?: string[]; includeByDefault: boolean }> = {};
  for (const v of cfg.vaults) {
    collections[api.mdCollection(v)] = { path: v.root, pattern: "**/*.md", ignore: qmdIgnoreGlobs(v), includeByDefault: true };
    const pdf = api.pdfCollection(v);
    if (pdf !== null) collections[pdf] = { path: path.join(cfg.pdfCacheDir, v.id), pattern: "**/*.md", includeByDefault: true };
  }
  const store: Store = await qmd.createStore({
    dbPath: cfg.dbPath,
    config: {
      collections,
      models: { embed: cfg.models.embed, rerank: process.env.QMD_RERANK_MODEL, generate: cfg.models.generateSentinel },
    },
  });
  try {
    fs.chmodSync(cfg.dbPath, 0o600);
  } catch {
    // created lazily by some qmd versions; the 0700 data directory still protects it
  }

  const indexer = new Indexer(cfg, store);
  const embeddingModel = path.basename(cfg.models.embed);
  const versions = { service: packageVersion("package.json"), qmd: packageVersion("node_modules/@tobilu/qmd/package.json") };
  const realRoots = cfg.vaults.map((v) => fs.realpathSync(v.root));

  /** Add mtime/ctime (ms) from the file on disk, the way Miyo reported them. */
  function withTimes(r: api.MiyoSearchResult): api.MiyoSearchResult {
    const vault = cfg.vaults.find((v) => v.name === r.vault);
    if (!vault) return r;
    try {
      const st = fs.statSync(path.join(vault.root, r.path));
      return { ...r, mtime: Math.round(st.mtimeMs), ctime: Math.round(st.birthtimeMs) };
    } catch {
      return r;
    }
  }

  async function hybrid(q: string, collectionsIn: string[], limit: number, rerank: boolean): Promise<unknown[]> {
    const base = { rerank, collections: collectionsIn, limit };
    try {
      return await store.search({ ...base, queries: [{ type: "lex", query: q }, { type: "vec", query: q }] });
    } catch (err) {
      // qmd's keyword parser refuses some inputs (stray operators); fall back to the vector half.
      if (!/lex|query/i.test(errText(err))) throw err;
      return await store.search({ ...base, queries: [{ type: "vec", query: q }] });
    }
  }

  const routes: Record<string, (body: Json, url: URL) => Promise<Reply>> = {
    "GET /v0/health": async () => {
      const status = await store.getStatus();
      return {
        status: 200,
        body: {
          status: "ok",
          service: "running",
          engine: "qmd",
          versions,
          transport: "unix",
          socket: cfg.socketName,
          ready: indexer.ready,
          indexing: indexer.running,
          indexed_files: status.totalDocuments,
          needs_embedding: status.needsEmbedding,
          has_vector_index: status.hasVectorIndex,
          embedding_model: embeddingModel,
          rerank_model: rerankAvailable ? path.basename(cfg.models.rerank) : null,
          rerank_default: cfg.rerankDefault && rerankAvailable,
          vaults: cfg.vaults.map((v) => ({ name: v.name, root: v.root, pdf: v.pdf, pdf_failures: v.pdf ? pdfFailureCount(cfg.pdfCacheDir, v) : 0 })),
          pdf_parser: pdftotextAvailable() ? "pdftotext" : null,
          last_run: indexer.lastRun,
          last_error: indexer.lastError,
          egress_blocked: egressBlockedCount(),
        },
      };
    },

    "POST /v0/search": async (body) => {
      const started = Date.now();
      const q = api.parseQuery(body.query);
      const scope = api.resolveVaults(body, cfg.vaults);
      const filters = api.parseFilters(body.filters);
      const bad = fromResolution(q) ?? fromResolution(scope) ?? fromResolution(filters);
      if (bad || !q.ok || !scope.ok || !filters.ok) return bad as Reply;
      const limit = api.clampLimit(body.limit, 10, cfg.maxLimit);
      const rerank = api.decideRerank({
        explicit: typeof body.rerank === "boolean" ? body.rerank : undefined,
        limit,
        indexing: indexer.running,
        rerankDefault: cfg.rerankDefault,
        rerankAvailable,
      });
      const want = Math.min(200, filters.value.length > 0 ? limit * 4 : limit * 2);
      const hits = await hybrid(q.value, api.collectionsOf(scope.value), want, rerank);
      const results = api
        .bestPerFile(hits.map((h) => api.toMiyoResult(h as api.QmdHit, cfg.vaults, embeddingModel)).filter((r): r is api.MiyoSearchResult => r !== null))
        .map(withTimes)
        .filter((r) => api.passesFilters(r, filters.value))
        .slice(0, limit);
      return { status: 200, body: { results, query: q.value, count: results.length, execution_time_ms: Date.now() - started, engine: "qmd", reranked: rerank } };
    },

    "POST /v0/search/related": async (body) => {
      const started = Date.now();
      const rel = api.parseRelativePath(body.file_path ?? body.path);
      const scope = api.resolveVaults(body, cfg.vaults);
      const filters = api.parseFilters(body.filters);
      const bad = fromResolution(rel) ?? fromResolution(scope) ?? fromResolution(filters);
      if (bad || !rel.ok || !scope.ok || !filters.ok) return bad as Reply;
      const limit = api.clampLimit(body.limit, 10, cfg.maxLimit);
      const isPdf = api.isPdfPath(rel.value);
      let source: { vault: api.VaultConfig; title: string | null; body: string } | null = null;
      for (const v of scope.value) {
        const coll = isPdf ? api.pdfCollection(v) : api.mdCollection(v);
        if (coll === null) continue;
        const doc = await store.get(`qmd://${coll}/${isPdf ? api.sidecarRelFor(rel.value) : rel.value}`, { includeBody: true });
        if (doc && typeof doc === "object" && "body" in doc && typeof (doc as { body?: unknown }).body === "string") {
          source = { vault: v, title: (doc as { title?: string }).title ?? null, body: (doc as { body: string }).body };
          break;
        }
      }
      if (source === null) return fail(404, "No indexed chunks found for file_path");
      const text = api.relatedQueryText(source.title, source.body);
      if (text === "") return fail(404, "No indexed chunks found for file_path");
      const hits = await store.searchVector(text, { collection: api.collectionsOf(scope.value), limit: Math.min(200, limit * 3 + 5) });
      const results = api
        .bestPerFile(hits.map((h) => api.toMiyoResult(h as api.QmdHit, cfg.vaults, embeddingModel)).filter((r): r is api.MiyoSearchResult => r !== null))
        .filter((r) => !(r.vault === source.vault.name && r.path === rel.value))
        .map(withTimes)
        .filter((r) => api.passesFilters(r, filters.value))
        .slice(0, limit)
        .map((r) => ({ path: r.path, score: r.score, title: r.title, vault: r.vault }));
      return { status: 200, body: { results, file_path: rel.value, count: results.length, execution_time_ms: Date.now() - started } };
    },

    "POST /v0/parse-doc": async (body) => {
      const p = body.path;
      if (typeof p !== "string" || !path.isAbsolute(p)) return fail(422, "path must be an absolute file path");
      if (!api.isPdfPath(p)) return fail(415, "Only PDF files are supported");
      let real: string;
      try {
        real = fs.realpathSync(p);
      } catch {
        return fail(404, "File not found");
      }
      if (!api.insideRoots(real, realRoots)) return fail(403, "path is outside the vaults vault-search serves");
      if (!fs.statSync(real).isFile()) return fail(404, "File not found");
      try {
        const { text, pageCount } = await extractPdfText(real);
        return { status: 200, body: { text, format: "pdf", source_path: p, title: null, page_count: pageCount } };
      } catch (err) {
        return fail(422, `Could not extract text: ${errText(err)}`);
      }
    },

    "GET /v0/folder": async (_b, url) => {
      const v = api.matchVault(url.searchParams.get("path") ?? url.searchParams.get("folder_name") ?? "", cfg.vaults);
      if (v === null) return fail(404, "Folder not found");
      return {
        status: 200,
        body: { path: v.root, name: v.name, include_patterns: v.pdf ? ["**/*.md", "**/*.pdf"] : ["**/*.md"], exclude_patterns: v.ignore, recursive: true, status: indexer.running ? "indexing" : "ready" },
      };
    },

    "POST /v0/folder": async (body) => {
      const v = typeof body.path === "string" ? api.matchVault(body.path, cfg.vaults) : null;
      if (v === null) return fail(403, "This folder is not in the vault-search config (Claude/trinc-vault-search/config/vaults.json)");
      return { status: 200, body: { status: "registered", path: v.root, name: v.name } };
    },

    "DELETE /v0/folder": async () => ({ status: 200, body: { status: "unchanged", detail: "Folders are managed in the vault-search config, not by clients" } }),

    "GET /v0/folder/files": async (_b, url) => {
      const scope = api.resolveVaults(Object.fromEntries(url.searchParams.entries()), cfg.vaults);
      if (!scope.ok) return fail(scope.status, scope.detail);
      const limit = api.clampLimit(url.searchParams.get("limit"), 50, 500);
      const offset = Math.max(0, Math.floor(Number(url.searchParams.get("offset") ?? 0)) || 0);
      const filePath = url.searchParams.get("file_path");
      const colls = api.collectionsOf(scope.value);
      const db = store.internal.db as unknown as { prepare(sql: string): { all(...a: unknown[]): Json[]; get(...a: unknown[]): Json } };
      const marks = colls.map(() => "?").join(",");
      const where = `d.active = 1 AND d.collection IN (${marks})`;
      const rows = db
        .prepare(
          `SELECT d.collection, d.path, d.title, d.modified_at, (SELECT MAX(total_chunks) FROM content_vectors cv WHERE cv.hash = d.hash) AS total_chunks
           FROM documents d WHERE ${where} ORDER BY d.modified_at DESC LIMIT ? OFFSET ?`
        )
        .all(...colls, filePath ? 100_000 : limit, filePath ? 0 : offset);
      const total = Number((db.prepare(`SELECT COUNT(*) AS n FROM documents d WHERE ${where}`).get(...colls) as { n: number }).n);
      let files = rows.map((r) => {
        const v = api.vaultForCollection(String(r.collection), cfg.vaults);
        const rel = v && String(r.collection) === api.pdfCollection(v) ? api.pdfRelFromSidecar(String(r.path)) : String(r.path);
        return { path: rel, title: r.title ?? null, mtime: Date.parse(String(r.modified_at)) || 0, updated_at: r.modified_at, total_chunks: r.total_chunks ?? 0, vault: v?.name ?? null };
      });
      if (filePath) files = files.filter((f) => f.path === filePath);
      return { status: 200, body: { files, total } };
    },

    "GET /v0/folder/documents": async (_b, url) => {
      const rel = api.parseRelativePath(url.searchParams.get("path"));
      const scope = api.resolveVaults(Object.fromEntries(url.searchParams.entries()), cfg.vaults);
      if (!rel.ok) return fail(rel.status, rel.detail);
      if (!scope.ok) return fail(scope.status, scope.detail);
      const isPdf = api.isPdfPath(rel.value);
      for (const v of scope.value) {
        const coll = isPdf ? api.pdfCollection(v) : api.mdCollection(v);
        if (coll === null) continue;
        const doc = (await store.get(`qmd://${coll}/${isPdf ? api.sidecarRelFor(rel.value) : rel.value}`, { includeBody: true })) as Json;
        if (doc && typeof doc.body === "string") {
          return { status: 200, body: { documents: [{ id: String(doc.docid ?? rel.value), path: rel.value, title: doc.title ?? null, chunk_text: doc.body, embedding_model: embeddingModel, extension: path.extname(rel.value).slice(1) }] } };
        }
      }
      return { status: 200, body: { documents: [] } };
    },

    "POST /v0/scan": async (body) => ({ status: 200, body: { status: indexer.request("scan"), path: typeof body.path === "string" ? body.path : null } }),

    "GET /v0/index/stats": async () => {
      const status = await store.getStatus();
      const health = await store.getIndexHealth();
      return { status: 200, body: { total_files: status.totalDocuments, needs_embedding: status.needsEmbedding, has_vector_index: status.hasVectorIndex, days_stale: health.daysStale, collections: status.collections, embedding_model: embeddingModel } };
    },
  };
  const knownPaths = new Set(Object.keys(routes).map((k) => k.split(" ")[1]));

  const handler: http.RequestListener = (req, res) => {
    const started = Date.now();
    const refusal = refuseBrowserRequest(req.headers, undefined);
    if (refusal) {
      log("browser_refused", { code: refusal.code });
      send(res, { status: refusal.status, body: { detail: "Browser requests are refused", code: refusal.code } });
      return;
    }
    const url = new URL(req.url ?? "/", "http://localhost");
    const key = `${req.method ?? "GET"} ${url.pathname}`;
    const route = routes[key];
    void (async () => {
      let reply: Reply;
      try {
        if (!route) reply = knownPaths.has(url.pathname) ? fail(405, "Method Not Allowed") : fail(404, "Not Found");
        else reply = await route(req.method === "GET" ? {} : await readJson(req), url);
      } catch (err) {
        const status = Number((err as { status?: number }).status) || 500;
        reply = fail(status, status === 500 ? "internal error" : errText(err));
        if (status === 500) log("request_error", { route: key, error: errText(err) });
      }
      send(res, reply);
      log("request", { route: key, status: reply.status, ms: Date.now() - started });
    })();
  };

  // Listen first, so health answers while the first index builds.
  const socketPath = socketPathFor(cfg.socketName);
  let listener: UdsListener | null = null;
  let shuttingDown = false;
  const timers: ReturnType<typeof setInterval>[] = [];
  const watchers: fs.FSWatcher[] = [];
  const shutdown = async (code: number, why: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    log("shutdown", { why, code });
    for (const t of timers) clearInterval(t);
    for (const w of watchers) w.close();
    indexer.stop();
    const hardStop = setTimeout(() => process.exit(code), 15_000);
    hardStop.unref();
    try {
      if (listener) await listener.close();
      await store.close();
    } finally {
      process.exit(code);
    }
  };
  listener = await listenHttpOnSocket(handler, { socketPath, onLost: (reason) => void shutdown(1, `socket lost: ${reason}`) });
  log("listening", { socket: listener.socketPath, versions, embedding_model: embeddingModel, rerank: rerankAvailable, vaults: cfg.vaults.map((v) => v.name) });
  process.on("SIGTERM", () => void shutdown(0, "SIGTERM"));
  process.on("SIGINT", () => void shutdown(0, "SIGINT"));

  indexer.request("startup");
  timers.push(setInterval(() => indexer.request("interval"), cfg.updateIntervalMs));
  let debounce: ReturnType<typeof setTimeout> | null = null;
  for (const v of cfg.vaults) {
    try {
      watchers.push(
        fs.watch(v.root, { recursive: true, persistent: false }, (_evt, filename) => {
          const rel = typeof filename === "string" ? filename : "";
          if (rel === "" || isIgnoredRel(v, rel) || !/\.(md|pdf)$/i.test(rel)) return;
          if (debounce) clearTimeout(debounce);
          debounce = setTimeout(() => indexer.request("watch"), cfg.watchDebounceMs);
        })
      );
    } catch (err) {
      log("watch_unavailable", { vault: v.name, error: errText(err) });
    }
  }
}

main().catch((err) => {
  log("fatal", { error: errText(err), code: (err as { code?: string }).code ?? null });
  process.exit(1);
});
