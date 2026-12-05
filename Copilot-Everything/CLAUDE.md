# Copilot-Everything

The Obsidian Copilot side of the stack: the vendored Copilot plugin fork, the canonical vault bridge
(Unix socket `vault-bridge.sock`), the stdio adapter that is Claude's one door, the Copilot agent's proxy,
and the HTTPS proxies for the third-party loopback services. Current facts only (slimmed 2026-10-23; the
previous text, including the 2026-08-12 fork-wipe and port records, is
`git show 2077e79:Copilot-Everything/CLAUDE.md`). Ports, the bridge sockets and the repo-wide invariants
are in the root [`../CLAUDE.md`](../CLAUDE.md). The three bridges left loopback TCP and mkcert TLS on
2026-11-24 (bridges-uds; record:
[`../ops/security/bridges-uds-2026-11-24.md`](../ops/security/bridges-uds-2026-11-24.md)): each serves
the same routes on a 0600 socket in the 0700 run directory `~/.local/state/trinc/run/`.

## Components

| Component | Location | Port or socket | Role |
|---|---|---|---|
| Copilot plugin fork | `repos/obsidian-copilot-mcp-v4` | — | Upstream obsidian-copilot **4.0.0** plus an MCP client module, deployed as plugin id `copilot`. A catalog of 45 MCP tools (`src/mcp/catalog.ts`) reaches the three bridge sockets through `src/mcp/udsClient.ts` (Node `http` over the socket, desktop only); no server has a TCP path. Chat defaults to hosted `copilot-plus-flash`; agent mode runs on Copilot's claude backend (since 2026-11-28, when opencode was removed from this Mac). |
| Canonical vault bridge | `bridges/obsidian-copilot-bridge` | `vault-bridge.sock` | The multi-client vault daemon, spawned by the `obsidian-bridge-launcher` plugin as `dist/index.js --transport=uds`. **One backend**: the launcher's fd-3 pipe into `app.vault` (`launcherIpc`, since 2026-11-25), with no fallback; the Local REST API backend is retired and its plugin was permanently deleted on 2026-11-28. `/mcp/tool`'s optional `backendHint` names the only backend, `"launcherIpc"`. Plain HTTP/1.1 on its Unix socket, with bearer token and replay guard; no TCP listener and no TLS. |
| Stdio adapter | `bridges/obsidian-stdio-adapter` | — | One client, one profile (required): `openclaw` is **Claude's one door** (the Command Center and Viz Studio sockets, see its README). The `raycast` profile was retired on 2026-11-21 with Raycast, and `claude` on 2026-10-23; both refuse to start. |
| Copilot agent proxy | `bridges/openclaw-stdio-proxy` | — | Deployed inside the copilot plugin; carries an agent's tool calls to one bridge socket (`OPENCLAW_BRIDGE_SOCKET`). The token comes from `OPENCLAW_BRIDGE_TOKEN` (the ACP backends), or from `OPENCLAW_BRIDGE_TOKEN_FILE` for the claude backend, whose server config sits on argv. That file must be the socket's own token file. It is read at every call and refused unless it is a regular file owned by the operator that group and others cannot read. `OPENCLAW_BRIDGE_TOOLS` (comma-separated) limits the proxy to the listed tools: `tools/list` is trimmed, and any other call is refused locally (-32602). Unset passes everything; empty allows nothing. A request may stay silent for 8 s; since 2026-12-01 `OPENCLAW_BRIDGE_CALL_TIMEOUT_MS` (whole milliseconds, 1000 to 1800000, else the proxy refuses to start) sets the limit for `tools/call` only, which the claude backend's zk lane takes from Copilot's command-center `timeoutMs`; `tools/list` keeps 8 s and its retries. |
| HTTPS proxies | — (none left) | — | Retired. SearXNG's proxy (`scripts/searxng-tls-proxy.mjs`, `:8891` in front of `:8890`) and its installer `scripts/install-tls-proxies.sh` were deleted on 2026-12-01, when SearXNG moved to its own Unix socket `searxng.sock` (root `CLAUDE.md`, record `../ops/security/searxng-uds-2026-12-01.md`; the files are in `057ad85`, the TCP-listener pattern of record). The Miyo (`:8743`) and Qdrant (`:6433`) proxies were removed with Miyo the same day, the Ollama proxy (`:11435`) on 2026-11-12 with Ollama itself. |

