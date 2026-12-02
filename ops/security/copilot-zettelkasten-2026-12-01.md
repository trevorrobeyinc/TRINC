# Copilot's Claude agent gets the Zettelkasten tools: the `copilot-zettelkasten` lane (2026-12-01)

**Status: DEPLOYED 2026-12-02T01:14Z and verified in a live agent chat; the append-to-note addendum (below) is built
and tested, its deploy pending.** Asked by **the operator** in My Digital Garden ("bundle the zk_* tools to be
used as a skill within copilot agent"), after `zk_serendipity` worked in Copilot chat but not in the agent. Decided by
the operator the same day, in the approval dialog of the TRINC side session that built it:
- report notes: **"Allow report notes"** (Command Center's bridge gains `writeReport`);
- model spend: **"Gate + ask on big runs"** (sub-agents never; a Ralph loop only `zk_vault_health`; the skill asks before
  the pipeline or a run over several notes);
- call timeout: **"Follow chat's setting"** (Copilot's own command-center `timeoutMs`, one knob for chat and agent);
- deploy: **"Deploy after gate lands"**.

Commits are YubiKey-signed and pushes are the operator's. The gate half lives in `~/Security Everything` (below).

## Why a lane was needed

Copilot chat calls `command-center.sock` itself, so the seven `zk_*` analyses work there. Agent Mode runs on Copilot's
claude backend (since 2026-11-28), which receives only what Copilot attaches in code plus Claude Code's own
configuration. Claude's door, `openclaw-obsidian`, forbids every zk tool by design (`FORBIDDEN_ON_OPENCLAW` in
`Copilot-Everything/bridges/obsidian-stdio-adapter/scripts/test-profiles.mjs`), and `copilot-video` (2026-11-29) carries
only the two video tools. So the agent had no route to the zk tools, and the fix is a lane of its own, the copilot-video
way, not a wider door.

## The decision

- **The lane.** Copilot's claude backend attaches a second server it builds in code, `copilot-zettelkasten`
  (`Copilot-Everything/repos/obsidian-copilot-mcp-v4/src/agentMode/backends/claude/claudeZettelkastenMcpServers.ts`):
  the deployed `openclaw-stdio-proxy.mjs` on Command Center's socket, with `OPENCLAW_BRIDGE_TOOLS` = `zk_serendipity`,
  `zk_cross_domain`, `zk_echo_chamber`, `zk_semantic_linker`, `zk_orphan_rescue`, `zk_vault_health`,
  `zk_full_pipeline`, and the token read at every call from the socket's 0600 token file (`OPENCLAW_BRIDGE_TOKEN_FILE`),
  never env or argv: the Agent SDK writes `mcpServers` onto the claude command line. Both lanes come from one builder,
  `commandCenterLane.ts`; `claudeVideoMcpServers.ts` keeps its exports and its tests unchanged. The agent sees
  `mcp__copilot-zettelkasten__<tool>` while Copilot's MCP is on and its `command-center` server is enabled on `uds`.
- **The call timeout.** The proxy's silence limit was a fixed 8 s, and the bridge answers a call only when the analysis
  has finished: the operator's 07:00 `zk_serendipity` took 7.8 s, and `zk_full_pipeline` can take minutes. The proxy
  gained `OPENCLAW_BRIDGE_CALL_TIMEOUT_MS` (whole milliseconds, 1000 to 1800000, else it refuses to start), applied to
  `tools/call` only; `tools/list` keeps 8 s and its retry loop, and an unset variable changes nothing for copilot-video
  or the ACP backends. The zk lane derives it from the command-center server's `timeoutMs` (180000 today).
  Claude Code itself is no limit here: its default tool-call timeout is 1e8 ms, and its idle cut for a stdio server
  is 30 min (`CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT`, read from the 2.1.332 binary).
- **Report notes.** Every zk tool on Command Center's bridge takes `writeReport: true` (default false): one report note
  in `zkReportsFolder` (`Zettelkasten/Reports/` by default), named as the `zk-*` palette commands name theirs
  (`<analysis> <note> <date>.md`, `Pipeline <note> <date>.md`, `health vault <date>.md`), a same-day rerun replacing it.
  One writer for both, `Claude/obsidian-command-center/src/zettelkasten/reports.ts`. The bridge refuses `writeReport`
  without `notePath` before any model call, and a failed write returns the analysis with `reportError`. The engine's
  own `writeReport` option stays false, as before.
- **Copilot chat stays read-only.** The fork's `src/mcp/catalog.ts` leaves `writeReport` out on purpose (comment beside
  the zk entries): zod strips the key, so chat's zk calls write nothing and `isMutating: false` stays true under every
  `confirmationPolicy`. Adding it there means marking those entries mutating, which hides them under `read_only_only`.
- **The skill.** `My Digital Garden/copilot/skills/zettelkasten-analysis/SKILL.md` (`copilot-enabled-agents: claude`,
  description 904 of 1024 characters, parsed with the fork's own `yaml`) tells the agent when to call which tool, to ask
  before `zk_full_pipeline` or a run over several notes, to use `writeReport` only when the user asks to save, and that
  serendipity, cross-domain and echo-chamber suggestion scores are search ranks (1/rank from vault-search's plain
  search), not confidence. The operator's own 07:00 chat showed the misreading: a "Confidence" column of 0.50, 0.33,
  0.25 and 0.20.
- **The gate, first** (Security Everything, worktree `.claude/worktrees/copilot-zk-gate`, branch
  `worktree-copilot-zk-gate`). `session-gate/hook/pretooluse-gate.py`: MATCHER gains `mcp__copilot-zettelkasten__`; a
  pure `_copilot_zk_denial` bars sub-agents from all seven, refuses any other tool under the prefix to every session
  (`_COPILOT_ZK_TOOLS`), and under a Ralph loop bars every tool but `zk_vault_health`, which is barred too when its input
  asks for `writeReport`. No session scope, as for copilot-video: Copilot's Default mode asks before each MCP call.
  `copilot-agent/` checks the deployed build for the new server the way it checks `copilot-video`.

## Declined

- **Loosening the door.** `openclaw-obsidian` keeps its forbidden list and `npm run test:profiles` stays green. The door
  is Claude Code's lane and makes no vault writes; zk tools would add model spend and, now, report writes to it.
- **Widening `copilot-video`'s allowlist.** One server per purpose keeps the gate's pins separate: the video lane's
  Ralph bar and pin are not the zk lane's, and a widened video pin would let a later build slip tools in under it.
- **A merged server, broker or second socket.** Each lane is the same proxy on Command Center's one socket; no daemon is
  added (root `CLAUDE.md`, "Aggregate at the client edge, never by merging daemons").
- **A fixed zk timeout.** Offered as "Fixed 10 minutes"; the operator chose chat's setting, so one knob serves both.
- **`writeReport` in chat's catalog.** See above; chat saves results with `obsidian_create_note` as before.

## Verified (2026-12-01, before the deploy)

- Proxy: `node --test test/` 22/22 (4 new: a call past 8 s, a call cut at its own limit and never retried, `tools/list`
  keeping 8 s, the spawn bounds).
- Command Center: `npm test` 320 pass, 1 todo, 0 fail (4 new for `reports.ts`); `tsc` shows only the 4 known errors;
  `lint:transport` OK; build OK.
- Fork: jest for the whole claude backend, the SDK process and the catalog 153/153, the lane suites included (the video
  tests unchanged); `npm run build` OK; prettier clean; eslint 0 errors (its `node:*` import warnings are the pattern
  the claude backend already had, since it spawns the CLI).
- The timeout mapping (`zettelkastenCallTimeoutMs`, written by Claude on the operator's "You write it"): an unusable
  `timeoutMs` takes chat's own 20 s fallback, values are rounded to whole milliseconds and held between the proxy's
  8 s default and its 30-minute ceiling; pinned by `claudeZettelkastenMcpServers.test.ts`.
- Security Everything (worktree copy): `--self-check` OK; `session-gate/selftest.sh` 376/0 (11 new, 16k);
  `mcp-gates/selftest-gate.sh` 279 pass, 0 fail, 9 skipped (hook-to-gate rows that run only once applied; the same
  run against the live hook fails exactly the 9 new zk rows); `copilot-agent` suite 109/0 and 11 of 11 hand mutants
  killed; `se-lint` exit 0 (3 old LOW findings); `semutate.py --changed` at the commit hook's cap 8: 8 mutants, 7
  killed, 1 crashed, 0 survived; at cap 40: 15 mutants, 14 killed, 1 crashed, 0 survived.

## Landing order, and what is still open

1. **Done:** the operator's signed SE commit `cdf1207b` (signature G), fast-forwarded into SE's main, and `install-hook`
   added `mcp__copilot-zettelkasten__` to `~/.claude/settings.json`'s matcher (backup
   `settings.json.bak-session-gate-20261201T164324`). `gatewatch check --no-emit` then showed exactly
   `GATE_CODE_MODIFIED` (the hook) and `HOOK_MATCHER_CHANGED`, nothing else. **Open:** the operator's reseal,
   `gatewatch baseline --reseal` chained with a kickstart of `com.trevorobey.gatewatch.watch`.
2. Then TRINC deploys Command Center and Copilot with `ops/tr-suite/deploy.sh` (obsidianwatch: two critical
   `protected_plugin_changed` findings until the operator blesses), the operator toggles both plugins, and a new agent
   chat runs `zk_serendipity` on a note.

## Deployed and verified live (2026-12-02T01:14Z deploy, the operator's test chat at 17:23 local)

After the operator's reseal (gatewatch clean), `deploy.sh --build --apply command-center copilot` (backups
`~/.claude/backups/tr-suite/20261202T011426Z/`), the operator's obsidianwatch bless, and the operator's test: a new
Agent Mode chat (claude backend) ran `zk_serendipity` on [[Predictive AI]] read-only, 18 notes in about 7 s
(transcript `copilot/copilot-conversations/agent__run_zk_serendipity_on_the_note_in_context@20261201_172350.md`).
Before it, the deployed proxy listed exactly the seven tools from the live bridge, each with `writeReport`, and the
landed hook passed all five live probes. This deploy also shipped Copilot's pending rollout to My Digital Garden
(`61ad73f`'s per-vault framing switch and the vault-search Miyo client).

## Addendum, same evening: the note analyses append to the analyzed note

Decided by the operator after the test (dialog): **"Tool appends"**, on **"Every run"**, for **"All note analyses"**,
and fix the three things the test chat found.
- **`appendToNote`** on the six note analyses (not `zk_vault_health`): Command Center appends a dated
  `## Zettelkasten: <analysis> (local date time)` section, the analysis with its headings moved two levels down and
  its suggested links listed without score numbers, to the analyzed MARKDOWN note in one `vault.process`
  (`zkNoteSection`, `zkSectionLinks`, `appendZkSection` in `reports.ts`). Default on; `appendToNote: false` turns it
  off; with only `noteContent`, or a PDF, it is skipped and the reply says so (`appendSkipped`), and an explicit
  `true` there is refused before any model call. The reply carries `appendedTo` or `appendError`.
- **Copilot chat stays read-only:** the catalog's six note entries send `appendToNote: false` (and zod still strips
  `writeReport`), pinned by `catalog.test.ts`.
- **No gate change was needed:** only the six note analyses take `appendToNote`, a Ralph loop is already refused all
  six, and sub-agents all seven. `zk_vault_health`, the one tool a loop may call, has no note to append to.
- **Engine fixes** (`zettelkasten-service.ts` `extractSuggestions`): the analyzed note is never suggested as a link to
  itself, and a rationale is the hit's text without its front matter, through `engine/excerpt.ts`, now shared with the
  linker's "Semantic Connections" list.
- **The vault's `AGENTS.md`** lists `copilot-zettelkasten` in "What you can reach", its hard boundary 1 and "Status",
  and no longer calls the zk tools chat-only (the test chat flagged it). The skill says the note analyses append by
  default.
- Verified: Command Center 325 pass, 1 todo, 0 fail (5 new); `tsc` only the 4 known errors; build OK; the fork's MCP
  and claude suites 160/160.

## What would reverse it

An operator decision to take the zk tools away from the agent: drop `claudeZettelkastenMcpServers` from the claude
descriptor, remove the gate's prefix and pin in the same release, and leave this record as the tombstone. A zk tool
appearing on `openclaw-obsidian`, or a third lane added without a gate release first, is a finding.
