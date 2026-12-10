#!/usr/bin/env node
// Cutover step for the OpenClaw -> TRINC relabel (decided 2026-12-02, landed 2026-12-10): move the engine's run notes from the
// vault's OpenClaw/ folder to TRINC/, relabel their front matter, rewrite their links, and point each
// run record's artifacts.vault_notes at the new paths. Dry run unless --apply.
//
//   node ops/trinc-relabel/migrate-vault-runs.mjs [--apply] [--vault DIR] [--workflows DIR] [--backup DIR]
//
// Why each part exists:
//   - The engine's publisher (config/vault-publish.json "vaultOutputFolder": "TRINC") and Command Center
//     (vaultOutputFolder, migrated by src/legacy-engine-settings.ts) look for runs under TRINC/. Runs left
//     in OpenClaw/ would be invisible to the plugin and republished by the publisher's backfill.
//   - artifacts.vault_notes in workspace/workflows/<id>/workflow.json is how the plugin rehydrates a run
//     instead of writing it again; it must name paths that exist.
//   - Notes with `sealed_bundle: true` are verbatim copies of a sealed deliverable. They move with their
//     folder but are never edited (operator decision, 2026-12-02).
//
// Refuses to run while Obsidian is open (it would see 89 deletes and 89 creates mid-edit), when TRINC/
// already exists, or when a run record would not re-serialize byte for byte. Backs up the whole folder and
// every record it changes first, and keeps each note's mtime. Undo: printed at the end.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : fallback;
};
const APPLY = flag("--apply");
const DEFAULT_VAULT = path.join(os.homedir(), "My Digital Garden");
const VAULT = opt("--vault", DEFAULT_VAULT);
const WORKFLOWS = opt(
  "--workflows",
  path.join(os.homedir(), "TRINC", "Trevor Robey Intelligence Network Citations", "workspace", "workflows"),
);
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*$/, "").replace("T", "-");
const BACKUP = opt("--backup", path.join(os.homedir(), ".local", "share", "trinc-rollback", `vault-runs-${STAMP}`));
const OLD = "OpenClaw";
const NEW = "TRINC";
const OLD_DIR = path.join(VAULT, OLD);
const NEW_DIR = path.join(VAULT, NEW);

function die(message) {
  console.error(`STOP: ${message}`);
  process.exit(1);
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && entry.name.endsWith(".md")) out.push(full);
  }
  return out.sort();
}

/** Split a note into its front matter block (with fences) and body; null front matter if none. */
function splitFrontMatter(text) {
  if (!text.startsWith("---\n")) return { fm: null, body: text };
  const end = text.indexOf("\n---\n", 4);
  if (end < 0) return { fm: null, body: text };
  return { fm: text.slice(0, end + 5), body: text.slice(end + 5) };
}

const isSealed = (fm) => fm !== null && /^sealed_bundle:\s*true\s*$/m.test(fm);

