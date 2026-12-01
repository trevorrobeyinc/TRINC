import type { OpenClawSettings } from "./types";

export const VIEW_TYPE_WORKFLOW = "openclaw-workflow-status";

export const PLUGIN_ID = "command-center";

export const DEFAULT_SETTINGS: OpenClawSettings = {
  openclawPath: "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations",
  nodePath: "/Users/myhome/.nvm/versions/node/v22.13.1/bin/node",
  vaultOutputFolder: "OpenClaw",
  autoGenerateNotes: true,
  engineNotesWaitMs: 8000,
  backfillVaultNotesOnLoad: true,
  autoRunZettelkasten: true,
  zkCatchUpOnLoad: true,
  zkCatchUpMaxPerLoad: 2,
  // Zettelkasten engine (moved from vault-zettelkasten 2026-12-01; same defaults it had).
  zkLlmBaseUrl: "https://models.brevilabs.com/v1",
  zkLlmModelName: "copilot-plus-flash",
  zkLlmTemperature: 0.7,
  zkLlmMaxTokens: 2048,
  zkEnableOrphanScan: true,
  zkEnableHealthDigest: true,
  zkEnableSerendipityDigest: true,
  zkReportsFolder: "Zettelkasten/Reports",
  zkLegacySettingsImported: false,
  pollIntervalMs: 2000,
  workflowTimeoutMs: 1800000,
  // Semantic search over vault-search.sock (2026-12-01; no port, no TCP).
  semanticSearchEnabled: true,
  semanticSimilarityThreshold: 0.5,
  semanticMaxResults: 10,
  semanticIndexWaitMs: 15000,
  semanticIndexPollIntervalMs: 1000,
  semanticSearchRetries: 3,
  enableCopilotBridge: true,
  // (No bridgePort since bridges-uds, 2026-11-24: the bridge serves a Unix socket; see types.ts.)
  // Trevorobeyinc Research Memory MCP — auto-ingest hook (added 2026-04-26).
  autoIngestToResearchMemory: true,
  researchMemoryCliPath:
    "/Users/myhome/TRINC/Claude/trevorobeyinc-research-memory-mcp/dist/cli.js",
  researchMemoryDefaultClient: "trevorobeyinc",
  researchMemoryTimeoutMs: 60000,
  // Video pipeline (2026-11-19): the retired Raycast runner's own defaults (its package.json preferences).
  videoDownloadFolder: "Video Downloads",
  videoSummaryFolder: "Copilot Summaries",
  videoTranscriber: "parakeet",
  videoWhisperModel: "medium",
  videoWhisperTask: "translate",
  videoTranscriptSource: "whisper",
  videoCleanupAfterSummary: true,
};

export const STEP_TYPE_LABELS: Record<string, string> = {
  mission: "Research",
  quality_audit: "Quality Audit",
  dataset: "Build Dataset",
  offer: "Package Offer",
  approve: "Approve Release",
  export: "Export",
};

export const STEP_STATUS_ICONS: Record<string, string> = {
  pending: "\u2022",
  running: "\u25CB",
  completed: "\u2713",
  failed: "\u2717",
};

// (The Zettelkasten stdio-subprocess lane — MCP_PROTOCOL_VERSION +
// ZK_LINKING_TOOLS — was retired 2026-08-20. Since 2026-12-01 the engine runs
// in-process inside this plugin: src/zettelkasten/engine/.)
