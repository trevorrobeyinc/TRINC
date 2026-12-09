# TRINC — rules for agents working in this repo

> **Renamed 2026-10-23** from `TrevClaw-Obsidianodus` (TRINC = Trevor Robey Intelligence Network
> Citations). The old-path compatibility symlink `/Users/myhome/TrevClaw-Obsidianodus` was **removed on
> 2026-11-12**, after the Raycast fork's bridge-config path (`~/Code/raycast-obsidian-bridge-fork`) was
> repointed to `/Users/myhome/TRINC` and rebuilt. If something still names the old path (the Desktop
> folder preset "TrevClaw-Obsidianodus", a Raycast MCP entry), repoint it in that app rather than
> recreating the symlink. The Falcon Custom-IOA exfiltration rule that matched `.*TrevClaw-Obsidianodus.*`
> (rule 25, disabled, Detect-only) was deleted on 2026-11-12, and no live Falcon rule names the old path
> (record: Security Everything's browser-session log, 2026-11-12). Runtime names that still say
> `trevclaw` are kept on purpose, because launchd units, watchers and a secret depend on them:
> `~/.local/share/trevclaw-tls-proxies/`, `~/Library/Logs/trevclaw/audit.jsonl` with `TREVCLAW_AUDIT_LOG`
> and the `trevclaw_audit` event kind, and `~/.config/trevclaw/brevilabs-key`. Do not rename them.
> **This file holds current facts only** (slimmed 2026-10-23);
> dated history lives in [`docs/history/`](docs/history/), and the full previous text is
> `git show 2077e79:CLAUDE.md`.

The monorepo for **Trevor Robey, INC.**: the citation-traced research engine, the business canon, and the
Obsidian tooling that runs them. Plain-language story: [`HOW-IT-WORKS.md`](HOW-IT-WORKS.md). Verified
technical record: [`ARCHITECTURE.md`](ARCHITECTURE.md). Where the business stands:
[`STATUS.md`](STATUS.md). Folder map: [`README.md`](README.md). **Live config beats prose**, this file
included: check `Trevor Robey Intelligence Network Citations/config/role-provider-map.json` and the code
before asserting how the engine behaves.

## Read first

- **The continuity board** — [`_continuity/CONTINUITY.md`](_continuity/CONTINUITY.md). Read **Current
  focus** and the top few **Log** entries at session start; prepend one Log entry on meaningful progress
  or handoff. It is business-scoped: infra work gets one brief entry with a `SCOPE NOTE`, and Current
  focus stays untouched unless the business focus changed. Protocol and write-safety:
  [`_continuity/README.md`](_continuity/README.md). Four Claude surfaces share it: CLI Claude Code, Desktop
  Claude Code, Cowork, and Claude Chat (Desktop), which reaches this repo through a Filesystem connector
  (roots `/Users/myhome`, `/Volumes/ExtraCurricular`; its writes to the external volume have hung before,
  so probe first).
- **Business memory goes to `perseus-business`** (`mcp__perseus-business__*`, declared in this repo's
  [`.mcp.json`](.mcp.json), its own key, DB outside the repo). The global `perseus-vault` is machine-wide
  and is **not** business memory; never write business facts there. Neither replaces the board: the
  board is the chronological story, a vault is a similarity-ranked fact store.
- **Plugin bindings** — the installed Claude plugins are templates full of `~~category` placeholders.
  [`PLUGIN-BINDINGS.md`](Trevor%20Robey%20Intelligence%20Network%20Citations/PLUGIN-BINDINGS.md) and
  `config/plugin-bindings.json` say which real tool fills each one. **An unbound category means say so;
  never invent a substitute** (no CRM, no analytics, no ticket tracker exists here). Hardest cases:
  `sales:forecast` / `pipeline-review` (pre-revenue, no CRM), `marketing:performance-report` /
  `seo-audit`, `product-management:metrics-review`. Check with `node scripts/audit-connector-coverage.js`
  from the engine folder; its plugin section must show zero ⚠.

## Hosting, pushes and backups

- `origin` = `ssh://git@ssh.github.com:443/trevorrobeyinc/TRINC.git`, **private** (confirmed: the
  unauthenticated API answers 404 while an authenticated push succeeds).
- **Pushes are the operator's, in a real terminal:** `git -C /Users/myhome/TRINC push origin main`. The
  only GitHub key is a PIN-protected YubiKey FIDO2 `ecdsa-sk` resident key, and an agent's Bash tool is not
  a TTY, so ssh cannot ask for the PIN and reports the misleading `Permission denied (publickey)`.
  **Never conclude "key not registered" from that message**: run `ssh -vvv` and look for
  `Server accepts key`. Port 443 because outbound 22 is blocked; `core.sshCommand` pins the sk-capable
  `/opt/homebrew/bin/ssh` (`/usr/bin/ssh` has no FIDO provider).
- **Backups:** one verified `git bundle --all` in `~/Documents/` plus a byte-identical copy in
  `/Volumes/ExtraCurricular/Backups/`; the offsite leg is the unpacked, `.git`-less copy in the business
  Drive at `My Drive/TRINC/Monorepo/` (with `TRINC/Backups/{README-RESTORE.md,SHA256SUMS.txt}`). The
  bundle itself never goes to cloud storage. Cut a fresh one after any substantial batch of commits with
  `bash /Users/myhome/TRINC/scripts/trinc-backup.sh --prune` (rewritten 2026-11-05: it writes both copies,
  verifies, compares them byte for byte, and moves superseded bundles to the Trash; the Drive snapshot and
  this line stay manual). A bundle carries no gitignored files.
  **Current (2026-12-08):** `TRINC-FULL-backup-20261208-1649.bundle`, HEAD `9410117` (branch
  `claude/board-2026-12-01`, pushed before the cut), sha256 `37aee731…f901` (81,019,185 bytes), "records a
  complete history", 47 refs, byte-identical in both places. The 15:56 `5c42940` pair went to the Trash with the
  cut. **Drive:** `TRINC/Monorepo/` is the one snapshot, of the same commit `9410117` (3,342 files + 4 symlinks,
  exported with `git archive` and copied into a new folder with one `cp -R`; compared entry by entry with the
  commit, content by SHA-256, 135 executable bits and symlink targets, with 0 differences, in staging and again in
  Drive after the swap; all 3,342 files and 506 folders accepted by Google, no title twice in a folder and DriveFS's
  upload queue empty, before the `5c42940` snapshot was trashed with one `mv`), and `Backups/README-RESTORE.md` +
  `SHA256SUMS.txt` were rewritten as new files naming the new bundle. Their restore command clones
  `claude/board-2026-12-01`; a test clone with it checked out `9410117` clean. DriveFS keeps 116 orphan local-only
  rows (69 before this upload, 47 that appeared during it), none with an item row; the kit's `--pre` gate
  (`~/.local/share/trinc-rollback/snapshot-9410117/swap_9410117.py`) counts only local-only rows that have one, and
  it read READY. `Skills-Integrations/`, five of the six NotebookLM canon copies and all seven NotebookLM chapters
  were refreshed the same evening (below).
  Prove acceptance on NEW files: a file rewritten in place can upload and still lack Google's item id locally
  (`stillPending:xattrs`); for a file that must stay in place, prove the upload from a copy of DriveFS's
  database and fileproviderd's log instead. The Drive's `TRINC/` also holds `Skills-Integrations/trinc-local/`,
  the offsite copy of `~/.claude/local-plugins/` (the nine `trinc-*` plugins live outside the repo, so no bundle
  covers them; refreshed by hand after skill changes, last on 2026-12-08 for `trinc-engineering` 2.1.14, the skill
  edits for the 2026-12-04 retirements: the seven changed files overwritten in place with `cp -X`, each upload
  proven from DriveFS's database and fileproviderd's log, and the folder's own `README.md` and `SHA256SUMS.txt`,
  which sit beside `trinc-local/`, rewritten as new files; 33 of 33 files identical then),
  `Plans/`, the strategy and development plan as a Google Doc built from `STATUS.md` and `OFFERINGS.md` on
  2026-11-06 (the repo wins), and `NotebookLM/`, the operator's self-teaching manual for NotebookLM (seven Word
  chapters plus `Source-documents/`, Word copies of six canon files; written on 2026-11-16; each file's banner or
  "As of" line names the commit it reflects). Five canon copies were re-exported in place on 2026-12-08 from
  `9410117`; the OFFERINGS copy (`c4db018`) still matches its source. The seven chapters were refreshed in place the
  same evening for the changes through `9410117` (the 2026-12-04 retirements: `--confirm` is taught as the approval,
  and no lab relies on the retired gate to stop a spend), each upload proven from DriveFS's database and
  fileproviderd's log.
  **Refresh `NotebookLM/` in place**, overwriting each file at its own path: NotebookLM binds a source to one
  Drive file, so a trashed-and-recreated file leaves a dead source in the operator's notebook. Keep one bundle
  version only (two copies of it): superseded bundles go to the Trash once the new one is verified and mirrored.
  A superseded Drive snapshot is trashed from the mount with ONE literal `mv <folder> ~/.Trash/<unique name>`.
  DriveFS's database then shows the folder `trashed=1` from a single client operation, as one trash item. Never
  `rm -rf`, which trashes file by file.
