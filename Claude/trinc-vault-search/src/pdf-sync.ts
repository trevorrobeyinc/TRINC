/**
 * PDF sidecars: each vault PDF's text, cached as markdown at <pdfCacheDir>/<vault id>/<rel>.pdf.md, so
 * qmd indexes PDFs of any size as an ordinary markdown collection (its processor API refuses inputs
 * over 10 MB, and 34 of the vault's books and course PDFs are larger). A PDF is re-extracted only when
 * its size or mtime changes; a sidecar whose PDF is gone is removed. Files 0600, folders 0700.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { isIgnoredRel, ensurePrivateDir } from "./config.ts";
import { sidecarRelFor, type VaultConfig } from "./miyo-api.ts";
import { extractPdfText, pdfTitle } from "./pdf.ts";

const MANIFEST = ".manifest.json";

interface ManifestEntry {
  size: number;
  mtimeMs: number;
  ok: boolean;
  pages?: number;
  error?: string;
}
interface Manifest {
  version: 1;
  files: Record<string, ManifestEntry>;
}

export interface PdfSyncResult {
  vault: string;
  pdfs: number;
  extracted: number;
  unchanged: number;
  failed: number;
  removed: number;
  ms: number;
}

/** Every PDF under the vault root, as vault-relative paths. Never follows symlinks. */
export function listVaultPdfs(vault: VaultConfig): string[] {
  const out: string[] = [];
  const stack: string[] = [""];
  while (stack.length > 0) {
    const relDir = stack.pop() as string;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(path.join(vault.root, relDir), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const rel = relDir === "" ? e.name : `${relDir}/${e.name}`;
      if (isIgnoredRel(vault, rel)) continue;
      if (e.isDirectory()) stack.push(rel);
      else if (e.isFile() && e.name.toLowerCase().endsWith(".pdf")) out.push(rel);
    }
  }
  return out.sort();
}

function readManifest(file: string): Manifest {
  try {
    const m = JSON.parse(fs.readFileSync(file, "utf8")) as Manifest;
    if (m && m.version === 1 && m.files && typeof m.files === "object") return m;
  } catch {
    // first run or a damaged manifest: rebuild it
  }
  return { version: 1, files: {} };
}

function writePrivateFile(file: string, content: string): void {
  ensurePrivateDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function sidecarMarkdown(rel: string, pages: number, text: string): string {
  const title = pdfTitle(rel);
  return `---\ntitle: ${JSON.stringify(title)}\nsource_pdf: ${JSON.stringify(rel)}\npages: ${pages}\n---\n\n# ${title}\n\n${text}\n`;
}

export async function syncPdfSidecars(vault: VaultConfig, pdfCacheDir: string, signal?: AbortSignal): Promise<PdfSyncResult> {
  const started = Date.now();
  const cacheRoot = path.join(pdfCacheDir, vault.id);
  ensurePrivateDir(cacheRoot);
  const manifestPath = path.join(cacheRoot, MANIFEST);
  const manifest = readManifest(manifestPath);
  const pdfs = listVaultPdfs(vault);
  const live = new Set(pdfs);
  const result: PdfSyncResult = { vault: vault.name, pdfs: pdfs.length, extracted: 0, unchanged: 0, failed: 0, removed: 0, ms: 0 };

  for (const rel of pdfs) {
    if (signal?.aborted) break;
    let st: fs.Stats;
    try {
      st = fs.statSync(path.join(vault.root, rel));
    } catch {
      continue;
    }
    const prev = manifest.files[rel];
    if (prev && prev.size === st.size && prev.mtimeMs === st.mtimeMs) {
      result.unchanged += 1;
      continue;
    }
    const sidecar = path.join(cacheRoot, sidecarRelFor(rel));
    try {
      const { text, pageCount } = await extractPdfText(path.join(vault.root, rel), signal);
      writePrivateFile(sidecar, sidecarMarkdown(rel, pageCount, text));
      manifest.files[rel] = { size: st.size, mtimeMs: st.mtimeMs, ok: true, pages: pageCount };
      result.extracted += 1;
    } catch (err) {
      fs.rmSync(sidecar, { force: true });
      manifest.files[rel] = { size: st.size, mtimeMs: st.mtimeMs, ok: false, error: String((err as Error).message).slice(0, 200) };
      result.failed += 1;
    }
  }

  for (const rel of Object.keys(manifest.files)) {
    if (live.has(rel)) continue;
    fs.rmSync(path.join(cacheRoot, sidecarRelFor(rel)), { force: true });
    delete manifest.files[rel];
    result.removed += 1;
  }
  writePrivateFile(manifestPath, JSON.stringify(manifest));
  result.ms = Date.now() - started;
  return result;
}

export function pdfFailureCount(pdfCacheDir: string, vault: VaultConfig): number {
  const m = readManifest(path.join(pdfCacheDir, vault.id, MANIFEST));
  return Object.values(m.files).filter((e) => !e.ok).length;
}