## The fork: rules that keep it alive

- **Pin above upstream.** The manifest says `99.4.0`, with the real base in `upstreamBase: "4.0.0"`.
  Obsidian offers an update only when the registry version sorts higher, so a pin *equal* to upstream (as
  `3.3.3` was) gets overwritten the day upstream releases: that happened on 2026-08-12. Never pin to the
  upstream version again. `.obsidian/community-plugins-versions.json` is not a usable pin.
- **`data.json` survives plugin updates**, so a wiped fork keeps its MCP configuration; only the code that
  reads it disappears. Since 2026-11-24 the fork converts its bridge entries there to transport `uds` on
  load (idempotent, saved with the normal settings save, tokens and every other field kept, each change
  listed in Diagnostics); an `http` entry it cannot convert is reported and never dialled.
- **Re-syncing with upstream** means re-applying the MCP module: `src/mcp/*` and
  `src/settings/v2/components/McpSettings.tsx`, seven hooks in `src/main.ts` (see UPSTREAM.md's main.ts
  row), the `McpSettings` type in `src/settings/model.ts`, the `mcp` block in `src/constants.ts`, the MCP
  tab in `SettingsMainV2.tsx`, and the `providerId` / `removeByProvider()` / `replaceByProvider()`
  additions in `src/tools/ToolRegistry.ts`.
  Upstream uses Zod v4, where `z.record(value)` must be `z.record(key, value)`. The fork's identity and sync
  rules are in `repos/obsidian-copilot-mcp-v4/UPSTREAM.md`.
- **The dev lane uses the official plugin id `copilot`** (`scripts/dev-build.sh`, `dev-deploy.sh` stage the
  build into `deploy/obsidian/plugins/copilot` for the dev vault). Production deploys go through
  `ops/tr-suite/deploy.sh` only.
- **Skill links: `claude` only, in every vault (2026-12-01).** Each managed skill's `SKILL.md` lists the
  backends it is linked to (`metadata.copilot-enabled-agents`), and the fork links it into each listed
  backend's folder: `.claude/skills`, `.agents/skills` (codex), `.opencode/skills` (opencode). The built-in
  skills ship with `claude, codex, opencode` (`src/agentMode/skills/builtin/`), so a vault's first enable
  creates the `.agents/` and `.opencode/` link folders, though neither backend is installed here. Set every
  skill to `claude` (Settings → Copilot → Skills, or that one line); the next reconcile removes the other
  links (`skills/reconcile.ts`), and an upgrade keeps the vault's choice (`preserveEnabledAgents` in
  `seedBuiltinSkills.ts`). Only a brand-new built-in skill arrives with all three again. Both vaults are
  `claude` only; a skill change is an obsidianwatch `skill_doc_changed` (medium) until the bless.

## What the Copilot agent can call

Through the Command Center socket, the agent's catalog includes the vault tools, the `obsidian_openclaw_*`
engine suite (start, watch, cancel and read runs, artifacts, delivery evidence, citation integrity, feed
stats), the 7 `zk_*` analyses and the 2 `video_pipeline_*` tools; through the Viz Studio socket, the 12
`viz_*` tools. Activation is configuration, not code: list the names in the server's `enabledToolNames` and enable the matching
`mcp_command-center_*` / `mcp_viz-studio_*` ids for the agent. Through this catalog the `zk_*` analyses write
nothing to the vault (`zk_full_pipeline` can take minutes, so size the server timeout): Command Center's bridge
takes `writeReport: true` since 2026-12-01, but `src/mcp/catalog.ts` leaves it out on purpose, and its six note
entries send `appendToNote: false` (the bridge appends to the analyzed note by default), so chat's zk entries stay
read-only and `isMutating: false` under every confirmation policy. Never exposed, by design: dataset
missions, interaction logs, release and token scripts, feed rebuilds, and the delivery-evidence rebuild
mode. Since 2026-12-04 a real-provider engine call starts a real run at once: the engine's YubiKey
operator-approve gate, and its `operator_gate_*` refusals, were retired that day.

