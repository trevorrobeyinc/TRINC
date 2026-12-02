// Tests for src/zettelkasten/engine/zettelkasten-service.ts, the Zettelkasten engine moved in from
// vault-zettelkasten on 2026-12-01. Run: npm test
//
// The work order's promise under test: with semantic search gone (Miyo uninstalled, vault-search not up yet, or
// switched off), every analysis still completes, with empty related-note lists, and never throws because of it.
// The service runs here with a fake vault, a fake model and the real "off" backend, so nothing leaves the process.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_SEMANTIC_SEARCH, type SemanticSearch } from "../src/semantic-search/semantic-search.ts";
import { ZettelkastenService, type VaultReader } from "../src/zettelkasten/engine/zettelkasten-service.ts";
import type { TextGenerationRequest, TextGenerator } from "../src/zettelkasten/engine/model-types.ts";
import { buildLinkingAppendix, runVaultZKLinking } from "../src/zettelkasten/linker.ts";
import { VaultFS } from "../src/zettelkasten/engine/vault-fs.ts";
import type { SearchScope } from "../src/semantic-search/semantic-search.ts";

const NOTES: Record<string, string> = {
  "Ideas/Graphs.md": "# Graphs\nNodes and edges. See [[Networks]].",
  "Ideas/Networks.md": "# Networks\nSmall worlds. See [[Graphs]].",
  "Ideas/Lonely.md": "# Lonely\nNobody links here.",
};

function fakeVault(): VaultReader {
  return {
    listFiles: async () => Object.keys(NOTES).sort(),
    readFile: async (p) => {
      if (!(p in NOTES)) throw new Error(`File not found: ${p}`);
      return NOTES[p];
    },
    stat: async () => ({ mtime: new Date("2026-11-01T00:00:00Z"), size: 10 }),
    extractWikilinks: (content) => [...content.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()),
  };
}

/** A model that answers the JSON extraction prompts with JSON and every synthesis prompt with one bullet. */
function fakeModel(classification: unknown = { relationships: [] }): TextGenerator & { calls: number } {
  const m = {
    calls: 0,
    async generateText(req: TextGenerationRequest) {
      m.calls++;
      const system = req.messages[0]?.content ?? "";
      if (system.includes("semantic relationship classifier")) return { text: JSON.stringify(classification) };
      if (system.includes('{"concepts"')) return { text: '{"concepts":["graphs","networks"]}' };
      if (system.includes('"assumptions"')) return { text: '{"assumptions":["graphs are useful"]}' };
      if (system.includes('"structuralPattern"')) return { text: '{"structuralPattern":"p","domain":"math","concepts":["graphs"]}' };
      return { text: "- **Insight**: something about [[Graphs]]" };
    },
  };
  return m;
}

const DEFAULT_MODEL = () => ({ key: "openai|test", name: "test", provider: "openai" });

function service(search: SemanticSearch = NO_SEMANTIC_SEARCH, model: TextGenerator = fakeModel()): ZettelkastenService {
  return new ZettelkastenService(fakeVault(), search, model, DEFAULT_MODEL, "Test Vault");
}

const REQ = { notePath: "Ideas/Graphs.md", options: { limit: 10, batchMode: false, writeReport: false } };

test("with search off, all five note analyses complete with the model's text and no related notes", async () => {
  const svc = service();
  for (const run of [
    () => svc.crossDomain(REQ),
    () => svc.echoChamber(REQ),
    () => svc.semanticLinker(REQ),
    () => svc.orphanRescue(REQ),
  ]) {
    const r = await run();
    assert.equal(r.ok, true);
    assert.match(r.content, /Insight/);
    assert.deepEqual(r.suggestions, []);
    assert.equal(r.metadata.vault, "Test Vault");
  }
  // Serendipity also suggests random vault notes, which need no search at all.
  const s = await svc.serendipity(REQ);
  assert.equal(s.ok, true);
  assert.ok(s.suggestions.every((x) => x.targetNote in NOTES));
});

test("a search backend that throws instead of answering still cannot fail an analysis", async () => {
  const throwing: SemanticSearch = {
    backend: "broken",
    isHealthy: async () => {
      throw new Error("down");
    },
    search: async () => {
      throw new Error("down");
    },
    searchRelated: async () => {
      throw new Error("down");
    },
  };
  const r = await service(throwing).crossDomain(REQ);
  assert.equal(r.ok, true);
  assert.deepEqual(r.suggestions, []);
});

test("related hits from the backend flow into suggestions, deduplicated by path", async () => {
  const search: SemanticSearch = {
    backend: "fake",
    isHealthy: async () => true,
    search: async () => [{ path: "Ideas/Networks.md", score: 0.8, chunk_text: "small worlds" }],
    searchRelated: async () => [{ path: "Ideas/Networks.md", score: 0.9 }, { path: "Ideas/Lonely.md", score: 0.3 }],
  };
  const r = await service(search).crossDomain(REQ);
  assert.deepEqual(r.suggestions.map((s) => s.targetNote), ["Ideas/Networks.md", "Ideas/Lonely.md"]);
  assert.ok(r.metadata.miyoQueries > 0);
});

