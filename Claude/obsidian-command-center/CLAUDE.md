# OpenClaw Command Center (Obsidian Plugin)

## What This Is

Obsidian plugin that turns a vault into the single UI for the OpenClaw biomedical research pipeline. Dispatches multi-agent workflows, monitors progress in a sidebar, auto-generates interlinked vault notes, and runs Zettelkasten graph analysis on results.

## Tech Stack

- **Language**: TypeScript
- **Build**: esbuild (`esbuild.config.mjs`)
- **Runtime**: Obsidian plugin API (no standalone server)
- **Dependencies**: Dev-only (TypeScript, esbuild, @types/node, obsidian)

## Quick Reference

```bash
cd /Users/myhome/TRINC/Claude/obsidian-command-center   # path corrected 2026-10-07 (was the pre-rename ...-openclaw-command-center)
npm run build
npm run dev
npm test              # unit tests for the pure modules (node --test, strip-types); no Obsidian needed
npm run lint:transport  # fails on createServer( or .listen( anywhere in src except src/bridge/uds-listener.ts
```

Plugin output goes to `main.js` in the project root (gitignored). Obsidian loads the copy in
`/Users/myhome/My Digital Garden/.obsidian/plugins/command-center/`, so a build is not live until
`main.js` is copied there (see the `deploy-surface` skill) — and **a plugin reload cancels a run in
progress**, so deploy only when `obsidian_openclaw_status` shows `process_running:false`. `tsc --noEmit`
reports 4 pre-existing errors in `src/workflow/workflow-modal.ts` (esbuild does not typecheck, so the
build is unaffected); a change that adds a fifth is yours.

## Architecture

### MCP Bridge (Unix socket `command-center.sock`)

