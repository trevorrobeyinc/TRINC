// Tests for src/semantic-search/vault-search-client.ts: the one semantic-search client (2026-12-01), speaking
// vault-search's Miyo-compatible routes over vault-search.sock. Run: npm test
//
// A fake vault-search is served with the bridges' own socket helper on a short /tmp/uds-* home, and every client
// passes that home: nothing here touches the real run directory. The contract under test is "never reject": a
// missing socket, an error status, a malformed reply or a server that never answers all read as "no results".
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import type * as http from "node:http";
import { listenHttpOnSocket, socketPathFor, type UdsListener } from "../src/bridge/uds-listener.ts";
import { hitsFrom, VAULT_SEARCH_SOCKET, VaultSearchClient } from "../src/semantic-search/vault-search-client.ts";

const homes: string[] = [];
const listeners: UdsListener[] = [];

afterEach(async () => {
  await Promise.allSettled(listeners.splice(0).map((l) => l.close()));
  for (const h of homes.splice(0)) fs.rmSync(h, { recursive: true, force: true });
});

function makeHome(): string {
  const home = fs.mkdtempSync("/tmp/uds-");
  homes.push(home);
  return home;
}

interface Seen {
  method: string | undefined;
  url: string | undefined;
  headers: http.IncomingHttpHeaders;
  body: unknown;
}

// null = never answer; delayMs = answer that much later (a slow reranked search)
type Route = (seen: Seen) => { status: number; body: unknown; delayMs?: number } | null;

/** A fake vault-search on <home>'s vault-search.sock; `route` decides each answer. */
async function fakeVaultSearch(home: string, route: Route): Promise<Seen[]> {
  const seen: Seen[] = [];
  const listener = await listenHttpOnSocket(
    (req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        const s: Seen = { method: req.method, url: req.url, headers: req.headers, body: text ? JSON.parse(text) : null };
        seen.push(s);
        const answer = route(s);
        if (answer === null) return;
        const send = (): void => {
          if (res.destroyed) return;
          res.writeHead(answer.status, { "Content-Type": "application/json" });
          res.end(typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body));
        };
        if (answer.delayMs) setTimeout(send, answer.delayMs);
        else send();
      });
    },
    { socketPath: socketPathFor(VAULT_SEARCH_SOCKET, home), home, watchIntervalMs: 0, closeGraceMs: 100 }
  );
  listeners.push(listener);
  return seen;
}

const SCOPE = { vault: "My Digital Garden", limit: 5 };

test("with no vault-search running, every call resolves empty and nothing throws", async () => {
  const client = new VaultSearchClient({ home: makeHome() });
  assert.equal(await client.isHealthy(), false);
  assert.deepEqual(await client.search("graph theory", SCOPE), []);
  assert.deepEqual(await client.searchRelated("Notes/Idea.md", SCOPE), []);
  assert.deepEqual(await client.indexNotes(["A.md", "B.md"], { vault: SCOPE.vault, waitMs: 0, pollMs: 50 }), {
    indexed: [],
    missing: ["A.md", "B.md"],
  });
});

test("health is true only for a 200 with status ok", async () => {
  const home = makeHome();
  let reply: { status: number; body: unknown } = { status: 200, body: { status: "ok", engine: "qmd" } };
  await fakeVaultSearch(home, () => reply);
  const client = new VaultSearchClient({ home });
  assert.equal(await client.isHealthy(), true);
  reply = { status: 200, body: { status: "degraded" } };
  assert.equal(await client.isHealthy(), false);
  reply = { status: 503, body: { status: "ok" } };
  assert.equal(await client.isHealthy(), false);
});

test("search posts {query, vault, limit} to /v0/search and keeps only well-formed hits", async () => {
  const home = makeHome();
  const seen = await fakeVaultSearch(home, () => ({
    status: 200,
    body: {
      results: [
        { id: "1", path: "Notes/Idea.md", score: 0.82, title: "Idea", chunk_text: "an idea", vault: "My Digital Garden" },
        { id: "2", path: "", score: 0.5 },
        { id: "3", score: 0.4 },
        "junk",
        { id: "4", path: "PDFs/Paper.pdf", score: "high", title: null, chunk_text: null },
      ],
    },
  }));
  const hits = await new VaultSearchClient({ home }).search("graph theory", SCOPE);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].method, "POST");
  assert.equal(seen[0].url, "/v0/search");
  assert.deepEqual(seen[0].body, { query: "graph theory", vault: "My Digital Garden", limit: 5 });
  // The browser guard on vault-search refuses any Origin or Referer; the client must never send one.
  assert.equal(seen[0].headers.origin, undefined);
  assert.equal(seen[0].headers.referer, undefined);
  assert.deepEqual(hits, [
    { path: "Notes/Idea.md", score: 0.82, title: "Idea", chunk_text: "an idea", vault: "My Digital Garden" },
    { path: "PDFs/Paper.pdf" },
  ]);
});

