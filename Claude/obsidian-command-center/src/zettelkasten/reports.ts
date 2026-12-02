import type { App, TFile } from "obsidian";

/**
 * Zettelkasten report notes: where they go and how they are written. Shared by the `zk-*` palette commands and,
 * since 2026-12-01, the bridge's `writeReport` (operator decision: Copilot's agent may save reports), so a report
 * asked for from Copilot lands exactly where the palette's would. One note per analysis, note and day; a second
 * run the same day replaces it. Type-only `obsidian` imports, so `node --test` can load this module.
 */

/**
 * The report note's vault path: `<folder>/<analysis> <note> <date>.md`, with the date as YYYY-MM-DD in UTC (the
 * palette's naming since vault-zettelkasten). The pipeline's analysis name is "Pipeline", vault health's note "vault".
 */
export function zkReportPath(folder: string, analysis: string, noteBasename: string, now: Date = new Date()): string {
  return `${folder}/${analysis} ${noteBasename} ${now.toISOString().slice(0, 10)}.md`;
}

/**
 * Write a report note: create the folder when it is missing, then create the note, or replace the same-day one
 * (the old plugin's `vault.create` failed on a second run the same day).
 */
export async function writeZkReport(app: App, folder: string, reportPath: string, content: string): Promise<void> {
  if (!(await app.vault.adapter.exists(folder))) {
    await app.vault.createFolder(folder);
  }
  const existing = app.vault.getAbstractFileByPath(reportPath);
  if (existing && "extension" in existing) {
    await app.vault.modify(existing as TFile, content);
  } else {
    await app.vault.create(reportPath, content);
  }
}