- **One repo.** Do not split it back into sub-repos. The only submodule is
  `Trevor Robey Intelligence Network Citations/vendor/tooluniverse`; vendor anything else with an
  `UPSTREAM.md` instead of adding a submodule.

## Repo map

| Path | What it is | Its own rules |
|---|---|---|
| `Trevor Robey Intelligence Network Citations/` | The engine and the business canon, in one folder | its `CLAUDE.md` |
| `Claude/` | Obsidian plugins and MCP servers built here | its `CLAUDE.md` |
| `Copilot-Everything/` | Vendored Copilot fork, the canonical vault bridge (`vault-bridge.sock`), the stdio adapter, the TLS proxies | its `CLAUDE.md` |
| `Xcode/` | Xcode project "Trevor Robey Intelligence Network Citations": the offline buyer app `TRINCReader` and its `TRINCKit` package (added 2026-11-05) | its `CLAUDE.md` |
| `ops/` | `tr-suite/` (registry, `verify.sh`, `deploy.sh`, `uds-health.mjs`), `xcode/` (the buyer app's Xcode decision record), `security/` (dated security records, among them the bridges-uds decision record) and the 2026-10 reorg record | — |
| `docs/history/` | Retired and dated documents | — |

Each workspace's `CLAUDE.md` is authoritative for its own domain. **The canonical vault bridge
(`vault-bridge.sock`, spawned by `obsidian-bridge-launcher`) is the canonical vault access point; do not
create another vault bridge** (new client needs are met by an adapter profile, below). Session artifacts (exploration reports, scratch scripts, snapshots) go in a gitignored `.archive/`
folder, never a workspace root. The vendored fork
(`Copilot-Everything/repos/obsidian-copilot-mcp-v4/`, upstream 4.0.0 + the MCP module) pins its manifest to
`99.4.0`, above any plausible upstream; a pin **equal** to upstream let Obsidian overwrite the fork on
2026-08-12.

**Plugin IDs are frozen**: `command-center`, `obsidian-bridge-launcher`, `trinc-viz-studio`,
`contextual-wiki-definitions`. Copilot's `mcp_command-center_*` / `mcp_viz-studio_*`
tool ids and server ids, the 0600 token paths, cross-plugin api lookups and the folders under
`.obsidian/plugins/` all key on them. Display names (the "TR-Obsidian Intelligence Network Citations"
suite) may change. **`vault-zettelkasten` is retired** (2026-12-01, operator work order): its engine merged into
Command Center (`Claude/obsidian-command-center/src/zettelkasten/engine/`), which exposes the same api as
`app.plugins.plugins["command-center"].zk`. The id stays reserved, never reused or redeployed. D2 is done (2026-12-01):
Contextual Wiki Definitions reads that api since its v1.7.1, and the old plugin's vault copy is switched off; its folder
goes after about a week of clean runs. Tombstone and exit steps: the `retired_plugins` entry in
`ops/tr-suite/manifest.json`, which `verify.sh` checks.

## Ports and sockets

Coordinated here; do not reassign a port or rename a socket without updating these tables.

**The three bridges listen on Unix sockets, not ports** (2026-11-24, bridges-uds; record:
[`ops/security/bridges-uds-2026-11-24.md`](ops/security/bridges-uds-2026-11-24.md)). Each socket is 0600 in the
run directory `<home>/.local/state/trinc/run/` (`<home>` = `os.homedir()`), which is 0700 and owned by the
operator's uid. No TCP listener, no TCP fallback and no client code path that can dial TCP remains for these
links: ports 8798, 8799 and 8800 are retired, and a listener on one is a finding.

| Socket | Service | Owner |
|---|---|---|
| `vault-bridge.sock` | Canonical vault bridge (bearer token + replay guard; pidfile `vault-bridge.pid` beside it) | `obsidian-bridge-launcher` plugin (child process, `dist/index.js --transport=uds`) |
| `command-center.sock` | Command Center bridge | `command-center` plugin |
| `viz-studio.sock` | Viz Studio bridge | `trinc-viz-studio` plugin |
| `vault-search.sock` | Vault semantic search, Miyo-compatible API (qmd + local models; not a bridge, no vault writes) | launchd `com.trevorrobey.vault-search` (`Claude/trinc-vault-search`; runs with Obsidian closed) |
| `searxng.sock` | SearXNG, the private metasearch behind the searxng-search MCP and the engine's business lane (not a bridge, no token) | launchd `com.trevorrobey.searxng` (`Claude/searxng-search-mcp/searxng/searxng-uds.py`; runs with Obsidian closed) |
| `security-bridge.sock`, in its own run directory `<home>/.local/state/trinc-security-bridge/run/` (0700, socket 0600) | Security Bridge: HTTPS over the socket (pinned certificate, signed requests, protocol OBW2; the only Host it accepts is `security-bridge.sock`); the security control plane, no vault access | `trinc-security-bridge` plugin (source and record in `~/Security Everything`; on the socket since its release OBW-4, 2026-11-26) |

**vault-search replaced Miyo on 2026-12-01** (operator decision; record:
[`ops/security/vault-search-2026-12-01.md`](ops/security/vault-search-2026-12-01.md)). It uses the same socket
helper and browser guard as the bridges (bundled from the vault bridge's source, not copied), has no TCP listener,
refuses every outbound connection in-process, and never downloads a model: its two GGUF files are pinned in
`Claude/trinc-vault-search/models.lock.json`. It runs on Homebrew's Node (N-API 10), not nvm's 22.13.1.
Since the evening of 2026-12-01 (operator decision) it indexes two vaults:
- My Digital Garden;
- the TRINC folder's business documents, leaving out the engine's `workspace`, vendored code, Copilot's
  `copilot/` folder and the `Copilot-Everything/Code` symlink.

The TRINC vault's agent searches them through the vault skill `vault-search` (source
`Claude/trinc-vault-search/skill/vault-search/`). It replaced Copilot's built-in `miyo-search`, which stays off in
both vaults.

**What vault-search is, and what "Miyo" means now.** The engine inside is qmd (`@tobilu/qmd` 2.9.0: SQLite FTS5
keyword search plus sqlite-vec vectors). It uses two local models: EmbeddingGemma-300M
(`embeddinggemma-300M-Q8_0.gguf`) makes the embeddings, and Qwen3-Reranker-0.6B (`qwen3-reranker-0.6b-q8_0.gguf`)
reranks only when a request sends `rerank: true`. No query-expansion model is installed. Where the name Miyo
survives, it is an alias for vault-search, never the removed app:
- vault-search's own Miyo API (`src/miyo-api.ts`, the routes in `Copilot-Everything/docs/OFFICIAL_MIYO_CONTRACT.md`);
- Command Center's post-run stage `miyo` (the vault-search index wait) and the `zk_*` replies' `miyoQueries` /
  `totalMiyoQueries`;
- the vault bridge's `miyo_search_context`, and the engine's `miyoSearchContext` (the semantic step of
  `obsidian_prior_research`);
- the Copilot fork's upstream Miyo integration (`MiyoClient`, **Enable Miyo**), whose socket path to vault-search is
  deployed in My Digital Garden since 2026-12-02.

Keep those names: callers key on them. Research memory is separate: it has its own offline nomic embedder and a
node:sqlite pack store, and only its old Qdrant store went with Miyo.

**SearXNG left TCP on 2026-12-01** (operator decision; record:
[`ops/security/searxng-uds-2026-12-01.md`](ops/security/searxng-uds-2026-12-01.md)). Its own server (Werkzeug)
serves a socket it is handed, so the upstream itself left TCP, which is the only move that narrows who can reach it.
launchd runs `searxng-uds.py` under the SearXNG venv's Python (`-I -u`, staged next to the venv by
`Claude/searxng-search-mcp/searxng/install-service.sh`). It claims `searxng.sock` by the bridges' rules, ported to
Python (chain checks, hidden bind name, 0600, exclusive link), refuses browser traffic, and has no TCP path. The one
client is the searxng-search connector's `src/searxng-socket.js` (the fifth `bridges-uds client v1` copy), which the
engine's business lane and section gate load from the repo. The HTTPS proxy on `:8891`, the plaintext upstream on
`:8890`, the proxy's unit and `install-tls-proxies.sh` are gone.

