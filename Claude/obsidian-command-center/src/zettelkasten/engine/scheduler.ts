import type { App, TFile } from "obsidian";
import type { ZettelkastenService } from "./zettelkasten-service.ts";
import type { EventBus } from "./event-bus.ts";

/** The scheduler's settings, as Command Center stores them (moved from vault-zettelkasten on 2026-12-01). */
export interface ZkScheduleSettings {
  zkEnableOrphanScan: boolean;
  zkEnableHealthDigest: boolean;
  zkEnableSerendipityDigest: boolean;
  zkReportsFolder: string;
}

/**
 * Replaces 3 PM2 cron jobs with in-process setInterval + time-of-day checks.
 *
 * Schedules (local time, while Obsidian is open):
 *   - Daily 2:00 AM:  orphan scan (orphanRescue batchMode)
 *   - Weekly Sun 9 AM: health digest (vaultHealth → write report)
 *   - Weekly Wed 9 AM: serendipity on random recent note
 *
 * `deferTo` (2026-12-01): while the retired vault-zettelkasten plugin is still enabled, its own copy of this
 * scheduler runs the same three jobs. Two would double the model calls, and the second report would overwrite the
 * first (same file name). So each tick asks `deferTo()`; a non-null answer skips the tick, logged once per change.
 */
export class Scheduler {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private startTimer: ReturnType<typeof setTimeout> | null = null;
  private isRunning = false;
  private lastOrphanRun = "";
  private lastHealthRun = "";
  private lastSerendipityRun = "";
  private lastDeferral: string | null = null;

  constructor(
    private readonly app: App,
    private readonly service: ZettelkastenService,
    private readonly eventBus: EventBus,
    private readonly getSettings: () => ZkScheduleSettings,
    private readonly deferTo: () => string | null = () => null
  ) {}

  start(): void {
    if (this.intervalId) return;
    // Check every 15 minutes
    this.intervalId = setInterval(() => void this.tick(), 15 * 60 * 1000);
    // Initial check after 60s (let the plugin settle)
    this.startTimer = setTimeout(() => void this.tick(), 60_000);
    console.log("[OpenClaw:ZK] Scheduler started");
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    console.log("[OpenClaw:ZK] Scheduler stopped");
  }

  private async tick(): Promise<void> {
    if (this.isRunning) return;
    const deferral = this.deferTo();
    if (deferral !== this.lastDeferral) {
      console.log(
        deferral
          ? `[OpenClaw:ZK] Scheduled jobs held: ${deferral}`
          : "[OpenClaw:ZK] Scheduled jobs resumed: Command Center runs them"
      );
      this.lastDeferral = deferral;
    }
    if (deferral) return;
    this.isRunning = true;
    try {
      await this.tickInner();
    } finally {
      this.isRunning = false;
    }
  }

  private async tickInner(): Promise<void> {
    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10); // YYYY-MM-DD
    const hour = now.getHours();
    const day = now.getDay(); // 0=Sun

    const settings = this.getSettings();

    // Daily 2 AM: orphan scan
    if (settings.zkEnableOrphanScan && hour >= 2 && hour < 3 && this.lastOrphanRun !== dateKey) {
      this.lastOrphanRun = dateKey;
      this.runOrphanScan(settings).catch((e) =>
        console.error("[OpenClaw:ZK] Scheduled orphan scan failed:", e)
      );
    }

    // Sunday 9 AM: health digest
    if (settings.zkEnableHealthDigest && day === 0 && hour >= 9 && hour < 10 && this.lastHealthRun !== dateKey) {
      this.lastHealthRun = dateKey;
      this.runHealthDigest(settings).catch((e) =>
        console.error("[OpenClaw:ZK] Scheduled health digest failed:", e)
      );
    }

    // Wednesday 9 AM: serendipity digest
    if (settings.zkEnableSerendipityDigest && day === 3 && hour >= 9 && hour < 10 && this.lastSerendipityRun !== dateKey) {
      this.lastSerendipityRun = dateKey;
      this.runSerendipityDigest().catch((e) =>
        console.error("[OpenClaw:ZK] Scheduled serendipity digest failed:", e)
      );
    }
  }

  private async runOrphanScan(settings: ZkScheduleSettings): Promise<void> {
    console.log("[OpenClaw:ZK] Running scheduled orphan scan...");
    const result = await this.service.orphanRescue({
      options: { batchMode: true, limit: 10, writeReport: false },
    });

    if (settings.zkReportsFolder) {
      await this.writeReport(
        settings.zkReportsFolder,
        `Orphan Scan ${new Date().toISOString().slice(0, 10)}`,
        result.content
      );
    }

    this.eventBus.emit("analysis:complete", {
      command: "orphan-rescue",
      notePath: null,
      durationMs: result.metadata.durationMs,
    });
  }

  private async runHealthDigest(settings: ZkScheduleSettings): Promise<void> {
    console.log("[OpenClaw:ZK] Running scheduled health digest...");
    const result = await this.service.vaultHealth({
      options: { limit: 10, batchMode: false, writeReport: false },
    });

    if (settings.zkReportsFolder) {
      await this.writeReport(
        settings.zkReportsFolder,
        `Health Report ${new Date().toISOString().slice(0, 10)}`,
        result.content
      );
    }

    this.eventBus.emit("health:updated", result.healthScore);
  }

  private async runSerendipityDigest(): Promise<void> {
    console.log("[OpenClaw:ZK] Running scheduled serendipity digest...");
    // Pick a random recent file
    const files = this.app.vault.getMarkdownFiles();
    if (files.length === 0) return;

    // Sort by mtime descending, pick from top 20
    const recent = files
      .sort((a, b) => b.stat.mtime - a.stat.mtime)
      .slice(0, 20);
    const pick = recent[Math.floor(Math.random() * recent.length)];

    const result = await this.service.serendipity({
      notePath: pick.path,
      options: { limit: 10, batchMode: false, writeReport: false },
    });

    this.eventBus.emit("analysis:complete", {
      command: "serendipity",
      notePath: pick.path,
      durationMs: result.metadata.durationMs,
    });
  }

  private async writeReport(folder: string, title: string, content: string): Promise<void> {
    const path = `${folder}/${title}.md`;

    // Ensure folder exists
    if (!(await this.app.vault.adapter.exists(folder))) {
      await this.app.vault.createFolder(folder);
    }

    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing && "extension" in existing) {
      await this.app.vault.modify(existing as TFile, content);
    } else {
      await this.app.vault.create(path, content);
    }

    console.log(`[OpenClaw:ZK] Report written: ${path}`);
  }
}
