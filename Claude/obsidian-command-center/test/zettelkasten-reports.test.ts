// Tests for src/zettelkasten/reports.ts: the report-note naming and writer that the zk-* palette commands and,
// since 2026-12-01, the bridge's writeReport share. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeZkReport, zkReportPath } from "../src/zettelkasten/reports.ts";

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

test("a folder at the report's path is never modified as if it were the note", async () => {
  const path = "R/x 2026-12-01.md";
  const { app, calls } = fakeApp({ folders: ["R"], files: [] });
  app.vault.getAbstractFileByPath = () => ({ path, children: [] }); // a TFolder has no extension
  await writeZkReport(app, "R", path, "body");
  assert.deepEqual(calls, [`create ${path} body`]);
});
