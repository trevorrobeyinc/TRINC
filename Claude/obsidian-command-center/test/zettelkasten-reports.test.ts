// Tests for src/zettelkasten/reports.ts: the report-note naming and writer that the zk-* palette commands and,
// since 2026-12-01, the bridge's writeReport share. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appendZkSection,
  writeZkReport,
  zkNoteSection,
  zkReportPath,
  zkSectionLinks,
} from "../src/zettelkasten/reports.ts";

/** A fake app with only what the writer touches: adapter.exists, createFolder, getAbstractFileByPath, create, modify. */
function fakeApp(existing: { folders: string[]; files: string[] }) {
  const calls: string[] = [];
  const app = {
    vault: {
      adapter: { exists: async (p: string) => existing.folders.includes(p) },
      createFolder: async (p: string) => void calls.push(`createFolder ${p}`),
      getAbstractFileByPath: (p: string) => (existing.files.includes(p) ? { path: p, extension: "md" } : null),
      create: async (p: string, body: string) => void calls.push(`create ${p} ${body}`),
      modify: async (f: { path: string }, body: string) => void calls.push(`modify ${f.path} ${body}`),
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { app: app as any, calls };
}

test("a report is named <analysis> <note> <UTC date>.md in the folder, as the palette names it", () => {
  const at = new Date("2026-12-01T23:30:00-08:00"); // already 2026-12-02 in UTC
  assert.equal(zkReportPath("Zettelkasten/Reports", "serendipity", "GPS note", at), "Zettelkasten/Reports/serendipity GPS note 2026-12-02.md");
  assert.equal(zkReportPath("R", "Pipeline", "GPS note", at), "R/Pipeline GPS note 2026-12-02.md");
  assert.equal(zkReportPath("R", "health", "vault", at), "R/health vault 2026-12-02.md");
});

test("a first report creates the folder, then the note", async () => {
  const { app, calls } = fakeApp({ folders: [], files: [] });
  await writeZkReport(app, "Zettelkasten/Reports", "Zettelkasten/Reports/health vault 2026-12-01.md", "# Health");
  assert.deepEqual(calls, [
    "createFolder Zettelkasten/Reports",
    "create Zettelkasten/Reports/health vault 2026-12-01.md # Health",
  ]);
});

test("a second report the same day replaces the first, and an existing folder is left alone", async () => {
  const path = "Zettelkasten/Reports/serendipity GPS note 2026-12-01.md";
  const { app, calls } = fakeApp({ folders: ["Zettelkasten/Reports"], files: [path] });
  await writeZkReport(app, "Zettelkasten/Reports", path, "# Again");
  assert.deepEqual(calls, [`modify ${path} # Again`]);
});

// appendToNote (2026-12-01, operator: every Copilot agent run appends its result to the note in context).

test("an appended section nests the analysis under a dated heading and lists links without score numbers", () => {
  const at = new Date(2026, 11, 1, 17, 23); // local time: the heading is dated by the reader's clock
  const markdown = "# Serendipity\n## Unexpected Connections\n- one\n```\n# not a heading\n```\n###### deep";
  const section = zkNoteSection("Serendipity", markdown, [
    { wikilink: "[[Ideas/Networks]]", rationale: "Small worlds." },
    { wikilink: "[[Books/Robson.pdf]]" },
  ], at);
  assert.equal(
    section,
    [
      "## Zettelkasten: Serendipity (2026-12-01 17:23)",
      "",
      "### Serendipity",
      "#### Unexpected Connections",
      "- one",
      "```",
      "# not a heading",
      "```",
      "###### deep",
      "",
      "### Suggested links",
      "",
      "- [[Ideas/Networks]]: Small worlds.",
      "- [[Books/Robson.pdf]]",
    ].join("\n")
  );
  assert.doesNotMatch(section, /confidence|0\.\d/);
  assert.equal(zkNoteSection("Echo Chamber", "text", [], at), "## Zettelkasten: Echo Chamber (2026-12-01 17:23)\n\ntext");
});

test("section links keep the first of each wikilink, at most ten, from one or many suggestion lists", () => {
  const s = (n: number, rationale?: string) => ({ wikilink: `[[N${n}]]`, rationale, confidence: 1 / n, targetNote: `N${n}.md` });
  assert.deepEqual(zkSectionLinks([s(1, "a"), s(1, "dup")], [s(2)], null, "junk", [{ rationale: "no link" }]), [
    { wikilink: "[[N1]]", rationale: "a" },
    { wikilink: "[[N2]]" },
  ]);
  assert.equal(zkSectionLinks(Array.from({ length: 14 }, (_, i) => s(i + 1))).length, 10);
  assert.deepEqual(zkSectionLinks(undefined), []);
});

test("appending adds the section after one blank line in a single read-modify-write", async () => {
  const processed: string[] = [];
  const note = { path: "Ideas/Graphs.md", extension: "md" };
  const app = {
    vault: {
      getAbstractFileByPath: (p: string) => (p === note.path ? note : null),
      process: async (_f: unknown, fn: (text: string) => string) => void processed.push(fn("# Graphs\nBody.\n\n\n")),
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await appendZkSection(app as any, note.path, "## Zettelkasten: Serendipity (x)\n\ntext");
  assert.deepEqual(processed, ["# Graphs\nBody.\n\n## Zettelkasten: Serendipity (x)\n\ntext\n"]);
});

test("appending refuses a PDF, a folder or a missing path, so it can never write text into a non-note", async () => {
  const files: Record<string, unknown> = { "Books/R.pdf": { extension: "pdf" }, Ideas: { children: [] } };
  let wrote = false;
  const app = {
    vault: {
      getAbstractFileByPath: (p: string) => files[p] ?? null,
      process: async () => void (wrote = true),
    },
  };
  for (const p of ["Books/R.pdf", "Ideas", "Nope.md"]) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await assert.rejects(appendZkSection(app as any, p, "x"), new RegExp(`not a markdown note: ${p}`));
  }
  assert.equal(wrote, false);
});

test("a folder at the report's path is never modified as if it were the note", async () => {
  const path = "R/x 2026-12-01.md";
  const { app, calls } = fakeApp({ folders: ["R"], files: [] });
  app.vault.getAbstractFileByPath = () => ({ path, children: [] }); // a TFolder has no extension
  await writeZkReport(app, "R", path, "body");
  assert.deepEqual(calls, [`create ${path} body`]);
});
