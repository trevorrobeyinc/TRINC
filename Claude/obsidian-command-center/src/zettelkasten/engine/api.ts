/**
 * The Zettelkasten engine's public api (moved from vault-zettelkasten's src/types.ts on 2026-12-01).
 *
 * Command Center exposes this object as `app.plugins.plugins["command-center"].zk`, the same shape
 * vault-zettelkasten exposed as `.api`, so an outside caller (Contextual Wiki Definitions) changes only its
 * lookup. Inside Command Center the linker, the catch-up sweep, the zk_* bridge tools and the commands all
 * call the same object.
 */
import type {
  ZettelkastenCommand,
  ZettelkastenCommandRequest,
  ZettelkastenCommandResponse,
  ZettelkastenPipelineResponse,
} from "./zettelkasten-types.ts";

export type { ZettelkastenCommandRequest, ZettelkastenCommandResponse, ZettelkastenPipelineResponse };

export interface PipelineStep {
  command: ZettelkastenCommand;
  options?: { limit?: number; batchMode?: boolean };
}

export interface VaultZettelkastenAPI {
  serendipity(req: ZettelkastenCommandRequest): Promise<ZettelkastenCommandResponse>;
  crossDomain(req: ZettelkastenCommandRequest): Promise<ZettelkastenCommandResponse>;
  echoChamber(req: ZettelkastenCommandRequest): Promise<ZettelkastenCommandResponse>;
  semanticLinker(req: ZettelkastenCommandRequest): Promise<ZettelkastenCommandResponse>;
  orphanRescue(req: ZettelkastenCommandRequest): Promise<ZettelkastenCommandResponse>;
  vaultHealth(req: ZettelkastenCommandRequest): Promise<ZettelkastenCommandResponse>;
  pipeline(steps: PipelineStep[], baseRequest: ZettelkastenCommandRequest): Promise<ZettelkastenPipelineResponse>;
}