test("suggestions never link the analyzed note to itself, and a rationale leaves front matter out (2026-12-01 agent test)", async () => {
  const search: SemanticSearch = {
    backend: "fake",
    isHealthy: async () => true,
    search: async () => [
      { path: "Ideas/Graphs.md", score: 1, chunk_text: "# Graphs\nNodes and edges." }, // its own concepts find it first
      { path: "Ideas/Networks.md", score: 0.5, chunk_text: "---\ntags: [x]\nsource: y\n---\n# Networks\nSmall   worlds." },
    ],
    searchRelated: async () => [],
  };
  for (const analysis of ["serendipity", "crossDomain"] as const) {
    const r = await service(search)[analysis](REQ);
    assert.ok(!r.suggestions.some((s) => s.targetNote === "Ideas/Graphs.md"), `${analysis}: no link to the note itself`);
    const networks = r.suggestions.find((s) => s.targetNote === "Ideas/Networks.md");
    assert.equal(networks?.rationale, "# Networks Small worlds.", `${analysis}: the rationale skips the front matter`);
  }
});

test("the semantic linker survives a relationship the model returned without a type", async () => {
  const search: SemanticSearch = {
    backend: "fake",
    isHealthy: async () => true,
    search: async () => [],
    searchRelated: async () => [{ path: "Ideas/Networks.md", score: 0.9 }],
  };
  const model = fakeModel({
    relationships: [{ target: "Ideas/Networks.md", subtype: "supports", confidence: 0.7, rationale: "r" }],
  });
  const r = await service(search, model).semanticLinker(REQ);
  assert.equal(r.relationships?.[0].type, "logical");
  assert.equal(r.relationships?.[0].subtype, "supports");
});

test("vault health counts orphans from the link graph without any search or model call", async () => {
  const model = fakeModel();
  const flat: VaultReader = {
    ...fakeVault(),
    listFiles: async () => ["Graphs.md", "Lonely.md", "Networks.md"],
    readFile: async (p) => NOTES[`Ideas/${p}`],
  };
  const r = await new ZettelkastenService(flat, NO_SEMANTIC_SEARCH, model, DEFAULT_MODEL, "Test Vault").vaultHealth({});
  assert.equal(r.healthScore?.totalFiles, 3);
  assert.deepEqual(r.healthScore?.orphanPaths, ["Lonely.md"]);
  assert.equal(model.calls, 0);
});

// Found while moving the engine (2026-12-01), left as it was: buildLinkGraph resolves [[Networks]] only to a note at
// the vault root or by its full path, while Obsidian links usually name the basename of a note in a folder. So every
// note in a folder that is linked by basename counts as an orphan, and vault health and the orphan scan overstate
// orphans. Fixing it changes what their reports say, so it is its own change.
test(
  "vault health resolves basename links to notes in folders",
  { todo: "buildLinkGraph matches only root-level or full-path links" },
  async () => {
    const r = await service().vaultHealth({});
    assert.deepEqual(r.healthScore?.orphanPaths, ["Ideas/Lonely.md"]);
  }
);

test("a request that brings its own model is used instead of the settings default", async () => {
  const seen: string[] = [];
  const model: TextGenerator = {
    async generateText(req) {
      seen.push(req.model.name);
      return { text: "- ok" };
    },
  };
  await service(NO_SEMANTIC_SEARCH, model).orphanRescue({
    ...REQ,
    model: { key: "openai|caller", name: "caller-model", provider: "openai", apiKey: "k" },
  });
  assert.ok(seen.length > 0 && seen.every((n) => n === "caller-model"));
});

