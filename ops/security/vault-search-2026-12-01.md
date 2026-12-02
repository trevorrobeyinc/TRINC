# Miyo removed; vault search moves to vault-search on a Unix socket (2026-12-01)

**Status: APPLIED 2026-12-01.** Decided by **the operator** in chat: "qmd behind a socket with some kind of
embedding model, and replicate something as close to miyo as possible just with the socket setup and no extension
or remote anything … then remove Miyo configuration anywhere on my mac … go ahead", and "get rid of its open remote
port … https://127.0.0.1:8743". The go-live (models, native binaries, LaunchAgent) was approved separately in the
approval dialog. Implemented by a Claude Code session the same day. Nothing is committed yet.

## The decision

Miyo is gone from this Mac. Vault semantic search is now **vault-search**: a launchd service
(`com.trevorrobey.vault-search`, source `Claude/trinc-vault-search`) that runs **qmd** (`@tobilu/qmd` 2.9.0, MIT:
SQLite FTS5 keyword search + sqlite-vec vectors + local reranking, models in-process through node-llama-cpp) behind
**the same HTTP API shapes Miyo served** (`Copilot-Everything/docs/OFFICIAL_MIYO_CONTRACT.md`). It listens **only**
on `<home>/.local/state/trinc/run/vault-search.sock` (socket 0600, run directory 0700). It has no TCP listener.

**Names (added 2026-12-01).** The two local models are EmbeddingGemma-300M (embeddings) and Qwen3-Reranker-0.6B
(reranking, only on `rerank: true`). No query-expansion model is installed (`models.lock.json`). Wherever "Miyo"
survives in code or settings, it is an alias for vault-search, kept because callers key on it:
- vault-search's `src/miyo-api.ts`;
- Command Center's post-run stage `miyo` and the `zk_*` replies' `miyoQueries`;
- the vault bridge's `miyo_search_context` and the engine's `miyoSearchContext`;
- the Copilot fork's `MiyoClient` and **Enable Miyo**.

It never means the removed Miyo app. Research memory is separate: it has its own nomic embedder and a node:sqlite
store.

## Why

Miyo could not join the bridges-uds posture. Its service binds only `MIYO_HOST`/`MIYO_PORT` (read from its bundled
config), so the plaintext `:8742` stayed open to every local process whatever the proxy in front of it did. Moving
only the `:8743` proxy to a socket would have bought nothing, because reach is only reduced when every listener on the path leaves TCP.
Candidates were checked against their own documentation:

| Candidate | Unix socket? | Verdict |
|---|---|---|
| qmd | no (stdio MCP, or TCP `localhost:8181`, unauthenticated) | **chosen**: a Node SDK (`createStore`) lets it sit behind our own socket |
| txtai | yes, via `uvicorn --uds` | runner-up: Python + torch stack, a non-Miyo API, Textractor backends unclear |
| llama.cpp `llama-server` | yes (`--host` path ending `.sock`) | only the model layer, no index |
| Qdrant | no (config has `host`/`http_port`/`grpc_port` only) | keeping it keeps a TCP listener |
| Smart Connections + community MCP readers | no listener | indexes only while Obsidian is open |
| Khoj | n/a | Postgres + pgvector, several containers, plugin speaks TCP |

## What was removed (2026-12-01)

The operator had already uninstalled Miyo.app and its claude.ai/Claude Desktop extension and signed out. Claude
then removed everything else. Every item went to `~/.Trash` with a `.removed-20261201` suffix first. **Later the
same day the operator chose "Delete all permanently"**, after research memory passed parity on its new store. That
deleted those Trash items and the Qdrant backup below for good; there is no file-level copy of any of it left.

- `launchctl bootout` of `com.trevorrobey.miyo-tls-proxy` (`:8743`) and `com.trevorrobey.qdrant-tls-proxy`
  (`:6433`). Their plists, staged scripts (`~/.local/share/trevclaw-tls-proxies/{miyo,qdrant}-tls-proxy.mjs`) and
  logs (`~/.miyo-tls-proxy.log`, `~/.qdrant-tls-proxy.log`) went to the Trash.
