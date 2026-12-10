# OpenClaw → TRINC relabel: cutover runbook

Decided 2026-12-02, landed 2026-12-10. The engine was called OpenClaw and credited "Powered by OpenClaw". On
2026-12-02 the operator decided that everything is powered by TRINC: every OpenClaw name in this repo becomes
TRINC, and the dormant OpenClaw-style gateway (`127.0.0.1:18789`, never started) goes. The work was prepared that
day and ported on 2026-12-10 onto the board tip `7002008`. Security Everything and the engine's YubiKey gate had
been retired in between (2026-12-04), so the first plan's Security Everything stages and its gate-scope and
gate-state steps are gone. History, evidence and the sealed deliverable copies keep the old name, because they
record what was true. Provenance is in the engine's `NOTICE.md` ("The engine: TRINC"); the Phase 0 inventory is
the vault note `Zettelkasten/Handoffs/2026-12-02 Gut OpenClaw Phase 0 proposal.md`. The 12-02 prep is saved
outside git in `~/.local/share/trinc-rollback/relabel-2026-12-02/snapshots-20261210/`.

## Name map

| Was | Is |
|---|---|
| "Powered by OpenClaw" | "Powered by TRINC" |
| MCP door `openclaw-obsidian`, tools `obsidian_openclaw_*` | `trinc-obsidian`, `obsidian_trinc_*` |
| adapter profile `openclaw` (`OBSIDIAN_STDIO_PROFILE`) | `trinc` |
| engine folder `openclaw-bridge/`, config `openclaw.json` | `trinc-bridge/`, `trinc.json` |
| env `OPENCLAW_*` | `TRINC_*` |
| bridge token `~/.config/openclaw-command-center/bridge-token` | `~/.config/trinc-command-center/bridge-token` |
| proxy `bridges/openclaw-stdio-proxy`, deployed `openclaw-stdio-proxy.mjs` | `bridges/trinc-stdio-proxy`, `trinc-stdio-proxy.mjs` |
| Command Center setting `openclawPath`, run folder default `OpenClaw` | `trincPath`, `TRINC` (migrated on load by `src/legacy-engine-settings.ts`; a folder the operator typed is kept) |
| vault folder `OpenClaw/`, front matter `openclaw/*`, tag `openclaw` | `TRINC/`, `trinc/*`, `trinc` (sealed copies keep theirs) |
| landing staging `/Users/myhome/openclaw-landing-deploy` | `/Users/myhome/trinc-landing-deploy` |

Plugin ids do not change (`command-center`, `obsidian-bridge-launcher`, `trinc-viz-studio`,
`contextual-wiki-definitions`), and neither do the runtime names that say `trevclaw`.

**Stored values (checked 2026-12-10).** No reader meets an old value it would refuse. The bundle's
`schema_version` has no reader. Research-memory packs are keyed by date, template and run id, never by their
`openclaw` tags or synthesizer version, and a run whose record already names its pack is skipped. Step 3 moves the
vault notes and the run records. No launchd unit or shell profile sets an `OPENCLAW_*` variable.

## Before you start

- No research run in flight, and none until step 6's checks pass.
- Obsidian stays **closed** from step 2 until step 6. With it open, Command Center's on-load backfill would
  republish all 8 runs into `TRINC/` while their notes still sit in `OpenClaw/`, and Obsidian rewrites Copilot's
  `data.json` on quit, which would undo step 3's tool-name migration.

## Cutover

Steps marked **operator** are the operator's: merges into the board branch by rule, pushes because they need the
YubiKey PIN. Claude runs the rest, one step at a time, on the operator's go.

1. Signed commits on `claude/trinc-relabel-2026-12-10`, cut from `7002008`. The gates passed in a
   `git clone --shared` gate clone with the submodule.
2. **Operator.** Quit Obsidian. Check the main checkout, then fast-forward the board branch (the engine runs from it):
   `git -C /Users/myhome/TRINC status --short`
   `git -C /Users/myhome/TRINC merge --ff-only claude/trinc-relabel-2026-12-10`
   A refusal means the board moved past `7002008` (Claude rebases the branch) or a local change overlaps (set
   aside only that file).
3. Move the runs, dry run first, then apply:
   `node /Users/myhome/TRINC/ops/trinc-relabel/migrate-vault-runs.mjs`
   `node /Users/myhome/TRINC/ops/trinc-relabel/migrate-vault-runs.mjs --apply`
   Expect 89 notes (33 sealed left as written, 56 relabelled), 65 links, 8 run records (129 paths). It backs up
   to `~/.local/share/trinc-rollback/vault-runs-<stamp>/` and prints its own undo.
   Then Copilot's tool allowlists, which name Command Center's tools; without this the Copilot agent silently
   loses every engine tool:
   `node /Users/myhome/TRINC/ops/trinc-relabel/migrate-copilot-tool-names.mjs`
   `node /Users/myhome/TRINC/ops/trinc-relabel/migrate-copilot-tool-names.mjs --apply`
   Expect 16 agent tool ids, 16 `enabledToolNames`, 1 display name. It prints counts only (the file holds API
   keys) and keeps a 0600 backup.
