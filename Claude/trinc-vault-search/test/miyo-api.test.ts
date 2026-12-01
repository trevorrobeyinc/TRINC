import { test } from "node:test";
import assert from "node:assert/strict";
import * as api from "../src/miyo-api.ts";
import { isIgnoredRel, qmdIgnoreGlobs } from "../src/config.ts";

const mdg: api.VaultConfig = { id: "my-digital-garden", name: "My Digital Garden", root: "/Users/x/My Digital Garden", ignore: ["copilot"], pdf: true };
const other: api.VaultConfig = { id: "notes", name: "Notes", root: "/Users/x/Notes", ignore: [], pdf: false };
const vaults = [mdg, other];

test("collections: markdown always, a -pdf collection only when PDFs are on", () => {
  assert.deepEqual(api.collectionsOf(vaults), ["my-digital-garden", "my-digital-garden-pdf", "notes"]);
});

test("resolveVaults matches an absolute path, a name, a basename or an id; none means every vault", () => {
  assert.deepEqual(api.resolveVaults({ vault: "/Users/x/My Digital Garden/" }, vaults), { ok: true, value: [mdg] });
  assert.deepEqual(api.resolveVaults({ folder_name: "My Digital Garden" }, vaults), { ok: true, value: [mdg] });
  assert.deepEqual(api.resolveVaults({ folder_path: "notes" }, vaults), { ok: true, value: [other] });
  assert.deepEqual(api.resolveVaults({}, vaults), { ok: true, value: vaults });
  const unknown = api.resolveVaults({ vault: "/elsewhere" }, vaults);
  assert.equal(unknown.ok, false);
  assert.equal(!unknown.ok && unknown.status, 404);
});

test("parseQuery flattens newlines (qmd's keyword parser refuses them) and refuses empty input", () => {
  assert.deepEqual(api.parseQuery("  trial\n design\r\n"), { ok: true, value: "trial design" });
  assert.equal(api.parseQuery("   ").ok, false);
  assert.equal(api.parseQuery(42).ok, false);
});

test("clampLimit bounds and defaults", () => {
  assert.equal(api.clampLimit(undefined, 10, 100), 10);
  assert.equal(api.clampLimit("7", 10, 100), 7);
  assert.equal(api.clampLimit(0, 10, 100), 1);
  assert.equal(api.clampLimit(5000, 10, 100), 100);
});

test("toMiyoResult: vault-relative path, chunk text, sidecar PDFs map back to the PDF", () => {
  const md = api.toMiyoResult({ file: "qmd://my-digital-garden/Inbox/Note.md", title: "Note", bestChunk: "body", bestChunkPos: 12, score: 0.81234567, docid: "abc" }, vaults, "m.gguf");
  assert.equal(md?.path, "Inbox/Note.md");
  assert.equal(md?.chunk_text, "body");
  assert.equal(md?.score, 0.812346);
  assert.equal(md?.id, "abc#12");
  assert.equal(md?.extension, "md");
  assert.equal(md?.vault, "My Digital Garden");
  const pdf = api.toMiyoResult({ file: "qmd://my-digital-garden-pdf/Books/Big Book.pdf.md", score: 0.5 }, vaults, null);
  assert.equal(pdf?.path, "Books/Big Book.pdf");
  assert.equal(pdf?.extension, "pdf");
  assert.equal(api.toMiyoResult({ file: "qmd://unknown/x.md", score: 1 }, vaults, null), null);
  assert.equal(api.toMiyoResult({ file: "not-virtual", score: 1 }, vaults, null), null);
});

test("sidecar names round-trip", () => {
  assert.equal(api.sidecarRelFor("PDF Downloads/a.pdf"), "PDF Downloads/a.pdf.md");
  assert.equal(api.pdfRelFromSidecar("PDF Downloads/a.pdf.md"), "PDF Downloads/a.pdf");
});