**The Security Bridge left TCP on 2026-11-26** (the operator's choice of 2026-11-25; Security Everything's release
OBW-4, record `~/Security Everything/docs/obsidian-security-bridge.md`). It kept TLS, its pinned certificate and its
signed requests and serves them on its own socket; its broker checks the socket and every directory above it before
connecting, and neither side has a TCP path. Nothing in Obsidian listens on a TCP port any more (checked 2026-12-01
with `netstat -anv`).

Retired ports: `:8801` (the Security Bridge, on `security-bridge.sock` since 2026-11-26; Security Everything's
obsidianwatch reports a listener there as `retired_port_listener`), `:27124` (the Local REST API: the vault bridge has
run on the launcher's fd-3 pipe since 2026-11-25, and the plugin was permanently deleted on 2026-11-28), `:4096`
(`opencode serve`, removed with opencode on 2026-11-28), `:8743` / `:8742` (Miyo and its HTTPS proxy) with `:6433` /
`:6333` / `:6334` (Qdrant, Miyo's child process and research memory's store), all removed with Miyo on 2026-12-01,
and `:8891` / `:8890` (SearXNG's HTTPS proxy and plaintext upstream, retired the same day when SearXNG moved to
`searxng.sock`). A listener on any of them is a finding.

All four Obsidian bridges die when Obsidian quits, so vault tools answer "not running" while it is
closed (a socket client sees `ENOENT`, or `ECONNREFUSED` for a stale socket a crash left behind, which the
next start replaces). No TLS proxy and no plaintext upstream remain in this repo. `:1234` (LM Studio) is gone and stays
in the transport lint's forbidden list, as do `:11434` and `:8890`.

## Claude's one door, and everyone else's

- **Claude reaches Obsidian through one door**: the stdio adapter
  (`Copilot-Everything/bridges/obsidian-stdio-adapter/`) with profile `openclaw`, registered in
  `.mcp.json` as **`openclaw-obsidian`** (v0.5.0, 27 tools). On Command Center's socket: run dispatch,
  status, results, history, artifacts, cancel, citation integrity, delivery evidence, memory search, engine
  health, a restricted publish, and read-only `obsidian_search_notes` / `obsidian_read_note`. On Viz Studio's
  socket: the 12 `viz_*` renders, with `folder`, `targetNote`, `targetCanvas`, `useActiveTab`, `useActiveNote`
  and `overwrite` stripped and refused, so renders land only in `Visualizations/`. No create, append or command
  execution. It never loads the vault bridge's token and never names `vault-bridge.sock`. Runbook: the
  `openclaw-dispatch` skill. Regression guard: `npm run test:profiles` in the adapter.
- **Keep the server key `openclaw-obsidian`**: `enabledMcpjsonServers` and Copilot's local-scope
  registration name it. (Security Everything's gate hook matched that prefix until it was retired on
  2026-12-04.) A session sees new tools only after it restarts.
- **A real run starts on the call** (2026-12-04): the YubiKey operator-approve gate is retired, and the
  plugin passes `--confirm`, the engine's approval for that run. Start one only when the operator asked for
  it; `dry_run: true` proves the door and starts nothing. `status.post_run_done` is the only reliable
  "everything finished" signal. Never re-send `run_workflow` after a timeout; check status.
- **Raycast has no door (retired 2026-11-21, operator decision).** The adapter's `raycast` profile,
  `raycast-launch.sh` and Command Center's Raycast dispatch are gone, and both video workflows run from the
  Copilot agent: the `copilot-video-download` skill downloads a link, then `video_pipeline_run` takes the
  file or folder. Since 2026-11-22 (operator decision) it also takes a link on Command Center's compiled-in
  list and hands it to Downie, the one app address Command Center opens. Do not add a Raycast door, a video
  tool on the adapter or any other deeplink dispatch back.
  **Copilot** calls the three bridge sockets itself (Node `http` in the renderer, `src/mcp/udsClient.ts`).
  Its agent mode runs on Copilot's claude backend (since 2026-11-28). That backend gets this door from an
  `openclaw-obsidian` registration at local scope for the vault folder. It also gets servers that Copilot
  builds in code, each `bridges/openclaw-stdio-proxy` on Command Center's socket under its own name and
  allowlist (`OPENCLAW_BRIDGE_TOOLS`): `copilot-video` (2026-11-29, operator decision), limited to
  `video_pipeline_run` and `video_pipeline_status`, and `copilot-zettelkasten` (2026-12-01, operator decision;
  record [`ops/security/copilot-zettelkasten-2026-12-01.md`](ops/security/copilot-zettelkasten-2026-12-01.md)),
  limited to the seven `zk_*` analyses, with Copilot's own command-center `timeoutMs` as its tools/call limit
  (`OPENCLAW_BRIDGE_CALL_TIMEOUT_MS`) and the vault skill `zettelkasten-analysis` to say when to call them. The
  Agent SDK puts `mcpServers` on the claude command line, so the proxy reads its token from the socket's 0600
  token file at every call (`OPENCLAW_BRIDGE_TOKEN_FILE`), never from env. Both are Copilot's lanes, not tools
  on the adapter (whose `openclaw` profile still forbids every zk tool). On the agent lane only, each zk note
  analysis appends a dated section to the analyzed note by default (`appendToNote`) and `writeReport: true` also
  saves a report note in `Zettelkasten/Reports/`; Copilot chat's catalog sends neither. The
  adapter's `claude` profile was retired 2026-10-23; the profile variable is required, and `openclaw` is its only
  value.
- **Aggregate at the client edge, never by merging daemons.** Each bridge stays owned by its own plugin,
  with its own lifecycle, token and socket (one socket per bridge: a shared socket, broker or multiplexer
  re-proposes the declined merge). Merging them was declined on 2026-08-20 and again on 2026-10-23,
  as was "one plugin owns one port". Also declined, do not re-propose without new evidence: a TTL cache for
  the per-call token read, and a homegrown rotating log file in the adapter.
- **Xcode (2026-11-05, `ops/xcode/README.md`).**
  - **The Xcode lane is TRINC's alone** (operator, 2026-11-05: "entirely for TRINC and not security everything").
    Claude Code builds `Xcode/` from its shell (`xcodebuild`, `swift test`), and a session started in
    `/Users/myhome/TRINC` can also drive Xcode through `xcode`: registered at local scope for this folder only (in
    `~/.claude.json`, never `.mcp.json`, so Xcode's built-in agent cannot see it) and started by Security Everything's
    gated launcher. Open it with `operator-approved-gate arm xcode` (touch), allow the connection once in Xcode, and
    `close xcode` after. Read, build and test tools only (25); no sub-agents. Security Everything sessions cannot load
    an Xcode server: `~/.claude/settings.json` rejects `xcode` from every `.mcp.json`.
  - The Xcode setup's security side lives in `~/Security Everything/xcode-agent/` (moved 2026-11-05; security stays
    out of this repo). That covers the rules for Xcode's built-in Claude Agent and its checks. Two couplings remain:
    - a new server in either `.mcp.json` must also go into that agent's rules there, and its checker FAILs until it does;
    - this repo's machine-local `.claude/settings.local.json` keeps `enableAllProjectMcpServers` false.
- **There is no channel from Claude into the Copilot agent, on purpose**: the agent's backend is driven only
  by the Obsidian renderer, and the Security Bridge (`security-bridge.sock`) has no text-carrying operation. If
  one is ever built, the route chosen is a schema-validated vault inbox, never a network listener.
- **opencode is REMOVED from this Mac (2026-11-28, operator decision: no longer needed at all).** The
  Claude → opencode delegation lane was retired 2026-10-23. On 2026-11-28, after that day's Copilot-agent
  incident (Security Everything `docs/copilot-agent-audit-2026-11-28.md`), Copilot's Agent Mode moved to its
  claude backend and opencode itself went: `OpenCode.app`, `~/.config/opencode`, `~/.local/share/opencode`,
  the vault's `.opencode/` and the Homebrew packages. Do not reinstall it or bring back an opencode backend;
  an opencode binary, one of those folders or a `:4096` listener reappearing is a finding. A links-only
  `<vault>/.opencode/skills` or `.agents/skills` means a Copilot skill still enables opencode or codex: set
  it to `claude` (Copilot-Everything/CLAUDE.md, "Skill links"), then remove the emptied folder.

## Obsidian pipeline lifecycle

Which parts work with Obsidian **closed** (headless or terminal runs) and which need it **open**.

| Touchpoint | Obsidian closed? | Owner | Depends on |
|---|---|---|---|
| Engine run (`run-workflow.js`) | ✅ headless | engine | the operator's `--confirm` (the YubiKey gate was retired 2026-12-04) |
| Run notes into `OpenClaw/<template>/<date> <inputs>/` | ✅ headless, completed + citation-PASS + non-mock only; never a `--customer-run` | engine (`workflow-vault-publisher.js`) | vault folder allow-listed in `config/vault-publish.json` |
| Deliverables copied into the run folder | ✅ with the note write | engine | the sealed bundle |
| `Graph Analysis.md` (deterministic) | ✅ in-process | engine | `Claude/Medical-Zettelkasten-MCP` |
| Prior-research read-back (`obsidian_prior_research`) | ✅ via `vault-search.sock` (since 2026-12-01; Miyo `:8743` before) | engine adapter (`base-mcp.js` `vaultSearchSocketRequest`) | vault-search running; context only, never evidence |
| Full-text read-back fallback | ❌ | vault bridge (`vault-bridge.sock`), served by the launcher's fd-3 pipe | `obsidian-bridge-launcher` 0.2.0+ |
| Research-memory ingest and priors | ✅ (`researchMemory.enabled`) | engine → pack store CLI | a node:sqlite file, `~/.local/share/trinc/research-memory/packs.sqlite` (since 2026-12-01; the Qdrant behind `:6433` before); embedder offline, a cache miss fails loudly |
| Chat bubble (`research_notify`) | ❌ | Command Center | the vault bridge (`vault-bridge.sock`) |
| vault-search indexing of new notes and PDFs | ✅ | launchd `com.trevorrobey.vault-search` | its file watcher plus a 15-minute sweep |
| Zettelkasten linking | ❌, with a catch-up sweep on load | Command Center (its own engine since 2026-12-01) | hosted `copilot-plus-flash`; related notes from `vault-search.sock`, empty while it is down |
| Backfill of runs finished while closed | ✅ `scripts/publish-workflow-to-vault.js --all` | engine CLI | idempotent on `workflow_id` |
| Claude's door (`openclaw-obsidian`) | ❌ (tools answer `obsidian_not_running`) | adapter + Command Center + Viz Studio | the operator's go for a real run |
| Viz Studio renders | ❌, on request only | `trinc-viz-studio` | no run produces visuals automatically |
| Business-context note refresh | ✅ `scripts/render-business-context.js --apply`, **operator-run only** | engine script | `--check` is the drift tripwire |
| Scheduled workflows (Phase 31) | disabled, not deployed | — | — |

One writer per vault write and one folder scheme: the plugin never rewrites a run the engine already wrote
(it checks `artifacts.vault_notes`). Failed, UNVERIFIED and mock runs never reach the vault. Read-back and
memory priors are `context_only` and never count as citations.

## The engine, in brief

The deep dive is `Trevor Robey Intelligence Network Citations/CLAUDE.md`.

- **Run:** `node scripts/run-workflow.js --template <id> --inputs '<json>' --confirm`. `--confirm` is the
  operator's approval for that run: the script hands it to role-router's Phase-15 check as
  `operatorApproved`. The YubiKey `--operator-approve` gate was retired on 2026-12-04 (the flag is accepted
  and ignored). The runner has no `--provider` flag and the role map pins the research roles to
  `claude-code`, so every workflow run is real; the mock lane is `run-research-task.js --provider mock`,
  which never reaches the citation gate.
  From Claude Code, prefer the door: a plugin-dispatched run also gets the post-run chain.
  **A paying client's run is the exception (2026-11-06):** CLI only, with `--customer-run`, so no prior-run
  context goes in and nothing is published or ingested out. Deliver it with `scripts/build-buyer-zip.js`.
- **100% Claude:** analyst and synthesizer on `claude-opus-4-8`; scout (since 2026-12-01, operator decision)
  and everything else on `claude-sonnet-4-6`; every fallback empty. Ollama is not an engine provider.
- **Ten templates** (seven biomedical, three business with `research_profile: business`), one pipeline:
  research → quality check → dataset → package → approve → export. The business lane has **zero live
  runs**; its five tiers are priced in `OFFERINGS.md` (approved 2026-10-23), and booking opens only after
  the first live business run passes the gate.
- **Citation integrity** is the product: every cited id must have been retrieved during the run (floor
  0.75, fail-closed), cited works are retraction-screened (Crossref + PubMed), and every cited PMID, PMCID,
  NCT, ISRCTN, EudraCT and DOI (and PubChem, UniProt and ChEMBL id), with every NCT number the graveyard
  memo and the design benchmark list, is re-resolved against its registry when the report is assembled
  (any UNRESOLVED blocks; 2026-11-16, Tier 2a). Ground truth for copy is
  `SYSTEM-REALITY.md` → "GAP CLOSED"; **never soften this to "grounding only"**.
- **Bundles** also ship deterministic `citation-integrity.md`, `graveyard-memo.md`, `search-coverage.md`
  and the reproducibility manifest. The graveyard memo's amendment-risk band reads "Not available" while
  ClinicalTrials.gov refuses the history endpoint (HTTP 403 since 2026-10-08).
- **Engine role calls are isolated** from the operator's setup (`--tools ""`, `--strict-mcp-config`,
  `--setting-sources ""`, `CLAUDE_CODE_DISABLE_CLAUDE_MDS=1`); re-probe after a Claude CLI upgrade.

