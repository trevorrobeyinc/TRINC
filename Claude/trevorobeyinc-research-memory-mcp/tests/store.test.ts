/**
 * Unit tests for the node:sqlite pack store (src/store.ts) with synthetic vectors: no embedder,
 * no network. Each run uses its own temporary database file.
 */
import { describe, it, expect, afterAll } from "vitest";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const TEST_DIR = mkdtempSync(join(tmpdir(), "rm-store-unit-"));
process.env.RESEARCH_MEMORY_DB = join(TEST_DIR, "packs.sqlite");
process.env.LOG_FILE = join(TEST_DIR, "test.log");

const store = await import("../src/store.js");
const { MODEL_DIM } = await import("../src/embed.js");
import type { PackPayload } from "../src/types.js";

/** A unit vector along one axis, so cosine between two of them is 1 (same axis) or 0. */
function axis(i: number, mix = 0): number[] {
  const v = new Array(MODEL_DIM).fill(0);
  v[i] = 1 - mix;
  if (mix) v[(i + 1) % MODEL_DIM] = mix;
  return v;
}

function payload(id: string, over: Partial<PackPayload> = {}): PackPayload {
  return {
    pack_id: id, client: "trevorobeyinc", topic: "t", tags: [], mesh_terms: [],
    ingested_at: "2026-11-01T00:00:00.000Z", pack_title: id, source_uri: `file:///x/${id}.md`,
    content_sha256: `sha-${id}`, synthesizer_version: "v", model_name: "m", model_dim: MODEL_DIM,
    snippet: "s", byte_size: 1, ...over,
  };
}

afterAll(() => rmSync(TEST_DIR, { recursive: true, force: true }));

describe("pack store (node:sqlite)", () => {
  it("creates its database 0600 and starts empty", async () => {
    await store.ensureCollection();
    expect(statSync(store.storePath).mode & 0o777).toBe(0o600);
    expect(await store.countPacks()).toBe(0);
  });

  it("upserts, finds by content hash and pack id, and round-trips the vector", async () => {
    await store.upsertPack("p1", axis(0), payload("pack-a", { tags: ["onc"], mesh_terms: ["X"] }));
    await store.upsertPack("p2", axis(1), payload("pack-b", { client: "acme", ingested_at: "2026-11-10T00:00:00.000Z" }));
    await store.upsertPack("p3", axis(0, 0.2), payload("pack-c", { topic: "glp1", tags: ["cardio"] }));
    expect(await store.countPacks()).toBe(3);
    expect((await store.findByContentHash("sha-pack-b"))?.payload.pack_id).toBe("pack-b");
    const a = await store.findByPackId("pack-a");
    expect(a?.id).toBe("p1");
    expect(a?.vector?.length).toBe(MODEL_DIM);
    expect(a?.vector?.[0]).toBe(1);
    expect(await store.findByPackId("nope")).toBeNull();
  });

  it("upsert on an existing point id replaces it in place", async () => {
    await store.upsertPack("p2", axis(2), payload("pack-b", { client: "acme", pack_title: "B v2", ingested_at: "2026-11-10T00:00:00.000Z" }));
    expect(await store.countPacks()).toBe(3);
    expect((await store.findByPackId("pack-b"))?.payload.pack_title).toBe("B v2");
  });

  it("searchByVector ranks by cosine, applies the threshold and the filter", async () => {
    const hits = await store.searchByVector(axis(0), 10, 0.5);
    expect(hits.map((h) => h.payload.pack_id)).toEqual(["pack-a", "pack-c"]);
    expect(hits[0].score).toBeCloseTo(1, 6);
    const onlyCardio = await store.searchByVector(axis(0), 10, 0, store.buildFilter({ tags: ["cardio"] }));
    expect(onlyCardio.map((h) => h.payload.pack_id)).toEqual(["pack-c"]);
    const exclude = await store.searchByVector(axis(0), 1, 0.5);
    expect(exclude).toHaveLength(1);
  });

  it("scrollPacks filters (client, mesh_terms, ingested range) and pages, newest first", async () => {
    expect((await store.scrollPacks(store.buildFilter({ client: "acme" }), 10, 0)).points.map((p) => p.payload.pack_id)).toEqual(["pack-b"]);
    expect((await store.scrollPacks(store.buildFilter({ mesh_terms: ["X"] }), 10, 0)).total).toBe(1);
    const after = await store.scrollPacks(store.buildFilter({ ingested_after: "2026-11-05T00:00:00.000Z" }), 10, 0);
    expect(after.points.map((p) => p.payload.pack_id)).toEqual(["pack-b"]);
    const page = await store.scrollPacks(undefined, 1, 1);
    expect(page.total).toBe(3);
    expect(page.points).toHaveLength(1);
    expect(page.points[0].vector).toBeUndefined();
  });

  it("updateVectors replaces vectors atomically and refuses a wrong dimension", async () => {
    await store.updateVectors([{ id: "p1", vector: axis(5) }]);
    expect((await store.findByPackId("pack-a"))?.vector?.[5]).toBe(1);
    await expect(store.updateVectors([{ id: "p1", vector: axis(6) }, { id: "p3", vector: [1, 2, 3] }])).rejects.toMatchObject({ code: "INVALID_ARGS" });
    expect((await store.findByPackId("pack-a"))?.vector?.[5]).toBe(1);
  });

  it("loadAllWithVectors returns every pack with its vector; deleteByPackId removes one", async () => {
    const all = await store.loadAllWithVectors();
    expect(all).toHaveLength(3);
    expect(all.every((p) => p.vector?.length === MODEL_DIM)).toBe(true);
    expect(await store.deleteByPackId("pack-c")).toBe(1);
    expect(await store.deleteByPackId("pack-c")).toBe(0);
    expect(await store.countPacks()).toBe(2);
  });
});