- `~/Library/Application Support/Miyo` (728 MB: app data, its Qdrant 1.17.1 binary and storage, its
  `v5-nano-retrieval-Q8_0.gguf` model, `chat-sync.key`, `connect_session.enc`) and `~/.miyo` (the CLI link and
  the `miyo-parse`, `miyo-search`, `miyo-task` skills; the `~/.claude/skills/miyo-*` links were already gone).
- Caches `com.miyo.desktop`, `miyo-desktop-updater`, `com.miyo.desktop.ShipIt`; `HTTPStorages/com.miyo.desktop`;
  `Preferences/com.miyo.desktop.plist` and its ByHost ShipIt plist; the CrashReporter plist;
  `Logs/Claude/mcp-server-miyo.log`.
- The `md.miyo.chatsync.json` native-messaging hosts (Miyo's browser chat-sync extension) in Chrome, Chrome Beta,
  Chromium, Edge, Brave and Arc.
- `~/My Installs/Miyo-0.2.13-arm64.dmg`.
- The TRINC vault's Copilot-seeded `copilot/skills/miyo-search` and its `.claude/skills/miyo-search` link (both
  gitignored).
- The three orphaned `miyo mcp` processes (their binary was already deleted) were sent SIGTERM. The `miyo`
  registration was already absent from `~/.claude.json`.
- In the repo: `Copilot-Everything/scripts/{miyo,qdrant}-tls-proxy.mjs` (`git rm`), and `install-tls-proxies.sh`
  now installs `searxng` only. The canonical TCP-listener pattern is now `searxng-tls-proxy.mjs` (root CLAUDE.md,
  the constitution, the transport lint).

**Before anything moved**, research memory's Qdrant data (`trevorobeyinc-packs`, 8 packs) was copied cold, with
the Qdrant binary that can read it, to `~/.local/share/trinc/research-memory/qdrant-backup-20261201/` (0700). The
copy was checked with `diff -rq`: 358 files, and the binary is byte-identical, sha256 `5f49d08a…bc805d`. It was
deleted permanently later that day, at the operator's request, once the packs had been re-ingested and passed parity.