**On the claude backend** (Agent Mode since 2026-11-28), none of that catalog reaches the agent. Only the
ACP backends received it. The claude backend receives Copilot servers built in code, not configuration, each
the proxy on Command Center's socket under its own name and `OPENCLAW_BRIDGE_TOOLS`, from one builder
(`src/agentMode/backends/claude/commandCenterLane.ts`):
- `copilot-video` (2026-11-29, operator decision; `claudeVideoMcpServers.ts`): `video_pipeline_run` and
  `video_pipeline_status`, the agent seeing `mcp__copilot-video__<tool>` and nothing else;
- `copilot-zettelkasten` (2026-12-01, operator decision; `claudeZettelkastenMcpServers.ts`; record
  `../ops/security/copilot-zettelkasten-2026-12-01.md`): the seven `zk_*` analyses, with
  `OPENCLAW_BRIDGE_CALL_TIMEOUT_MS` from the command-center server's `timeoutMs`. Deployed 2026-12-02 and verified in
  a live agent chat. Here each note analysis appends a dated section to the analyzed note by default
  (`appendToNote`, operator decision the same evening), and `writeReport: true` also saves a report note in
  `Zettelkasten/Reports/`; the vault skill
  `copilot/skills/zettelkasten-analysis` tells the agent when to call which tool, to ask before the pipeline or a
  run over several notes, and that serendipity, cross-domain and echo-chamber scores are search ranks (1/rank).

Both appear only while Copilot's MCP is on and its `command-center` server is enabled on transport `uds`.
Each lane's tool list here is its whole allowlist: widening a lane means changing that list (Security
Everything's gate hook, which pinned the same names as `_COPILOT_VIDEO_TOOLS` and `_COPILOT_ZK_TOOLS`, was
retired on 2026-12-04). Everything else the claude agent can call
comes from Claude Code's own configuration, which loads because Copilot sets no `settingSources`:
- the door (`openclaw-obsidian`, at local scope for the vault folder);
- the user-scope servers;
- the claude.ai connectors.

In Copilot's Default mode each of those MCP calls asks first.

**Per-vault exclusions (2026-12-01, operator decision).** `agentMode.backends.claude.excludedMcpServers` in a
vault's Copilot `data.json` hides the named servers from that vault's claude agent. Each name becomes a
server-wide `mcp__<name>` disallow rule (`ClaudeSdkBackendProcess`), so the server still starts but none of
its tools reach the model.
- **TRINC vault:** business-only. It excludes `firewalla`, `klsense-btt`, `phone-gate` and `sudo-gate`
  (Security Everything's operations tools) and, since the evening of 2026-12-01 (operator decision),
  `perseus-vault`: the global memory is machine-wide, and business memory goes only to `perseus-business`,
  which the agent still loads from the repo's `.mcp.json`. (The gate hooks and the YubiKey gates were retired
  with Security Everything on 2026-12-04.)
- **My Digital Garden:** excludes nothing.
- **Claude Code sessions:** untouched.