/** The note's new text, plus counts of what changed. Never called for sealed notes. */
function relabelNote(text) {
  const { fm, body } = splitFrontMatter(text);
  const counts = { type: 0, tag: 0, links: 0, publisherPath: 0 };
  const swap = (s, re, to, key) =>
    s.replace(re, (...m) => {
      counts[key] += 1;
      return typeof to === "function" ? to(...m) : to;
    });
  let newFm = fm;
  if (newFm !== null) {
    newFm = swap(newFm, /^type: openclaw\//gm, "type: trinc/", "type");
    newFm = swap(newFm, /^(\s+- )openclaw$/gm, (_m, lead) => `${lead}trinc`, "tag");
  }
  const fixLinks = (s) =>
    swap(s, /\[\[(My Digital Garden\/)?OpenClaw\//g, (_m, vaultPrefix) => `[[${vaultPrefix ?? ""}${NEW}/`, "links");
  let newBody = fixLinks(body);
  if (newFm !== null) newFm = fixLinks(newFm);
  newBody = swap(newBody, /`openclaw-bridge\/vault\/workflow-vault-publisher\.js`/g,
    "`trinc-bridge/vault/workflow-vault-publisher.js`", "publisherPath");
  return { text: (newFm ?? "") + newBody, counts };
}

/** Rewrite every OpenClaw/ path inside artifacts.vault_notes; returns the new file text or null. */
function relabelRecord(file) {
  const text = fs.readFileSync(file, "utf8");
  const record = JSON.parse(text);
  if (JSON.stringify(record, null, 2) + "\n" !== text) die(`${file} does not re-serialize byte for byte; edit it by hand`);
  const notes = record?.artifacts?.vault_notes;
  if (!notes) return null;
  let changed = 0;
  const fix = (v) => {
    if (typeof v === "string" && v.startsWith(`${OLD}/`)) {
      changed += 1;
      return `${NEW}/${v.slice(OLD.length + 1)}`;
    }
    if (Array.isArray(v)) return v.map(fix);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]));
    return v;
  };
  record.artifacts.vault_notes = fix(notes);
  const out = JSON.stringify(record, null, 2) + "\n";
  if (out.includes(`"${OLD}/`)) die(`${file} still names ${OLD}/ outside artifacts.vault_notes; edit it by hand`);
  return changed ? { out, changed, notes: record.artifacts.vault_notes } : null;
}

function obsidianRunning() {
  try {
    execFileSync("/usr/bin/pgrep", ["-x", "Obsidian"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function writeKeepingTimes(file, text) {
  const st = fs.statSync(file);
  const tmp = `${file}.trinc-migrate.tmp`;
  fs.writeFileSync(tmp, text, { mode: st.mode & 0o777 });
  fs.renameSync(tmp, file);
  fs.utimesSync(file, st.atime, st.mtime);
}

// ── Preflight ────────────────────────────────────────────────────────────────
if (!fs.existsSync(OLD_DIR)) die(`${OLD_DIR} does not exist (already migrated?)`);
if (fs.existsSync(NEW_DIR)) die(`${NEW_DIR} already exists; refusing to merge folders`);
if (!fs.existsSync(WORKFLOWS)) die(`${WORKFLOWS} does not exist`);
// The live vault only: a test copy elsewhere is not open in Obsidian.
if (APPLY && VAULT === DEFAULT_VAULT && obsidianRunning()) die("Obsidian is running; quit it first");

const notes = walk(OLD_DIR);
const plan = notes.map((file) => {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(OLD_DIR, file);
  if (isSealed(splitFrontMatter(text).fm)) return { rel, sealed: true };
  const { text: next, counts } = relabelNote(text);
  return { rel, sealed: false, next, counts, changed: next !== text };
});
const records = fs
  .readdirSync(WORKFLOWS, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(WORKFLOWS, d.name, "workflow.json")))
  .map((d) => path.join(WORKFLOWS, d.name, "workflow.json"))
  .map((file) => ({ file, result: relabelRecord(file) }))
  .filter((r) => r.result);

const total = (key) => plan.reduce((n, p) => n + (p.counts?.[key] ?? 0), 0);
console.log(`${APPLY ? "APPLY" : "DRY RUN"}: ${OLD_DIR} -> ${NEW_DIR}`);
console.log(`  notes: ${notes.length} (${plan.filter((p) => p.sealed).length} sealed, left as written; ${plan.filter((p) => p.changed).length} relabelled)`);
console.log(`  front matter: ${total("type")} type lines, ${total("tag")} tags; links rewritten: ${total("links")}; publisher path: ${total("publisherPath")}`);
console.log(`  run records: ${records.length} (${records.reduce((n, r) => n + r.result.changed, 0)} paths in artifacts.vault_notes)`);
if (!APPLY) {
  console.log("Nothing written. Re-run with --apply (Obsidian closed, no run in flight).");
  process.exit(0);
}

// ── Back up, then move, then edit ────────────────────────────────────────────
fs.mkdirSync(BACKUP, { recursive: true, mode: 0o700 });
fs.cpSync(OLD_DIR, path.join(BACKUP, OLD), { recursive: true, preserveTimestamps: true });
for (const { file } of records) {
  const dest = path.join(BACKUP, "workflows", path.basename(path.dirname(file)), "workflow.json");
  fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
  fs.copyFileSync(file, dest);
}
fs.renameSync(OLD_DIR, NEW_DIR);
for (const p of plan) if (p.changed) writeKeepingTimes(path.join(NEW_DIR, p.rel), p.next);
for (const { file, result } of records) fs.writeFileSync(file, result.out);

// ── Verify ───────────────────────────────────────────────────────────────────
const after = walk(NEW_DIR);
if (after.length !== notes.length) die(`note count changed: ${notes.length} -> ${after.length}`);
for (const file of after) {
  const text = fs.readFileSync(file, "utf8");
  if (isSealed(splitFrontMatter(text).fm)) continue;
  if (/\[\[(My Digital Garden\/)?OpenClaw\//.test(text) || /^type: openclaw\//m.test(text)) die(`${file} still names OpenClaw`);
}
for (const { result } of records) {
  for (const rel of [result.notes.overview, ...(result.notes.files ?? [])].filter(Boolean)) {
    if (!fs.existsSync(path.join(VAULT, rel))) die(`run record names a missing note: ${rel}`);
  }
}
console.log(`Done. Backup: ${BACKUP}`);
console.log("Undo (Obsidian closed):");
console.log(`  mv "${NEW_DIR}" ~/.Trash/TRINC-undo-${STAMP} && cp -Rp "${path.join(BACKUP, OLD)}" "${OLD_DIR}"`);
console.log(`  and copy each ${path.join(BACKUP, "workflows")}/<id>/workflow.json back over ${WORKFLOWS}/<id>/workflow.json`);
