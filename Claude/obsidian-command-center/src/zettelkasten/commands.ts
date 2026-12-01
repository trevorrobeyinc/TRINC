import { Notice, type Plugin, type TFile } from "obsidian";
import type { PipelineStep } from "./engine/api.ts";
import type { ZettelkastenEngine } from "./engine/engine.ts";
import type {
  ZettelkastenCommand,
  ZettelkastenCommandRequest,
  ZettelkastenCommandResponse,
} from "./engine/zettelkasten-types.ts";

/**
 * The seven palette commands vault-zettelkasten registered, now Command Center's (2026-12-01). Each writes its
 * result as a report note in the reports folder and opens it. Ids are prefixed `zk-` (no hotkey was bound to the
 * old `vault-zettelkasten:*` ids). Command Center's own "Run Zettelkasten Analysis on Current Note" is separate:
 * it appends the five-analysis section to the note itself.
 */
const SINGLE_COMMANDS: Array<{ id: string; name: string; command: ZettelkastenCommand }> = [
  { id: "zk-run-serendipity", name: "Zettelkasten: Run Serendipity on current note", command: "serendipity" },
  { id: "zk-run-cross-domain", name: "Zettelkasten: Run Cross-Domain on current note", command: "cross-domain" },
  { id: "zk-run-echo-chamber", name: "Zettelkasten: Run Echo Chamber on current note", command: "echo-chamber" },
  { id: "zk-run-semantic-linker", name: "Zettelkasten: Run Semantic Linker on current note", command: "semantic-linker" },
  { id: "zk-run-orphan-rescue", name: "Zettelkasten: Run Orphan Rescue on current note", command: "orphan-rescue" },
  { id: "zk-run-vault-health", name: "Zettelkasten: Run Vault Health Check", command: "health" },
];

const FULL_PIPELINE: PipelineStep[] = [
  { command: "serendipity" },
  { command: "cross-domain" },
  { command: "semantic-linker" },
  { command: "echo-chamber" },
];

export function registerZettelkastenCommands(
  plugin: Plugin,
  engine: ZettelkastenEngine,
  reportsFolder: () => string
): void {
  for (const cmd of SINGLE_COMMANDS) {
    plugin.addCommand({
      id: cmd.id,
      name: cmd.name,
      callback: () => void executeOnActiveNote(plugin, engine, reportsFolder(), cmd.command, cmd.name),
    });
  }
  plugin.addCommand({
    id: "zk-run-full-pipeline",
    name: "Zettelkasten: Run Full Pipeline on current note",
    callback: () => void executeFullPipeline(plugin, engine, reportsFolder()),
  });
}

async function executeOnActiveNote(
  plugin: Plugin,
  engine: ZettelkastenEngine,
  folder: string,
  command: ZettelkastenCommand,
  displayName: string
): Promise<void> {
  const file = plugin.app.workspace.getActiveFile();
  // Health doesn't need an active note
  if (command !== "health" && !file) {
    new Notice("No active markdown file");
    return;
  }
  const request: ZettelkastenCommandRequest = {
    notePath: file?.path,
    options: { limit: 10, batchMode: false, writeReport: false },
  };
  new Notice(`Zettelkasten: running ${displayName}...`);
  try {
    const result = await engine.runCommand(command, request);
    new Notice(`Zettelkasten: ${displayName} complete (${(result.metadata.durationMs / 1000).toFixed(1)}s)`);
    await showResult(plugin, folder, command, file, result);
  } catch (e) {
    console.error(`[OpenClaw:ZK] ${command} failed:`, e);
    new Notice(`Zettelkasten: ${displayName} failed: ${(e as Error).message}`);
  }
}

async function executeFullPipeline(plugin: Plugin, engine: ZettelkastenEngine, folder: string): Promise<void> {
  const file = plugin.app.workspace.getActiveFile();
  if (!file) {
    new Notice("No active markdown file");
    return;
  }
  new Notice("Zettelkasten: running the full pipeline...");
  try {
    const result = await engine.runPipeline(FULL_PIPELINE, {
      notePath: file.path,
      options: { limit: 10, batchMode: false, writeReport: false },
    });
    new Notice(`Zettelkasten: pipeline complete (${(result.metadata.durationMs / 1000).toFixed(1)}s)`);
    const reportPath = `${folder}/Pipeline ${file.basename} ${new Date().toISOString().slice(0, 10)}.md`;
    await ensureFolder(plugin, folder);
    await writeOrReplace(plugin, reportPath, result.combinedContent);
    await plugin.app.workspace.openLinkText(reportPath, "", true);
  } catch (e) {
    console.error("[OpenClaw:ZK] Pipeline failed:", e);
    new Notice(`Zettelkasten: pipeline failed: ${(e as Error).message}`);
  }
}

async function showResult(
  plugin: Plugin,
  folder: string,
  command: string,
  sourceFile: TFile | null,
  result: ZettelkastenCommandResponse
): Promise<void> {
  const basename = sourceFile?.basename ?? "vault";
  const date = new Date().toISOString().slice(0, 10);
  const reportPath = `${folder}/${command} ${basename} ${date}.md`;
  await ensureFolder(plugin, folder);
  await writeOrReplace(plugin, reportPath, result.content);
  await plugin.app.workspace.openLinkText(reportPath, "", true);
}

/** The old plugin's pipeline report used vault.create and failed on a second run the same day; both paths now replace. */
async function writeOrReplace(plugin: Plugin, reportPath: string, content: string): Promise<void> {
  const existing = plugin.app.vault.getAbstractFileByPath(reportPath);
  if (existing && "extension" in existing) {
    await plugin.app.vault.modify(existing as TFile, content);
  } else {
    await plugin.app.vault.create(reportPath, content);
  }
}

async function ensureFolder(plugin: Plugin, folder: string): Promise<void> {
  if (!(await plugin.app.vault.adapter.exists(folder))) {
    await plugin.app.vault.createFolder(folder);
  }
}
