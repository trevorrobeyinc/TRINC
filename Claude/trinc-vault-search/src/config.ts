/**
 * Service configuration: config/vaults.json (staged beside dist/) plus paths derived from the home
 * directory. Never from "~" or XDG variables: launchd starts this process with a minimal environment.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { VaultConfig } from "./miyo-api.ts";

export interface ServiceConfig {
  appDir: string;
  socketName: string;
  dataDir: string;
  dbPath: string;
  pdfCacheDir: string;
  modelsDir: string;
  models: { embed: string; rerank: string; generateSentinel: string };
  vaults: VaultConfig[];
  rerankDefault: boolean;
  maxLimit: number;
  updateIntervalMs: number;
  watchDebounceMs: number;
}

const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const SOCKET_RE = /^[a-z0-9][a-z0-9-]*\.sock$/;
const MODEL_FILE_RE = /^[A-Za-z0-9._-]+\.gguf$/;

export class ConfigError extends Error {}

function req<T>(cond: T, message: string): asserts cond {
  if (!cond) throw new ConfigError(message);
}

export function dataDirFor(home: string = os.homedir()): string {
  return path.join(home, ".local", "share", "trinc-vault-search", "data");
}

export function loadConfig(appDir: string, home: string = os.homedir()): ServiceConfig {
  const file = path.join(appDir, "config", "vaults.json");
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;

  const socketName = String(raw.socketName ?? "vault-search.sock");
  req(SOCKET_RE.test(socketName), `socketName must match ${SOCKET_RE}`);

  req(Array.isArray(raw.vaults) && raw.vaults.length > 0, "vaults must be a non-empty array");
  const vaults: VaultConfig[] = (raw.vaults as Record<string, unknown>[]).map((v) => {
    const id = String(v.id ?? "");
    req(ID_RE.test(id), `vault id ${JSON.stringify(id)} must match ${ID_RE}`);
    const rel = String(v.rootFromHome ?? "");
    req(rel !== "" && !path.isAbsolute(rel) && !rel.split("/").includes(".."), `vault ${id}: rootFromHome must be a relative path inside home`);
    const ignore = Array.isArray(v.ignore) ? v.ignore.map(String) : [];
    for (const d of ignore) req(!path.isAbsolute(d) && !d.split("/").includes("..") && !/[*?[\]{}]/.test(d), `vault ${id}: ignore entries are plain folder paths`);
    return { id, name: String(v.name ?? id), root: path.join(home, rel), ignore, pdf: v.pdf !== false };
  });
  req(new Set(vaults.map((v) => v.id)).size === vaults.length, "vault ids must be unique");

  const models = (raw.models ?? {}) as Record<string, unknown>;
  const embedFile = String(models.embed ?? "");
  const rerankFile = String(models.rerank ?? "");
  req(MODEL_FILE_RE.test(embedFile) && MODEL_FILE_RE.test(rerankFile), "models.embed and models.rerank must be plain .gguf file names");

  const dataDir = dataDirFor(home);
  const modelsDir = path.join(dataDir, "models");
  const minutes = Number(raw.updateIntervalMinutes ?? 15);
  const debounce = Number(raw.watchDebounceSeconds ?? 60);
  return {
    appDir,
    socketName,
    dataDir,
    dbPath: path.join(dataDir, "index.sqlite"),
    pdfCacheDir: path.join(dataDir, "pdf-text"),
    modelsDir,
    models: {
      embed: path.join(modelsDir, embedFile),
      rerank: path.join(modelsDir, rerankFile),
      // Never installed on purpose: queries are passed pre-expanded, so qmd's generation model is never
      // needed. Pointing at a missing file makes any accidental use fail loudly instead of downloading.
      generateSentinel: path.join(modelsDir, "NOT-INSTALLED-query-expansion.gguf"),
    },
    vaults,
    rerankDefault: raw.rerankDefault !== false,
    maxLimit: Math.min(200, Math.max(1, Number(raw.maxLimit ?? 100))),
    updateIntervalMs: Math.max(1, minutes) * 60_000,
    watchDebounceMs: Math.max(5, debounce) * 1_000,
  };
}

/** qmd glob ignores for one vault: its configured folders plus node_modules anywhere. */
export function qmdIgnoreGlobs(vault: VaultConfig): string[] {
  return [...vault.ignore.map((d) => `${d.replace(/\/+$/, "")}/**`), "**/node_modules/**"];
}

/** True when a vault-relative path sits in a folder this vault never indexes. */
export function isIgnoredRel(vault: VaultConfig, rel: string): boolean {
  const parts = rel.split(/[\\/]/);
  if (parts.some((p) => p.startsWith(".") || p === "node_modules")) return true;
  return vault.ignore.some((d) => {
    const prefix = d.replace(/\/+$/, "");
    return rel === prefix || rel.startsWith(prefix + "/");
  });
}

export function ensurePrivateDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
}
