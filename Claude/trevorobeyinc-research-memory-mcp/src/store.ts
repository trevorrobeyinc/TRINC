/**
 * Pack store on node:sqlite (2026-12-01). Replaces the Qdrant collection `trevorobeyinc-packs`, which
 * lived inside Miyo's Qdrant (Miyo's child process, reached through the :6433 TLS proxy) and went with
 * Miyo on 2026-12-01 (ops/security/vault-search-2026-12-01.md). A file, not a service: no listener,
 * no port, no native module and no download. node:sqlite ships with Node 22.13+.
 *
 * Same functions and shapes the tools used before (findByContentHash, findByPackId, upsertPack,
 * deleteByPackId, searchByVector, scrollPacks, buildFilter), plus countPacks / loadAllWithVectors /
 * updateVectors for the CLI's health and the parity tool, which used to reach into the Qdrant client.
 * Cosine similarity is computed in-process over every pack: the store holds one vector per pack
 * (hundreds, not millions), so a scan is microseconds and needs no ANN index.
 *
 * WAL mode and a busy timeout make it safe for the engine, Command Center and the MCP server to use
 * one file concurrently. The database file is 0600 in a 0700 folder.
 */
import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { McpToolError, type PackPayload } from "./types.js";
import { log } from "./log.js";
import { MODEL_DIM, cosine } from "./embed.js";

export const collectionName = "trevorobeyinc-packs";
export const DEFAULT_DB_PATH = join(homedir(), ".local", "share", "trinc", "research-memory", "packs.sqlite");
/** RESEARCH_MEMORY_DB overrides the location (tests use a temporary file). */
export const storePath = process.env.RESEARCH_MEMORY_DB || DEFAULT_DB_PATH;

let db: DatabaseSync | null = null;

/**
 * Load node:sqlite without its one-time ExperimentalWarning on stderr: the engine and Command Center
 * read this CLI's stdout as JSON and log its stderr, so only that warning is hidden.
 */
async function loadSqlite(): Promise<typeof import("node:sqlite")> {
  const original = process.emitWarning;
  process.emitWarning = function filtered(this: unknown, warning: string | Error, ...rest: unknown[]) {
    const text = typeof warning === "string" ? warning : warning?.message ?? "";
    if (text.includes("SQLite is an experimental feature")) return;
    return (original as (...args: unknown[]) => void).call(process, warning, ...rest);
  } as typeof process.emitWarning;
  try {
    return await import("node:sqlite");
  } finally {
    process.emitWarning = original;
  }
}

async function getDb(): Promise<DatabaseSync> {
  if (db) return db;
  if (!isAbsolute(storePath)) {
    throw new McpToolError("STORE_UNAVAILABLE", `RESEARCH_MEMORY_DB must be an absolute path: ${storePath}`);
  }
  try {
    mkdirSync(dirname(storePath), { recursive: true, mode: 0o700 });
    const created = !existsSync(storePath);
    const { DatabaseSync } = await loadSqlite();
    const handle = new DatabaseSync(storePath);
    handle.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
    handle.exec(`
      CREATE TABLE IF NOT EXISTS packs (
        point_id       TEXT PRIMARY KEY,
        pack_id        TEXT NOT NULL UNIQUE,
        content_sha256 TEXT NOT NULL,
        ingested_at    TEXT NOT NULL DEFAULT '',
        payload        TEXT NOT NULL,
        vector         BLOB NOT NULL
      );
      CREATE INDEX IF NOT EXISTS packs_content_sha256 ON packs(content_sha256);
      CREATE INDEX IF NOT EXISTS packs_ingested_at ON packs(ingested_at);
    `);
    chmodSync(storePath, 0o600);
    if (created) log("info", "store_created", { path: storePath, collection: collectionName, dim: MODEL_DIM });
    db = handle;
    return handle;
  } catch (err) {
    if (err instanceof McpToolError) throw err;
    throw new McpToolError("STORE_UNAVAILABLE", `pack store at ${storePath} unavailable: ${(err as Error).message}`);
  }
}

/** Open (and on first use create) the store. Kept under its old name so callers did not change. */
export async function ensureCollection(): Promise<void> {
  await getDb();
}

export type PointWithVector = {
  id: string | number;
  payload: PackPayload;
  vector?: number[];
};

export type SearchHit = {
  id: string | number;
  score: number;
  payload: PackPayload;
};

type Row = { point_id: string; payload: string; vector?: Uint8Array };

function encodeVector(vector: number[]): Uint8Array {
  if (vector.length !== MODEL_DIM || vector.some((x) => !Number.isFinite(x))) {
    throw new McpToolError("INVALID_ARGS", `vector must be ${MODEL_DIM} finite numbers (got ${vector.length})`);
  }
  return new Uint8Array(new Float32Array(vector).buffer);
}

function decodeVector(blob: Uint8Array): number[] {
  // Copy first: a Float32Array view needs a 4-byte-aligned offset, which a returned blob need not have.
  return Array.from(new Float32Array(Uint8Array.from(blob).buffer));
}

function toPoint(row: Row, withVector: boolean): PointWithVector {
  const point: PointWithVector = { id: row.point_id, payload: JSON.parse(row.payload) as PackPayload };
  if (withVector && row.vector) point.vector = decodeVector(row.vector);
  return point;
}

export async function findByContentHash(hash: string): Promise<PointWithVector | null> {
  const d = await getDb();
  const row = d.prepare("SELECT point_id, payload FROM packs WHERE content_sha256 = ? LIMIT 1").get(hash) as Row | undefined;
  return row ? toPoint(row, false) : null;
}