The setting has no UI. Write it only while that vault's Copilot is not loaded: Copilot never re-reads
`data.json` while it runs, and saves its in-memory copy back over the file. The guarded writer
`~/.local/share/trinc-rollback/apply-trinc-vault-copilot-settings.py` refuses while Obsidian runs; run it with
Obsidian quit, then reopen. A "Claude Code" conversation in the TRINC folder can itself be this vault's Copilot
agent (a child of Obsidian's renderer): switching Copilot off from inside it ends that conversation, and macOS
`pgrep` cannot see Obsidian from there because it skips its own ancestors.

**TRINC vault skill (2026-12-01, operator decision).** `vault-search` (claude only) replaces Copilot's built-in
`miyo-search`. Its source is `../Claude/trinc-vault-search/skill/vault-search/`, copied into the vault's
`copilot/skills/`. The built-in Miyo skills stay off in both vaults:
- `enableMiyoSearchSkill` is false;
- `docProcessorBackend` is `plus`, so `miyo-parse` is never seeded.

## Key paths

- Workspace: `/Users/myhome/TRINC/Copilot-Everything/`. Vault: `/Users/myhome/My Digital Garden`; the
  production plugin folder is `<vault>/.obsidian/plugins/copilot`.
- `Code/` here is a **gitignored symlink** to `/Users/myhome/Code`, the home of the operator's personal
  repos. Never track the link or vendor those repos in.
- Bridge config, holding the auth token (`security.authToken`):
  `bridges/obsidian-copilot-bridge/config/obsidian-cli-mcp.local.json` (gitignored). Since 2026-11-24 a
  `transport.tls` block and a `transport.udsPath` other than the canonical socket are ignored, each with one
  stderr note; an effective `transport.mode` of `http` or `https` is a startup error, and the launcher's
  `--transport=uds` overrides the config.

## The vault bridge contract (`vault-bridge.sock`)

- **Socket:** `<home>/.local/state/trinc/run/vault-bridge.sock`, with `<home>` = `os.homedir()` (never `~`
  or an XDG variable). The run directory is 0700 and the socket 0600, both owned by the operator's uid; a
  looser directory chain is refused, never repaired. Pidfile `vault-bridge.pid` in the same directory,
  rewritten atomically on every start and never deleted (the launcher validates it). There is no TCP
  listener: nothing answers on 8798 any more, and a listener there is a finding.
- `POST /mcp/tool` (authenticated, replay-protected), `GET /healthz`, `GET /metrics`, `GET /mcp/events`
  (the `research` SSE stream the fork's event bridge subscribes to): the same routes and bodies as before.
- Auth with `x-mcp-token`; replay protection with `x-mcp-timestamp`, `x-mcp-nonce` and `x-mcp-body-sha256`.
- **No CA.** A caller of the socket needs no `NODE_EXTRA_CA_CERTS` and no TLS: there is none on the socket.
  The bridge's one outbound call, `miyo_search_context`, goes to vault-search over `vault-search.sock` through
  the helper's `requestOverSocket` since 2026-12-01 (no token, no TLS; Miyo's `:8743` before), so the launcher's
  `NODE_EXTRA_CA_CERTS` is no longer used by it; the bridge no longer calls the Local REST API (`:27124`, retired
  2026-11-25). The dead `probe:miyo` CLI is gone.
- **Browser guard first** (`src/server/browserGuard.ts`, 2026-10-24), kept as defence in depth: an `Origin`,
  a `Referer` or a `Sec-Fetch-Site` other than `none` gets 403 `BROWSER_ORIGIN_REFUSED`. Each refusal
  writes a `BROWSER_REJECT` audit event and increments `browser_rejections_total` in `/metrics`. **The Host
  rule on the socket:** the guard checks Host only when the request arrived on a TCP port (421
  `REQUEST_WRONG_HOST`); on the socket there is no port, so it skips the check. Node sends
  `Host: localhost` over a socket, or `localhost:80` when the connection is pinned with `createConnection`.
- **Callers must be able to dial a Unix socket**: Node `node:http` with `socketPath` and a pinned
  `createConnection` (the byte-identical `bridges-uds client v1` block, or the fork's `udsClient.ts`),
  Python, or the operator's own terminal. Obsidian `requestUrl`, Chromium or page-level `fetch` and Node's
  global `fetch` cannot reach a socket and are never bridge clients. A client goes through one wrapper that
  validates the exact path it sends (Node turns an empty or undefined `socketPath` into plaintext TCP to
  `localhost:80`), checks the directory chain and the socket mode, and never retries over TCP.
- **Socket audit events** (2026-11-24): `SOCKET_LOST` (the published name was removed or replaced; the
  bridge exits 1) and `SOCKET_REFUSED` (a startup refusal, with `errorCode` = the helper's
  `UdsListenerError` code). The rest of the audit vocabulary and its path are unchanged.
- **Dev console tools**, served through the launcher's fd-3 IPC rather than a debugging port:
  `obsidian_dev_console_logs` and `obsidian_dev_console_errors` (read-only ring buffers, always on) and
  `obsidian_dev_console_eval` (off unless "Enable dev console eval tool" is switched on in the Bridge
  Launcher settings; returns `LAUNCHER_IPC_UNAVAILABLE` when the bridge was started outside the launcher).

## Miyo: removed 2026-12-01, replaced by vault-search

Miyo.app, its Claude extension, its browser chat-sync hosts, the `miyo` MCP server and skills, and the `:8743`
and `:6433` proxies are gone (operator decision; record `../ops/security/vault-search-2026-12-01.md`). Vault
search now runs as `vault-search` (`../Claude/trinc-vault-search`), which serves the same Miyo API shapes
(`docs/OFFICIAL_MIYO_CONTRACT.md` stays the contract it follows) on the Unix socket `vault-search.sock`, with no
TCP port. The fork's Miyo integration is upstream code and stays. Since 2026-12-01 its discovery falls back to
`unix:vault-search.sock` instead of plaintext `:8742`, and `MiyoClient` sends that base URL over the socket
through `udsRequest` (UPSTREAM.md, "Modified upstream files"). It reached My Digital Garden on 2026-12-02 (01:14Z,
with the `61ad73f` batch and the zk lane), so **Enable Miyo** may be switched on there; leave **Miyo server URL**
empty so discovery picks the socket.
`scripts/official-plugin-miyo-check.sh` and `official-plugin-force-reindex.sh` checked a live Miyo and now
have nothing to check.

## Raycast (retired 2026-11-21)

Operator decision, 2026-11-21: Raycast is removed from this stack. Both video workflows run from the
Copilot agent: its `copilot-video-download` skill downloads a link with yt-dlp (or `--grab` for a
download only), and Command Center's built-in pipeline (`video_pipeline_run` with the file or folder)
transcribes and summarizes. Retired with it: the adapter's `raycast` profile and `raycast-launch.sh`, and
Command Center's Raycast dispatch path. Do not add a Raycast door, a video tool on the adapter or a
deeplink dispatch back without an operator decision. The one such decision (2026-11-22): Command Center hands
LinkedIn Learning lessons, the school's Kaltura videos and Strayer library films to Downie
(`Claude/obsidian-command-center/CLAUDE.md`, "The Downie hand-off").

- The extension's source stays outside this repo, at `~/Code/raycast-obsidian-bridge-fork`, until the
  operator archives it.
- Its Copilot Plus relay provider (`~/.config/raycast/ai/providers.yaml`) holds the same Copilot Plus
  licence key as Obsidian: that file goes when Raycast is uninstalled.
- The pipeline's run log and run marker keep their old folder on purpose:
  `~/.local/share/raycast-obsidian/` must stay, because `video_pipeline_status` reads it.

## Commands

```bash
cd /Users/myhome/TRINC/Copilot-Everything/repos/obsidian-copilot-mcp-v4 && npm run build    # fork build
cd /Users/myhome/TRINC/Copilot-Everything/bridges/obsidian-copilot-bridge && npm run build   # bridge build
cd /Users/myhome/TRINC/Copilot-Everything/bridges/obsidian-copilot-bridge && npm test && npm run lint:transport
cd /Users/myhome/TRINC/Copilot-Everything/bridges/obsidian-stdio-adapter && npm run test:profiles
node /Users/myhome/TRINC/ops/tr-suite/uds-health.mjs                  # the three bridge sockets, searxng.sock and vault-search.sock; one line each, never a token
node /Users/myhome/TRINC/ops/tr-suite/bridge-guard-live-check.mjs     # browser guard and the TCP tripwire, Obsidian open
bash /Users/myhome/TRINC/Copilot-Everything/scripts/bridge-start.sh    # dev start only (--transport=uds): no launcher pipe, so the six vault tools fail; rebuilds the main checkout's dist/ first; refused while the launcher's bridge holds the socket
```

The health script derives every socket path from the home directory, so no socket path ever goes on a
command line. It needs no CA.

The Obsidian CLI (`/Applications/Obsidian.app/Contents/MacOS/obsidian`, default vault "My Digital Garden")
offers `read`, `create`, `open`, `search`, `daily`, `append`, `move` and `plugin:reload id=<id>`. **It is off by
operator decision** (2026-11-25, reaffirmed 2026-11-29). Its socket `~/.obsidian-cli.sock` serves `eval` and
`dev:cdp` to any process running as the operator. `eval` runs JavaScript inside Obsidian, beside every plugin's
live state and tokens. While the CLI is off, every command answers "Command line interface is not enabled".
Reload a plugin by switching it off and on in Community plugins; never ask for the CLI to be switched on for a
reload.

## Rules

- Keep the launcher-pipe bridge as the production vault lane (commands only from the launcher's
  `src/commandPolicy.ts`) and keep its replay protection; never route vault operations back through the Local
  REST API or any TCP plugin, and never add a fallback to one. **The bridge
  listens only on its Unix socket** (2026-11-24, bridges-uds): no TCP listener, no TCP fallback, and no
  client path that can dial TCP; a bridge that cannot secure its socket refuses to start. **Every TCP
  listener here stays HTTPS-only** (none is left since the last TLS proxy went on 2026-12-01). Run `npm run lint:transport` before committing a
  bridge change: it fails on any server constructor or `.listen(` in `src` outside
  `src/server/udsListener.ts` and `src/server/windowsPipeTransport.ts`, and when either file is missing.
- `src/server/udsListener.ts` is byte-identical with Command Center's and Viz Studio's
  `src/bridge/uds-listener.ts` (`ops/tr-suite/verify.sh` compares them); change all three together.
- Do not merge the Copilot and Claude lanes into one daemon; aggregate per client in the adapter.
- Docs and validation artifacts are part of the contract. Read order for the fork:
  `repos/obsidian-copilot-mcp-v4/UPSTREAM.md`, then `docs/OFFICIAL_DIRECT_MCP_MIYO_RUNTIME.md`,
  `docs/OFFICIAL_PLUGIN_COMPATIBILITY.md`, `docs/OFFICIAL_MIYO_CONTRACT.md`, `docs/MCP_SECURITY.md`.

## Retired here

The backend emulator (`:8789`, and with it the `exact_backend_emulator` mode), the bridge's CLI and
in-process backends, the 3.3.3 fork and its sync scripts, PM2, the outbound `claude-cli-bridge`, the
adapter's `claude` profile and `.mcp.json` `obsidian-bridge` entry, the bridge's `research_publish`, and
(2026-11-24, bridges-uds) the bridges' TCP and mkcert TLS transport: `httpTransport.ts`, `start:https`,
`--transport=https`, the proxy's `OPENCLAW_BRIDGE_URL`, and `scripts/official-plugin-direct-mcp-cutover.sh` and
`scripts/official-plugin-enable-write-mcp.sh`, which wrote an `http://` server and the token into Copilot's
`data.json` (they now refuse to run), and (2026-12-01, with the last Ollama / LM Studio code paths)
`scripts/official-plugin-add-ollama-model.sh`, which wrote an Ollama model on `:11435` into that file. The full list is the
"Retired" table in [`../ARCHITECTURE.md`](../ARCHITECTURE.md).