The plugin runs an in-process HTTP bridge providing **32 tools** (7 `obsidian_*` + 16 `obsidian_openclaw_*` + 7 `zk_*` + 2 `video_pipeline_*`; engine suite added 2026-08-20; `obsidian_openclaw_publish_vault` + `obsidian_openclaw_research_memory_search` added 2026-09-22 — both spawn engine CLIs, no gate, no model spend; the memory search honours the engine's `researchMemory.enabled` switch). Since **bridges-uds (2026-11-24)** it serves only the Unix socket `~/.local/state/trinc/run/command-center.sock` (run directory 0700, socket 0600; it was HTTPS on TCP :8799 before), and the canonical copilot-everything vault bridge (once :8798) serves `vault-bridge.sock` in the same directory. There is no TCP listener, no TCP fallback and no TLS on either link; the bearer token (`~/.config/openclaw-command-center/bridge-token`) and the browser guard stay. Health check: `node /Users/myhome/TRINC/ops/tr-suite/uds-health.mjs` (never type a socket path on a command line).

- **`src/bridge/uds-listener.ts` is byte-identical** with Viz Studio's copy and the vault bridge's `udsListener.ts`
  (`ops/tr-suite/verify.sh` compares them). Never edit one copy: change all three together. It is the only file in
  src that creates a server (`npm run lint:transport`). It refuses, never repairs: a run directory that is not 0700,
  a symlinked or group/other-writable level, a non-socket or a live socket at the path (`ALREADY_SERVED`, e.g. this
  plugin in a second vault window). A stale socket (a crash) is replaced. Logs name `listener.socketPath`; the
  server's own address is the hidden bind name.
- **Lifecycle (D3).** One `McpBridgeServer` per plugin instance, so the layout-ready start and the settings Start
  button share one start in flight. `onunload` sets `disposed` first, then stops the bridge before the runner, the
  tracker and the video run; a start that lands after a stop or the unload closes what it opened; a successful start
  registers its close with `this.register`. A plugin reload in the same window supersedes the old listener. If the
  socket's name is removed or taken over, the bridge closes itself with a "Bridge stopped" Notice; Start it again.
- **Settings.** The status reads "Running on unix:<path>" / "Stopped"; a read-only "Bridge socket" row replaced the
  port field. A `bridgePort` left in data.json is ignored, not scrubbed.
- **research_notify** (the post-run chat bubble) goes to `vault-bridge.sock` through `src/subprocess/research-notify.ts`
  (`requestOverSocket`, 10 s timeout, no CA). A missing socket (ENOENT: bridge not running) or a trust refusal is a
  logged `notify` failure in the post-run ledger, never a TCP retry.

**Run dispatch contract (2026-10-07).** This is the door a Claude Code session uses to start OpenClaw runs
(through the stdio adapter's `openclaw` profile, `Copilot-Everything/bridges/obsidian-stdio-adapter/`), so
the plugin's post-run chain runs with nobody operating Obsidian:

- `obsidian_openclaw_run_workflow` accepts `dry_run:true`: every pre-start check runs (template exists, required
  inputs present, no run active) and it returns before anything is spawned. A
  reply WITHOUT `dry_run:true` means the bridge predates the parameter — callers must treat that as "a run may
  have started".
- **A real call starts a real run (2026-12-04).** The runner spawns `run-workflow.js … --confirm`; `--confirm` is the
  engine's approval for that run. The engine's YubiKey operator-approve gate was retired that day, and with it
  `--operator-approve`, the `operator_gate_*` refusal codes and `src/subprocess/gate-denial.ts`. An engine that
  dies before writing a workflow id still answers `engine_exited_before_start` with its stderr tail.
- `obsidian_openclaw_status` keeps its existing `status` key (the engine's own workflow.json status, which goes
  terminal BEFORE the plugin's enrichment stages run) and adds `process_running`, `engine_status`, `post_run`
  and `post_run_done`. `post_run` is the per-stage ledger for the stages in `main.ts` `onWorkflowComplete`
  (`notes, notify, miyo, zk, memory, open` → `pending|running|ok|skipped|failed` + a short detail); it lives in
  `src/workflow/post-run-ledger.ts`. `post_run_done` is `true` only when every stage is terminal, `false` while
  the engine runs, and `null` when no ledger exists for that workflow. The memory ingest is fire-and-forget, so
  `post_run_done` can lag the rest of the chain.
- Each run writes to a ledger captured in a local variable, never to the plugin field, so a late stage of run N
  cannot land in run N+1's ledger.
- **`status` stays small (2026-10-08).** A finished research step carries every rendered deliverable inline in
  `workflow.json` (run #2's reply was 483 K characters, one field being a 428 KB graveyard memo), so
  `src/workflow/status-compaction.ts` replaces any step `result` or artifact over 4,000 characters with a size
  summary (`{trimmed, chars, fields, hint}`) unless the call passes `verbose:true`. The content is served by
  `obsidian_openclaw_results` / `_artifacts` / `_citation_integrity`. Step ids, statuses, errors, `post_run` and
  `post_run_done` are never touched. `verbose` exists on the bridge only: the stdio adapter's `openclaw` profile still
  validates status as no-argument, so Claude Code always receives the compact form.
- **Node builtins are imported statically, never with `import()` (2026-10-08).** esbuild (cjs, node) rewrites a static
  `import { spawn } from "child_process"` to `require()` but leaves a dynamic `await import("child_process")` as a real
  `import()`, which Obsidian's renderer rejects with "Failed to resolve module specifier 'child_process'". That killed
  the `memory` stage of the first passing run, and Node's own test runner resolves the same call happily, so only
  `test/no-dynamic-builtin-imports.test.ts` (it reads the source) can see it. The engine ingests the research-memory
  pack itself, headless and idempotent, so this stage had cost no data, only an honest `failed` in the ledger.

**Video pipeline (2026-11-19, phase 3 of `~/.claude/plans/in-a-new-session-sharded-valley.md`; the only one since
phase 4, 2026-11-20).** `video_pipeline_run` runs a local video file or folder inside Obsidian through
`src/video/`, a port of the Raycast extension's file and folder pipeline. Since 2026-11-22 it also takes a link
on the approved list and has Downie download it (next bullet). Any other link is refused with a pointer to
the download script (`video-pipeline-source.ts` `LINK_REFUSAL`): the Copilot agent downloads it first with the
`copilot-video-download` skill and passes the file or course folder. The Raycast deeplink, its dispatch
confirm and phase 3's `videoBackend` switch are gone (`test/video-raycast-path-retired.test.ts` guards that;
`main.ts` scrubs a stored `videoBackend`).
- **The Downie hand-off (2026-11-22, operator decision "Yes, build it"; it reverses 2026-11-19's "Downie
  retires").** For sites that need the operator's own sign-in. `video_pipeline_run` with an approved link replies
  at once (`kind: "link"`); `src/video/downie.ts` opens it in Downie 4 (`/usr/bin/open` with one `downie://` address,
  argv array), watches `~/Movies/Downie`, and the run goes on with the finished file, as a local-file run whose
  `source` is the link. LinkedIn Learning lessons and Kaltura: Downie tries by itself for 3 minutes, then its guided
  window opens. Strayer library films: the window opens at once. In the window the operator presses play, then +;
  the run waits up to 30 minutes, and `video_pipeline_status` carries `waitingForUser` with the exact steps. A run
  that is only waiting can be given up with `replace_waiting`; one that is working is never replaced.
  - **The approved list is code (`src/video/downie-sites.ts`), never a setting.** Downie opens pages with the
    operator's sign-ins and the caller is an agent that reads untrusted text, so any other address would be a way
    to send note text out. A link is REBUILT from checked parts; no path or query part may hold `:`, `/` or `%`, so a
    nested address (what a redirect page needs) cannot be written; Kaltura is pinned to the school's partner
    number; LinkedIn is `/learning/<course>/<lesson>` only; the library's sign-in and DOI hosts are never opened (a
    sign-in link is rewritten to the film's own proxied page). `openInDownie` asks the list again right before
    the program runs. Adding a site is a code change with its refusals tested first.
  - **The claim** compares the folder with how it looked before the hand-off (inode and size, not times, which a
    tag or Finder changes), waits for two equal sizes, and prefers the file whose `.json` names the page. With no
    match after 20 s the one new finished video is taken, and status says so (`downloadNote`).
  - **What it never does:** read Downie's settings, history, cache or sign-ins; move, rename or delete a file in
    Downie's folder (notes are named by `pathForNaming` instead); drive any other app. Only `src/video/downie.ts`
    may name the open program (`test/video-raycast-path-retired.test.ts`).
  - **A chat follows the skill text it loaded,** even after the file changes. The first live test (2026-11-22) ran in a
    chat that had loaded the old video-pipeline skill, so it used the download script and never called this tool. The
    vault script `copilot/skills/copilot-video-download/video_download.py` (`downie_link`) therefore refuses these
    three kinds of link in pipeline mode and names `video_pipeline_run`, so any chat ends up here.
  - **Live, 2026-11-22:** two LinkedIn lessons went through Downie by themselves (59 s and 56 s end to end). Downie's
    guided window (library films) has not been run live through the hand-off yet.
- **Front matter (2026-11-22).** The model writes most of the summary's keys, and one bare colon in a value
  ("course: Finance Foundations: Corporate Governance") made Obsidian read no property of the note. The normalizer
  quotes such values, and `created` is the local date (`localDate`), not the UTC one.
- **Steps.** Subtitles or the audio through the fixed `~/.local/bin/whisper-parakeet-shim` (Whisper as the
  fallback; the binaries are constants in `transcribe.ts`, never settings, because data.json lives in the vault).
  Then the transcription note through `app.vault.create`, the Copilot fork's `copilot:super-summarize-to-note`
  (falling back to `copilot:summarize-to-note`), the rename to `Copilot Summaries/<title> summary.md`, the
  frontmatter (`title`, `created`, `source`), and cleanup.
- **Transcription notes are kept (2026-11-30, operator decision "Option A").** Super-Summarize links the
  summary to its transcription note by name, twice (`transcript:` and the Provenance line), and cleanup used to
  delete that note and its `.txt`, so every summary was born with two dead links. The note is now written to
  `Video Downloads/Transcripts/<title> transcription.md` from the start (`naming.ts` `TRANSCRIPT_NOTE_FOLDER`;
  never moved later, because its link to the `.txt` in `.transcripts/` is relative to its own folder), and
  neither file is ever deleted. Every run logs `transcript note kept:`, so `video_pipeline_status` reports
  `transcriptNote` on success too; only `summaryError` means "write the summary yourself". A name that is
  already taken goes through `transcriptNoteAction` (`create` / `replace` / `next` → `<title> (2)`), matching
  the kept note's Source URL; `placeTranscriptNote` throws rather than overwrite past `(20)`. Do not "fix"
  dead links by turning `videoCleanupAfterSummary` off: that switch only deletes downloaded videos now.
- **Failure.** There is no paid fallback. A failed or timed-out summary ends the run `failed`, keeps the
  transcription note and the video, and stops watching, so a late Copilot note cannot race the Copilot agent,
  which writes the summary itself. `video_pipeline_status` reports `summaryError` and `transcriptNote`.
- **Source URL (phase 4).** The download script writes `<video base>.url` (an InternetShortcut) beside each
  video. `src/video/source-url.ts` reads it strictly: one `open(O_RDONLY | O_NOFOLLOW | O_NONBLOCK)`, then
  `fstat` on that descriptor (a regular file, at most 4 KB) and a read capped at 4 KB + 1, so a symlink or
  FIFO swapped in after the first `lstat` is refused without blocking Obsidian's main thread. It needs one
  `URL=` line with an https URL that parses, no whitespace, control or format characters, no credentials,
  at most 2048 characters, and keeps the parser's normalized `href`. Its FIFO tests make the pipe through
  `test/support/make-named-pipe.py` (the system call), so the tool's name is on no command line: until Falcon was
  retired on 2026-12-04, its rule 8 (Critical, Block) killed a shell whose command line held that word followed
  by `nc`, and a Bash grep for it was blocked on 2026-11-20. The URL names the notes (the generic-title rule;
  folder mode's planner uses the same read), becomes the transcription note's Source URL and the summary's
  `source`, and shows in the dry run's `plan`. Anything else is no URL plus one `no source URL:` log line,
  and the run goes on.
- **Downloaded videos are deleted** after a successful summary, with their subtitle and metadata files, when they
  sit inside the video download folder (`Video Downloads/`, where the download script saves). This is the
  operator's decision of 2026-11-19, "Delete (today's cleanup)". A video anywhere else is never touched.
- **One run at a time.** The plugin owns the single `VideoPipelineController`, which refuses a second dispatch
  and aborts the run on unload (`RUN FAIL`). The run log and the run marker keep their Raycast-era paths in
  `~/.local/share/raycast-obsidian/` and their line formats. *(2026-11-22: Raycast was uninstalled on 2026-11-21, so
  no Raycast run can exist any more and the marker's stand-down for one is inert. The folder keeps its old name and
  stays live.)*
- **Tests.** The modules import each other as `./x.ts` (tsconfig `allowImportingTsExtensions`, `noEmit`), so
  `node --test` runs whole pipelines against a fake vault. Only `obsidian-host.ts` imports `obsidian`.
- **Contract.** The Copilot fork's `src/mcp/catalog.ts` describes the same tools for its in-plugin agent: change
  both together. (The stdio adapter's word-for-word copy left with its `raycast` profile, `41a0822`.)
  A reply carries `backend: "builtin"` (a constant the Copilot skill checks), `kind`, `runId`, `videoCount`
  for a folder, and `site` and `firstTry` for a link; a dry run returns `plan` instead of starting anything.

The canonical Obsidian MCP bridge (with auth, replay protection, idempotency) lives at:
`/Users/myhome/TRINC/Copilot-Everything/bridges/obsidian-copilot-bridge/`

### OpenClaw Integration

Spawns `scripts/run-workflow.js` in `/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/` via `child_process.spawn()`. The tracker polls `workflow.json` every 2s for progress and completion detection. On completion (since 2026-09-22) it **rehydrates** the vault notes the engine already wrote — `waitForEngineVaultNotes` + `rehydrateEngineNotes` in `src/notes/note-generator.ts` read `artifacts.vault_notes` from `workflow.json` — and runs only its enrichment stages (chat bubble, semantic-search index, LLM Zettelkasten linking, research-memory ingest); `generateWorkflowNotes` is the fallback for runs the engine did not write. On load it backfills (`scripts/publish-workflow-to-vault.js --all`, setting `backfillVaultNotesOnLoad`) and links up to `zkCatchUpMaxPerLoad` synthesizer notes that lack the Zettelkasten section (`zkCatchUpOnLoad`). The single "Open Pipeline" ribbon icon opens the pipeline status sidebar; no automatic visualization handoff. (InfraNodus integration was fully removed 2026-05-06 — no local clone, no webview handoff, no MCP server.)

- **PATH enrichment**: `src/subprocess/openclaw-runner.ts:73-89` enriches the spawned subprocess PATH to include `~/.local/bin` (claude CLI), nvm node bin, `/opt/homebrew/bin`, and `/usr/local/bin`. Without this, Obsidian launched from Finder/Spotlight inherits a minimal PATH that breaks `claude -p` spawning.

### Zettelkasten (this plugin's own engine since 2026-12-01)

The Zettelkasten engine was merged in from the retired `vault-zettelkasten` plugin on 2026-12-01 (operator work
order; the files moved with `git mv`, so `git log --follow` reaches their history). It lives in
`src/zettelkasten/engine/`: `zettelkasten-service.ts` (the six analyses: serendipity, cross-domain, echo chamber,
semantic linker, orphan rescue, vault health, plus the pipeline), `scheduler.ts`, `event-bus.ts`, `vault-fs.ts`,
`model-gateway.ts` (the only engine file that imports `obsidian`, for `requestUrl`), `model-config.ts`, and
`engine.ts`, which `main.ts` builds in `onload` and stops in `onunload`.

- **One api, three callers inside, one outside.** `engine.api` is the same `VaultZettelkastenAPI` shape the old
  plugin exposed as `.api`. The linker (post-run stage 4, the catch-up sweep and "Run Zettelkasten Analysis on
  Current Note"), the 7 `zk_*` bridge tools (through `PluginActions.zettelkasten()`) and the 7 `zk-*` palette
  commands (`src/zettelkasten/commands.ts`, report notes in `zkReportsFolder`) call it in-process. Outside callers
  find it at `app.plugins.plugins["command-center"].zk`.
- **Report notes from the bridge (2026-12-01, operator decision "Allow report notes").** Every `zk_*` tool takes
  `writeReport: true` (default false): one report note in `zkReportsFolder`, named exactly as the palette names its
  own (`<analysis> <note> <date>.md`, `Pipeline <note> <date>.md`, `health vault <date>.md`; a same-day rerun
  replaces it), through the one writer both share, `src/zettelkasten/reports.ts`. The bridge refuses `writeReport`
  without `notePath` before any model call, and a failed write returns the analysis with `reportError` (the reply
  otherwise carries `reportPath`). The engine's own `options.writeReport` stays false and does nothing. Callers:
  Copilot's Claude agent through its `copilot-zettelkasten` lane (`../../ops/security/copilot-zettelkasten-2026-12-01.md`);
  Copilot chat's catalog leaves the input out on purpose, and the `openclaw-obsidian` door carries no zk tool.
- **The note analyses append to the analyzed note (2026-12-01, operator: "Tool appends", "Every run").** The six note
  tools (not `zk_vault_health`) take `appendToNote`, **default on**: a dated `## Zettelkasten: <analysis>` section
  (the analysis with its headings two levels down, then its suggested links without score numbers) is appended to the
  analyzed markdown note in one `vault.process` (`zkNoteSection`, `zkSectionLinks`, `appendZkSection` in `reports.ts`).
  `appendToNote: false` turns it off; with only `noteContent`, or a PDF, it is skipped with `appendSkipped`, and an
  explicit `true` there is refused before any model call. Copilot chat's catalog sends `false` on all six, so chat never
  edits a note. (Security Everything's gate hook, which refused a Ralph loop all six, was retired on 2026-12-04.)
- **Suggestions (2026-12-01 fixes, found by the first agent test).** `extractSuggestions` never suggests the analyzed
  note itself, and a rationale is the hit's text without its front matter (`engine/excerpt.ts`, shared with the
  linker's "Semantic Connections" list).
- **The old plugin is retired and switched off.** D2 was done on 2026-12-01: Contextual Wiki Definitions reads
  `plugins["command-center"].zk` since its v1.7.1, and the old plugin's vault copy is off (its folder goes after about
  a week of clean runs). `Scheduler.deferTo` still holds the three scheduled jobs while the old plugin is loaded, so
  they never run twice; with it off, this plugin runs them, logging "Scheduled jobs resumed" once.
  The workspace events keep their `vaultZK:` names. Never redeploy the old plugin or reuse its id
  (tombstone: `retired_plugins` in `ops/tr-suite/manifest.json`).
- **Settings.** `zkLlm*` (model; the licence key is never a setting, it is read from
  `~/.config/trevclaw/brevilabs-key` at call time), `zkEnable*` (the 02:00 orphan scan, the Sunday health digest, the
  Wednesday serendipity digest), `zkReportsFolder`. On first load `importVaultZkSettings`
  (`src/zettelkasten/settings-import.ts`) reads the old plugin's `data.json` once (never writes it) and
  `zkLegacySettingsImported` stops it from running twice.
- **Known gap (left as it was, `todo` test):** `buildLinkGraph` resolves a `[[Note]]` link only to a root-level note
  or a full path, so notes in folders that are linked by basename count as orphans, and vault health and the orphan
  scan overstate orphans.
- **The Medical Zettelkasten stdio-subprocess lane was RETIRED 2026-08-20** (the server files remain on disk,
  unused).

### Semantic search (one interface since 2026-12-01)

Miyo was uninstalled on 2026-12-01. `src/semantic-search/semantic-search.ts` defines the one `SemanticSearch`
interface (health, search, related notes, optional chunks and indexing) that the engine, the linker's "Semantic
Connections" list and post-run stage 3 use. Its contract is **no method rejects**: a backend that is down answers
`false` / `[]`, so analyses degrade to empty related-note lists. `vault-search-client.ts` is the one implementation:
the Miyo-compatible routes of vault-search (`Claude/trinc-vault-search`) on `vault-search.sock`, through the socket
helper's `requestOverSocket` (no token, no TCP, never an `Origin` header). `semanticSearchEnabled` off swaps in
`NO_SEMANTIC_SEARCH`. The old `miyo*` settings were migrated once to `semantic*` (`settings-migration.ts`, values
kept, `miyoPort` dropped); the post-run ledger keeps the stage key `miyo` because `post_run` is a contract. A new
backend is a new class that implements the interface; never give a caller its own search client again.

- **Scores are not Miyo's (measured 2026-12-01).** vault-search's plain `/v0/search` scores are 1/rank (1, ½, ⅓…),
  so a score threshold on them just keeps the top N. Only `SearchScope.rerank` gives relevance 0–1, at about 2 s once
  vault-search is idle and 28.5 s measured during a full index; reranked searches get their own 45 s timeout.
  The linker's "Semantic Connections" search is the one that applies `semanticSimilarityThreshold`, so it alone is
  reranked, with all retries sharing a 90 s budget (`SEARCH_BUDGET_MS`), and it drops the note itself. The engine's
  own searches stay plain and fast: the echo-chamber "distant" band (strictly between 0.1 and 0.5) now selects ranks 3 to 9, the rest
  ignore scores. Related-note scores are similarity-like (about 0.3–0.6).
- **PDFs come back too** (vault-search indexes their text layer). `VaultFS.readFile` reads markdown only, so the
  engine uses a PDF hit's own `chunk_text` instead of reading its bytes into a prompt.
- **Link labels are the note's name (2026-12-01).** vault-search's `title` is a note's first heading, which is
  "Keywords" for a Super-Summarize note, so the linker's "Semantic Connections" list labels each path link with the
  note's file name and leaves front matter out of excerpts (`excerptOf` in `linker.ts`). Never label by the backend's
  title again.
- **Health:** `status` is "ok" whenever vault-search serves; `ready` (not used here) is false until its first full
  index completes. An unknown vault is a 404 and a bad path a 422; both read as no results.

## Integration Points

| System | Transport | URL/Port | Purpose |
|--------|-----------|----------|---------|
| OpenClaw Agents | subprocess | child_process.spawn() | Workflow execution |
| Obsidian MCP Bridge (canonical vault bridge) | HTTP over a Unix socket (since 2026-11-24) | `vault-bridge.sock` | research_notify chat bubble |
| Zettelkasten engine (in this plugin since 2026-12-01) | in-process | N/A | Graph analysis; api at `plugins["command-center"].zk` |
| vault-search (Miyo replacement) | HTTP over a Unix socket (since 2026-12-01) | `vault-search.sock` | Semantic search and post-run indexing |
| Hosted model (Copilot Plus) | HTTPS (`requestUrl`) | `https://models.brevilabs.com/v1` | The Zettelkasten analyses' text |

## manifest.json version is pinned at 9.9.9 on purpose (2026-07-26)

The plugin id `command-center` (frozen — see `../CLAUDE.md` "Plugin display names vs IDs")
**collides with an unrelated, real community plugin**: `command-center` by Dustin Stringer,
repo `scrunchds/Command-Center`, an "orchestrate AI agents / dashboard" plugin, currently at
version `1.0.6`, `minAppVersion 1.13.0`. Obsidian's plugin manager matches installed plugins to
the official registry **by id only** — it has no concept of "this install didn't come from that
repo." With our version below theirs, Obsidian's Community Plugins pane showed a false "Update"
pill; clicking it attempted to download `scrunchds/Command-Center`'s release assets over
`.obsidian/plugins/command-center/`, which would have silently replaced this plugin (workflow
dispatch + the MCP bridge, then on `:8799`) with their unrelated dashboard plugin. It failed on this
machine (their `minAppVersion` isn't met here), which is what surfaced the collision rather than
silently overwriting files.

**Fix**: `version` bumped to `9.9.9` (both here and in the deployed copy at
`/Users/myhome/My Digital Garden/.obsidian/plugins/command-center/manifest.json`) so the semver
comparison never again reads their releases as newer. `versions.json` carries both the real
`0.1.0` history entry and `9.9.9` mapped to the same `minAppVersion: 1.4.0` (no API surface
changed). **Do not renumber this back down toward 0.x/1.x** without re-checking
`scrunchds/Command-Center`'s current version — the id collision is permanent, only staying ahead
of their version avoids it. Never click "Update" for `command-center` in Obsidian's UI; deploy
new versions of this plugin only by copying `main.js`/`manifest.json`/`styles.css` here to the
vault plugin directory manually (see repo `README.md` → Installation).

## Key Files

| File | Purpose |
|------|---------|
| `src/main.ts` | Plugin bootstrap, command registration, lifecycle |
| `src/bridge/mcp-bridge-server.ts` | In-plugin HTTP bridge on `command-center.sock` (no TCP port) |
| `src/bridge/uds-listener.ts` | The Unix-socket listener and client rules (byte-identical in three packages; never edit one copy) |
| `src/subprocess/research-notify.ts` | research_notify to the vault bridge over `vault-bridge.sock` |
| `src/video/pipeline.ts` | Built-in video pipeline: one video, folder mode, the run's start and end, the one-run controller |
| `src/video/obsidian-host.ts` | The pipeline's only `obsidian` import: vault writes, the active note, the Copilot command |
| `src/subprocess/openclaw-runner.ts` | OpenClaw subprocess spawner |
| `src/zettelkasten/engine/` | The Zettelkasten engine merged in from vault-zettelkasten (2026-12-01); `engine.ts` is its entry |
| `src/zettelkasten/linker.ts` | Five analyses on one note, appended as "Zettelkasten Graph Intelligence" |
| `src/zettelkasten/commands.ts` | The seven `zk-*` palette commands (report notes) |
| `src/zettelkasten/reports.ts` | Report-note naming and writer (palette and `writeReport`), and the section `appendToNote` adds to the analyzed note |
| `src/zettelkasten/engine/excerpt.ts` | A hit's text without its front matter: suggestion rationales and the linker's excerpts |
| `src/semantic-search/` | The one `SemanticSearch` interface and its vault-search socket client |
| `src/notes/note-generator.ts` | Vault note generation with YAML frontmatter |
| `src/settings.ts` | Settings UI (paths, vault, behavior, bridge, advanced) |
| `src/constants.ts` | Default settings values |
| `src/types.ts` | TypeScript interfaces |
