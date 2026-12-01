import type { App } from "obsidian";
import type { SemanticSearch } from "../../semantic-search/semantic-search.ts";
import type { PipelineStep, VaultZettelkastenAPI } from "./api.ts";
import { EventBus } from "./event-bus.ts";
import { resolveModelFromSettings, type ZkModelSettings } from "./model-config.ts";
import { ModelGateway } from "./model-gateway.ts";
import { Scheduler, type ZkScheduleSettings } from "./scheduler.ts";
import { VaultFS } from "./vault-fs.ts";
import { ZettelkastenService } from "./zettelkasten-service.ts";
import type {
  ZettelkastenCommand,
  ZettelkastenCommandRequest,
  ZettelkastenCommandResponse,
  ZettelkastenPipelineResponse,
} from "./zettelkasten-types.ts";

export type ZkEngineSettings = ZkModelSettings & ZkScheduleSettings;

export interface ZettelkastenEngineOptions {
  /** Command Center's live settings (read at call time, so a settings change applies at once). */
  getSettings: () => ZkEngineSettings;
  /** The semantic-search backend (a delegatingSearch, so the settings toggle applies at once). */
  search: SemanticSearch;
  /** Non-null while the scheduled jobs must not run here (the retired plugin is still enabled). */
  deferScheduleTo: () => string | null;
}

/**
 * The Zettelkasten engine inside Command Center (2026-12-01): what vault-zettelkasten's plugin class did, minus
 * Obsidian's plugin lifecycle. Command Center's onload builds one, starts it, exposes `api` as `this.zk`, and
 * stops it in onunload. The vault-event cache invalidation and the commands are registered by the plugin
 * (registerEvent / addCommand need the Plugin), through invalidateCache() and runCommand().
 */
export class ZettelkastenEngine {
  readonly api: VaultZettelkastenAPI;
  readonly events: EventBus;
  private readonly vaultFs: VaultFS;
  private readonly service: ZettelkastenService;
  private readonly scheduler: Scheduler;

  constructor(app: App, opts: ZettelkastenEngineOptions) {
    this.vaultFs = new VaultFS(app);
    this.service = new ZettelkastenService(
      this.vaultFs,
      opts.search,
      new ModelGateway(),
      () => resolveModelFromSettings(opts.getSettings()),
      app.vault.getName()
    );
    this.events = new EventBus(app);
    this.scheduler = new Scheduler(app, this.service, this.events, opts.getSettings, opts.deferScheduleTo);
    this.api = {
      serendipity: (req) => this.runCommand("serendipity", req),
      crossDomain: (req) => this.runCommand("cross-domain", req),
      echoChamber: (req) => this.runCommand("echo-chamber", req),
      semanticLinker: (req) => this.runCommand("semantic-linker", req),
      orphanRescue: (req) => this.runCommand("orphan-rescue", req),
      vaultHealth: (req) => this.runCommand("health", req),
      pipeline: (steps, baseRequest) => this.runPipeline(steps, baseRequest),
    };
  }

  start(): void {
    this.scheduler.start();
  }

  stop(): void {
    this.scheduler.stop();
    this.events.destroy();
  }

  /** The vault's file list is cached for 60 s; a create, delete or rename drops it. */
  invalidateCache(): void {
    this.vaultFs.invalidateCache();
  }

  async runCommand(
    command: ZettelkastenCommand,
    request: ZettelkastenCommandRequest
  ): Promise<ZettelkastenCommandResponse> {
    const start = Date.now();
    let result: ZettelkastenCommandResponse;
    switch (command) {
      case "serendipity":
        result = await this.service.serendipity(request);
        break;
      case "cross-domain":
        result = await this.service.crossDomain(request);
        break;
      case "echo-chamber":
        result = await this.service.echoChamber(request);
        break;
      case "semantic-linker":
        result = await this.service.semanticLinker(request);
        break;
      case "orphan-rescue":
        result = await this.service.orphanRescue(request);
        break;
      case "health":
        result = await this.service.vaultHealth(request);
        break;
      default:
        throw new Error(`Unknown Zettelkasten command: ${String(command)}`);
    }
    this.events.emit("analysis:complete", {
      command,
      notePath: request.notePath ?? null,
      durationMs: Date.now() - start,
    });
    return result;
  }

  async runPipeline(
    steps: PipelineStep[],
    baseRequest: ZettelkastenCommandRequest
  ): Promise<ZettelkastenPipelineResponse> {
    const result = await this.service.pipeline(steps, baseRequest);
    this.events.emit("pipeline:complete", {
      steps: result.steps.map((s) => s.command),
      durationMs: result.metadata.durationMs,
    });
    return result;
  }
}
