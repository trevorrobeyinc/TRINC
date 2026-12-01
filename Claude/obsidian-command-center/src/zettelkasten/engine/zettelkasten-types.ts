/**
 * Request and response shapes of the Zettelkasten engine (moved from vault-zettelkasten's
 * src/types/zettelkasten.ts on 2026-12-01).
 *
 * These were zod schemas there, but nothing ever parsed with them: the plugin imported types only, and its
 * main.js never contained zod (dependency audit, 2026-10). Command Center keeps no runtime dependencies, so
 * they are plain types here, with the same fields. The bridge's zk_* tools validate their own input
 * (mcp-bridge-server.ts buildZkRequest).
 */

export type RelationshipType = "hierarchical" | "causal" | "temporal" | "logical" | "social" | "functional";

export type RelationshipSubtype =
  // hierarchical
  | "is-a"
  | "part-of"
  | "parent-of"
  | "instance-of"
  // causal
  | "causes"
  | "enables"
  | "prevents"
  | "results-in"
  // temporal
  | "precedes"
  | "follows"
  | "evolves-into"
  // logical
  | "supports"
  | "contradicts"
  | "refines"
  | "extends"
  | "relates-to"
  // social
  | "author-of"
  | "influenced-by"
  // functional
  | "uses"
  | "implements"
  | "depends-on";

export interface TypedRelationship {
  source: string;
  target: string;
  type: RelationshipType;
  subtype: RelationshipSubtype;
  /** 0..1 */
  confidence: number;
  rationale: string;
  dataviewSyntax: string;
}

export interface ActionableSuggestion {
  targetNote: string;
  wikilink: string;
  rationale: string;
  relationship?: RelationshipSubtype;
  /** 0..1 */
  confidence?: number;
}

export interface VaultHealthScore {
  totalFiles: number;
  orphanCount: number;
  orphanRatio: number;
  avgConnectivity: number;
  stalenessRatio: number;
  tagCoverage: number;
  orphanPaths: string[];
  computedAt: string;
}

export type ZettelkastenCommand =
  | "serendipity"
  | "cross-domain"
  | "echo-chamber"
  | "semantic-linker"
  | "orphan-rescue"
  | "health";

/** A per-call model override (the wiki-definition plugin passes its own, key included). */
export interface ZettelkastenModelOverride {
  key: string;
  name: string;
  provider: string;
  baseUrl?: string;
  apiKey?: string;
  temperature?: number;
  maxTokens?: number;
  [extra: string]: unknown;
}

export interface ZettelkastenCommandRequest {
  notePath?: string;
  noteContent?: string;
  vault?: string;
  model?: ZettelkastenModelOverride;
  options?: {
    limit?: number;
    batchMode?: boolean;
    writeReport?: boolean;
  };
}

export interface ZettelkastenCommandResponse {
  ok: true;
  command: ZettelkastenCommand;
  content: string;
  suggestions: ActionableSuggestion[];
  relationships?: TypedRelationship[];
  healthScore?: VaultHealthScore;
  metadata: {
    durationMs: number;
    notesAnalyzed: number;
    /** Semantic-search calls made. The name is kept from the Miyo era because it is part of the zk_* reply. */
    miyoQueries: number;
    llmCalls: number;
    filesScanned?: number;
    vault: string;
  };
}

export interface ZettelkastenPipelineResponse {
  ok: true;
  steps: ZettelkastenCommandResponse[];
  combinedContent: string;
  metadata: {
    durationMs: number;
    totalLlmCalls: number;
    totalMiyoQueries: number;
  };
}