export async function findByPackId(packId: string): Promise<PointWithVector | null> {
  const d = await getDb();
  const row = d.prepare("SELECT point_id, payload, vector FROM packs WHERE pack_id = ? LIMIT 1").get(packId) as Row | undefined;
  return row ? toPoint(row, true) : null;
}

export async function upsertPack(pointId: string, vector: number[], payload: PackPayload): Promise<void> {
  const d = await getDb();
  d.prepare(
    `INSERT INTO packs (point_id, pack_id, content_sha256, ingested_at, payload, vector)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(point_id) DO UPDATE SET
       pack_id = excluded.pack_id, content_sha256 = excluded.content_sha256,
       ingested_at = excluded.ingested_at, payload = excluded.payload, vector = excluded.vector`
  ).run(pointId, payload.pack_id, payload.content_sha256, payload.ingested_at ?? "", JSON.stringify(payload), encodeVector(vector));
  log("info", "point_upserted", { pack_id: payload.pack_id, model_name: payload.model_name });
}

export async function deleteByPackId(packId: string): Promise<number> {
  const d = await getDb();
  const res = d.prepare("DELETE FROM packs WHERE pack_id = ?").run(packId);
  return Number(res.changes);
}

/** The filter shape buildFilter returns: Qdrant-style `must` conditions, evaluated here in JS. */
type Condition =
  | { key: string; match: { value: unknown } }
  | { key: string; match: { any: unknown[] } }
  | { key: string; range: { gte?: string; lte?: string } };

function asTime(v: unknown): number | null {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
}

export function matchesFilter(payload: PackPayload, filter?: Record<string, unknown>): boolean {
  const must = (filter?.must as Condition[] | undefined) ?? [];
  const p = payload as unknown as Record<string, unknown>;
  for (const c of must) {
    const actual = p[c.key];
    if ("range" in c) {
      const t = asTime(actual);
      if (t === null) return false;
      const gte = asTime(c.range.gte);
      const lte = asTime(c.range.lte);
      if (gte !== null && t < gte) return false;
      if (lte !== null && t > lte) return false;
    } else if ("any" in c.match) {
      const wanted = c.match.any;
      const have = Array.isArray(actual) ? actual : [actual];
      if (!have.some((x) => wanted.includes(x))) return false;
    } else {
      const wanted = c.match.value;
      if (Array.isArray(actual) ? !actual.includes(wanted) : actual !== wanted) return false;
    }
  }
  return true;
}

export async function searchByVector(
  vector: number[],
  limit: number,
  scoreThreshold: number,
  filter?: Record<string, unknown>,
): Promise<SearchHit[]> {
  const d = await getDb();
  const rows = d.prepare("SELECT point_id, payload, vector FROM packs").all() as Row[];
  const hits: SearchHit[] = [];
  for (const row of rows) {
    const payload = JSON.parse(row.payload) as PackPayload;
    if (!matchesFilter(payload, filter) || !row.vector) continue;
    const score = cosine(vector, decodeVector(row.vector));
    if (score >= scoreThreshold) hits.push({ id: row.point_id, score, payload });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function scrollPacks(
  filter: Record<string, unknown> | undefined,
  limit: number,
  offset: number,
): Promise<{ total: number; points: PointWithVector[] }> {
  const d = await getDb();
  const rows = d.prepare("SELECT point_id, payload FROM packs ORDER BY ingested_at DESC, point_id").all() as Row[];
  const matching = rows.map((r) => toPoint(r, false)).filter((p) => matchesFilter(p.payload, filter));
  return { total: matching.length, points: matching.slice(offset, offset + limit) };
}

export async function countPacks(): Promise<number> {
  const d = await getDb();
  return Number((d.prepare("SELECT COUNT(*) AS n FROM packs").get() as { n: number }).n);
}

export async function loadAllWithVectors(): Promise<PointWithVector[]> {
  const d = await getDb();
  return (d.prepare("SELECT point_id, payload, vector FROM packs ORDER BY point_id").all() as Row[]).map((r) => toPoint(r, true));
}

/** Replace stored vectors (the parity tool's re-embed and restore), all or nothing. */
export async function updateVectors(points: { id: string; vector: number[] }[]): Promise<void> {
  const d = await getDb();
  const stmt = d.prepare("UPDATE packs SET vector = ? WHERE point_id = ?");
  d.exec("BEGIN IMMEDIATE");
  try {
    for (const p of points) stmt.run(encodeVector(p.vector), p.id);
    d.exec("COMMIT");
  } catch (err) {
    d.exec("ROLLBACK");
    throw err;
  }
}

/** Build the filter from the public Filters object (same shape as before the store moved). */
export function buildFilter(
  f?: {
    client?: string;
    topic?: string;
    tags?: string[];
    mesh_terms?: string[];
    ingested_after?: string;
    ingested_before?: string;
  },
  extraMust: Array<Record<string, unknown>> = [],
): Record<string, unknown> | undefined {
  const must: Array<Record<string, unknown>> = [...extraMust];
  if (!f) return must.length ? { must } : undefined;
  if (f.client) must.push({ key: "client", match: { value: f.client } });
  if (f.topic) must.push({ key: "topic", match: { value: f.topic } });
  if (f.tags && f.tags.length) must.push({ key: "tags", match: { any: f.tags } });
  if (f.mesh_terms && f.mesh_terms.length) must.push({ key: "mesh_terms", match: { any: f.mesh_terms } });
  if (f.ingested_after || f.ingested_before) {
    const range: Record<string, string> = {};
    if (f.ingested_after) range.gte = f.ingested_after;
    if (f.ingested_before) range.lte = f.ingested_before;
    must.push({ key: "ingested_at", range });
  }
  return must.length ? { must } : undefined;
}
