/**
 * Which model the Zettelkasten engine calls when a request brings none (moved out of vault-zettelkasten's
 * ModelGateway.fromSettings on 2026-12-01, so it loads without obsidian).
 *
 * The hosted Copilot Plus licence key is never stored in Command Center's data.json: Obsidian persists that file
 * and auto-creates .bak copies, which has leaked credentials in this stack before. The key is read from the 0600
 * file ~/.config/trevclaw/brevilabs-key at call time (the `trevclaw` name is kept on purpose: see root CLAUDE.md).
 * Callers that hold their own key (Contextual Wiki Definitions) pass `request.model` per call and skip this.
 */
// Static on purpose: esbuild rewrites a static builtin import to require(); a dynamic import() of a builtin fails
// in Obsidian's renderer (test/no-dynamic-builtin-imports.test.ts).
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import type { ResolvedModelConfig } from "./model-types.ts";

/** The engine's model settings, as Command Center stores them. */
export interface ZkModelSettings {
  zkLlmBaseUrl: string;
  zkLlmModelName: string;
  zkLlmTemperature: number;
  zkLlmMaxTokens: number;
}

export const BREVILABS_KEY_FILE = path.join(os.homedir(), ".config", "trevclaw", "brevilabs-key");

export function resolveModelFromSettings(
  settings: ZkModelSettings,
  readKey: () => string | undefined = readKeyFile
): ResolvedModelConfig {
  return {
    key: `openai|${settings.zkLlmModelName}`,
    name: settings.zkLlmModelName,
    provider: "openai",
    baseUrl: settings.zkLlmBaseUrl,
    apiKey: readKey(),
    temperature: settings.zkLlmTemperature,
    maxTokens: settings.zkLlmMaxTokens,
  };
}

/** The licence key from its 0600 file, or undefined (no file, unreadable, empty): the call then sends no Authorization. */
export function readKeyFile(file: string = BREVILABS_KEY_FILE): string | undefined {
  try {
    const key = fs.readFileSync(file, "utf8").trim();
    return key.length > 0 ? key : undefined;
  } catch {
    return undefined;
  }
}