4. Deploy (each `deploy.sh` line is a dry run without `--apply`):
   `bash /Users/myhome/TRINC/ops/tr-suite/deploy.sh --build --apply command-center`
   `bash /Users/myhome/TRINC/ops/tr-suite/deploy.sh --build --apply copilot` (it also copies `trinc-stdio-proxy.mjs`,
   which the copilot-video and copilot-zettelkasten lanes run)
   `bash /Users/myhome/TRINC/Claude/searxng-search-mcp/install-connector.sh`
   `bash /Users/myhome/TRINC/Claude/trinc-content-mcp/install-connector.sh`
   The two connectors changed in comments and a README only; re-staging keeps `verify.sh` free of drift. Viz Studio
   changed in one comment and needs no deploy.
5. Registrations:
   - In `/Users/myhome/TRINC/.claude/settings.local.json`, change the `enabledMcpjsonServers` entry
     `openclaw-obsidian` to `trinc-obsidian` (`.mcp.json` arrived with the merge; `enableAllProjectMcpServers`
     stays false, so without this the door never loads).
   - The vault's local-scope registration (Copilot's claude backend). Same node, adapter and `NODE_OPTIONS` as the
     old one (read 2026-12-10); only the name and the profile change:
     `cd "/Users/myhome/My Digital Garden" && claude mcp remove openclaw-obsidian -s local`
     `cd "/Users/myhome/My Digital Garden" && claude mcp add trinc-obsidian -s local -e OBSIDIAN_STDIO_PROFILE=trinc -e "NODE_OPTIONS=--require /Users/myhome/.claude/mcp/loopback-listen.cjs" -- /Users/myhome/.nvm/versions/node/v22.13.1/bin/node /Users/myhome/TRINC/Copilot-Everything/bridges/obsidian-stdio-adapter/index.mjs`
   - `~/.claude/settings.json` `autoMode.environment[27]` names
     `openclaw-bridge/security/credential-broker.js`; change it to `trinc-bridge/…`, or the entry names a file that
     no longer exists.
6. Open Obsidian. Check: Command Center's settings show the engine path and run folder `TRINC`;
   `~/.config/trinc-command-center/bridge-token` exists (0600);
   `node /Users/myhome/TRINC/ops/tr-suite/uds-health.mjs` and `bash /Users/myhome/TRINC/ops/tr-suite/verify.sh`
   report no FAIL; `cd "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations" && node scripts/publish-workflow-to-vault.js --all --dry-run`
   reports `8 skipped`.
7. **Operator.** Push: `git -C /Users/myhome/TRINC push origin claude/board-2026-12-01`
8. Retire the old files to the Trash:
   `mv /Users/myhome/.config/openclaw-command-center ~/.Trash/openclaw-command-center-20261210`
   `mv "/Users/myhome/My Digital Garden/.obsidian/plugins/copilot/openclaw-stdio-proxy.mjs" ~/.Trash/openclaw-stdio-proxy-20261210.mjs`
9. Restart Claude Code in `/Users/myhome/TRINC` and prove the door: `obsidian_trinc_run_workflow` with
   `dry_run: true` through `trinc-obsidian`. A real run starts on the call and spends model capacity, so start one
   only when the operator asks, then watch for `status.post_run_done`.
10. Landing (outward-facing; confirm first): `mv /Users/myhome/openclaw-landing-deploy /Users/myhome/trinc-landing-deploy`.
    The homepage is already current: the hotfix of 2026-12-02 (worker `shy-grass-fccd`, version `3420e9d0`) put
    "Powered by TRINC." live. Optionally, one `wrangler deploy` from the new folder (the `deploy-surface` skill)
    proves the folder still deploys; it should report no new or modified assets. That deploy is outward-facing
    too, so confirm it separately.
11. After:
    - Relabel the `trinc-*` local skills: `openclaw-dispatch` → `trinc-dispatch`, plus `engine-run`,
      `invariant-check`, `deploy-surface`, `first-sale-gate`, `brand-check` (its canon still says "Powered by
      OpenClaw") and `web-surface`. Bump their versions, run `claude plugin update`, then refresh the Drive copy
      `TRINC/Skills-Integrations/trinc-local/`.
    - Re-render the Business Context note (operator-run):
      `cd "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations" && node scripts/render-business-context.js --apply`
    - The vault's own leftovers: work order `Zettelkasten/Handoffs/2026-12-02 TRINC vault relabel work order.md`.
      The 2026-12-02 "TRINC slice of Security Everything" work order is void since 2026-12-04.
    - A fresh backup bundle (`bash /Users/myhome/TRINC/scripts/trinc-backup.sh --prune`), the Drive snapshot, and
      the NotebookLM chapters, refreshed in place.
    - Remove the superseded 12-02 worktree `/Users/myhome/Worktrees/TRINC/trinc-relabel`; its uncommitted prep is
      saved in the snapshots folder above.

## Rollback

- Before step 2, nothing live has changed: delete the branch.
- After step 2, before the push: `git -C /Users/myhome/TRINC reset --keep 7002008` puts the board branch back (it
  refuses rather than overwrite a local change). Then redeploy Command Center and Copilot with `deploy.sh`, which
  builds what the checkout now holds; re-run both connectors' `install-connector.sh`; run the undo the vault
  migration printed; copy Copilot's `data.json` backup back with Obsidian closed; restore the registrations,
  `enabledMcpjsonServers` and the autoMode path.
- After the push: the same, with a signed `git revert` of the relabel commits instead of the reset.
