import type { App, TFile } from "obsidian";

/**
 * Zettelkasten results written into the vault. Report notes: where they go and how they are written, shared by the
 * `zk-*` palette commands and, since 2026-12-01, the bridge's `writeReport` (operator decision: Copilot's agent may
 * save reports), so a report asked for from Copilot lands exactly where the palette's would; one note per analysis,
 * note and day, a second run the same day replacing it. And the section the bridge's `appendToNote` adds to the
 * analyzed note itself (same day, operator: every agent run appends). Type-only `obsidian` imports, so
 * `node --test` can load this module.
 */

/**
 * The report note's vault path: `<folder>/<analysis> <note> <date>.md`, with the date as YYYY-MM-DD in UTC (the
 * palette's naming since vault-zettelkasten). The pipeline's analysis name is "Pipeline", vault health's note "vault".
 */
export function zkReportPath(folder: string, analysis: string, noteBasename: string, now: Date = new Date()): string {
  return `${folder}/${analysis} ${noteBasename} ${now.toISOString().slice(0, 10)}.md`;
}

/** One link suggestion as the engine returns it (`ActionableSuggestion`), reduced to what a section shows. */
export interface ZkSectionLink {
  wikilink: string;
  rationale?: string;
}

/**
 * The section a zk analysis appends to the note it analyzed (2026-12-01, operator: every Copilot agent run appends
 * its result to the note in context). A dated `## Zettelkasten: <title>` heading, the analysis markdown with its
 * headings moved two levels down so they nest under it (fenced code untouched), then the suggested links. The
 * links carry no numbers on purpose: the engine's suggestion scores are search ranks (1/rank), not confidence.
 */
export function zkNoteSection(title: string, markdown: string, links: readonly ZkSectionLink[], now: Date = new Date()): string {
  let inFence = false;
  const body = markdown
    .trim()
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      const heading = inFence ? null : /^(#{1,6})(\s.*)$/.exec(line);
      return heading ? `${"#".repeat(Math.min(heading[1].length + 2, 6))}${heading[2]}` : line;
    })
    .join("\n");
  const lines = [`## Zettelkasten: ${title} (${localStamp(now)})`, "", body];
  if (links.length > 0) {
    lines.push("", "### Suggested links", "");
    for (const link of links) lines.push(link.rationale ? `- ${link.wikilink}: ${link.rationale}` : `- ${link.wikilink}`);
  }
  return lines.join("\n");
}

/**
 * The links a section lists, from one analysis's `suggestions` or from every pipeline step's: first occurrence
 * wins, at most ten, and anything that is not a suggestion with a wikilink is skipped (the reply is untyped JSON).
 */
export function zkSectionLinks(...lists: unknown[]): ZkSectionLink[] {
  const seen = new Set<string>();
  const links: ZkSectionLink[] = [];
  for (const list of lists) {
    for (const item of Array.isArray(list) ? list : []) {
      const { wikilink, rationale } = (item ?? {}) as { wikilink?: unknown; rationale?: unknown };
      if (typeof wikilink !== "string" || seen.has(wikilink)) continue;
      seen.add(wikilink);
      links.push(typeof rationale === "string" && rationale ? { wikilink, rationale } : { wikilink });
    }
  }
  return links.slice(0, 10);
}

/**
 * Append a section to a markdown note in one read-modify-write (`vault.process`), after one blank line. Refuses
 * anything that is not a markdown note, because appending text to a PDF would corrupt it.
 */
export async function appendZkSection(app: App, notePath: string, section: string): Promise<void> {
  const file = app.vault.getAbstractFileByPath(notePath);
  if (!file || !("extension" in file) || (file as TFile).extension !== "md") {
    throw new Error(`not a markdown note: ${notePath}`);
  }
  await app.vault.process(file as TFile, (text) => `${text.replace(/\s+$/, "")}\n\n${section}\n`);
}

/** YYYY-MM-DD HH:MM in local time: a heading the reader dates by their own clock. */
function localStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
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