Miyo's own remote features were off before removal: `connectEnabled=false`, no connections or grants, and one
remote-access event (a local search by Copilot's agent).

## What was built

`Claude/trinc-vault-search/` (TypeScript, bundled by esbuild; qmd stays external in the staged `node_modules`):

- **Socket and guards.** It imports `listenHttpOnSocket` / `socketPathFor` and `refuseBrowserRequest` straight
  from the vault bridge's `udsListener.ts` and `browserGuard.ts`: bundled, **not copied**, so verify.sh's
  three-copy byte-identity is untouched and there is one source. Its own `src/` never creates a server, listens,
  or makes a request (`npm run lint:transport`).
- **Egress guard** (`src/egress-guard.ts`, imported first). Every TCP `net.Socket#connect` and the global `fetch`
  fail with `EGRESS_BLOCKED`, counted in `/v0/health`. Unix-socket connects are allowed (the helper's own probe).
- **Offline models.** Model settings are absolute file paths (node-llama-cpp's `resolveModelFile` never downloads
  a file path), and the query-expansion model points at a file that does not exist. The staged
  `node-llama-cpp/llama/` is read-only, so qmd sets `build: "never"` and `skipDownload`. Models are pinned in
  `models.lock.json` and were verified at download and again at placement:
  - `embeddinggemma-300M-Q8_0.gguf`: 333,590,944 B, `b5ce9d77…0d63`, Gemma terms.
  - `qwen3-reranker-0.6b-q8_0.gguf`: 639,153,184 B, `22c9979c…9a48`, Apache-2.0.
- **Scope and writes.** It indexes My Digital Garden as Miyo did: dot-folders, `node_modules` and `copilot/` are
  skipped, which leaves 892 notes. PDFs are indexed through **pdftotext sidecars** (`<data>/pdf-text/<vault
  id>/<rel>.pdf.md`), because qmd's processor API refuses inputs over 10 MB and 34 of the vault's PDFs are
  larger. It has **no vault write path**: `POST /v0/folder` only accepts folders already in
  `config/vaults.json`, and `/v0/parse-doc` only reads PDFs inside the vault roots.
- **Routes.** Miyo's request and response shapes, with vault-relative paths:
  - `GET /v0/health`
  - `POST /v0/search` (hybrid keyword + vector, optional rerank)
  - `POST /v0/search/related` (vector)
  - `POST /v0/parse-doc`
  - `GET|POST|DELETE /v0/folder`
  - `GET /v0/folder/files`
  - `GET /v0/folder/documents`
  - `POST /v0/scan`
  - `GET /v0/index/stats`
- **Runtime.** Homebrew's Node (26.13.0). qmd pins `better-sqlite3` 13, which is built for **N-API 10**. nvm's
  22.13.1 has N-API 9, and there its prebuilt binary crashes the process on load (SIGSEGV in
  `napi_module_register_by_symbol`, exit 139). `install-service.sh` refuses a Node below N-API 10.
- **Deploy.** `install-service.sh` is a dry run unless `--apply`. It stages a production-only copy to
  `~/.local/share/trinc-vault-search/app` (pruned offline), writes the LaunchAgent from `launchd/` with PlistBuddy
  (Umask 077, KeepAlive on crash), and waits until a booted-out instance has exited before bootstrapping. Data
  lives in `~/.local/share/trinc-vault-search/data` (0700). The log is `~/Library/Logs/trinc/vault-search.log`.

## Verification (2026-12-01)

- **Socket.** `srw------- myhome …/vault-search.sock`, run directory `drwx------`. The process held **0 TCP sockets
  and 0 listeners** (lsof and netstat by pid). Nothing listens on 8742, 8743, 6333, 6334 or 6433.
- **Raw-socket checks.**
  - A request with `Origin`, a `Referer` or `Sec-Fetch-Site: cross-site` gets **403** before any route runs.
  - `Sec-Fetch-Site: none` gets 200.
  - Errors: unknown path 404, wrong method 405, bad JSON 400, empty query 422, unknown vault 404, a parse-doc of
    a PDF outside the vaults 403, a non-PDF 415, related-path traversal 422, and registering a folder outside the
    config 403.
  - No CORS header on any response.
- **Search on the partly embedded index.** "citation integrity retraction screening" returns the OpenClaw
  citation-integrity note first. Plain hybrid takes 0.5–0.9 s; reranked takes 18–20 s while the indexer is
  embedding. Related notes take 0.5 s. A parse-doc of a vault PDF takes 0.1 s.
- **Gates.**
  - `npm test` in the package: 13/13.
  - The package's `lint:transport`, and `scripts/lint-transport-monorepo.sh --strict`: 0 violations.
  - `node scripts/audit-connector-coverage.js`: clean.
  - `ops/tr-suite/verify.sh`: 1 FAIL, which predates this change: the Copilot plugin's repo build (commit
    `61ad73f`) is newer than the deployed copy.
- **First index.** 1,112 documents (892 notes + 220 PDF sidecars), about 28,400 chunks, embedding at about 670
  chunks a minute on Metal. That is roughly 40 minutes from the first start, and progress persists across
  restarts. 22 PDFs are scans with no text layer and 1 failed in pdftotext; they are not indexed (Miyo ran OCR).

## Known gaps

- **No OCR.** Scanned PDFs are not searchable.
- **Score semantics.** Without reranking, scores are rank-based (1, 1/2, 1/3, …), not Miyo-style similarities.
  Reranking is off by default (`rerankDefault: false`); a client may send `"rerank": true`. The policy for
  requests that send nothing is `decideRerank` in `src/miyo-api.ts`.
- **Two clients are not live on the socket yet** (the rest moved the same day; see "Next phase"):
  - Command Center's and Zettelkasten's Miyo clients wait on the merge work order's branch.
  - The Copilot fork's change is built and tested but not deployed to My Digital Garden; it waits on that
    vault's `61ad73f` rollout. Keep **Enable Miyo** off there until it is deployed.
- **Research memory** was offline from Miyo's removal until its store moved the same day (below).
- **Copilot skill links.** Copilot re-linked its `copilot-read-pdf` skill into My Digital Garden's
  `.opencode/skills` and `.agents/skills` at 03:22 today. Set that skill to `claude` only (Settings → Copilot →
  Skills); the next reconcile removes the links. This is the root CLAUDE.md rule for a links-only folder.
- **Security Everything, proposed, SE's side.**
  - Remove the `miyo` exemption in `session-gate/hook/pretooluse-gate.py` now that `pgrep` finds no miyo process.
  - Drop Miyo from `obsidian-exposure-audit.py`, `pathwatch` baselines, `lolwatch/chains.py`, the gatewatch README
    and selftest, `operator-approved-gate` and `bin/se-module-ready`.
  - Add `com.trevorrobey.vault-search` and `vault-search.sock` wherever SE inventories launchd units or sockets.
- **Falcon, propose-only.** The Monitor-only "Mac - Loopback Upstream Watch" group watches the retired upstreams
  (`:8742`, `:6333`). Any change to it needs your typed, per-item authorization in the Falcon console.
- **`~/.claude/settings.json`.** Two lines of "Key internal services" text still list the Miyo TLS proxy.

## Rollback

- Run `bash /Users/myhome/TRINC/Claude/trinc-vault-search/install-service.sh --uninstall --apply`. This boots out
  the unit and trashes its plist; data is kept.
- Miyo's files and the Qdrant backup were deleted permanently on 2026-12-01 at the operator's request, so there is
  no file-level rollback for them. The proxy scripts are in git history
  (`git show 9b179f9:Copilot-Everything/scripts/miyo-tls-proxy.mjs`). The research-memory packs can be rebuilt
  from their runs (`scripts/research-memory.js ingest --workflow-id <id> --force`).
- Restoring Miyo itself means reinstalling the app, which brings back the open `:8742` this change exists to
  remove.

## Next phase: client cutover and engine integration

Started the same day on the operator's "Yes, start it here". Items 1, 2 and the vault bridge are done and
verified; the rest is noted per item.

1. **Engine read-back: DONE.**
   - `obsidian-bridge-mcp` now sends `POST /v0/search {query, vault, limit}` to `vault-search.sock` through a new
     `vaultSearchSocketRequest` in `base-mcp.js`.
   - That function sits outside the byte-identical `bridges-uds client v1` block and calls the block's own
     functions with the socket name. So the four copies did not change, and the trust checks and TCP-proof pin
     are the same as the bridge lane's.
   - No fetch, URL or CA is left in the adapter; the full-text fallback is kept.
   - Tests: 50/50 across the three read-back files, including two new real-socket tests (a hit over the socket
     with one path-only connect and no token; a missing socket refused before any connect).
   - `verify-mcp-policy.sh` and the restricted-globals lint pass. A live call from the engine's module to the real
     vault-search returned the three notes of the 2026-11-16 semaglutide run, all `context_only`.
2. **Research memory: DONE.**
   - `Claude/trevorobeyinc-research-memory-mcp` now stores packs in a node:sqlite file (`src/store.ts`;
     `~/.local/share/trinc/research-memory/packs.sqlite`, 0600 in a 0700 folder, WAL, no listener). It keeps the
     tools' functions and its offline nomic embedder.
   - `@qdrant/js-client-rest` was removed; the lock change is exactly three packages removed, nothing added.
   - Package tests: 43/43, with new store unit tests and the end-to-end test on a throwaway database.
   - Engine adapter: `researchMemory.dbPath` replaces `qdrantUrl` (a relative path is refused); engine tests 8/8.
   - All 8 packs were re-ingested from their runs, offline, with their original pack ids. Parity: 8/8, min cosine
     0.999999. Priors search returns the heart-failure and NSCLC packs at 0.51–0.62, the range the 0.5 threshold
     was calibrated on.
3. **Plugins.** Move each to the socket, deployed in one batch through `ops/tr-suite/deploy.sh`, with your
   obsidianwatch bless:
   - **Command Center and Vault Zettelkasten: owned by the "Merge Vault Zettelkasten into Command Center"
     work order** (branch `claude/merge-vzk-into-command-center`, worktree
     `/Users/myhome/Worktrees/TRINC/merge-vzk-into-cc`; coordinated 2026-12-01). It replaces Command Center's
     `miyo-client.ts` and Zettelkasten's `miyo-client.ts` and `qdrant-client.ts` with one `SemanticSearch` client.
     That client uses `requestOverSocket` (expected name `vault-search.sock`), no token, and treats a missing
     socket as "no results". Do not edit those three files on main meanwhile.
   - **The vault bridge's `miyo_search_context`: DONE.** It now uses `requestOverSocket` to `vault-search.sock`, with
     no `MIYO_AUTH`/`MIYO_BASE_URL`. New error codes: `VAULT_SEARCH_UNAVAILABLE`, `VAULT_SEARCH_UNTRUSTED`,
     `VAULT_SEARCH_REQUEST_FAILED`, `VAULT_SEARCH_TOOL_FAILED`.
     - The dead `probe:miyo` CLI was removed.
     - Bridge tests: 184/184, including 5 new socket cases; `lint:transport` OK.
     - The launcher runs the bridge from the repo package, so the rebuilt `dist/` goes live the next time the
       launcher restarts the bridge (toggle Bridge Launcher off and on, or restart Obsidian).
   - **The fork's `MiyoClient`: built and tested, not deployed.**
     - Discovery's fallback is `unix:vault-search.sock` instead of plaintext `:8742`.
     - `requestJson` sends that base URL over `udsRequest`, with no Authorization header.
     - `udsClient.ts` adds `vaultSearchSocket()` and allows `DELETE`. Recorded in `UPSTREAM.md`.
     - Checks: jest 188/188 across the Miyo and socket-client suites; `tsc` clean; ESLint 0 errors; production
       build OK.
     - The deploy to My Digital Garden waits on that vault's `61ad73f` rollout.
4. **Claude's access.** Now: `/opt/homebrew/bin/node ~/.local/share/trinc-vault-search/app/dist/cli.mjs search
   "<query>"`. Later, if wanted: a `vault_search` tool on the `openclaw-obsidian` door, which is already gated.
5. **SE and Falcon.** The items under Known gaps, on SE's side of the split.

## Addendum, the evening of 2026-12-01: a second vault and a vault skill

Operator decisions: the TRINC vault (the repo folder opened in Obsidian) is business-only. Its Copilot agent gets a
vault-search skill in place of Copilot's built-in `miyo-search`, which needed the Miyo app.
- **Second vault.** `config/vaults.json` adds `trinc`: the TRINC folder's business documents. It leaves out:
  - the engine's `workspace` and vendored code;
  - Copilot's `copilot/` folder;
  - the `Copilot-Everything/Code` symlink to personal repos;
  - dot-folders.

  Indexed: 312 documents and 1 PDF. An audit in the index found 0 files from an excluded area.
- **Skill.** `skill/vault-search/` (`SKILL.md` and `vault-search.sh`), copied into the TRINC vault's
  `copilot/skills/`. It runs the CLI's `search` in one of three scopes:
  - the vault the agent works in (the agent's working folder is the vault root);
  - a vault named as its second argument;
  - every vault, when run from any other folder.

  Verified in four cases: the TRINC vault root, My Digital Garden by name, a folder that is not a vault root, and
  an unknown name.
- **CLI fix.** The CLI exited right after writing, so a reader on a pipe could get JSON cut at 64 KB: a 160 KB
  listing broke mid-string. It now exits from the write's callback. Tests 13/13; `lint:transport` PASS.
- **Miyo built-ins.** Copilot's `miyo-search` and `miyo-parse` stay off in both vaults: `enableMiyoSearchSkill` is
  false, and `docProcessorBackend` is `plus`.