## Business identity and customer-facing copy

- **Entity:** Trevor Robey Intelligence Network Citations LLC, a California LLC (filed 2026-05-06,
  approved 2026-06-18, **CA SOS Entity No. B20260217250**). Filing record:
  `Trevor Robey Intelligence Network Citations/00-business-formation/llc/certificate-of-formation.md`.
- **Wordmark:** "Trevor Robey, INC.", where INC = Intelligence Network Citations, a backronym, not a
  corporate suffix. Customer-facing material carries: *"Trevor Robey, INC. is the wordmark of Trevor Robey
  Intelligence Network Citations LLC, a California limited liability company."* (Cal. Corp. Code
  §17701.08(e) bars "Inc." in an LLC's name; Cal. Bus. & Prof. Code §17910.5(a) is why the disclosure is
  required.) Domain `trevorobeyinc.com`, contact `trevor@trevorobeyinc.com`, slug `trevor-robey-inc`.
- **Tagline:** *Every citation, checked. Every risk, named. In days, not weeks.* **Elevator** (canonical,
  `OFFERINGS.md:5`): *Citation-traced biomedical due diligence for biotech investors and pharma BD. Five
  days. Every cited paper and trial checked twice, against the evidence retrieved and at its registry,
  with retractions screened and anything unconfirmed flagged. Audit trail included.* Both chosen by the
  operator on 2026-11-15. "Zero hallucinations" (retired 2026-07-13) and "Every claim, sourced." (false
  as worded: no sentence-level support check exists) must not come back.
