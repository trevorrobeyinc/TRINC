import * as http from "http";
import * as os from "os";
import * as path from "path";
import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "fs";
import { createHash, timingSafeEqual, randomBytes } from "crypto";
import { App, Notice, TFile, normalizePath } from "obsidian";
import type { OpenClawSettings } from "../types";
import type { PipelineStep, VaultZettelkastenAPI } from "../zettelkasten/engine/api";
import type { ZettelkastenCommandRequest } from "../zettelkasten/engine/zettelkasten-types";
import {
  isGateRefusal,
  gateNotArmedError,
  type EngineScriptResult,
} from "../util/engine-spawn";
import { gateCodeFromMessage, gateDenialAction } from "../subprocess/gate-denial";
import type { LedgerSummary } from "../workflow/post-run-ledger";
import { compactWorkflowState } from "../workflow/status-compaction";
import { DEFAULT_SETTINGS } from "../constants";
import {
  appendZkSection,
  writeZkReport,
  zkNoteSection,
  zkReportPath,
  zkSectionLinks,
  type ZkSectionLink,
} from "../zettelkasten/reports";
import { resolveVideoPipelineSource, type VideoPipelineSource } from "./video-pipeline-source";
import { summarizeVideoPipelineLog } from "./video-pipeline-status";
import { refuseBrowserRequest } from "./browser-guard";
import { listenHttpOnSocket, socketPathFor, SOCKET_NAMES, type UdsListener } from "./uds-listener";
import { DOWNIE_GUIDED_STEPS } from "../video/downie";
import {
  runInProgressMessage,
  type ActiveVideoRun,
  type VideoRunInput,
  type VideoRunStartOptions,
} from "../video/pipeline";
import { defaultRunLogPath } from "../video/run-log";

// Security (audit P0): obsidian_execute_command must NOT be an open dispatcher to
// every enabled plugin's commands — that allows lateral pivot (e.g. to runjs =
// arbitrary in-process JS). Restrict to this plugin's own command namespace by
// default. Add specific reviewed command IDs to ALLOWED_COMMAND_IDS to extend.
const ALLOWED_COMMAND_PREFIXES = ["command-center:"];
const ALLOWED_COMMAND_IDS: string[] = [];
function isCommandAllowed(commandId: string): boolean {
  if (ALLOWED_COMMAND_IDS.includes(commandId)) return true;
  return ALLOWED_COMMAND_PREFIXES.some((p) => commandId.startsWith(p));
}

// Video pipeline tools (the Copilot agent chat reaches this bridge per ACP session). Since phase 4 of
// retiring Raycast (2026-11-20) there is one pipeline: a local video file, or a folder of them, runs inside
// Obsidian in Command Center's own src/video/ (transcript, the Copilot fork's headless Super-Summarize, the
// summary note, cleanup of the scratch folder and a downloaded video; since 2026-11-30 the transcription
// note is always kept, in Video Downloads/Transcripts/). Since 2026-11-22 a link on the approved list is a
// run too: Downie downloads it (src/video/downie.ts). Any other link is refused (./video-pipeline-source.ts): the agent downloads it
// first with the copilot-video-download skill. There is no paid fallback: a failed summary ends the run
// `failed`, and the agent writes that summary from the transcription note the run kept.
// The run log keeps its Raycast-era path and line formats; video_pipeline_status reads it.
//
// Security posture (same audit-P0 stance as the command allowlist above): this is NOT an exec
// primitive. The only caller-controlled values are a strictly validated absolute local video path or
// folder path, or a link rebuilt from checked parts on a compiled-in list of sites (Downie opens pages with
// the operator's sign-ins, so nothing else may be handed to it), and two booleans. The programs are fixed
// (src/video/transcribe.ts, src/video/downie.ts; never a setting), arguments are argv arrays (execFile, no
// shell), and the only Obsidian commands run are the two fixed Copilot summarize ids in
// src/video/copilot-summary.ts.

function videoPipelineLogPath(): string {
  return defaultRunLogPath();
}

/** What the caller should tell the user after a dispatch. */
function videoDispatchMessage(
  resolved: VideoPipelineSource,
  summaryFolder: string,
  deletesVideos: boolean
): string {
  const onFailure =
    "If a summary fails, the run ends `failed` and nothing retries it: video_pipeline_status gives " +
    "`summaryError` (why) and `transcriptNote` (the transcription note it kept), so write that summary " +
    `yourself from the note, as ${summaryFolder}/'<title> summary.md' with title, created and source frontmatter.`;
  if (resolved.kind === "link") {
    const how =
      resolved.link.firstTry === "automatic"
        ? "Downie tries by itself first, so there may be nothing for the user to do. If it finds nothing in " +
          "3 minutes, its window opens on the page. "
        : "Downie's window is opening on the page now. Give the user these steps, word for word: " +
          `${DOWNIE_GUIDED_STEPS.map((step, i) => `${i + 1}. ${step}`).join(" ")} `;
    return (
      `Link run started: Command Center handed the ${resolved.link.siteName} link to Downie and is waiting for the ` +
      `video in Downie's folder. ${how}` +
      "Poll video_pipeline_status every ~30s: `waitingForUser` appears while the user has steps to take (pass " +
      "them on word for word, once), and the run goes on by itself when Downie has the video, so never ask the " +
      "user to say it is done. The wait in the window is up to 30 minutes; after about 10 you may stop polling and " +
      "say so, and check again when the user next writes. The summary lands at " +
      `${summaryFolder}/'<video title> summary.md' with the link as its source; Downie's own copy of the video is ` +
      `left where it is. ${onFailure}`
    );
  }
  if (resolved.kind === "folder") {
    return (
      `Folder run started inside Obsidian (Command Center's video pipeline): the ${resolved.videoCount} ` +
      "video(s) directly inside the folder are transcribed and summarized ONE AFTER ANOTHER in this single " +
      `run, each into ${summaryFolder}/'<video file name> summary.md'. A video whose summary note already ` +
      "exists is skipped, so running the folder again only picks up new or failed videos. " +
      (deletesVideos
        ? "The folder is inside the vault's video download folder, so each video is deleted once its summary has landed. "
        : "The folder's own files are never moved or deleted. ") +
      "Do NOT dispatch another video_pipeline_run until video_pipeline_status shows this run finished: a " +
      "dispatch while it runs is refused. Poll video_pipeline_status every ~30s; its `batch` field shows the " +
      "progress, and `batch.failures[].transcriptNote` names each failed video's kept note. Each video takes " +
      `about 1-4 minutes. ${onFailure}`
    );
  }
  return (
    "Local video run started inside Obsidian (Command Center's video pipeline): nothing is downloaded, " +
    `so the run starts at transcription. The summary lands at ${summaryFolder}/'<video file name> summary.md'. ` +
    (deletesVideos
      ? "The video is inside the vault's video download folder, so it is deleted once its summary has landed. "
      : "The video file itself is left where it is. ") +
    `Poll video_pipeline_status every ~20s; typical runs finish in 1-4 minutes. ${onFailure}`
  );
}

// Zettelkasten tools: expose this plugin's in-process graph-analysis engine
// (serendipity, cross-domain, echo-chamber, semantic-linker, orphan-rescue,
// vault health, pipeline) to MCP clients — the Copilot agent chat reaches this
// bridge through its MCP catalog. Since 2026-12-01 the engine lives in this
// plugin (src/zettelkasten/engine/, moved in from vault-zettelkasten) and comes
// in through PluginActions.zettelkasten(): zero subprocess, zero new network
// surface. Analyses call the semantic-search backend (vault-search.sock; empty
// lists while it is down) plus the configured model gateway and return JSON.
// The engine itself writes nothing (its own writeReport stays false). Since
// 2026-12-01 (operator decision: Copilot's agent may save reports) a caller that
// passes writeReport:true gets one report note in zkReportsFolder, written here
// through src/zettelkasten/reports.ts with the palette commands' naming, so both
// write the same note for the same analysis, note and day. The same day (operator:
// every Copilot agent run appends to the note in context) the six NOTE analyses
// also append a dated section to the analyzed markdown note unless the caller
// passes appendToNote:false, which Copilot chat's catalog always does.
const ZK_NOTE_COMMANDS: Record<
  string,
  "serendipity" | "crossDomain" | "echoChamber" | "semanticLinker" | "orphanRescue"
> = {
  zk_serendipity: "serendipity",
  zk_cross_domain: "crossDomain",
  zk_echo_chamber: "echoChamber",
  zk_semantic_linker: "semanticLinker",
  zk_orphan_rescue: "orphanRescue",
};
const ZK_PIPELINE_STEPS: ReadonlyArray<PipelineStep["command"]> = [
  "serendipity",
  "cross-domain",
  "echo-chamber",
  "semantic-linker",
  "orphan-rescue",
  "health",
];
const ZK_DEFAULT_PIPELINE: PipelineStep[] = [
  { command: "serendipity" },
  { command: "cross-domain" },
  { command: "semantic-linker" },
  { command: "echo-chamber" },
];
const ZK_LIMIT_MAX = 50;
// The writeReport input every zk tool takes (2026-12-01).
const ZK_WRITE_REPORT_PROP = {
  type: "boolean",
  description:
    "Also save the result as a report note in Command Center's Zettelkasten reports folder (Zettelkasten/Reports by default), named '<analysis> <note> <date>.md'; a second run of the same analysis on the same note that day replaces it. Default false. Needs notePath (vault health needs nothing). The reply then carries reportPath, or reportError when only the save failed.",
};
// The appendToNote input every zk NOTE analysis takes (2026-12-01, operator: every Copilot agent run appends its
// result to the note in context). Default on; Copilot chat's catalog sends false, so chat stays read-only.
// zk_vault_health has no note and takes no such input, which is also why Security Everything's gate needs no change:
// a Ralph loop is refused all six note analyses already.
const ZK_APPEND_PROP = {
  type: "boolean",
  description:
    "Append the result to the analyzed note as a dated '## Zettelkasten: <analysis>' section with the suggested links (default true; pass false to leave the note untouched). Needs notePath of a markdown note: with only noteContent, or a PDF, nothing is appended. The reply carries appendedTo, appendSkipped (why nothing was appended) or appendError.",
};
// The section title each zk note analysis appends under.
const ZK_SECTION_TITLES: Record<string, string> = {
  zk_serendipity: "Serendipity",
  zk_cross_domain: "Cross-Domain",
  zk_echo_chamber: "Echo Chamber",
  zk_semantic_linker: "Semantic Linker",
  zk_orphan_rescue: "Orphan Rescue",
  zk_full_pipeline: "Full Pipeline",
};
// The analysis name in each zk tool's report note: the palette commands' names (src/zettelkasten/commands.ts).
const ZK_REPORT_NAMES: Record<string, string> = {
  zk_serendipity: "serendipity",
  zk_cross_domain: "cross-domain",
  zk_echo_chamber: "echo-chamber",
  zk_semantic_linker: "semantic-linker",
  zk_orphan_rescue: "orphan-rescue",
  zk_vault_health: "health",
  zk_full_pipeline: "Pipeline",
};

