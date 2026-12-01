import { App, PluginSettingTab, Setting } from "obsidian";
import type OpenClawPlugin from "./main";
import { existsSync } from "fs";
import { join } from "path";

export class OpenClawSettingTab extends PluginSettingTab {
  plugin: OpenClawPlugin;
  private statusInterval: number | null = null;
  private pathValidationEl: HTMLElement | null = null;

  constructor(app: App, plugin: OpenClawPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "OpenClaw Command Center" });

    // --- Engine ---
    containerEl.createEl("h3", { text: "Engine" });

    new Setting(containerEl)
      .setName("OpenClaw engine path")
      .setDesc(
        "Absolute path to the research-engine workspace root (the Trevor Robey Intelligence Network Citations directory in the TRINC monorepo)."
      )
      .addText((text) =>
        text
          .setPlaceholder(
            "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations"
          )
          .setValue(this.plugin.settings.openclawPath)
          .onChange(async (value) => {
            this.plugin.settings.openclawPath = value.trim();
            await this.plugin.saveSettings();
            this.validateOpenClawPath();
          })
      );

    // Validation message renders directly under the path field it validates
    // (it used to append to the bottom of the whole settings tab).
    this.pathValidationEl = containerEl.createDiv({ cls: "oc-path-validation" });

    new Setting(containerEl)
      .setName("Node.js path")
      .setDesc("Path to the Node.js binary. Leave empty to use Obsidian's bundled Node.")
      .addText((text) =>
        text
          .setPlaceholder("(auto-detect)")
          .setValue(this.plugin.settings.nodePath)
          .onChange(async (value) => {
            this.plugin.settings.nodePath = value.trim();
            await this.plugin.saveSettings();
          })
      );

    // --- Vault ---
    containerEl.createEl("h3", { text: "Vault" });

    new Setting(containerEl)
      .setName("Output folder")
      .setDesc("Vault folder for generated research notes (relative to vault root)")
      .addText((text) =>
        text
          .setPlaceholder("OpenClaw")
          .setValue(this.plugin.settings.vaultOutputFolder)
          .onChange(async (value) => {
            this.plugin.settings.vaultOutputFolder = value.trim() || "OpenClaw";
            await this.plugin.saveSettings();
          })
      );

    // --- Pipeline stages ---
    containerEl.createEl("h3", { text: "Pipeline stages" });
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text:
        "Post-workflow stages are independent: turning one off never disables the others. " +
        "The chat notification and Research Memory ingest always run on their own toggles; " +
        "Semantic-search indexing and Zettelkasten linking operate on the generated notes, so they " +
        "additionally need note generation to have produced output.",
    });

    new Setting(containerEl)
      .setName("Auto-generate notes")
      .setDesc(
        "Locate the run's vault notes when a workflow completes. Since 2026-09-22 the engine writes them itself after the citation gate passes; this stage rehydrates from that record and only generates notes in-plugin when the engine wrote nothing."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.autoGenerateNotes)
          .onChange(async (value) => {
            this.plugin.settings.autoGenerateNotes = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Backfill engine-written notes on load")
      .setDesc(
        "On startup, run the engine's vault publisher over every completed run on disk so runs that finished while Obsidian was closed land in the vault (idempotent; skips already-written, failed, non-PASS and mock runs)."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.backfillVaultNotesOnLoad)
          .onChange(async (value) => {
            this.plugin.settings.backfillVaultNotesOnLoad = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Auto-run Zettelkasten")
      .setDesc(
        "Run graph analysis on the synthesizer note after note generation — in-process, by this plugin's own Zettelkasten engine (moved in from the retired vault-zettelkasten plugin on 2026-12-01)."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.autoRunZettelkasten)
          .onChange(async (value) => {
            this.plugin.settings.autoRunZettelkasten = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Zettelkasten catch-up on load")
      .setDesc(
        "Runs that completed while Obsidian was closed get their notes from the engine but no Zettelkasten linking. On startup, link the synthesizer notes that lack the section (LLM cost: at most the number below per load)."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.zkCatchUpOnLoad)
          .onChange(async (value) => {
            this.plugin.settings.zkCatchUpOnLoad = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Zettelkasten catch-up: max notes per load")
      .setDesc("Upper bound on synthesizer notes linked per startup (each is a hosted-model call).")
      .addText((text) =>
        text
          .setPlaceholder("2")
          .setValue(String(this.plugin.settings.zkCatchUpMaxPerLoad))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (Number.isFinite(n) && n >= 0 && n <= 20) {
              this.plugin.settings.zkCatchUpMaxPerLoad = n;
              await this.plugin.saveSettings();
            }
          })
      );

    // --- Semantic search (2026-12-01: one backend, vault-search on its Unix socket; Miyo is gone) ---
    containerEl.createEl("h3", { text: "Semantic search" });

    const searchSetting = new Setting(containerEl)
      .setName("Enable semantic search")
      .setDesc(
        "Find related vault notes for the Zettelkasten analyses and the linker, and index freshly generated notes. " +
          "Backend: vault-search, on the private Unix socket ~/.local/state/trinc/run/vault-search.sock (no port, no TCP). " +
          "While it is off or not running, analyses still run, with empty related-note lists."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.semanticSearchEnabled)
          .onChange(async (value) => {
            this.plugin.settings.semanticSearchEnabled = value;
            await this.plugin.saveSettings();
            void refreshSearchStatus();
          })
      );
    const searchStatusEl = searchSetting.descEl.createDiv({ cls: "oc-search-status" });
    const refreshSearchStatus = async (): Promise<void> => {
      if (!this.plugin.settings.semanticSearchEnabled) {
        searchStatusEl.setText("Status: off");
        return;
      }
      searchStatusEl.setText("Status: checking…");
      const healthy = await this.plugin.semanticSearch.isHealthy();
      searchStatusEl.setText(healthy ? "Status: vault-search is running" : "Status: vault-search is not running");
    };
    void refreshSearchStatus();

    new Setting(containerEl)
      .setName("Relevance threshold")
      .setDesc("Minimum relevance (0-1) for a hit to enter the linker's Semantic Connections list. That search is reranked by vault-search, which takes a few seconds, so the score is a real relevance score; its unreranked scores are only ranks (1, 1/2, 1/3, ...).")
      .addText((text) =>
        text
          .setPlaceholder("0.5")
          .setValue(String(this.plugin.settings.semanticSimilarityThreshold))
          .onChange(async (value) => {
            const n = parseFloat(value);
            if (!isNaN(n) && n >= 0 && n <= 1) {
              this.plugin.settings.semanticSimilarityThreshold = n;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Max results")
      .setDesc("Maximum number of hits in the linker's Semantic Connections list")
      .addText((text) =>
        text
          .setPlaceholder("10")
          .setValue(String(this.plugin.settings.semanticMaxResults))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n > 0) {
              this.plugin.settings.semanticMaxResults = n;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Index wait timeout (ms)")
      .setDesc("Max time the post-run chain waits for vault-search to index the new notes")
      .addText((text) =>
        text
          .setPlaceholder("15000")
          .setValue(String(this.plugin.settings.semanticIndexWaitMs))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n >= 0) {
              this.plugin.settings.semanticIndexWaitMs = n;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Index poll interval (ms)")
      .setDesc("How often to check whether vault-search has indexed the new notes")
      .addText((text) =>
        text
          .setPlaceholder("1000")
          .setValue(String(this.plugin.settings.semanticIndexPollIntervalMs))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n >= 200) {
              this.plugin.settings.semanticIndexPollIntervalMs = n;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Search retries")
      .setDesc("Retries when a search for the linker comes back empty (new notes may not be embedded yet)")
      .addText((text) =>
        text
          .setPlaceholder("3")
          .setValue(String(this.plugin.settings.semanticSearchRetries))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n >= 0 && n <= 10) {
              this.plugin.settings.semanticSearchRetries = n;
              await this.plugin.saveSettings();
            }
          })
      );

    // --- Zettelkasten engine (moved in from the retired vault-zettelkasten plugin, 2026-12-01) ---
    containerEl.createEl("h3", { text: "Zettelkasten engine" });
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text:
        "The model that writes the analyses (serendipity, cross-domain, echo chamber, semantic linker, orphan rescue). " +
        "Its licence key is never stored here: it is read from ~/.config/trevclaw/brevilabs-key at call time.",
    });

    new Setting(containerEl)
      .setName("Model base URL")
      .setDesc("OpenAI-compatible endpoint, HTTPS only (default https://models.brevilabs.com/v1, hosted Copilot Plus). The note text and the licence key go here.")
      .addText((text) =>
        text
          .setPlaceholder("https://models.brevilabs.com/v1")
          .setValue(this.plugin.settings.zkLlmBaseUrl)
          .onChange(async (value) => {
            const v = value.trim();
            if (/^https:\/\/[^\s/]+/.test(v)) {
              this.plugin.settings.zkLlmBaseUrl = v;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Model name")
      .setDesc("Model identifier sent with each request (default copilot-plus-flash).")
      .addText((text) =>
        text
          .setPlaceholder("copilot-plus-flash")
          .setValue(this.plugin.settings.zkLlmModelName)
          .onChange(async (value) => {
            if (value.trim()) {
              this.plugin.settings.zkLlmModelName = value.trim();
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Temperature")
      .setDesc("0.0 = deterministic, 1.0 = creative")
      .addSlider((slider) =>
        slider
          .setLimits(0, 1.5, 0.1)
          .setValue(this.plugin.settings.zkLlmTemperature)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.zkLlmTemperature = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Max tokens")
      .setDesc("Maximum output tokens per model call")
      .addText((text) =>
        text
          .setPlaceholder("2048")
          .setValue(String(this.plugin.settings.zkLlmMaxTokens))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (Number.isFinite(n) && n > 0) {
              this.plugin.settings.zkLlmMaxTokens = n;
              await this.plugin.saveSettings();
            }
          })
      );

    containerEl.createEl("p", {
      cls: "setting-item-description",
      text:
        "Scheduled jobs run while Obsidian is open, at local time, and write reports to the folder below. " +
        "They hold while the retired vault-zettelkasten plugin is still enabled, because that plugin runs the same jobs.",
    });

    const scheduleToggle = (
      name: string,
      desc: string,
      key: "zkEnableOrphanScan" | "zkEnableHealthDigest" | "zkEnableSerendipityDigest"
    ): void => {
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addToggle((toggle) =>
          toggle.setValue(this.plugin.settings[key]).onChange(async (value) => {
            this.plugin.settings[key] = value;
            await this.plugin.saveSettings();
          })
        );
    };
    scheduleToggle("Orphan scan", "Daily 2:00 AM — batch orphan rescue analysis", "zkEnableOrphanScan");
    scheduleToggle("Health digest", "Weekly Sunday 9:00 AM — vault health report", "zkEnableHealthDigest");
    scheduleToggle("Serendipity digest", "Weekly Wednesday 9:00 AM — serendipity on a random recent note", "zkEnableSerendipityDigest");

    new Setting(containerEl)
      .setName("Reports folder")
      .setDesc("Vault folder for scheduled reports and the Zettelkasten commands' report notes")
      .addText((text) =>
        text
          .setPlaceholder("Zettelkasten/Reports")
          .setValue(this.plugin.settings.zkReportsFolder)
          .onChange(async (value) => {
            this.plugin.settings.zkReportsFolder = value.trim().replace(/\/+$/, "") || "Zettelkasten/Reports";
            await this.plugin.saveSettings();
          })
      );

    // --- Copilot Bridge ---
    containerEl.createEl("h3", { text: "Copilot Bridge" });

    const bridgeStatusSetting = new Setting(containerEl).setName("Bridge status");

    const statusEl = bridgeStatusSetting.descEl.createSpan({
      cls: "oc-bridge-status",
    });

    const updateBridgeStatus = () => {
      const running = this.plugin.isBridgeRunning;
      statusEl.empty();
      if (running) {
        statusEl.setText(`Running on unix:${this.plugin.bridgeSocketPath}`);
        statusEl.className = "oc-bridge-status oc-bridge-running";
      } else {
        statusEl.setText("Stopped");
        statusEl.className = "oc-bridge-status oc-bridge-stopped";
      }
    };

    updateBridgeStatus();
    // Auto-refresh while the tab is open (the status used to only update on
    // open and on button clicks). Cleared in hide().
    if (this.statusInterval !== null) {
      window.clearInterval(this.statusInterval);
    }
    this.statusInterval = window.setInterval(updateBridgeStatus, 2000);

    bridgeStatusSetting
      .addButton((btn) =>
        btn.setButtonText("Start").onClick(async () => {
          try {
            await this.plugin.startBridge();
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            console.error("[OpenClaw] Bridge start failed:", msg);
          }
          updateBridgeStatus();
        })
      )
      .addButton((btn) =>
        btn
          .setButtonText("Stop")
          .setWarning()
          .onClick(async () => {
            try {
              await this.plugin.stopBridge();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : String(err);
              console.error("[OpenClaw] Bridge stop failed:", msg);
            }
            updateBridgeStatus();
          })
      );

    new Setting(containerEl)
      .setName("Enable on startup")
      .setDesc("Automatically start the bridge when Obsidian loads")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableCopilotBridge)
          .onChange(async (value) => {
            this.plugin.settings.enableCopilotBridge = value;
            await this.plugin.saveSettings();
          })
      );

    // Read-only since bridges-uds (2026-11-24): the bridge serves only this Unix socket, never a TCP port, and the
    // path is fixed (derived from the home directory). It replaced the "Bridge port" field; a bridgePort still
    // stored in data.json is ignored and left as it is (code does not rewrite operator-owned settings for this).
    const socketSetting = new Setting(containerEl)
      .setName("Bridge socket")
      .setDesc(
        "The MCP bridge listens only on this Unix socket, never on a TCP port. Its directory is private (0700) and the socket is 0600, so only programs running as you can reach it. "
      );
    socketSetting.descEl.createEl("code", { text: this.plugin.bridgeSocketPath });

    // --- Video pipeline (2026-11-19; the only pipeline since phase 4, 2026-11-20) ---
    this.displayVideoPipelineSettings(containerEl);

    // --- Trevorobeyinc Research Memory ---
    containerEl.createEl("h3", { text: "Trevorobeyinc Research Memory" });

    new Setting(containerEl)
      .setName("Auto-ingest pack to Research Memory")
      .setDesc(
        "On workflow completion, embed and store the synthesizer output in the trevorobeyinc-research-memory store (Qdrant collection trevorobeyinc-packs + nomic-embed-text-v1, both local). Runs on its own toggle — works even when note generation is off (reads the engine's on-disk synthesizer artifact). Failure is non-blocking: the pack still ships; the CLI logs to ~/Claude/.logs/research-memory.log."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.autoIngestToResearchMemory)
          .onChange(async (value) => {
            this.plugin.settings.autoIngestToResearchMemory = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Research Memory CLI path")
      .setDesc("Absolute path to the trevorobeyinc-research-memory CLI (dist/cli.js).")
      .addText((text) =>
        text
          .setPlaceholder(
            "/Users/myhome/TRINC/Claude/trevorobeyinc-research-memory-mcp/dist/cli.js"
          )
          .setValue(this.plugin.settings.researchMemoryCliPath)
          .onChange(async (value) => {
            this.plugin.settings.researchMemoryCliPath = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Client tag")
      .setDesc(
        "Client value passed to pack_ingest — a tenant tag stored as a filterable field on every ingested pack."
      )
      .addText((text) =>
        text
          .setValue(this.plugin.settings.researchMemoryDefaultClient)
          .onChange(async (value) => {
            this.plugin.settings.researchMemoryDefaultClient = value.trim() || "internal";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Ingest timeout (ms)")
      .setDesc(
        "Hard cap on how long the ingest subprocess can run before being killed. Embedding ~30s + Qdrant write — 60000ms (60s) is safe."
      )
      .addText((text) =>
        text
          .setValue(String(this.plugin.settings.researchMemoryTimeoutMs))
          .onChange(async (value) => {
            const n = Number(value);
            if (Number.isFinite(n) && n >= 5000 && n <= 600000) {
              this.plugin.settings.researchMemoryTimeoutMs = n;
              await this.plugin.saveSettings();
            }
          })
      );

    // --- Advanced ---
    containerEl.createEl("h3", { text: "Advanced" });

    new Setting(containerEl)
      .setName("Poll interval (ms)")
      .setDesc("How often to check the workflow state file for progress updates")
      .addText((text) =>
        text
          .setPlaceholder("2000")
          .setValue(String(this.plugin.settings.pollIntervalMs))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n >= 500) {
              this.plugin.settings.pollIntervalMs = n;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("Workflow timeout warning (ms)")
      .setDesc(
        "After this long the plugin logs a console WARNING — it never kills the run (completion is detected from workflow.json regardless). Use the Cancel Workflow command to force-stop. Default 1800000 (30 min)."
      )
      .addText((text) =>
        text
          .setPlaceholder("1800000")
          .setValue(String(this.plugin.settings.workflowTimeoutMs))
          .onChange(async (value) => {
            const n = parseInt(value, 10);
            if (!isNaN(n) && n >= 60000) {
              this.plugin.settings.workflowTimeoutMs = n;
              await this.plugin.saveSettings();
            }
          })
      );

    this.validateOpenClawPath();
  }

  /** The video pipeline's settings (video_pipeline_run). */
  private displayVideoPipelineSettings(containerEl: HTMLElement): void {
    const settings = this.plugin.settings;
    containerEl.createEl("h3", { text: "Video pipeline" });
    containerEl.createEl("p", {
      text:
        "video_pipeline_run transcribes and summarizes a local video file or folder inside Obsidian, with no " +
        "paid fallback: a failed summary ends the run, and the Copilot agent writes it. A LinkedIn Learning " +
        "lesson, a Kaltura video or a Strayer library film is handed to Downie first; any other link is " +
        "downloaded first by the copilot-video-download skill.",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("Video download folder")
      .setDesc(
        "Where the download script saves videos; transcription notes are kept in its Transcripts subfolder. After a " +
          "successful summary, a video inside this folder is deleted with its subtitle files (operator " +
          "decision, 2026-11-19); a video anywhere else is never touched."
      )
      .addText((text) =>
        text
          .setPlaceholder("Video Downloads")
          .setValue(settings.videoDownloadFolder)
          .onChange(async (value) => {
            settings.videoDownloadFolder = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Summary folder")
      .setDesc("Vault folder for the summary notes, '<title> summary.md'.")
      .addText((text) =>
        text
          .setPlaceholder("Copilot Summaries")
          .setValue(settings.videoSummaryFolder)
          .onChange(async (value) => {
            settings.videoSummaryFolder = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Transcriber")
      .setDesc(
        "Parakeet first, with Whisper as the fallback, or Whisper only. The binaries are fixed in the " +
          "plugin's code, not settings: ~/.local/bin/whisper-parakeet-shim for Parakeet, and " +
          "~/.local/venvs/fwhisper/bin/whisper-ctranslate2 for Whisper."
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOption("parakeet", "Parakeet, then Whisper")
          .addOption("whisper", "Whisper only")
          .setValue(settings.videoTranscriber)
          .onChange(async (value) => {
            settings.videoTranscriber = value === "whisper" ? "whisper" : "parakeet";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Whisper model")
      .setDesc("Used by the Whisper lane only; Parakeet ignores it.")
      .addDropdown((dropdown) => {
        for (const model of ["tiny", "base", "small", "medium", "large-v3"]) {
          dropdown.addOption(model, model);
        }
        return dropdown.setValue(settings.videoWhisperModel).onChange(async (value) => {
          settings.videoWhisperModel = value;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("Whisper task")
      .setDesc("Translate gives an English transcript of any language; transcribe keeps the audio's language.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("translate", "Translate to English")
          .addOption("transcribe", "Transcribe")
          .setValue(settings.videoWhisperTask)
          .onChange(async (value) => {
            settings.videoWhisperTask = value === "transcribe" ? "transcribe" : "translate";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Transcript source")
      .setDesc("Always transcribe the audio, or use an English subtitle file next to the video when there is one.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("whisper", "Audio only")
          .addOption("auto", "Subtitles first, then audio")
          .setValue(settings.videoTranscriptSource)
          .onChange(async (value) => {
            settings.videoTranscriptSource = value === "auto" ? "auto" : "whisper";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Clean up after the summary")
      .setDesc(
        "Delete the scratch folder once the summary has landed, and a downloaded video inside the video " +
          "download folder. The transcription note and its transcript text are always kept, because the " +
          "summary links to them. Nothing is deleted after a failure."
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.videoCleanupAfterSummary).onChange(async (value) => {
          settings.videoCleanupAfterSummary = value;
          await this.plugin.saveSettings();
        })
      );
  }

  hide(): void {
    if (this.statusInterval !== null) {
      window.clearInterval(this.statusInterval);
      this.statusInterval = null;
    }
  }

  private validateOpenClawPath(): void {
    const el = this.pathValidationEl;
    if (!el) return;
    el.empty();

    const p = this.plugin.settings.openclawPath;
    if (!p) return;

    const scriptPath = join(p, "scripts", "run-workflow.js");
    if (existsSync(scriptPath)) {
      el.createEl("p", {
        text: "OpenClaw path verified.",
        cls: "oc-path-valid",
      });
    } else {
      el.createEl("p", {
        text: "Could not find scripts/run-workflow.js at the configured path.",
        cls: "oc-path-invalid",
      });
    }
  }
}
