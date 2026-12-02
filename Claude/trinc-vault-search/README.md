# vault-search

Local semantic search over the Obsidian vault, replacing Miyo (2026-12-01). qmd (keyword + vector + optional
local reranking, models in-process) behind Miyo's HTTP API, served **only** on the Unix socket
`~/.local/state/trinc/run/vault-search.sock`. Decision record and verification:
[`../../ops/security/vault-search-2026-12-01.md`](../../ops/security/vault-search-2026-12-01.md).

## Operate

```bash
/opt/homebrew/bin/node /Users/myhome/.local/share/trinc-vault-search/app/dist/cli.mjs health
```

```bash
/opt/homebrew/bin/node /Users/myhome/.local/share/trinc-vault-search/app/dist/cli.mjs search "your query" --limit 5
```

```bash
bash /Users/myhome/TRINC/Claude/trinc-vault-search/install-service.sh --apply
```

The installer is a dry run without `--apply`. Re-run it after editing `src/` or `config/vaults.json`: launchd runs
the staged copy in `~/.local/share/trinc-vault-search/app`, never this folder. Log:
`~/Library/Logs/trinc/vault-search.log`. Data (index, PDF sidecars, models): `~/.local/share/trinc-vault-search/data`.

**Vaults.** `config/vaults.json` indexes My Digital Garden and, since 2026-12-01 (operator decision), the TRINC
folder's business documents. Kept out: dot-folders, `node_modules`, Copilot's `copilot/` folder, the engine's
`workspace`, vendored code and the `Copilot-Everything/Code` symlink to personal repos.

**The vault skill.** `skill/vault-search/` is the TRINC vault's agent skill, which replaced Copilot's built-in
`miyo-search`. Its `vault-search.sh` runs the CLI's `search`:
- by default, scoped to the vault the agent works in;
- scoped to a vault named as its second argument;
- across every vault when run from a folder that is not a vault root.

Install or update it by copying the folder into the vault's `copilot/skills/vault-search/`. Copilot then links
it into `.claude/skills/` for its claude agent.

The CLI exits from its write's callback, so a reader on a pipe always gets the whole JSON. Its `files` command
ignores `--vault`; to audit one vault, read `index.sqlite`'s `documents` table (`collection` is the vault id).

## Rules

- No TCP. The socket helper and browser guard are bundled from the vault bridge's source, never copied here;
  `npm run lint:transport` fails on any server, listen or request call in `src/`.
- No downloads at runtime. Models are absolute file paths pinned in `models.lock.json`; new ones go in only
  through `install-service.sh --models-from <verified folder>`. The egress guard refuses every TCP connect.
- Homebrew's Node (N-API 10), because nvm's 22.13.1 crashes on better-sqlite3 13's prebuilt binary.
- Search only: no vault writes, and folders come from `config/vaults.json`, never from a client.
- obsidianwatch trusts `vault-search.sock` only from this service (Security Everything `c15a73df`): parent pid 1
  plus the plist's exact ProgramArguments, `/opt/homebrew/bin/node` and `…/app/dist/server.mjs`, as
  `install-service.sh` writes them. If those change, or the service sets a process title, obsidianwatch reports
  `uds_holder_foreign` until its `UDS_SERVICES` table is updated in a signed Security Everything commit; a bless
  does not clear it. Health over the socket: `node /Users/myhome/TRINC/ops/tr-suite/uds-health.mjs vault-search`.

## Develop

```bash
npm --prefix /Users/myhome/TRINC/Claude/trinc-vault-search install --ignore-scripts
```

```bash
npm --prefix /Users/myhome/TRINC/Claude/trinc-vault-search run build && npm --prefix /Users/myhome/TRINC/Claude/trinc-vault-search test
```