test("a reranked search sends rerank: true and gets its own, longer timeout", async () => {
  const home = makeHome();
  // Every answer takes 300 ms, like a reranked search; a plain search is allowed only 100 ms here.
  const seen = await fakeVaultSearch(home, (s) => ({
    status: 200,
    delayMs: 300,
    body: { results: [{ path: "Notes/Idea.md", score: (s.body as { rerank?: boolean }).rerank ? 0.87 : 1 }] },
  }));
  const client = new VaultSearchClient({ home, searchTimeoutMs: 100, rerankTimeoutMs: 3000 });
  assert.deepEqual(await client.search("graph theory", { ...SCOPE, rerank: true }), [{ path: "Notes/Idea.md", score: 0.87 }]);
  assert.deepEqual(seen[0].body, { query: "graph theory", vault: "My Digital Garden", limit: 5, rerank: true });
  // The same slow answer to a plain search times out to no hits, and a plain search never sends the key.
  assert.deepEqual(await client.search("graph theory", SCOPE), []);
  assert.equal("rerank" in (seen[1].body as object), false);
});

test("an empty query is not sent at all", async () => {
  const home = makeHome();
  const seen = await fakeVaultSearch(home, () => ({ status: 200, body: { results: [] } }));
  assert.deepEqual(await new VaultSearchClient({ home }).search("   ", SCOPE), []);
  assert.equal(seen.length, 0);
});

test("searchRelated posts file_path, and a 404 (note not indexed yet) reads as no hits", async () => {
  const home = makeHome();
  let status = 200;
  const seen = await fakeVaultSearch(home, () =>
    status === 200
      ? { status, body: { results: [{ path: "Other.md", score: 0.7, title: "Other", vault: "My Digital Garden" }] } }
      : { status, body: { detail: "No indexed chunks found for file_path" } }
  );
  const client = new VaultSearchClient({ home });
  assert.deepEqual(await client.searchRelated("Notes/Idea.md", SCOPE), [
    { path: "Other.md", score: 0.7, title: "Other", vault: "My Digital Garden" },
  ]);
  assert.equal(seen[0].url, "/v0/search/related");
  assert.deepEqual(seen[0].body, { file_path: "Notes/Idea.md", vault: "My Digital Garden", limit: 5 });
  status = 404;
  assert.deepEqual(await client.searchRelated("New.md", SCOPE), []);
});

test("a reply that is not JSON reads as no hits", async () => {
  const home = makeHome();
  await fakeVaultSearch(home, () => ({ status: 200, body: "<html>not json" }));
  assert.deepEqual(await new VaultSearchClient({ home }).search("x", SCOPE), []);
});

test("a server that never answers times out to no hits instead of hanging", async () => {
  const home = makeHome();
  await fakeVaultSearch(home, () => null);
  const started = Date.now();
  const hits = await new VaultSearchClient({ home, searchTimeoutMs: 300 }).search("x", SCOPE);
  assert.deepEqual(hits, []);
  assert.ok(Date.now() - started < 3000, "the timeout must end the call");
});

test("indexNotes starts a scan, then polls /v0/folder/files per note until indexed or the wait ends", async () => {
  const home = makeHome();
  const indexed = new Set(["OpenClaw/run/Overview.md"]);
  const seen = await fakeVaultSearch(home, (s) => {
    if (s.url === "/v0/scan") return { status: 200, body: { status: "started" } };
    const url = new URL(s.url ?? "/", "http://socket");
    const p = url.searchParams.get("file_path") ?? "";
    return { status: 200, body: { files: indexed.has(p) ? [{ path: p }] : [], total: indexed.size } };
  });
  const result = await new VaultSearchClient({ home }).indexNotes(
    ["OpenClaw/run/Overview.md", "OpenClaw/run/Synthesizer.md"],
    { vault: "My Digital Garden", waitMs: 150, pollMs: 50 }
  );
  assert.deepEqual(result, { indexed: ["OpenClaw/run/Overview.md"], missing: ["OpenClaw/run/Synthesizer.md"] });
  assert.equal(seen[0].method, "POST");
  assert.equal(seen[0].url, "/v0/scan");
  const poll = new URL(seen[1].url ?? "/", "http://socket");
  assert.equal(poll.pathname, "/v0/folder/files");
  assert.equal(poll.searchParams.get("vault"), "My Digital Garden");
  assert.equal(poll.searchParams.get("limit"), "1");
});

test("hitsFrom ignores anything but a 200 with a results array", () => {
  assert.deepEqual(hitsFrom(null), []);
  assert.deepEqual(hitsFrom({ status: 500, json: { results: [{ path: "a.md" }] } }), []);
  assert.deepEqual(hitsFrom({ status: 200, json: { results: "nope" } }), []);
  assert.deepEqual(hitsFrom({ status: 200, json: { results: [{ path: "a.md", score: Infinity }] } }), [{ path: "a.md" }]);
});