- **Prices and offers come only from `OFFERINGS.md`.** Never compute, round or invent one.
- **Engine credit:** "Powered by OpenClaw", the open-source agent framework, not a brand the operator owns.
  The homebrew `openclaw.ai` consumer assistant is unrelated.
- **Posture:** research artifacts only, not clinical decision support; no PHI; no autonomous publishing,
  posting, logging in or purchasing. Full disclaimers in `NOTICE.md`.
- **Never shipped:** Qwen2.5-7B-Instruct, OpenBioLLM-Llama3-8B, any downloaded model weights.
- **AWS seller account `833390816446`** is reached through IAM Identity Center SSO with a YubiKey. The AWS
  API MCP server is `ReadOnlyAccess` and cannot change anything; consequential seller work is the
  operator's, with explicit per-action approval
  (`03-platforms/aws-data-exchange/account-access.md`).

## Security

Security work goes through the global `security-orchestration` skill, with CrowdStrike Falcon as one
coordinated unit and the offline docs at `~/Security Everything/crowdstrike-docs/` first.

- **Read-only recon first, then strict propose-only:** every console-changing Falcon action needs an
  explicitly typed, per-item authorization. "Go" never authorizes a mutation.
- **Never weaken Falcon Custom-IOA rule 1.** Infra security only; no PHI anywhere.
- Restricting the plaintext loopback upstreams to the proxy's UID is **closed as unbuildable** (everything
  runs as UID 501 and pf skips `lo0`); the compensating control is the Monitor-only Falcon group
  "Mac - Loopback Upstream Watch". Do not re-propose pf/UID vehicles. Since 2026-12-01 no TRINC plaintext upstream
  is left for it to watch (SearXNG's `:8890` was the last); retargeting or retiring its entries is Security
  Everything's call.
- **Bridges refuse browser traffic before auth** (2026-10-24; ARCHITECTURE.md §5 "Browser guard"), kept
  on the sockets as defence in depth: any `Origin`, any `Referer` and a `Sec-Fetch-Site` other than `none`
  get 403. Never add CORS headers back to the three bridges. A bridge client is a program that can dial a
  Unix socket (Node `http` with `socketPath` and a pinned `createConnection`), never a page-level `fetch`,
  Obsidian's `requestUrl` or Node's global `fetch`, none of which can reach a socket. On a socket the guard
  skips its Host check (there is no port; Node sends `Host: localhost`, or `localhost:80` with the pinned
  connection), so never put a TCP-to-socket forwarder (`ssh -L`, `socat`) in front of a bridge. Never refuse
  on `Sec-Fetch-Mode`/`-Dest` either. The three guard copies must stay byte-identical (`verify.sh` checks).
  Merging the bridges onto one port or one socket to "shrink the attack surface" was assessed on 2026-10-24
  and gains nothing: each is private and token-gated.

### Argv hygiene

Falcon rules match the command line, and with `zsh -c` a heredoc body is part of it, so writing *about*
a forbidden pattern looks the same as running it (a doc write was killed for exactly this on 2026-08-14).
The fix is always on the writer's side; never weaken or exclude a Falcon rule.

- File contents go through the Write/Edit tools, never a Bash heredoc, `echo` or `printf`.
- Commit messages go through `git commit -F <file>` (written with Write), never inline `-m`.
- Search patterns that quote trigger tokens go in `grep -f <patternfile>`.
- Anything a watcher must say goes through stdin, never argv.
- On a collision, fix the caller; never add an exclusion for `git`, `zsh` or an agent binary.

## HTTPS-only invariant (non-negotiable)

Every TCP listener owned by code in this repo is **HTTPS**, with no plaintext fallback of any kind: no
env-var escape hatch, no "try TLS then degrade", no `tls ? https : http` ternary, no silent `null` on a
certificate read. **When a certificate or key fails to load, fix the configuration** (regenerate the mkcert
pair, fix env propagation or paths); the code must throw a useful error and refuse to listen.

- **Forbidden shapes** (caught by `scripts/lint-transport-monorepo.sh`): `http.createServer(` binding a TCP
  host:port (Unix sockets and named pipes are exempt via its `LEGITIMATE_NON_TCP` list), any
  `*_TLS_DISABLE` check, TLS-or-plaintext ternaries, `if (!tls) return null`.
- **Copy this pattern** for a new TCP listener: `git show 057ad85:Copilot-Everything/scripts/searxng-tls-proxy.mjs`
  (one file, throws on a certificate failure, no plaintext path). It was deleted on 2026-12-01 when SearXNG moved
  to its Unix socket, and no TCP listener of this repo remains: a new local service should serve on a socket
  instead. `httpTransport.ts`, the pattern before it, was deleted on 2026-11-24 with the bridges' TCP transport;
  `miyo-tls-proxy.mjs` went with Miyo on 2026-12-01.
- **Unix sockets are the other sanctioned transport, and the only one the three bridges, vault-search and SearXNG
  use** (2026-11-24, bridges-uds; SearXNG since 2026-12-01). They serve plain HTTP/1.1 on a 0600 socket in the 0700
  run directory through one helper kept byte-identical in three files
  (`Claude/obsidian-command-center/src/bridge/uds-listener.ts`,
  `Claude/obsidian-viz-studio/src/bridge/uds-listener.ts`,
  `Copilot-Everything/bridges/obsidian-copilot-bridge/src/server/udsListener.ts`; `verify.sh` compares them),
  the only files in those packages that may call `http.createServer`; they are on `LEGITIMATE_NON_TCP`.
  vault-search bundles that helper; SearXNG, a Python server, runs its rules as a port
  (`Claude/searxng-search-mcp/searxng/searxng-uds.py`, which `verify.sh` checks binds only `AF_UNIX`).
  Clients go through one wrapper (the byte-identical `bridges-uds client v1` block in five files, the SearXNG
  connector's `src/searxng-socket.js` among them, or the
  Copilot fork's `udsClient.ts`) that validates the exact path it sends and pins the connection with
  `createConnection: () => net.connect({ path })`, never an `agent` option: Node turns an empty or undefined
  `socketPath` into plaintext TCP to `localhost:80`. A bridge that cannot secure its directory chain or socket
  throws a stable `UdsListenerError` code and refuses to listen; nothing falls back to TCP.
- **Guards:** `npm run lint:transport` in `Copilot-Everything/bridges/obsidian-copilot-bridge`,
  `Claude/obsidian-command-center` and `Claude/obsidian-viz-studio` before committing a bridge change;
  `bash scripts/lint-transport-monorepo.sh --strict` across the repo; `bash ops/tr-suite/verify.sh` for the
  byte-identity of the helper copies and the client block.
- **The only plaintext carve-out** is the Claude Browser pane (`mcp__Claude_Browser__*`, `cb` gate), which
  talks to its own local browser over loopback. Claude in Chrome, the second browser surface since 2026-11-18
  (Chrome Profile 2 only, one site per `cic` arm), gets none. Computer-use is
  disabled; if it is ever re-enabled, add it here in the same change.
- **Third-party loopback services**: none is left on TCP. SearXNG, the last one behind a single-file TLS proxy,
  moved to its Unix socket on 2026-12-01, and its proxy, the proxy's unit and `install-tls-proxies.sh` were deleted
  (the Miyo and Qdrant proxies went with Miyo the same day; Ollama and its `:11435` proxy were removed 2026-11-12, as
  were LM Studio, Goose, Mistral Vibe and the local "Trevor" model; opencode, the last non-Claude agent platform,
  went on 2026-11-28). `~/.local/share/trevclaw-tls-proxies/` stays: Security Everything stages its
  `wazuh-indexer-tls-proxy.mjs` there. A third-party service that only speaks plaintext TCP needs a decision
  before it lands: a socket if it can bind one, else a proxy built from the pattern above.

## TLS

mkcert certificates at `~/.local/share/mkcert/localhost.pem` (valid for `localhost` and `127.0.0.1` until
2028-07-07); the CA root is `~/Library/Application Support/mkcert/rootCA.pem`, trusted in the System
Keychain. Every Node process that dials an HTTPS loopback service (LLM Guard on `:8000`) needs
`NODE_EXTRA_CA_CERTS` pointing at that root. A client of the bridge sockets, `vault-search.sock` or `searxng.sock`
needs none: there is no TLS on a socket (the searxng-search registrations dropped the variable on 2026-12-01).
Never delete the leaf pair. Security Everything's Wazuh indexer TLS proxy
(`~/.local/share/trevclaw-tls-proxies/wazuh-indexer-tls-proxy.mjs`, on `127.0.0.1:9243`) loads it, Security
Everything's obsidianwatch watches both files, and the engine's bridge server (`openclaw-bridge/bridge/server.ts`)
defaults to it when started. Security Everything's registry proxy on `:8893` loaded it too, until its retirement on
2026-12-01 (SE `c5702b96`). (The vault bridge's `miyo_search_context` asks `vault-search.sock` since 2026-12-01 and
needs no CA; the launcher's `caCertPath` setting is now unused by it.)

## Health checks

```bash
node /Users/myhome/TRINC/ops/tr-suite/uds-health.mjs     # the three bridge sockets, searxng.sock and vault-search.sock (its /v0/health); one line each, never a token
/opt/homebrew/bin/node /Users/myhome/.local/share/trinc-vault-search/app/dist/cli.mjs health   # vault-search over its socket
bash /Users/myhome/TRINC/ops/tr-suite/verify.sh
cd "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations" && bash scripts/verify-phase29-policy.sh
```

`uds-health.mjs` derives each socket path from the home directory, so a bridge check never puts a socket path (or
`curl`) on a command line. With Obsidian open, `node /Users/myhome/TRINC/ops/tr-suite/bridge-guard-live-check.mjs`
also proves the browser guard on each socket and that nothing listens on TCP 8798-8800.

## Retired

What must not come back is the "Retired" table in [`ARCHITECTURE.md`](ARCHITECTURE.md). The old deletion
log is [`docs/history/claude-md-deletion-log.md`](docs/history/claude-md-deletion-log.md); every path removed
in the 2026-10 reorganization, with its restore command, is in
[`ops/reorg/2026-10-cleanup-manifest.md`](ops/reorg/2026-10-cleanup-manifest.md).

## Browser Session History

Entries live in [`docs/history/browser-sessions.md`](docs/history/browser-sessions.md) (newest at top,
format and rules at its head). Per the global `~/.claude/CLAUDE.md` rule, a session that uses the Claude
Browser pane or Claude in Chrome non-trivially prepends one entry there. Security-console sessions log in
`~/Security Everything/docs/browser-session-history/`.