test("a PDF neighbor is never read as text: the semantic linker uses the hit's own chunk_text", async () => {
  const prompts: string[] = [];
  const model: TextGenerator = {
    async generateText(req) {
      prompts.push(req.messages.map((m) => m.content).join("\n"));
      return { text: '{"relationships":[]}' };
    },
  };
  const search: SemanticSearch = {
    backend: "fake",
    isHealthy: async () => true,
    search: async () => [],
    searchRelated: async () => [
      { path: "Books/Smart Notes.pdf", score: 0.6, chunk_text: "the slip-box text layer" },
      { path: "Ideas/Networks.md", score: 0.5 },
    ],
  };
  // The real VaultFS over a fake vault: a PDF is refused, a note is read.
  const vaultFs = new VaultFS({
    vault: {
      getAbstractFileByPath: (p: string) => ({ path: p, extension: p.split(".").pop() }),
      read: async (f: { path: string }) => (f.path.endsWith(".pdf") ? "%PDF-1.7 binary" : NOTES[f.path] ?? ""),
      getMarkdownFiles: () => [],
    },
  } as never);
  await new ZettelkastenService(vaultFs, search, model, DEFAULT_MODEL, "Test Vault").semanticLinker(REQ);
  const classification = prompts.find((p) => p.includes("semantic relationship classifier")) ?? "";
  assert.match(classification, /Books\/Smart Notes\.pdf\*\*: the slip-box text layer/);
  assert.match(classification, /Ideas\/Networks\.md\*\*: # Networks/);
  assert.doesNotMatch(classification, /%PDF/);
});

test("VaultFS reads markdown notes only", async () => {
  const fs = new VaultFS({
    vault: {
      getAbstractFileByPath: (p: string) => (p === "missing.md" ? null : { path: p, extension: p.split(".").pop() }),
      read: async () => "note text",
      getMarkdownFiles: () => [],
    },
  } as never);
  assert.equal(await fs.readFile("Ideas/Graphs.md"), "note text");
  await assert.rejects(fs.readFile("Books/Smart Notes.pdf"), /Not a markdown note/);
  await assert.rejects(fs.readFile("missing.md"), /File not found/);
});

test("the linker reranks its one thresholded search and drops the note itself from its connections", async () => {
  const scopes: SearchScope[] = [];
  const search: SemanticSearch = {
    backend: "fake",
    isHealthy: async () => true,
    search: async (_q, scope) => {
      scopes.push(scope);
      return [
        { path: "OpenClaw/run/Synthesizer.md", score: 0.99, title: "Synthesizer" },
        { path: "Ideas/Graphs.md", score: 0.8, title: "Graphs" },
        { path: "Ideas/Lonely.md", score: 0.2, title: "Lonely" },
      ];
    },
    searchRelated: async () => [],
  };
  const ok = async () => ({ ok: true as const, content: "- analysis" });
  const zk = { serendipity: ok, crossDomain: ok, echoChamber: ok, semanticLinker: ok, orphanRescue: ok, vaultHealth: ok, pipeline: ok };
  let written = "";
  const vault = {
    getAbstractFileByPath: (p: string) => ({ path: p }),
    read: async () => "synthesizer body",
    modify: async (_f: unknown, text: string) => {
      written = text;
    },
  };
  await runVaultZKLinking(zk as never, "synthesizer body", "OpenClaw/run/Synthesizer.md", vault as never, search, {
    vault: "Test Vault",
    threshold: 0.5,
    maxResults: 10,
    searchRetries: 0,
  });
  assert.deepEqual(scopes, [{ vault: "Test Vault", limit: 11, rerank: true }]);
  assert.match(written, /### Semantic Connections\n/);
  assert.match(written, /\[\[Ideas\/Graphs\|Graphs\]\] \(similarity: 0\.80\)/);
  assert.doesNotMatch(written, /\[\[OpenClaw\/run\/Synthesizer\]\]/);
  assert.doesNotMatch(written, /Ideas\/Lonely/);
});

test("the linker's Semantic Connections list links by path and labels each link with the note's own name", () => {
  const empty = { crossDomain: null, echoChamber: null, semantic: null, orphans: null, serendipity: null };
  const text = buildLinkingAppendix(empty, [
    { path: "Ideas/Graphs.md", score: 0.91, title: "Graphs" },
    { path: "Ideas/Networks.md", score: 0.5, title: "Small-world networks", chunk_text: "Small worlds" },
    { path: "Root note.md", score: 0.4, title: "Root note" },
  ]);
  assert.match(text, /## Zettelkasten Graph Intelligence/);
  assert.match(text, /### Semantic Connections\n/);
  assert.match(text, /- \[\[Ideas\/Graphs\|Graphs\]\] \(similarity: 0\.91\)/);
  assert.match(text, /- \[\[Ideas\/Networks\|Networks\]\] \(similarity: 0\.50\) — "Small worlds\.\.\."/);
  assert.match(text, /- \[\[Root note\]\] \(similarity: 0\.40\)/);
  assert.equal(buildLinkingAppendix(empty, []), "");
});

test("a heading reported as the title never labels a link, and front matter never reaches the excerpt (2026-12-01 live)", () => {
  const empty = { crossDomain: null, echoChamber: null, semantic: null, orphans: null, serendipity: null };
  const text = buildLinkingAppendix(empty, [
    {
      path: "Learning/AI/Machine learning.md",
      score: 0.61,
      title: "Keywords",
      chunk_text: "---\ntitle: Machine learning | LinkedIn Learning transcription\nsource: https://example.com\n---\n\n## Keywords\n- [[Supervised learning]]",
    },
    { path: "Notes/Only front matter.md", score: 0.52, title: "Keywords", chunk_text: "---\ntitle: never closed" },
  ]);
  assert.match(text, /- \[\[Learning\/AI\/Machine learning\|Machine learning\]\] \(similarity: 0\.61\) — "## Keywords - \[\[Supervised learning\]\]\.\.\."/);
  assert.match(text, /- \[\[Notes\/Only front matter\|Only front matter\]\] \(similarity: 0\.52\)\n/);
  assert.doesNotMatch(text, /\|Keywords\]\]/);
  assert.doesNotMatch(text, /title: Machine learning/);
});
