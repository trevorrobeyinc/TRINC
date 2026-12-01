/**
 * PDF text through poppler's pdftotext (a fixed absolute binary, argv only, no shell). Used by the
 * sidecar sync (pdf-sync.ts), which caches each vault PDF's text as markdown for qmd to index, and by
 * the Miyo-compatible POST /v0/parse-doc route. Text-layer extraction only: a scanned PDF with no text
 * layer yields an error (Miyo ran OCR; this service does not).
 */
import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

export const PDFTOTEXT = "/opt/homebrew/bin/pdftotext";
const TIMEOUT_MS = 120_000;
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

export interface PdfText {
  text: string;
  pageCount: number;
}

export function pdftotextAvailable(): boolean {
  try {
    fs.accessSync(PDFTOTEXT, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/** Extract the text layer of one PDF file. Rejects on a timeout, a tool error or an empty text layer. */
export function extractPdfText(absPath: string, signal?: AbortSignal): Promise<PdfText> {
  return new Promise((resolve, reject) => {
    execFile(
      PDFTOTEXT,
      ["-layout", "-enc", "UTF-8", "-q", absPath, "-"],
      { timeout: TIMEOUT_MS, maxBuffer: MAX_OUTPUT_BYTES, encoding: "utf8", signal, shell: false },
      (err, stdout) => {
        if (err) {
          reject(new Error(`pdftotext failed: ${err.message.slice(0, 300)}`));
          return;
        }
        // pdftotext ends every page with a form feed.
        const pageCount = (stdout.match(/\f/g) ?? []).length;
        const text = stdout.replace(/\f/g, "\n\n").replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
        if (text === "") {
          reject(new Error("PDF has no text layer"));
          return;
        }
        resolve({ text, pageCount });
      }
    );
  });
}

export function pdfTitle(relOrAbsPath: string): string {
  return path.basename(relOrAbsPath, path.extname(relOrAbsPath));
}