// Security (audit P0): the bridge bearer token must NOT live in Obsidian's
// data.json — Obsidian persists it world-readably and auto-creates .bak copies,
// which leaked the live token. Keep it in a dedicated 0600 file under ~/.config
// (outside the synced vault) instead.
function bridgeTokenFilePath(): string {
  return path.join(os.homedir(), ".config", "openclaw-command-center", "bridge-token");
}

function loadOrCreateBridgeToken(): string {
  const file = bridgeTokenFilePath();
  try {
    const existing = readFileSync(file, "utf8").trim();
    if (existing.length >= 32) return existing;
  } catch {
    /* not present yet — create below */
  }
  const fresh = randomBytes(32).toString("hex");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, fresh, { mode: 0o600 });
  try { chmodSync(file, 0o600); } catch { /* best effort */ }
  return fresh;
}

/**
 * Constant-time bearer-token verification (added 2026-05-04 H2 hardening).
 * Routes that bypass auth: GET /, GET /health and GET /healthz (so health probes work;
 * /healthz matches the path the canonical vault bridge serves on vault-bridge.sock,
 * which is what clients probe).
 * All other routes require either Authorization: Bearer <token>
 * or X-MCP-Token: <token>.
 */
function extractToken(req: http.IncomingMessage): string | undefined {
  const xtok = req.headers["x-mcp-token"];
  if (typeof xtok === "string" && xtok.length > 0) return xtok;
  const auth = req.headers["authorization"];
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return undefined;
}

function verifyToken(expected: string, provided: string | undefined): boolean {
  if (!provided) return false;
  const a = createHash("sha256").update(expected, "utf8").digest();
  const b = createHash("sha256").update(provided, "utf8").digest();
  return timingSafeEqual(a, b);
}

// Transport (bridges-uds, 2026-11-24): the bridge serves plain HTTP/1.1 on command-center.sock in the private
// run directory (<home>/.local/state/trinc/run, 0700; socket 0600), never on TCP. Only processes of this uid can
// reach it and no browser can, so it carries no TLS (the mkcert key pair and its environment overrides are no
// longer read); the bearer token and the browser guard stay. Every check on the directory chain and the socket
// lives in ./uds-listener.ts, the one file in src that creates a server (npm run lint:transport).
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const MCP_PROTOCOL_VERSION = "2024-11-05";
const SERVER_INFO = { name: "obsidian-mcp-bridge", version: "2.0.0" };

/**
 * Narrow callback interface for plugin actions.
 * Decouples the bridge from the plugin class.
 */
export interface PluginActions {
  runWorkflow(templateId: string, inputs: Record<string, string>): void;
  /** Bounded await of the async-captured workflow id (Decision 1, 2026-08-20). */
  awaitWorkflowId(timeoutMs: number): Promise<string | null>;
  /** The last run's terminal error message, or null (2026-09-22: lets run_workflow report a gate denial). */
  getLastRunError(): string | null;
  cancelWorkflow(): { cancelled: boolean; workflow_id: string | null; reason?: string };
  isRunning(): boolean;
  getLastResult(): Record<string, unknown> | null;
  getWorkflowState(): Record<string, unknown> | null;
  /**
   * Per-stage outcome of the plugin's post-run chain for the most recent run this plugin session
   * completed (notes, chat bubble, Miyo, Zettelkasten, memory ingest, open note), or null before any
   * run has completed. Added 2026-10-07: workflow.json goes terminal before these stages run, so
   * `status` alone could not say whether the chain had finished.
   */
  getPostRunLedger(): LedgerSummary | null;
  listTemplates(): Array<{
    id: string;
    name: string;
    description: string;
    requiredInputs: string[];
  }>;
  getHistory(limit: number): Array<Record<string, unknown>>;
  getArtifacts(workflowId?: string): Record<string, unknown>;
  /** Bounded argv-array spawn of an engine script (cwd = engine root). */
  runEngineScript(spec: {
    scriptRel: string;
    args: string[];
    timeoutMs: number;
  }): Promise<EngineScriptResult>;
  getFeedStats(): Record<string, unknown>;
  getCitationIntegrity(workflowId?: string): Record<string, unknown>;
  /**
   * The video pipeline (src/video/): start a run for an already validated local file, folder or link.
   * Resolves once RUN START is in the run log; the run goes on in the background. Rejects when a
   * run is already in progress (unless it is only waiting for Downie and may be replaced).
   */
  startVideoRun(input: VideoRunInput, options?: VideoRunStartOptions): Promise<{ runId: string; startedAt: string }>;
  /** The video run in progress, or null. */
  activeVideoRun(): ActiveVideoRun | null;
  /** What a run of `input` would do, for a dry run: summary note(s), skips, video deletion. */
  previewVideoRun(input: VideoRunInput): Promise<Record<string, unknown>>;
  /**
   * The plugin's own Zettelkasten engine (2026-12-01: moved in from vault-zettelkasten), or null before onload
   * built it. The zk_* tools call it in-process.
   */
  zettelkasten(): VaultZettelkastenAPI | null;
}

/**
 * What the bridge needs from the plugin that owns it (bridges-uds D3, 2026-11-24). Obsidian's unload is
 * synchronous and never awaits, and a layout-ready callback can run after its plugin unloaded, so a start
 * that lands after the unload must close what it opened, and the plugin's own unload must reach the
 * listener even if onunload never gets that far.
 */
export interface BridgeOwner {
  /** True from the first statement of the plugin's onunload on. */
  isDisposed(): boolean;
  /** The plugin's Component.register: Obsidian runs these callbacks on unload, before onunload. */
  register(cb: () => void): void;
}

/**
 * For a close() nothing awaits. It rejects when the published name cannot be moved aside (for example the run
 * directory lost its owner's write bit under a live server); the server has stopped accepting by then. Log which
 * close it was instead of leaving an unhandled rejection in the renderer.
 */
function warnCloseFailed(which: string): (err: unknown) => void {
  return (err) => {
    console.warn(`[OpenClaw] Bridge close failed (${which}): ${err instanceof Error ? err.message : String(err)}`);
  };
}

/**
 * In-plugin MCP bridge HTTP server.
 *
 * Runs inside the Obsidian plugin process so it has direct access to the
 * Obsidian Vault, Workspace, and Commands APIs — no filesystem workarounds,
 * no Advanced URI subprocess spawning.
 *
 * Replicates the exact HTTP contract of the standalone bridge at
 * openclaw-bridge/obsidian-mcp-bridge.js so the Copilot MCP config
 * works without changes. Since bridges-uds (2026-11-24) it serves that
 * contract on the Unix socket command-center.sock, never on TCP.
 */
export class McpBridgeServer {
  private listener: UdsListener | null = null;
  /** The one start in flight (the layout-ready start and the settings Start button can race), or null. */
  private starting: Promise<UdsListener | null> | null = null;
  /** Set by stop(): a start still in flight closes its listener when it lands instead of serving. */
  private stopRequested = false;
  /** Counts stop() calls: a start() waiting behind a doomed start (see start()) runs only if no stop came after it. */
  private stopCalls = 0;
  private startTime: number = Date.now();

  constructor(
    private app: App,
    private settings: OpenClawSettings,
    private pluginActions?: PluginActions,
    private owner?: BridgeOwner
  ) {}

  // Bearer token loaded from the 0600 ~/.config file (not from settings/data.json).
  private bridgeToken = "";

  get isRunning(): boolean {
    return this.listener !== null;
  }

  /** The published socket path while the bridge serves, else null. */
  get socketPath(): string | null {
    return this.listener?.socketPath ?? null;
  }

  /**
   * Serve the bridge on command-center.sock. Concurrent calls share the start in flight, unless a stop()
   * has doomed it: then the call waits for that start to settle and starts afresh, so the last of Start and
   * Stop wins. Resolves to the listener, or to null when stop() or the owner's unload came first; rejects
   * with the helper's UdsListenerError (its `code` says why) when the run directory, the path or a holder
   * is not as it should be.
   */
  start(): Promise<UdsListener | null> {
    if (this.starting && this.stopRequested) {
      // Joining the doomed start would resolve null and leave the bridge stopped although this call came last.
      // Its .finally clears this.starting before it settles, so the start() below begins afresh and resets
      // stopRequested. A stop() after this call cancels it (it resolves null): Start, Stop, Start, Stop ends
      // stopped. This check comes before the listener's: a start that served but has not settled yet, with a
      // stop() after it, hands its listener to that stop() to close.
      const stopCalls = this.stopCalls;
      const again = (): Promise<UdsListener | null> | null => (this.stopCalls === stopCalls ? this.start() : null);
      return this.starting.then(again, again);
    }
    if (this.listener) return Promise.resolve(this.listener);
    if (this.starting) return this.starting;
    this.stopRequested = false;
    this.starting = this.openListener().finally(() => {
      this.starting = null;
    });
    return this.starting;
  }

  private async openListener(): Promise<UdsListener | null> {
    this.startTime = Date.now();

    // Load (or create) the bearer token from a 0600 file outside Obsidian's
    // settings. Previously the token lived in data.json, which Obsidian persists
    // world-readably and auto-backups — leaking the credential (audit P0).
    this.bridgeToken = loadOrCreateBridgeToken();

    const listener = await listenHttpOnSocket((req, res) => this.handleRequest(req, res), {
      socketPath: socketPathFor(SOCKET_NAMES.commandCenter),
      onLost: (reason) => this.onSocketLost(reason),
    });
    if (this.stopRequested || this.owner?.isDisposed()) {
      void listener.close().catch(warnCloseFailed("a start that landed after a stop or the unload"));
      return null;
    }
    this.listener = listener;
    this.owner?.register(() => void listener.close().catch(warnCloseFailed("on the plugin's unload")));
    listener.server.on("error", (err: Error) => {
      console.error(`[OpenClaw] Bridge server error: ${err.message}`);
    });
    // Log listener.socketPath: the server's own address is the hidden name the helper bound first (the kernel keeps it).
    console.log(`[OpenClaw] MCP bridge started on unix:${listener.socketPath}`);
    console.log(
      `[OpenClaw] Vault: ${this.app.vault.getName()} | Tools: ${(this.handleHealth().tools as string[]).length}`
    );
    return listener;
  }

  /**
   * Stop serving. A start still in flight closes its listener when it lands, and a start() waiting behind
   * it never begins; otherwise the listener's close() is called at once, with nothing awaited before it
   * (Obsidian never awaits onunload).
   */
  async stop(): Promise<void> {
    this.stopRequested = true;
    this.stopCalls += 1;
    const starting = this.starting;
    if (starting) {
      await starting.then(
        (l) => {
          if (l !== null && this.listener === l) this.listener = null;
          return l?.close();
        },
        () => undefined
      );
      return;
    }
    const l = this.listener;
    this.listener = null;
    if (!l) return;
    await l.close();
    console.log("[OpenClaw] MCP bridge stopped");
  }

