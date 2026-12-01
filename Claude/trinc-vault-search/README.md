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

## Rules

- No TCP. The socket helper and browser guard are bundled from the vault bridge's source, never copied here;
  `npm run lint:transport` fails on any server, listen or request call in `src/`.
- No downloads at runtime. Models are absolute file paths pinned in `models.lock.json`; new ones go in only
  through `install-service.sh --models-from <verified folder>`. The egress guard refuses every TCP connect.
- Homebrew's Node (N-API 10), because nvm's 22.13.1 crashes on better-sqlite3 13's prebuilt binary.
- Search only: no vault writes, and folders come from `config/vaults.json`, never from a client.

## Develop

```bash
npm --prefix /Users/myhome/TRINC/Claude/trinc-vault-search install --ignore-scripts
```

```bash
npm --prefix /Users/myhome/TRINC/Claude/trinc-vault-search run build && npm --prefix /Users/myhome/TRINC/Claude/trinc-vault-search test
```