test("filters: numeric ranges, equals, containsAny; a missing field excludes", () => {
  const r: api.MiyoSearchResult = { id: "1", score: 1, path: "a.md", title: "A", chunk_text: "", extension: "md", mtime: 1_700_000_000_000, tags: ["trial", "oncology"], vault: "V" };
  const f = (x: unknown) => {
    const p = api.parseFilters(x);
    assert.ok(p.ok);
    return p.ok ? p.value : [];
  };
  assert.equal(api.passesFilters(r, f([{ field: "mtime", gte: 1_600_000_000_000, lte: 1_800_000_000_000 }])), true);
  assert.equal(api.passesFilters(r, f([{ field: "mtime", gt: 1_700_000_000_000 }])), false);
  assert.equal(api.passesFilters(r, f([{ field: "extension", equals: "md" }])), true);
  assert.equal(api.passesFilters(r, f([{ field: "tags", containsAny: ["cardiology", "oncology"] }])), true);
  assert.equal(api.passesFilters(r, f([{ field: "ctime", gte: 0 }])), false);
  assert.equal(api.parseFilters([{ field: "mtime", gte: "soon" }]).ok, false);
  assert.equal(api.parseFilters({}).ok, false);
});

test("bestPerFile keeps one hit per file, best score first", () => {
  const mk = (p: string, s: number): api.MiyoSearchResult => ({ id: p + s, score: s, path: p, title: null, chunk_text: null, extension: "md", vault: "V" });
  const out = api.bestPerFile([mk("a.md", 0.2), mk("b.md", 0.9), mk("a.md", 0.7)]);
  assert.deepEqual(out.map((r) => [r.path, r.score]), [["b.md", 0.9], ["a.md", 0.7]]);
});

test("parseRelativePath refuses absolute paths and traversal", () => {
  assert.deepEqual(api.parseRelativePath("./Inbox/a.md"), { ok: true, value: "Inbox/a.md" });
  assert.equal(api.parseRelativePath("/etc/passwd").ok, false);
  assert.equal(api.parseRelativePath("Inbox/../../x.md").ok, false);
  assert.equal(api.parseRelativePath("").ok, false);
});

test("insideRoots is a path-segment check, not a string prefix", () => {
  assert.equal(api.insideRoots("/Users/x/My Digital Garden/a.pdf", ["/Users/x/My Digital Garden"]), true);
  assert.equal(api.insideRoots("/Users/x/My Digital Garden Evil/a.pdf", ["/Users/x/My Digital Garden"]), false);
});

test("relatedQueryText strips front matter and link syntax, leads with the title, and is bounded", () => {
  const body = "---\ntags: [a]\n---\n# Heading\nSee [[Other Note|alias]] and ![[img.png]] **bold**.";
  assert.equal(api.relatedQueryText("My Note", body), "My Note. Heading See Other Note and bold .");
  assert.equal(api.relatedQueryText(null, "x".repeat(5000)).length, 1500);
});

test("decideRerank: never without the model; an explicit client choice is honoured", () => {
  const base = { explicit: undefined, limit: 10, indexing: false, rerankDefault: true, rerankAvailable: true };
  assert.equal(api.decideRerank({ ...base, rerankAvailable: false, explicit: true }), false);
  assert.equal(api.decideRerank({ ...base, explicit: false }), false);
  assert.equal(api.decideRerank({ ...base, explicit: true, indexing: true }), true);
});

test("ignore rules: configured folders, dot-folders and node_modules", () => {
  assert.equal(isIgnoredRel(mdg, "copilot/conv.md"), true);
  assert.equal(isIgnoredRel(mdg, ".obsidian/workspace.json"), true);
  assert.equal(isIgnoredRel(mdg, "a/node_modules/b.md"), true);
  assert.equal(isIgnoredRel(mdg, "copilotish/a.md"), false);
  assert.equal(isIgnoredRel(mdg, "Inbox/a.md"), false);
  assert.deepEqual(qmdIgnoreGlobs(mdg), ["copilot/**", "**/node_modules/**"]);
});
