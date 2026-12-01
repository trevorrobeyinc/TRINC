// Tests for src/semantic-search/semantic-search.ts (the SemanticSearch interface's helpers) and
// src/semantic-search/settings-migration.ts (miyo* settings -> semantic*). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  delegatingSearch,
  NO_SEMANTIC_SEARCH,
  searchWithRetry,
  type SemanticHit,
  type SemanticSearch,
} from "../src/semantic-search/semantic-search.ts";
import { migrateMiyoSettings } from "../src/semantic-search/settings-migration.ts";

const SCOPE = { vault: "V", limit: 5 };

function fakeSearch(answers: SemanticHit[][], backend = "fake"): SemanticSearch & { calls: number } {
  const s = {
    backend,
    calls: 0,
    isHealthy: async () => true,
    search: async () => answers[Math.min(s.calls++, answers.length - 1)],
    searchRelated: async () => [],
  };
  return s;
}

test("the off backend answers empty without contacting anything", async () => {
  assert.equal(NO_SEMANTIC_SEARCH.backend, "off");
  assert.equal(await NO_SEMANTIC_SEARCH.isHealthy(), false);
  assert.deepEqual(await NO_SEMANTIC_SEARCH.search("x", SCOPE), []);
  assert.deepEqual(await NO_SEMANTIC_SEARCH.searchRelated("a.md", SCOPE), []);
});

test("searchWithRetry keeps hits at or above the threshold", async () => {
  const s = fakeSearch([[{ path: "a.md", score: 0.9 }, { path: "b.md", score: 0.5 }, { path: "c.md", score: 0.2 }, { path: "d.md" }]]);
  const hits = await searchWithRetry(s, "q", SCOPE, 0.5, 0, async () => {});
  assert.deepEqual(hits.map((h) => h.path), ["a.md", "b.md"]);
});

test("searchWithRetry retries an empty answer with 1 s, 2 s, 4 s, 4 s backoff, then gives up empty", async () => {
  const s = fakeSearch([[]]);
  const sleeps: number[] = [];
  const hits = await searchWithRetry(s, "q", SCOPE, 0, 4, async (ms) => void sleeps.push(ms));
  assert.deepEqual(hits, []);
  assert.equal(s.calls, 5);
  assert.deepEqual(sleeps, [1000, 2000, 4000, 4000]);
});

test("searchWithRetry starts no new attempt once its time budget is spent", async () => {
  let clock = 0;
  let calls = 0;
  const slow: SemanticSearch = {
    backend: "slow",
    isHealthy: async () => true,
    search: async () => {
      calls++;
      clock += 45_000; // every attempt runs into a 45 s timeout and comes back empty
      return [];
    },
    searchRelated: async () => [],
  };
  const sleep = async (ms: number) => void (clock += ms);
  const hits = await searchWithRetry(slow, "q", SCOPE, 0.5, 3, sleep, 90_000, () => clock);
  assert.deepEqual(hits, []);
  assert.equal(calls, 2, "45 s, a 1 s backoff, 45 s more, and then the 90 s budget is spent");
  assert.ok(clock <= 91_000);
});

test("searchWithRetry passes the scope through untouched, rerank included", async () => {
  const seen: unknown[] = [];
  const s: SemanticSearch = {
    backend: "fake",
    isHealthy: async () => true,
    search: async (_q, scope) => {
      seen.push(scope);
      return [{ path: "a.md", score: 0.9 }];
    },
    searchRelated: async () => [],
  };
  await searchWithRetry(s, "q", { vault: "V", limit: 3, rerank: true }, 0.5, 0, async () => {});
  assert.deepEqual(seen, [{ vault: "V", limit: 3, rerank: true }]);
});

test("searchWithRetry stops as soon as an attempt finds something", async () => {
  const s = fakeSearch([[], [{ path: "late.md", score: 1 }]]);
  const hits = await searchWithRetry(s, "q", SCOPE, 0, 3, async () => {});
  assert.deepEqual(hits, [{ path: "late.md", score: 1 }]);
  assert.equal(s.calls, 2);
});

test("searchWithRetry survives a backend that breaks the no-reject contract", async () => {
  const broken: SemanticSearch = {
    backend: "broken",
    isHealthy: async () => true,
    search: async () => {
      throw new Error("boom");
    },
    searchRelated: async () => [],
  };
  assert.deepEqual(await searchWithRetry(broken, "q", SCOPE, 0, 1, async () => {}), []);
});

test("delegatingSearch follows the current backend on every call", async () => {
  let on = false;
  const live = fakeSearch([[{ path: "hit.md", score: 1 }]], "vault-search");
  const d = delegatingSearch(() => (on ? live : NO_SEMANTIC_SEARCH));
  assert.equal(d.backend, "off");
  assert.deepEqual(await d.search("q", SCOPE), []);
  on = true;
  assert.equal(d.backend, "vault-search");
  assert.deepEqual(await d.search("q", SCOPE), [{ path: "hit.md", score: 1 }]);
  // A backend without the optional methods still answers through the delegate.
  assert.deepEqual(await d.chunksForFile!("a.md"), []);
  assert.deepEqual(await d.indexNotes!(["a.md"], { vault: "V", waitMs: 0, pollMs: 0 }), { indexed: [], missing: ["a.md"] });
});

test("migrateMiyoSettings carries the operator's values to the new keys and drops the old ones", () => {
  const stored: Record<string, unknown> = {
    miyoEnabled: false,
    miyoPort: 8743,
    miyoSimilarityThreshold: 0.6,
    miyoMaxResults: 7,
    miyoIndexWaitMs: 9000,
    miyoIndexPollIntervalMs: 500,
    miyoSearchRetries: 2,
    autoRunZettelkasten: true,
  };
  assert.equal(migrateMiyoSettings(stored), true);
  assert.deepEqual(stored, {
    semanticSearchEnabled: false,
    semanticSimilarityThreshold: 0.6,
    semanticMaxResults: 7,
    semanticIndexWaitMs: 9000,
    semanticIndexPollIntervalMs: 500,
    semanticSearchRetries: 2,
    autoRunZettelkasten: true,
  });
});

test("migrateMiyoSettings never overwrites a new key, drops a wrongly typed old value, and is idempotent", () => {
  const stored: Record<string, unknown> = { miyoEnabled: false, semanticSearchEnabled: true, miyoMaxResults: "ten" };
  assert.equal(migrateMiyoSettings(stored), true);
  assert.deepEqual(stored, { semanticSearchEnabled: true });
  assert.equal(migrateMiyoSettings(stored), false);
  assert.equal(migrateMiyoSettings({}), false);
});
