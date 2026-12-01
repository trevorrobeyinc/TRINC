/**
 * One-time import of the retired vault-zettelkasten plugin's settings into Command Center (2026-12-01, work order
 * step 4). The caller (main.ts importLegacyZettelkastenSettings) reads
 * <vault>/.obsidian/plugins/vault-zettelkasten/data.json, parses it, hands the parsed value here, and applies
 * only the zk* keys this returns. It never writes or moves the old file.
 *
 * What the old data.json holds (live values on 2026-12-01 were all defaults, llmApiKey empty):
 *   llmProvider "openai"            llmBaseUrl "https://models.brevilabs.com/v1"   llmModelName "copilot-plus-flash"
 *   llmApiKey ""                    llmTemperature 0.7                             llmMaxTokens 2048
 *   miyoBaseUrl "https://127.0.0.1:8743"   qdrantBaseUrl "https://127.0.0.1:6433"   qdrantCollection "miyo"
 *   enableOrphanScan true   enableHealthDigest true   enableSerendipityDigest true   reportsFolder "Zettelkasten/Reports"
 *
 * Command Center's matching keys: zkLlmBaseUrl, zkLlmModelName, zkLlmTemperature, zkLlmMaxTokens,
 * zkEnableOrphanScan, zkEnableHealthDigest, zkEnableSerendipityDigest, zkReportsFolder.
 *
 * Pure (no obsidian import), so node --test loads it.
 */
import type { OpenClawSettings } from "../types.ts";

export type ZkImportedSettings = Partial<
  Pick<
    OpenClawSettings,
    | "zkLlmBaseUrl"
    | "zkLlmModelName"
    | "zkLlmTemperature"
    | "zkLlmMaxTokens"
    | "zkEnableOrphanScan"
    | "zkEnableHealthDigest"
    | "zkEnableSerendipityDigest"
    | "zkReportsFolder"
  >
>;

/**
 * Map the old plugin's parsed data.json to the Command Center settings it should set. Returns only keys whose value
 * passes the same checks the settings tab applies; anything left out keeps Command Center's default. `raw` is
 * untrusted: it is whatever JSON.parse gave, and data.json lives in the vault, where an agent can edit it.
 *
 * Deliberately never imported:
 *   - llmApiKey: the licence key never enters Command Center's data.json (Obsidian persists it and makes .bak
 *     copies); model-config.ts reads it from ~/.config/trevclaw/brevilabs-key at call time.
 *   - llmProvider: "openai" is the only provider there is.
 *   - miyoBaseUrl, qdrantBaseUrl, qdrantCollection: that backend is gone; search is vault-search on its socket.
 */
export function importVaultZkSettings(raw: unknown): ZkImportedSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const old = raw as Record<string, unknown>;
  const out: ZkImportedSettings = {};

  // The model endpoint receives the note text and the licence key, so only an https URL with a host is taken.
  if (typeof old.llmBaseUrl === "string" && /^https:\/\/[^\s/]+/.test(old.llmBaseUrl.trim())) {
    out.zkLlmBaseUrl = old.llmBaseUrl.trim();
  }
  if (typeof old.llmModelName === "string" && old.llmModelName.trim() && old.llmModelName.trim().length <= 200) {
    out.zkLlmModelName = old.llmModelName.trim();
  }
  if (typeof old.llmTemperature === "number" && Number.isFinite(old.llmTemperature) && old.llmTemperature >= 0 && old.llmTemperature <= 1.5) {
    out.zkLlmTemperature = old.llmTemperature;
  }
  if (typeof old.llmMaxTokens === "number" && Number.isInteger(old.llmMaxTokens) && old.llmMaxTokens > 0) {
    out.zkLlmMaxTokens = old.llmMaxTokens;
  }
  if (typeof old.enableOrphanScan === "boolean") out.zkEnableOrphanScan = old.enableOrphanScan;
  if (typeof old.enableHealthDigest === "boolean") out.zkEnableHealthDigest = old.enableHealthDigest;
  if (typeof old.enableSerendipityDigest === "boolean") out.zkEnableSerendipityDigest = old.enableSerendipityDigest;
  // Reports are written there, so it must stay a plain vault-relative folder: no absolute path, no "..", and not
  // inside the vault's config folder.
  if (typeof old.reportsFolder === "string") {
    const folder = old.reportsFolder.trim().replace(/\/+$/, "");
    const segments = folder.split("/");
    if (folder && !folder.startsWith("/") && !segments.includes("..") && !segments.includes("") && !folder.startsWith(".obsidian")) {
      out.zkReportsFolder = folder;
    }
  }
  return out;
}