  /** The published name was removed or replaced (another process took it): close this server and say so. */
  private onSocketLost(reason: string): void {
    const l = this.listener;
    this.listener = null;
    void l?.close().catch(warnCloseFailed("after its socket name was lost"));
    console.warn(`[OpenClaw] MCP bridge stopped: ${reason}`);
    new Notice(`Bridge stopped: ${reason}`);
  }

  // ─── Request Router ──────────────────────────────────────────

  private handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): void {
    // Browser guard first (2026-10-24): a request a web page could have caused is refused before
    // any route, the open health probes included, and before auth (see browser-guard.ts). Every
    // legitimate client is a program, so the bridge sends no CORS headers and answers no preflight.
    const refusal = refuseBrowserRequest(req.headers, req.socket.localPort);
    if (refusal) {
      console.warn(`[OpenClaw] Bridge refused a ${refusal.code} request (${refusal.reason})`);
      this.sendJson(res, refusal.status, {
        ok: false,
        error: {
          code: refusal.code,
          message:
            refusal.code === "wrong_host"
              ? "Host must be 127.0.0.1:<port> or localhost:<port>."
              : "Browser-originated requests are refused.",
        },
      });
      return;
    }

    if (req.method === "OPTIONS") {
      this.sendJson(res, 405, { ok: false, error: { message: "CORS preflight is disabled." } });
      return;
    }

    // Only the path is read; on the socket there is no host or port to build the base from.
    const url = new URL(req.url || "/", "http://localhost");

    // GET /health, /healthz or / — health probes are open by design (no auth required).
    // `/healthz` is an alias, not a new surface: same handler, already reachable
    // unauthenticated at `/` and `/health`. It exists because the canonical vault bridge
    // (vault-bridge.sock; TCP :8798 until 2026-11-24) serves `/healthz`, so every client
    // in this monorepo probes that path — including the Copilot fork's MCP diagnostics
    // panel, which sends no auth header and therefore hit the Bearer gate below and
    // reported a misleading HTTP 401 against a bridge whose token was correct all along
    // (diagnosed 2026-07-31).
    if (
      req.method === "GET" &&
      (url.pathname === "/" || url.pathname === "/health" || url.pathname === "/healthz")
    ) {
      this.sendJson(res, 200, this.handleHealth());
      return;
    }

    // Bearer-token gate for every other route (added 2026-05-04 H2 hardening).
    if (!verifyToken(this.bridgeToken, extractToken(req))) {
      this.sendJson(res, 401, {
        ok: false,
        error: { message: "Missing or invalid Command Center bridge token. Provide it via Authorization: Bearer <token> or X-MCP-Token: <token>." },
      });
      return;
    }

    // GET /mcp/sse or /sse or /mcp/events — SSE transport
    if (
      req.method === "GET" &&
      (url.pathname === "/mcp/sse" ||
        url.pathname === "/sse" ||
        url.pathname === "/mcp/events")
    ) {
      this.handleSse(req, res);
      return;
    }

    // POST — read body then route
    if (req.method === "POST") {
      this.readBody(req)
        .then((body) => this.routePost(url.pathname, body, res))
        .catch((err) => {
          this.sendJson(res, 400, {
            ok: false,
            error: { message: err.message || "Bad request" },
          });
        });
      return;
    }

    this.sendJson(res, 404, { error: "Not found" });
  }

  // ─── POST Router ────────────────────────────────────────────

  private async routePost(
    pathname: string,
    body: Record<string, unknown>,
    res: http.ServerResponse
  ): Promise<void> {
    // Copilot /mcp/tool format: { tool, operation, input }
    if (pathname === "/mcp/tool" || (!body.jsonrpc && body.tool && body.operation)) {
      const toolName = body.tool as string;
      const input = (body.input || {}) as Record<string, unknown>;
      if (!toolName) {
        this.sendJson(res, 200, {
          ok: false,
          error: { message: "Missing 'tool' field" },
        });
        return;
      }
      try {
        const result = await this.dispatchTool(toolName, input);
        this.sendJson(res, 200, { ok: true, ...result });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        this.sendJson(res, 200, { ok: false, error: { message: msg } });
      }
      return;
    }

    // Direct tool call (non-JSON-RPC): { name, arguments }
    if (!body.jsonrpc && body.name) {
      const toolName = body.name as string;
      const input = (body.arguments || {}) as Record<string, unknown>;
      try {
        const result = await this.dispatchTool(toolName, input);
        this.sendJson(res, 200, { result });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        this.sendJson(res, 400, { error: msg });
      }
      return;
    }

    // JSON-RPC 2.0: { jsonrpc, id, method, params }
    if (body.jsonrpc === "2.0") {
      const id = (body.id as string | number) || null;
      const method = (body.method as string) || "";
      const params = (body.params || {}) as Record<string, unknown>;
      try {
        const result = await this.routeMcpRequest(method, params);
        this.sendJson(res, 200, { jsonrpc: "2.0", id, result });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        this.sendJson(res, 200, {
          jsonrpc: "2.0",
          id,
          error: { code: -32603, message: msg },
        });
      }
      return;
    }

    this.sendJson(res, 400, { error: "Unrecognized request format" });
  }

  // ─── MCP JSON-RPC Methods ───────────────────────────────────

  private async routeMcpRequest(
    method: string,
    params: Record<string, unknown>
  ): Promise<unknown> {
    if (method === "initialize") {
      return {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      };
    }

    if (method === "tools/list") {
      return this.handleToolsList();
    }

    if (method === "tools/call") {
      const toolName = params.name as string;
      const toolArgs = (params.arguments || {}) as Record<string, unknown>;
      const result = await this.dispatchTool(toolName, toolArgs);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }

    throw new Error(`Unknown method: ${method}`);
  }

  // ─── Tool Dispatcher ────────────────────────────────────────

  private async dispatchTool(
    name: string,
    input: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    switch (name) {
      case "obsidian_health":
        return this.handleHealth();
      case "obsidian_open_vault":
        return await this.handleOpenVault(input);
      case "obsidian_read_note":
        return await this.handleReadNote(input);
      case "obsidian_search_notes":
        return await this.handleSearchNotes(input);
      case "obsidian_execute_command":
        return this.handleExecuteCommand(input);
      case "obsidian_create_note":
        return await this.handleCreateNote(input);
      case "obsidian_append_note":
        return await this.handleAppendNote(input);
      case "obsidian_openclaw_run_workflow":
        return await this.handleRunWorkflow(input);
      case "obsidian_openclaw_status":
        return this.handleGetStatus(input);
      case "obsidian_openclaw_results":
        return this.handleGetResults();
      case "obsidian_openclaw_templates":
        return this.handleListTemplates();
      case "obsidian_openclaw_cancel":
        return this.handleCancelWorkflow();
      case "obsidian_openclaw_history":
        return this.handleHistory(input);
      case "obsidian_openclaw_artifacts":
        return this.handleArtifacts(input);
      case "obsidian_openclaw_engine_health":
        return await this.handleEngineHealth();
      case "obsidian_openclaw_research_task":
        return await this.handleResearchTask(input);
      case "obsidian_openclaw_research_tasks_list":
        return await this.handleResearchTasksList();
      case "obsidian_openclaw_research_output":
        return await this.handleResearchOutput(input);
      case "obsidian_openclaw_delivery_evidence":
        return await this.handleDeliveryEvidence(input);
      case "obsidian_openclaw_citation_integrity":
        return this.handleCitationIntegrity(input);
      case "obsidian_openclaw_feed_stats":
        return this.handleFeedStats();
      case "obsidian_openclaw_publish_vault":
        return await this.handlePublishVault(input);
      case "obsidian_openclaw_research_memory_search":
        return await this.handleResearchMemorySearch(input);
      case "video_pipeline_run":
        return await this.handleVideoPipelineRun(input);
      case "video_pipeline_status":
        return this.handleVideoPipelineStatus();
      case "zk_serendipity":
      case "zk_cross_domain":
      case "zk_echo_chamber":
      case "zk_semantic_linker":
      case "zk_orphan_rescue":
        return await this.handleZkAnalysis(name, input);
      case "zk_vault_health":
        return await this.handleZkVaultHealth(input);
      case "zk_full_pipeline":
        return await this.handleZkPipeline(input);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  // ─── Tool Implementations ───────────────────────────────────

  private handleHealth(): Record<string, unknown> {
    return {
      status: "ok",
      service: "obsidian-mcp-bridge",
      vault: this.app.vault.getName(),
      vaultExists: true,
      inPlugin: true,
      timestamp: new Date().toISOString(),
      uptime: (Date.now() - this.startTime) / 1000,
      tools: [
        "obsidian_health",
        "obsidian_open_vault",
        "obsidian_read_note",
        "obsidian_search_notes",
        "obsidian_execute_command",
        "obsidian_create_note",
        "obsidian_append_note",
        "obsidian_openclaw_run_workflow",
        "obsidian_openclaw_status",
        "obsidian_openclaw_results",
        "obsidian_openclaw_templates",
        "obsidian_openclaw_cancel",
        "obsidian_openclaw_history",
        "obsidian_openclaw_artifacts",
        "obsidian_openclaw_engine_health",
        "obsidian_openclaw_research_task",
        "obsidian_openclaw_research_tasks_list",
        "obsidian_openclaw_research_output",
        "obsidian_openclaw_delivery_evidence",
        "obsidian_openclaw_citation_integrity",
        "obsidian_openclaw_feed_stats",
        "obsidian_openclaw_publish_vault",
        "obsidian_openclaw_research_memory_search",
        "video_pipeline_run",
        "video_pipeline_status",
        "zk_serendipity",
        "zk_cross_domain",
        "zk_echo_chamber",
        "zk_semantic_linker",
        "zk_orphan_rescue",
        "zk_vault_health",
        "zk_full_pipeline",
      ],
    };
  }

  private async handleOpenVault(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const notePath = (params.path as string) || "";

    if (notePath) {
      const safe = this.safePath(notePath);
      const leaf = this.app.workspace.getLeaf(false);
      await this.app.workspace.openLinkText(safe, "", false);
      return { success: true, vault: this.app.vault.getName(), path: safe };
    }

    // Just open the vault (already open since we're in plugin)
    return {
      success: true,
      vault: this.app.vault.getName(),
      path: "(root)",
    };
  }

  private async handleReadNote(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const notePath = params.path as string;
    if (!notePath) throw new Error("path is required");

    const safe = this.safePath(notePath);
    const file = this.app.vault.getAbstractFileByPath(safe);
    if (!file || !(file instanceof TFile)) {
      throw new Error(`Note not found: ${safe}`);
    }

    const content = await this.app.vault.read(file);
    const stat = file.stat;

    return {
      path: safe,
      content,
      size: stat.size,
      modified: new Date(stat.mtime).toISOString(),
      created: new Date(stat.ctime).toISOString(),
    };
  }

  private async handleSearchNotes(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const query = ((params.query as string) || "").toLowerCase();
    const searchPath = (params.path as string) || "";
    const limit = Math.min((params.limit as number) || 20, 500);
    const caseSensitive = (params.caseSensitive as boolean) || false;

    if (!query) throw new Error("query is required");

    const allFiles = this.app.vault.getMarkdownFiles();
    const results: Array<{
      path: string;
      context: string;
      score: number;
    }> = [];

    for (const file of allFiles) {
      if (results.length >= limit) break;
      if (searchPath && !file.path.startsWith(searchPath)) continue;

      const content = await this.app.vault.cachedRead(file);
      const searchContent = caseSensitive ? content : content.toLowerCase();
      const searchQuery = caseSensitive ? query : query.toLowerCase();

      if (searchContent.includes(searchQuery)) {
        const idx = searchContent.indexOf(searchQuery);
        const start = Math.max(0, idx - 60);
        const end = Math.min(content.length, idx + query.length + 60);
        const context = content
          .slice(start, end)
          .replace(/\n/g, " ")
          .trim();

        results.push({
          path: file.path,
          context:
            (start > 0 ? "..." : "") +
            context +
            (end < content.length ? "..." : ""),
          score: 1.0,
        });
      }
    }

    return { query, results, total: results.length };
  }

  private handleExecuteCommand(
    params: Record<string, unknown>
  ): Record<string, unknown> {
    const commandId = params.id as string;
    if (!commandId) throw new Error("id (command ID) is required");

    // Validate command ID format
    if (!/^[a-z0-9_-]+:[a-z0-9_-]+$/i.test(commandId)) {
      throw new Error(
        `Invalid command ID format: ${commandId}. Expected: plugin-id:command-name`
      );
    }

    // Security (audit P0): enforce the command allowlist (no open dispatch).
    if (!isCommandAllowed(commandId)) {
      throw new Error(
        `Command '${commandId}' is not permitted by the OpenClaw bridge. ` +
          `Only ${ALLOWED_COMMAND_PREFIXES.join(", ")}* commands are allowed.`
      );
    }

    // Direct API call — no Advanced URI subprocess needed
    const commands = (this.app as any).commands;
    if (!commands || typeof commands.executeCommandById !== "function") {
      throw new Error("Obsidian commands API not available");
    }

    const success = commands.executeCommandById(commandId);

    return {
      success: success !== false,
      command: commandId,
      vault: this.app.vault.getName(),
      message: `Command '${commandId}' executed via direct API`,
    };
  }

  private async handleCreateNote(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const notePath = params.path as string;
    const content = (params.content as string) || "";
    const overwrite = (params.overwrite as boolean) || false;
    const openNote = (params.open as boolean) || false;

    if (!notePath) throw new Error("path is required");

    const safe = this.safePath(notePath);
    const existing = this.app.vault.getAbstractFileByPath(safe);

    if (existing && !overwrite) {
      throw new Error(
        `Note already exists: ${safe}. Set overwrite=true to replace.`
      );
    }

    if (existing && overwrite && existing instanceof TFile) {
      await this.app.vault.modify(existing, content);
    } else {
      // Ensure parent folders exist
      const parentPath = safe.substring(0, safe.lastIndexOf("/"));
      if (parentPath) {
        await this.ensureFolder(parentPath);
      }
      await this.app.vault.create(safe, content);
    }

    if (openNote) {
      await this.app.workspace.openLinkText(safe, "", false);
    }

    return {
      success: true,
      path: safe,
      size: new TextEncoder().encode(content).length,
      created: new Date().toISOString(),
    };
  }

  private async handleAppendNote(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const notePath = params.path as string;
    const content = params.content as string;
    const inline = (params.inline as boolean) || false;

    if (!notePath) throw new Error("path is required");
    if (content === undefined || content === null) {
      throw new Error("content is required");
    }

    const safe = this.safePath(notePath);
    const file = this.app.vault.getAbstractFileByPath(safe);
    if (!file || !(file instanceof TFile)) {
      throw new Error(`Note not found: ${safe}`);
    }

    const existing = await this.app.vault.read(file);
    const separator = inline ? "" : "\n";
    const combined = existing + separator + content;
    await this.app.vault.modify(file, combined);

    const appendedBytes = new TextEncoder().encode(separator + content).length;

    return {
      success: true,
      path: safe,
      newSize: new TextEncoder().encode(combined).length,
      appendedBytes,
    };
  }

  // ─── OpenClaw Workflow Tools ─────────────────────────────────

  private async handleRunWorkflow(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const actions = this.requireActions();
    if (actions.isRunning()) {
      throw new Error(
        "A workflow is already running. Cancel it with obsidian_openclaw_cancel or wait for it to complete."
      );
    }

    const templateId = this.validateId(params.template, "template");
    if (!templateId) {
      throw new Error(
        "template is required. Use obsidian_openclaw_templates to list available templates."
      );
    }
    const rawInputs = (params.inputs || {}) as Record<string, unknown>;
    const inputs: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawInputs)) {
      this.validateId(k, "inputs key");
      inputs[k] = this.cleanText(v, `inputs.${k}`, 2000);
    }

    // Required-input preflight (2026-08-20). The engine enforces this
    // authoritatively (PHASE30_MISSING_REQUIRED_INPUT, checked before its
    // operator-gate ceremony), but catching it HERE means an agent that
    // mis-assembles inputs gets an immediate, actionable error instead of a
    // spawn that dies two seconds later with no workflow id to inspect.
    const template = actions.listTemplates().find((t) => t.id === templateId);
    if (!template) {
      throw new Error(
        `Unknown template '${templateId}'. Use obsidian_openclaw_templates to list valid ids.`
      );
    }
    const missing = (template.requiredInputs || []).filter((key) => {
      const value = inputs[key];
      return value === undefined || value.trim() === "" || /^\{\{\w+\}\}$/.test(value.trim());
    });
    if (missing.length > 0) {
      throw new Error(
        `Template '${templateId}' requires ${template.requiredInputs.join(", ")} — ` +
          `missing or empty: ${missing.join(", ")}. Nothing was started and no operator token was used.`
      );
    }

    // dry_run (2026-10-07): run every check above, then stop BEFORE anything is spawned. It lets a
    // caller prove the door is open, the template exists and the inputs are complete without
    // touching the YubiKey-armed token — the engine consumes that token only at spawn. It also
    // doubles as a version probe: a bridge that predates this parameter would ignore it and START a
    // run, so callers must treat a reply without `dry_run: true` as "not upgraded, do not arm".
    if (params.dry_run !== undefined && typeof params.dry_run !== "boolean") {
      throw new Error("dry_run must be a boolean when provided.");
    }
    if (params.dry_run === true) {
      return {
        success: true,
        dry_run: true,
        started: false,
        template: templateId,
        inputs,
        message:
          `Dry run: '${templateId}' passed every pre-start check. Nothing was spawned and no operator ` +
          "token was used or required.",
      };
    }

    actions.runWorkflow(templateId, inputs);

    // Decision 1 (2026-08-20): block briefly for the async-captured workflow id
    // so the agent gets a correlation handle for status/cancel/artifacts.
    const workflowId = await actions.awaitWorkflowId(15_000);

    // 2026-09-22: the engine's YubiKey gate is fail-closed and exits within a second, before any
    // workflow id exists. Until now that came back as "started (id not yet visible)" and the agent
    // learned of the denial only from the sidebar. Report it here, with the operator's action, the
    // way obsidian_openclaw_research_task already does.
    if (!workflowId) {
      const lastError = actions.getLastRunError();
      // 2026-10-07: every gate refusal now carries its own code (not armed / expired / token
      // mismatch / unrecognised). `operator_gate_not_armed` keeps its exact spelling because the
      // Copilot agent's prompts and tool results already refer to it.
      const gateCode = gateCodeFromMessage(lastError);
      if (lastError && gateCode) {
        return {
          success: false,
          started: false,
          error: gateCode,
          action: gateDenialAction(gateCode),
          detail: lastError,
          template: templateId,
          inputs,
        };
      }
      if (lastError) {
        return {
          success: false,
          started: false,
          error: "engine_exited_before_start",
          detail: lastError,
          template: templateId,
          inputs,
        };
      }
    }

    return {
      success: true,
      started: true,
      workflow_id: workflowId,
      id_pending: !workflowId,
      message:
        `Workflow '${templateId}' started` +
        (workflowId
          ? ` (workflow_id ${workflowId}).`
          : " (id not yet visible — obsidian_openclaw_status will carry it shortly).") +
        " Poll obsidian_openclaw_status; stop with obsidian_openclaw_cancel. Runs typically take 5-10 minutes and require a freshly armed operator-approve token.",
      template: templateId,
      inputs,
    };
  }

  private handleGetStatus(input: Record<string, unknown> = {}): Record<string, unknown> {
    if (!this.pluginActions) {
      throw new Error("OpenClaw plugin actions not available");
    }

    const running = this.pluginActions.isRunning();
    const state = this.pluginActions.getWorkflowState();

    if (!running && !state) {
      return {
        status: "idle",
        process_running: false,
        post_run: null,
        post_run_done: null,
        message: "No workflow is running.",
      };
    }

    // 2026-10-07: additive fields only — the existing `status` key (the engine's own workflow.json
    // status, spread after ours) is unchanged because the Copilot agent already reads it.
    //   process_running — the engine subprocess is alive.
    //   engine_status   — workflow.json's own status string (it goes terminal BEFORE the plugin's
    //                     post-run stages run, which is why `status` alone cannot show chain completion).
    //   post_run        — per-stage ledger (notes, notify, miyo, zk, memory, open) for THIS workflow.
    //   post_run_done   — true when every stage is terminal; false while the engine runs or a stage is
    //                     open; null when no ledger exists for this workflow (a run this plugin session
    //                     did not complete, or completion handling has not started yet — poll again).
    const ledger = this.pluginActions.getPostRunLedger();
    const workflowId = state && typeof state.workflow_id === "string" ? state.workflow_id : null;
    const ledgerMatches = ledger !== null && (workflowId === null || ledger.workflow_id === workflowId);

    const body: Record<string, unknown> = {
      status: running ? "running" : "completed",
      ...(state || {}),
      process_running: running,
      engine_status: state && typeof state.status === "string" ? state.status : null,
      post_run: ledgerMatches ? ledger : null,
      post_run_done: running ? false : ledgerMatches ? ledger!.done : null,
    };
    // 2026-10-08: a finished research step carries every rendered deliverable inline (run #2's reply was 518 KB), so
    // oversized step results and artifacts become size summaries unless the caller asks for `verbose:true`. The
    // content itself is served by obsidian_openclaw_results / _artifacts / _citation_integrity.
    return input.verbose === true ? body : compactWorkflowState(body);
  }

  private handleGetResults(): Record<string, unknown> {
    if (!this.pluginActions) {
      throw new Error("OpenClaw plugin actions not available");
    }

    const result = this.pluginActions.getLastResult();
    if (!result) {
      return {
        status: "none",
        message: "No workflow results available yet. Run a workflow first.",
      };
    }

    return { status: "available", ...result };
  }

  private handleListTemplates(): Record<string, unknown> {
    if (!this.pluginActions) {
      throw new Error("OpenClaw plugin actions not available");
    }

    return { templates: this.pluginActions.listTemplates() };
  }

  // ─── OpenClaw Engine Suite (added 2026-08-20) ────────────────
  // Client-edge validation lives HERE (the bridge previously forwarded inputs
  // unvalidated): ids match a strict token pattern, enums are literal lists,
  // free text is length-capped and control-stripped, and every engine call is
  // an argv-array spawn — agent input never touches a shell string.

  private static readonly ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
  private static readonly TASK_TYPES = [
    "summarize",
    "extract",
    "analyze",
    "synthesize",
    "freeform",
  ];

  private requireActions(): PluginActions {
    if (!this.pluginActions) {
      throw new Error("OpenClaw plugin actions not available");
    }
    return this.pluginActions;
  }

  private validateId(value: unknown, field: string): string | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    const s = String(value);
    if (!McpBridgeServer.ID_RE.test(s)) {
      throw new Error(`${field} must match [A-Za-z0-9_-] (max 64 chars)`);
    }
    return s;
  }

  private cleanText(value: unknown, field: string, max = 2000): string {
    const s = typeof value === "string" ? value : "";
    if (!s.trim()) throw new Error(`${field} is required`);
    if (s.length > max) throw new Error(`${field} exceeds ${max} characters`);
    // eslint-disable-next-line no-control-regex
    return s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").trim();
  }

  private handleCancelWorkflow(): Record<string, unknown> {
    const result = this.requireActions().cancelWorkflow();
    return { ...result };
  }

  private handleHistory(params: Record<string, unknown>): Record<string, unknown> {
    const raw = Number(params.limit);
    const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.floor(raw), 1), 50) : 20;
    return { history: this.requireActions().getHistory(limit) };
  }

  private handleArtifacts(params: Record<string, unknown>): Record<string, unknown> {
    const id = this.validateId(params.workflow_id, "workflow_id");
    return this.requireActions().getArtifacts(id);
  }

  private handleCitationIntegrity(params: Record<string, unknown>): Record<string, unknown> {
    const id = this.validateId(params.workflow_id, "workflow_id");
    return this.requireActions().getCitationIntegrity(id);
  }

  private handleFeedStats(): Record<string, unknown> {
    return this.requireActions().getFeedStats();
  }

  /** Parse the JSON an engine CLI prints, tolerating any stray lines a dependency emits first. */
  private static parseEngineJson(stdout: string): Record<string, unknown> | null {
    try {
      return JSON.parse(stdout) as Record<string, unknown>;
    } catch {
      const start = stdout.indexOf("{");
      if (start < 0) return null;
      try {
        return JSON.parse(stdout.slice(start)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
  }

  /**
   * Write (or backfill) a completed, citation-PASS run's notes into the vault through the
   * engine's own publisher (2026-09-22). No model spend, no operator gate: the engine gates on
   * completed + PASS + non-mock and skips anything else; already-written runs are skipped unless
   * `force`. `dry_run` lists what would be written without touching the vault.
   */
  private async handlePublishVault(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const actions = this.requireActions();
    const all = params.all === true;
    const force = params.force === true;
    const dryRun = params.dry_run === true;
    const args: string[] = [];
    if (all) {
      args.push("--all");
    } else if (params.workflow_id !== undefined && params.workflow_id !== null && params.workflow_id !== "") {
      const id = this.validateId(params.workflow_id, "workflow_id");
      if (!id) throw new Error("workflow_id is empty");
      args.push("--workflow-id", id);
    } else {
      throw new Error(
        "Provide workflow_id (see obsidian_openclaw_history) or all:true to backfill every completed run."
      );
    }
    if (force) args.push("--force");
    if (dryRun) args.push("--dry-run");
    args.push("--json");
    const res = await actions.runEngineScript({
      scriptRel: "scripts/publish-workflow-to-vault.js",
      args,
      timeoutMs: 240_000,
    });
    const parsed = McpBridgeServer.parseEngineJson(res.stdout);
    if (res.timedOut) throw new Error("vault publish timed out");
    if (!parsed) {
      throw new Error(`vault publish returned no result (exit ${res.code}): ${(res.stderr || res.stdout).trim().slice(-400)}`);
    }
    return {
      ...parsed,
      note:
        "The engine writes OpenClaw/<template>/<date> <inputs>/ (Overview, role notes, Quality Audit, Dataset Card, " +
        "the integrity deliverables verbatim, Graph Analysis). Only completed + citation-PASS + non-mock runs are " +
        "written; a skip is a recorded reason, not a failure. Obsidian will index the new notes on its own.",
    };
  }

  /**
   * Search the research-memory pack store (prior runs' synthesizer packs) through the engine's
   * gated CLI. CONTEXT ONLY: nothing returned here is citation evidence. While the lane is disabled
   * in config/vault-publish.json the result says so and carries the operator's action, and the pack
   * store's CLI is never spawned. When enabled, the engine spawns the store OFFLINE
   * (EMBED_ALLOW_REMOTE=0), so a chat call can never download the embedding model either.
   */
  private async handleResearchMemorySearch(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const actions = this.requireActions();
    const query = this.cleanText(params.query, "query", 500);
    const limitRaw = Number(params.limit ?? 5);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(Math.floor(limitRaw), 10)) : 5;
    const res = await actions.runEngineScript({
      scriptRel: "scripts/research-memory.js",
      args: ["search", "--query", query, "--limit", String(limit), "--json"],
      timeoutMs: 120_000,
    });
    const parsed = McpBridgeServer.parseEngineJson(res.stdout);
    if (res.timedOut) throw new Error("research-memory search timed out");
    if (!parsed) {
      throw new Error(`research-memory search returned no result (exit ${res.code}): ${(res.stderr || res.stdout).trim().slice(-400)}`);
    }
    return {
      ...parsed,
      context_only: true,
      note:
        "Prior-run packs are background context, never citation evidence: do not cite an identifier from a pack " +
        "unless a live source in THIS conversation confirms it.",
    };
  }

  private async handleEngineHealth(): Promise<Record<string, unknown>> {
    const actions = this.requireActions();
    const runtime = await actions.runEngineScript({
      scriptRel: "scripts/verify-node-runtime.js",
      args: [],
      timeoutMs: 20_000,
    });
    // Mock provider only — engine_health must never trigger real model spend
    // or the operator gate.
    const llm = await actions.runEngineScript({
      scriptRel: "scripts/test-llm-connection.js",
      args: ["--provider", "mock"],
      timeoutMs: 60_000,
    });
    const audit = await actions.runEngineScript({
      scriptRel: "scripts/audit-connector-coverage.js",
      args: [],
      timeoutMs: 120_000,
    });
    const tail = (r: EngineScriptResult, lines: number) =>
      (r.stdout || r.stderr).trim().split("\n").slice(-lines).join("\n");
    return {
      ok: runtime.code === 0 && llm.code === 0 && audit.code === 0,
      node_runtime: { ok: runtime.code === 0, detail: tail(runtime, 6) },
      llm_mock_probe: { ok: llm.code === 0, detail: tail(llm, 10) },
      connector_audit: { ok: audit.code === 0, detail: tail(audit, 30) },
      note: "Mock-provider probe only; a real-provider run additionally needs an armed operator-approve token.",
    };
  }

  private async handleResearchTask(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const actions = this.requireActions();
    const task = this.cleanText(params.task, "task", 2000);
    const type = String(params.type ?? "freeform");
    if (!McpBridgeServer.TASK_TYPES.includes(type)) {
      throw new Error(`type must be one of: ${McpBridgeServer.TASK_TYPES.join(", ")}`);
    }
    const provider = String(params.provider ?? "mock");
    if (provider !== "mock" && provider !== "real") {
      throw new Error("provider must be 'mock' (fast, ungated) or 'real' (default engine provider — needs an armed operator token)");
    }

    const args = ["--task", task, "--type", type, "--format", "markdown", "--confirm"];
    if (provider === "mock") {
      args.push("--provider", "mock");
    } else {
      // Real lane: the engine's default provider chain; fail-closed behind the
      // one-shot operator-approve gate.
      args.push("--operator-approve");
    }

    const res = await actions.runEngineScript({
      scriptRel: "scripts/run-research-task.js",
      args,
      timeoutMs: provider === "mock" ? 120_000 : 600_000,
    });

    if (res.code !== 0) {
      if (isGateRefusal(res.stdout, res.stderr)) {
        return gateNotArmedError();
      }
      throw new Error(
        `run-research-task exited ${res.code}${res.timedOut ? " (timed out)" : ""}: ${(res.stderr || res.stdout).trim().slice(-800)}`
      );
    }

    let parsed: unknown = null;
    try {
      parsed = JSON.parse(res.stdout);
    } catch {
      parsed = null;
    }
    return {
      success: true,
      provider,
      type,
      ...(parsed && typeof parsed === "object"
        ? { result: parsed }
        : { output: res.stdout.trim().slice(-4000) }),
    };
  }

  private async handleResearchTasksList(): Promise<Record<string, unknown>> {
    const res = await this.requireActions().runEngineScript({
      scriptRel: "scripts/list-research-tasks.js",
      args: [],
      timeoutMs: 30_000,
    });
    if (res.code !== 0) {
      throw new Error(`list-research-tasks exited ${res.code}: ${(res.stderr || res.stdout).trim().slice(-400)}`);
    }
    try {
      return { tasks: JSON.parse(res.stdout) };
    } catch {
      return { raw: res.stdout.trim().slice(-4000) };
    }
  }

  private async handleResearchOutput(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const taskId = this.validateId(params.task_id, "task_id");
    if (!taskId) throw new Error("task_id is required");
    const res = await this.requireActions().runEngineScript({
      scriptRel: "scripts/view-research-output.js",
      args: ["--task-id", taskId],
      timeoutMs: 30_000,
    });
    if (res.code !== 0) {
      throw new Error(`view-research-output exited ${res.code}: ${(res.stderr || res.stdout).trim().slice(-400)}`);
    }
    const capped = res.stdout.length > 100_000;
    const body = capped ? res.stdout.slice(0, 100_000) : res.stdout;
    try {
      return { task_id: taskId, output: JSON.parse(body), truncated: capped };
    } catch {
      return { task_id: taskId, raw: body.trim(), truncated: capped };
    }
  }

  private async handleDeliveryEvidence(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const mode = String(params.mode ?? "incremental");
    // `rebuild` writes derived snapshots — operator-only, excluded at the enum.
    if (mode !== "full" && mode !== "incremental") {
      throw new Error("mode must be 'full' or 'incremental' (rebuild is operator-only)");
    }
    const offerId = this.validateId(params.offer_id, "offer_id");
    const args = ["--mode", mode, ...(offerId ? ["--offer-id", offerId] : [])];
    const res = await this.requireActions().runEngineScript({
      scriptRel: "scripts/verify-delivery-evidence.js",
      args,
      timeoutMs: 300_000,
    });
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(res.stdout);
    } catch {
      parsed = null;
    }
    return {
      ok: res.code === 0,
      mode,
      ...(offerId ? { offer_id: offerId } : {}),
      ...(parsed && typeof parsed === "object"
        ? { result: parsed }
        : { output: (res.stdout || res.stderr).trim().slice(-4000) }),
    };
  }

  // ─── Video Pipeline Tools ───────────────────────────────────

  private async handleVideoPipelineRun(
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    // A file, a folder or a link on the approved list passes; any other link is refused here, with a
    // pointer to the download skill.
    const resolved = resolveVideoPipelineSource(params.videoUrl);
    const input: VideoRunInput = { kind: resolved.kind, source: resolved.source };
    const sourceFacts =
      resolved.kind === "folder"
        ? { kind: resolved.kind, videoCount: resolved.videoCount }
        : resolved.kind === "link"
          ? { kind: resolved.kind, site: resolved.link.siteName, firstTry: resolved.link.firstTry }
          : { kind: resolved.kind };
    const actions = this.pluginActions;
    if (!actions) {
      throw new Error("The video pipeline is not available in this bridge instance.");
    }
    const activeRun = actions.activeVideoRun();
    // `backend` is a constant since phase 4; the Copilot agent's video-pipeline skill checks for it.
    const backend = "builtin";

    if (params.dry_run === true) {
      return {
        dispatched: false,
        dryRun: true,
        backend,
        videoUrl: input.source,
        ...sourceFacts,
        plan: await actions.previewVideoRun(input),
        ...(activeRun ? { activeRun } : {}),
      };
    }

    // One run at a time: a second run would race the first over Obsidian's active note. A run that is only
    // waiting for Downie may be given up, when the caller says so.
    const replaceWaiting = params.replace_waiting === true;
    if (activeRun && !(replaceWaiting && activeRun.waitingForDownload)) {
      throw new Error(runInProgressMessage(activeRun));
    }

    const plan = await actions.previewVideoRun(input);
    const started = await actions.startVideoRun(input, { replaceWaiting });
    return {
      success: true,
      dispatched: true,
      backend,
      videoUrl: input.source,
      ...sourceFacts,
      runId: started.runId,
      startedAt: started.startedAt,
      message: videoDispatchMessage(
        resolved,
        this.settings.videoSummaryFolder?.trim() || "Copilot Summaries",
        plan.deletesVideoAfterSummary === true || plan.deletesVideosAfterSummary === true
      ),
    };
  }

  private handleVideoPipelineStatus(): Record<string, unknown> {
    let text: string;
    try {
      text = readFileSync(videoPipelineLogPath(), "utf8");
    } catch {
      return {
        status: "unknown",
        message: "No pipeline run log exists yet — no run has ever been dispatched on this machine.",
      };
    }
    return summarizeVideoPipelineLog(text);
  }

  // ─── Zettelkasten Tools ─────────────────────────────────────

  private requireZettelkasten(): VaultZettelkastenAPI {
    const api = this.pluginActions?.zettelkasten() ?? null;
    if (!api) {
      throw new Error("Command Center's Zettelkasten engine is not ready yet. Retry in a few seconds.");
    }
    return api;
  }

  private buildZkRequest(
    input: Record<string, unknown>,
    requireNote: boolean
  ): ZettelkastenCommandRequest {
    const notePath =
      typeof input.notePath === "string" && input.notePath.trim()
        ? this.safePath(input.notePath.trim())
        : undefined;
    const noteContent =
      typeof input.noteContent === "string" && input.noteContent.trim()
        ? (input.noteContent as string)
        : undefined;

    if (requireNote && !notePath && !noteContent) {
      throw new Error(
        "Provide notePath (vault-relative) or noteContent (raw text) for this analysis."
      );
    }
    if (notePath) {
      const file = this.app.vault.getAbstractFileByPath(notePath);
      if (!file || !(file instanceof TFile)) {
        throw new Error(`Note not found: ${notePath}`);
      }
    }

    const rawLimit = typeof input.limit === "number" ? Math.floor(input.limit) : NaN;
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), ZK_LIMIT_MAX) : 10;

    return {
      ...(notePath ? { notePath } : {}),
      ...(noteContent ? { noteContent } : {}),
      vault: this.app.vault.getName(),
      options: { limit, batchMode: false, writeReport: false },
    };
  }

  /** Unwrap an engine response; surface an error variant as a thrown Error. */
  private zkResult(result: { ok: boolean }): Record<string, unknown> {
    if (!result || result.ok !== true) {
      const err = (result as { error?: { code?: string; message?: string } } | null)?.error;
      throw new Error(
        err?.message
          ? `Zettelkasten ${err.code ?? "error"}: ${err.message}`
          : "Zettelkasten analysis failed without an error message."
      );
    }
    return result as unknown as Record<string, unknown>;
  }

  /**
   * Where a zk tool's report note goes, or null when the caller did not ask for one (writeReport must be exactly
   * true). Decided BEFORE the analysis runs, so a report that cannot be named costs no model call: it is named
   * after the analysed note, so a note-based tool needs notePath (vault health's report is named "vault").
   */
  private zkReportTarget(
    toolName: string,
    input: Record<string, unknown>,
    request: ZettelkastenCommandRequest
  ): { folder: string; path: string } | null {
    if (input.writeReport !== true) return null;
    let noteName = "vault";
    if (toolName !== "zk_vault_health") {
      const file = request.notePath ? this.app.vault.getAbstractFileByPath(request.notePath) : null;
      if (!(file instanceof TFile)) {
        throw new Error("writeReport needs notePath: the report note is named after the note it analyses.");
      }
      noteName = file.basename;
    }
    const folder = normalizePath(this.settings.zkReportsFolder?.trim() || DEFAULT_SETTINGS.zkReportsFolder);
    return { folder, path: zkReportPath(folder, ZK_REPORT_NAMES[toolName], noteName) };
  }

  /** Write the asked-for report note and say where it went; a failed write keeps the analysis and says why. */
  private async withZkReport(
    result: Record<string, unknown>,
    report: { folder: string; path: string } | null,
    content: unknown
  ): Promise<Record<string, unknown>> {
    if (!report) return result;
    if (typeof content !== "string" || !content) {
      return { ...result, reportError: "report note not written: the analysis returned no markdown" };
    }
    try {
      await writeZkReport(this.app, report.folder, report.path, content);
      return { ...result, reportPath: report.path };
    } catch (e) {
      // The analysis has already run and spent its model calls, so its result still goes back.
      return { ...result, reportError: `report note not written: ${(e as Error).message}` };
    }
  }

  /**
   * Where a zk note analysis appends its section, decided BEFORE the analysis runs (2026-12-01, operator: every
   * agent run appends to the note in context). Default on; `appendToNote: false` turns it off. With only
   * noteContent, or a file that is not a markdown note, the append is skipped and the reply says why, unless the
   * caller asked for it explicitly, which is refused before any model call.
   */
  private zkAppendTarget(
    input: Record<string, unknown>,
    request: ZettelkastenCommandRequest
  ): { notePath: string } | { skipped: string } | null {
    if (input.appendToNote === false) return null;
    const file = request.notePath ? this.app.vault.getAbstractFileByPath(request.notePath) : null;
    const skipped = !request.notePath
      ? "the analysis ran on noteContent, so there is no note to append to"
      : !(file instanceof TFile) || file.extension !== "md"
        ? "the analyzed file is not a markdown note"
        : null;
    if (skipped && input.appendToNote === true) throw new Error(`appendToNote: ${skipped}.`);
    return skipped ? { skipped } : { notePath: request.notePath as string };
  }

  /** Append the section and say where it went; a failed append keeps the analysis and says why. */
  private async withZkAppend(
    result: Record<string, unknown>,
    target: { notePath: string } | { skipped: string } | null,
    title: string,
    markdown: unknown,
    links: readonly ZkSectionLink[]
  ): Promise<Record<string, unknown>> {
    if (!target) return result;
    if ("skipped" in target) return { ...result, appendSkipped: target.skipped };
    if (typeof markdown !== "string" || !markdown.trim()) {
      return { ...result, appendError: "nothing appended: the analysis returned no markdown" };
    }
    try {
      await appendZkSection(this.app, target.notePath, zkNoteSection(title, markdown, links));
      return { ...result, appendedTo: target.notePath };
    } catch (e) {
      // The analysis has already run and spent its model calls, so its result still goes back.
      return { ...result, appendError: `nothing appended: ${(e as Error).message}` };
    }
  }

  private async handleZkAnalysis(
    toolName: string,
    input: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const api = this.requireZettelkasten();
    const method = ZK_NOTE_COMMANDS[toolName];
    if (!method) throw new Error(`Unknown Zettelkasten tool: ${toolName}`);
    const request = this.buildZkRequest(input, true);
    const report = this.zkReportTarget(toolName, input, request);
    const append = this.zkAppendTarget(input, request);
    const result = this.zkResult(await api[method](request));
    const reported = await this.withZkReport(result, report, result.content);
    return this.withZkAppend(reported, append, ZK_SECTION_TITLES[toolName], result.content, zkSectionLinks(result.suggestions));
  }

  private async handleZkVaultHealth(
    input: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const api = this.requireZettelkasten();
    const request = this.buildZkRequest(input, false);
    const report = this.zkReportTarget("zk_vault_health", input, request);
    const result = this.zkResult(await api.vaultHealth(request));
    return this.withZkReport(result, report, result.content);
  }

  private async handleZkPipeline(
    input: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const api = this.requireZettelkasten();
    const request = this.buildZkRequest(input, true);

    let steps: PipelineStep[];
    if (Array.isArray(input.steps) && input.steps.length > 0) {
      const requested = input.steps.map((s) => String(s));
      const invalid = requested.filter((s) => !(ZK_PIPELINE_STEPS as readonly string[]).includes(s));
      if (invalid.length > 0) {
        throw new Error(
          `Unknown pipeline step(s): ${invalid.join(", ")}. Valid: ${ZK_PIPELINE_STEPS.join(", ")}.`
        );
      }
      if (requested.length > 5) {
        throw new Error("Pipeline supports at most 5 steps.");
      }
      steps = requested.map((command) => ({ command: command as PipelineStep["command"] }));
    } else {
      steps = ZK_DEFAULT_PIPELINE.map((s) => ({ ...s }));
    }

    const report = this.zkReportTarget("zk_full_pipeline", input, request);
    const append = this.zkAppendTarget(input, request);
    const result = this.zkResult(await api.pipeline(steps, request));
    const reported = await this.withZkReport(result, report, result.combinedContent);
    const stepSuggestions = Array.isArray(result.steps)
      ? (result.steps as Array<{ suggestions?: unknown }>).map((step) => step.suggestions)
      : [];
    return this.withZkAppend(
      reported,
      append,
      ZK_SECTION_TITLES.zk_full_pipeline,
      result.combinedContent,
      zkSectionLinks(...stepSuggestions)
    );
  }

  // ─── tools/list ─────────────────────────────────────────────

  private handleToolsList(): Record<string, unknown> {
    return {
      tools: [
        {
          name: "obsidian_health",
          description: "Check bridge health, routing, and security state.",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "obsidian_open_vault",
          description: "Open an Obsidian vault or a note within it.",
          inputSchema: {
            type: "object",
            properties: {
              vault: { type: "string", description: "Vault name" },
              path: { type: "string", description: "Note path to open" },
            },
          },
        },
        {
          name: "obsidian_read_note",
          description: "Read the full markdown content of a vault note.",
          inputSchema: {
            type: "object",
            properties: {
              path: {
                type: "string",
                description: "Note path relative to vault root",
              },
              vault: { type: "string" },
              vaultRoot: { type: "string" },
            },
            required: ["path"],
          },
        },
        {
          name: "obsidian_search_notes",
          description: "Search notes by content.",
          inputSchema: {
            type: "object",
            properties: {
              query: { type: "string", description: "Search query" },
              path: {
                type: "string",
                description: "Path prefix to scope search",
              },
              limit: { type: "number" },
              caseSensitive: { type: "boolean" },
            },
            required: ["query"],
          },
        },
        {
          name: "obsidian_execute_command",
          description: "Execute an Obsidian command by its command ID.",
          inputSchema: {
            type: "object",
            properties: {
              id: {
                type: "string",
                description:
                  "Obsidian command ID (e.g. 'command-center:run-workflow')",
              },
              vault: { type: "string" },
            },
            required: ["id"],
          },
        },
        {
          name: "obsidian_create_note",
          description: "Create a new note in the vault.",
          inputSchema: {
            type: "object",
            properties: {
              path: {
                type: "string",
                description: "Note path relative to vault root",
              },
              content: { type: "string" },
              overwrite: { type: "boolean" },
              open: { type: "boolean" },
              vault: { type: "string" },
              vaultRoot: { type: "string" },
            },
            required: ["path"],
          },
        },
        {
          name: "obsidian_append_note",
          description: "Append content to an existing note.",
          inputSchema: {
            type: "object",
            properties: {
              path: { type: "string", description: "Note path" },
              content: { type: "string" },
              inline: { type: "boolean" },
              idempotencyKey: { type: "string" },
              vault: { type: "string" },
              vaultRoot: { type: "string" },
            },
            required: ["path", "content"],
          },
        },
        {
          name: "obsidian_openclaw_run_workflow",
          description:
            "Start an OpenClaw research workflow. Returns immediately; use obsidian_openclaw_status to track progress. Workflows take 5-10 minutes. Use obsidian_openclaw_templates to discover available templates and their required inputs. Pass dry_run:true to run every pre-start check without spawning anything or touching the operator token.",
          inputSchema: {
            type: "object",
            properties: {
              template: {
                type: "string",
                description:
                  "Workflow template ID — list available ids and their required inputs with obsidian_openclaw_templates (do not guess; the set changes as templates are added)",
              },
              inputs: {
                type: "object",
                description:
                  "Template inputs as key-value pairs of strings. obsidian_openclaw_templates lists each template's requiredInputs and optionalInputs. Biomedical lane: general-research-pack { topic }; drug-discovery-full { compound_name, indication }; pharmacovigilance-report { drug_class }. Business lane (researchProfile 'business': business-research-pack, cost-reduction-analysis, market-landscape): { topic: the business question in one or two sentences } plus, when the operator gives them, industry, country (ISO code, default US), company (business-research-pack, cost-reduction-analysis) or competitors (market-landscape) — SEC filings are fetched only when a company or competitor is named. Take every value from the operator's own words; never invent a company, competitor or country.",
              },
              dry_run: {
                type: "boolean",
                description:
                  "Validate the template and inputs and report what would start, without spawning the engine or consuming the operator-approve token. A reply without dry_run:true means this bridge predates the parameter and a real run may have started.",
              },
            },
            required: ["template", "inputs"],
          },
        },
        {
          name: "obsidian_openclaw_status",
          description:
            "Get the current status of a running or recently completed OpenClaw workflow, including step progress, pipeline state and the post-run ledger. Large step results and artifacts are replaced by size summaries (a finished research step can be ~0.5 MB); pass verbose:true for the full payload.",
          inputSchema: {
            type: "object",
            properties: {
              verbose: {
                type: "boolean",
                description:
                  "Include every step's full result and every artifact in full (can exceed 500 KB after a research run). Default false.",
              },
            },
          },
        },
        {
          name: "obsidian_openclaw_results",
          description:
            "Get the results of the most recently completed OpenClaw workflow, including artifact paths and quality metrics.",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "obsidian_openclaw_templates",
          description:
            "List all available OpenClaw workflow templates with their IDs, descriptions, and required input fields.",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "obsidian_openclaw_cancel",
          description:
            "Cancel the currently running OpenClaw workflow (SIGTERM, then SIGKILL after 5s). The runner's timeout is warn-only, so this is the ONLY way to stop a run.",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "obsidian_openclaw_history",
          description:
            "List past workflow runs from the engine workspace, newest first: workflow_id, template, status, created/completed timestamps, inputs.",
          inputSchema: {
            type: "object",
            properties: {
              limit: { type: "number", description: "Max entries (1-50, default 20)" },
            },
          },
        },
        {
          name: "obsidian_openclaw_artifacts",
          description:
            "Artifacts of a workflow run: engine run-dir file list, artifact ids, the vault notes folder and its notes (read them with obsidian_read_note). Defaults to the most recent run.",
          inputSchema: {
            type: "object",
            properties: {
              workflow_id: { type: "string", description: "Workflow id (default: latest)" },
            },
          },
        },
        {
          name: "obsidian_openclaw_engine_health",
          description:
            "Engine health check, read-only and ungated: Node runtime verification, a mock-provider LLM probe (never real model spend), and the connector-coverage audit.",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "obsidian_openclaw_research_task",
          description:
            "Run a single ad-hoc research task on the engine (run-research-task.js). provider 'mock' is fast and ungated (pipeline test); provider 'real' uses the engine's default provider chain and REQUIRES a freshly armed operator-approve token — if unarmed, returns operator_gate_not_armed with instructions.",
          inputSchema: {
            type: "object",
            properties: {
              task: { type: "string", description: "Task description (max 2000 chars)" },
              type: {
                type: "string",
                enum: ["summarize", "extract", "analyze", "synthesize", "freeform"],
                description: "Task type (default freeform)",
              },
              provider: {
                type: "string",
                enum: ["mock", "real"],
                description: "mock = fast/ungated; real = default provider chain, gate-protected",
              },
            },
            required: ["task"],
          },
        },
        {
          name: "obsidian_openclaw_research_tasks_list",
          description: "List past ad-hoc research tasks (read-only, instant).",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "obsidian_openclaw_research_output",
          description:
            "Read one ad-hoc research task's stored output by task id (read-only; large outputs are truncated at 100k chars).",
          inputSchema: {
            type: "object",
            properties: {
              task_id: { type: "string", description: "Task id from research_tasks_list" },
            },
            required: ["task_id"],
          },
        },
        {
          name: "obsidian_openclaw_delivery_evidence",
          description:
            "Verify delivery evidence for a shipped offer (verify-delivery-evidence.js). Modes: full or incremental only — rebuild is operator-only and not exposed.",
          inputSchema: {
            type: "object",
            properties: {
              mode: {
                type: "string",
                enum: ["full", "incremental"],
                description: "Verification mode (default incremental)",
              },
              offer_id: { type: "string", description: "Optional offer id to scope to" },
            },
          },
        },
        {
          name: "obsidian_openclaw_citation_integrity",
          description:
            "Read a run's citation-integrity record: the runtime verification verdict (grounded_ratio vs min_grounded_ratio gate), ungrounded/retracted lists, and the reproducibility manifest summary. These are the honest fields — never quote extraction tallies as accuracy claims.",
          inputSchema: {
            type: "object",
            properties: {
              workflow_id: { type: "string", description: "Workflow id (default: latest)" },
            },
          },
        },
        {
          name: "obsidian_openclaw_publish_vault",
          description:
            "Write (or backfill) a completed, citation-PASS run's notes into the vault through the engine's own publisher: OpenClaw/<template>/<date> <inputs>/ with Overview, role notes, Quality Audit, Dataset Card, the integrity deliverables verbatim and a Graph Analysis note. No model spend and no operator gate. Runs already in the vault are skipped unless force; failed, UNVERIFIED and mock runs are always skipped (a recorded reason, not an error). Use dry_run to preview.",
          inputSchema: {
            type: "object",
            properties: {
              workflow_id: { type: "string", description: "Workflow id to publish (see obsidian_openclaw_history)" },
              all: { type: "boolean", description: "Backfill every completed run on disk instead of one id" },
              force: { type: "boolean", description: "Rewrite notes that already exist for the run" },
              dry_run: { type: "boolean", description: "List what would be written; write nothing" },
            },
          },
        },
        {
          name: "obsidian_openclaw_research_memory_search",
          description:
            "Search the research-memory pack store — what earlier engine runs concluded about a similar indication (synthesizer packs, Qdrant over the :6433 HTTPS proxy). CONTEXT ONLY: never cite an identifier from a pack without a live source. While the lane is disabled in the engine config the result reports enabled:false with the operator's action, and nothing is downloaded or spawned.",
          inputSchema: {
            type: "object",
            properties: {
              query: { type: "string", description: "Free-text query (indication, compound, question)" },
              limit: { type: "number", description: "Max packs to return, 1-10 (default 5)" },
            },
            required: ["query"],
          },
        },
        {
          name: "obsidian_openclaw_feed_stats",
          description:
            "Read-only profile of the shipped Trial Graveyard Feed registers: per indication, paid/free row counts, as_of dates, status and amendment-risk distributions.Never rebuilds or modifies feed data.",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "video_pipeline_run",
          description:
            "Run the video-to-summary pipeline inside Obsidian on an absolute local video file path, an absolute path to a FOLDER of videos already on disk, or a LINK to a LinkedIn Learning lesson, one of the school's Kaltura videos or a Strayer library film (the library's sign-in link to a film works too). Such a link is handed to Downie with the user's own sign-ins, and the run goes on by itself with the video Downie saves. For LinkedIn and Kaltura, Downie tries by itself first; for the library, and when that finds nothing in 3 minutes, Downie's window opens and the user presses play, then +. While it waits, video_pipeline_status gives `waitingForUser` with the exact steps: pass them on word for word, keep polling, and never ask the user to say when it is done. Pass the link exactly as the user gave it, and never open a link any other way. Any other link (YouTube, a course page) is refused: it is downloaded first by /Users/myhome/My Digital Garden/copilot/skills/copilot-video-download/video-download.sh (the copilot-video-download skill), and you then pass the file path it prints, or the folder it prints for a course. Each video is transcribed by the local transcriber (the run log's `transcription engine:` line names it; video_pipeline_status returns it as `transcriber`), summarized by Copilot's Super-Summarize command, and saved to the vault as Copilot Summaries/'<title> summary.md' with title, created and source frontmatter. The transcription note the summary links to is always kept, as Video Downloads/Transcripts/'<title> transcription.md' (a re-run of the same video replaces it; another video with the same title gets '<title> (2) transcription.md'), with its raw .txt in Video Downloads/.transcripts/: never delete either. After a successful summary a video inside the vault's Video Downloads folder (where the download script saves) is deleted with its subtitle files; a video anywhere else is never moved or deleted. A folder runs every video directly inside it (not subfolders) one after another in ONE run, skipping any video whose summary note already exists. For several videos, pass their folder ONCE: a second call while a run is going is refused (a run that only waits for Downie can be given up with `replace_waiting`). If a summary fails, the run ends failed and nothing retries it: video_pipeline_status then gives `summaryError` and `transcriptNote`, and you write that summary yourself from the note. Returns immediately; poll video_pipeline_status for progress.",
          inputSchema: {
            type: "object",
            properties: {
              videoUrl: {
                type: "string",
                description:
                  "An absolute local video file path (.mp4/.mkv/.webm/.mov/.m4v), an absolute folder path (every video directly inside it, one after another), or a link to a LinkedIn Learning lesson, one of the school's Kaltura videos or a Strayer library film. Any other link is refused: download it first with the copilot-video-download skill.",
              },
              dry_run: {
                type: "boolean",
                description:
                  "Validate the input and report what the run would do, without starting it: the summary note, or for a folder the videos it would transcribe and skip, or for a link what Downie would open; and whether videos would be deleted.",
              },
              replace_waiting: {
                type: "boolean",
                description:
                  "Only when the user asks to open a link again (for example after signing in) or to give a waiting video up: ends a run that is only waiting for Downie and starts this one. A run that is already working on a video is never replaced.",
              },
            },
            required: ["videoUrl"],
          },
        },
        {
          name: "video_pipeline_status",
          description:
            "Progress of the most recent video pipeline run, read from its durable run log: running/success/failed, the latest stage line, the summary confirmation when finished, `waitingForUser` while a link run waits for the user in Downie's window ({in, since, steps}: give the user the steps word for word, once, and keep polling), `downloadNote` when Downie's file could not be matched to the link (ask the user whether it is the right video), and `transcriber`: the transcription engine that actually ran, verbatim from the run's `transcription engine:` line. Report the engine only from `transcriber`. `transcriptionRequested` is what the pipeline asked for (Whisper-style settings), not what ran. Both are absent when the transcript came from subtitles. A folder run reports `folder` and `batch`: {total, summarized, failed, skipped, remaining, current (the video being worked on), summaries (vault paths), failures ({video, reason, transcriptNote})}; it ends `failed` when any one video failed, even though the others were summarized. `transcriptNote` names the run's transcription note, which is always kept (under Video Downloads/Transcripts/). When a summary fails, `summaryError` says why and `transcriptNote` names that note (per video in a folder run: `batch.failures[].transcriptNote`): read that note and write the summary yourself as Copilot Summaries/'<title> summary.md' with title, created and source frontmatter, never overwriting an existing note.",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "zk_serendipity",
          description:
            "Surface unexpected, cross-cutting connections between a note and the rest of the vault (Command Center's Zettelkasten engine). Returns markdown plus wikilink suggestions with rationales. Appends a dated section to the analyzed note unless appendToNote is false; saves a report note only with writeReport.",
          inputSchema: {
            type: "object",
            properties: {
              notePath: { type: "string", description: "Vault-relative note path" },
              noteContent: { type: "string", description: "Raw note text instead of a path" },
              limit: { type: "number", description: "Max suggestions (default 10, max 50)" },
              writeReport: ZK_WRITE_REPORT_PROP,
              appendToNote: ZK_APPEND_PROP,
            },
          },
        },
        {
          name: "zk_cross_domain",
          description:
            "Identify structural isomorphisms — patterns in this note that mirror structures in other knowledge domains across the vault. Returns markdown plus suggestions. Appends a dated section to the analyzed note unless appendToNote is false; saves a report note only with writeReport.",
          inputSchema: {
            type: "object",
            properties: {
              notePath: { type: "string", description: "Vault-relative note path" },
              noteContent: { type: "string", description: "Raw note text instead of a path" },
              limit: { type: "number", description: "Max suggestions (default 10, max 50)" },
              writeReport: ZK_WRITE_REPORT_PROP,
              appendToNote: ZK_APPEND_PROP,
            },
          },
        },
        {
          name: "zk_echo_chamber",
          description:
            "Challenge a note's assumptions with vault-grounded counterarguments and missing perspectives. Returns markdown plus suggestions. Appends a dated section to the analyzed note unless appendToNote is false; saves a report note only with writeReport.",
          inputSchema: {
            type: "object",
            properties: {
              notePath: { type: "string", description: "Vault-relative note path" },
              noteContent: { type: "string", description: "Raw note text instead of a path" },
              limit: { type: "number", description: "Max suggestions (default 10, max 50)" },
              writeReport: ZK_WRITE_REPORT_PROP,
              appendToNote: ZK_APPEND_PROP,
            },
          },
        },
        {
          name: "zk_semantic_linker",
          description:
            "Propose semantically related notes and TYPED relationships (supports/contradicts/extends/…) for a note. Returns markdown, suggestions, and typed relationships. Appends a dated section to the analyzed note unless appendToNote is false; saves a report note only with writeReport.",
          inputSchema: {
            type: "object",
            properties: {
              notePath: { type: "string", description: "Vault-relative note path" },
              noteContent: { type: "string", description: "Raw note text instead of a path" },
              limit: { type: "number", description: "Max suggestions (default 10, max 50)" },
              writeReport: ZK_WRITE_REPORT_PROP,
              appendToNote: ZK_APPEND_PROP,
            },
          },
        },
        {
          name: "zk_orphan_rescue",
          description:
            "Reconnect a note into the vault's link graph: concrete [[wikilink]] suggestions with rationales, plus the vault's top orphan notes. Appends a dated section to the analyzed note unless appendToNote is false; saves a report note only with writeReport.",
          inputSchema: {
            type: "object",
            properties: {
              notePath: { type: "string", description: "Vault-relative note path" },
              noteContent: { type: "string", description: "Raw note text instead of a path" },
              limit: { type: "number", description: "Max suggestions (default 10, max 50)" },
              writeReport: ZK_WRITE_REPORT_PROP,
              appendToNote: ZK_APPEND_PROP,
            },
          },
        },
        {
          name: "zk_vault_health",
          description:
            "Vault-wide Zettelkasten health score: totals, orphan count/ratio, average connectivity, staleness, tag coverage. Graph statistics only, no model call; writes nothing unless writeReport is true.",
          inputSchema: { type: "object", properties: { writeReport: ZK_WRITE_REPORT_PROP } },
        },
        {
          name: "zk_full_pipeline",
          description:
            "Run several Zettelkasten analyses in sequence on one note and get combined markdown plus per-step results. Slowest zk tool — can take minutes. Default steps: serendipity, cross-domain, semantic-linker, echo-chamber. Appends one combined dated section to the analyzed note unless appendToNote is false; saves one combined 'Pipeline' report note only with writeReport.",
          inputSchema: {
            type: "object",
            properties: {
              notePath: { type: "string", description: "Vault-relative note path" },
              noteContent: { type: "string", description: "Raw note text instead of a path" },
              limit: { type: "number", description: "Max suggestions per step (default 10, max 50)" },
              writeReport: ZK_WRITE_REPORT_PROP,
              appendToNote: ZK_APPEND_PROP,
              steps: {
                type: "array",
                items: {
                  type: "string",
                  enum: [
                    "serendipity",
                    "cross-domain",
                    "echo-chamber",
                    "semantic-linker",
                    "orphan-rescue",
                    "health",
                  ],
                },
                description:
                  "Analysis steps to run in order (1-5). Default: serendipity, cross-domain, semantic-linker, echo-chamber.",
              },
            },
          },
        },
      ],
    };
  }

  // ─── SSE Endpoint ───────────────────────────────────────────

  private handleSse(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): void {
    const sessionId = `mcp-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(
      `event: endpoint\ndata: /mcp/messages?sessionId=${sessionId}\n\n`
    );

    const keepAlive = setInterval(() => {
      try {
        res.write(`: keepalive ${Date.now()}\n\n`);
      } catch {
        /* connection closed */
      }
    }, 15000);

    req.on("close", () => clearInterval(keepAlive));
  }

  // ─── Utilities ──────────────────────────────────────────────

  private safePath(raw: string): string {
    const normalized = normalizePath(raw);
    // Prevent traversal above vault root
    if (normalized.startsWith("..") || normalized.includes("/../")) {
      throw new Error("Path traversal not allowed");
    }
    return normalized;
  }

  private async ensureFolder(folderPath: string): Promise<void> {
    const parts = folderPath.split("/");
    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      const existing = this.app.vault.getAbstractFileByPath(current);
      if (!existing) {
        await this.app.vault.createFolder(current);
      }
    }
  }

  private readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let size = 0;

      req.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          reject(new Error("Body too large"));
          return;
        }
        chunks.push(chunk);
      });

      req.on("end", () => {
        try {
          const raw = Buffer.concat(chunks).toString("utf-8");
          resolve(raw ? JSON.parse(raw) : {});
        } catch {
          reject(new Error("Invalid JSON body"));
        }
      });

      req.on("error", reject);
    });
  }

  private sendJson(
    res: http.ServerResponse,
    status: number,
    data: unknown
  ): void {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data, null, 2));
  }
}
