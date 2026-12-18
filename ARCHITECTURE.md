# TRINC — Architecture

**Verified against live code, configuration and listening processes: 2026-10-23.**
(Previous full verification: 2026-07-23. Renamed from `TrevClaw-Obsidianodus` the same day; the folder is
now `/Users/myhome/TRINC`.)

This is the **technical record of the stack as it is**. Every claim below was checked against source, a
config file, or a running process on that date; anything that could not be checked says so. Things that
were removed are listed under [Retired](#retired--do-not-reintroduce) instead of disappearing, so a
stale memory of "we had X" can be settled quickly. For the plain-language story of how the business
works, read [`HOW-IT-WORKS.md`](HOW-IT-WORKS.md); for what may be claimed to customers,
[`SYSTEM-REALITY.md`](Trevor%20Robey%20Intelligence%20Network%20Citations/SYSTEM-REALITY.md); for what is in
flight, [`_continuity/CONTINUITY.md`](_continuity/CONTINUITY.md).

> **Brand note.** This is the stack behind **Trevor Robey, INC.**, the wordmark of **Trevor Robey
> Intelligence Network Citations LLC**, a California limited liability company (CA SOS Entity No.
> B20260217250, approved 2026-06-18). "TRINC" names the business's own research engine and
> this repository; the engine was called OpenClaw until 2026-12-02 and runs no OpenClaw code (`NOTICE.md`).

> **Repository.** One monorepo at `/Users/myhome/TRINC`, pushed to the **private** GitHub repo
> `trevorrobeyinc/TRINC` over `ssh.github.com:443`. Pushes are operator-run in a real terminal: the only
> key is a PIN-protected YubiKey FIDO2 credential, which an agent shell cannot unlock. Offline backup is a
> verified `git bundle --all` in `~/Documents/`. One submodule:
> `Trevor Robey Intelligence Network Citations/vendor/tooluniverse` (mims-harvard/ToolUniverse, `f2006162`,
> v1.5.7, Apache-2.0; its venv is built from `security/tooluniverse-venv.lock.txt`). One vendored fork: `Copilot-Everything/repos/obsidian-copilot-mcp-v4/` (upstream
> obsidian-copilot 4.0.0 plus an MCP client module; manifest pinned to `99.4.0` so Obsidian never
> auto-updates over it).

---

## 1. What this stack is

- **The engine** (`Trevor Robey Intelligence Network Citations/`) turns one research question into a
  sealed, citation-audited deliverable bundle. It has **two lanes that share one citation gate**:
  biomedical (seven templates) and business (three templates, built and unit-tested, never run live).
- **Obsidian** is the operator's console. Its plugins dispatch runs, receive the results as vault notes,
  render visuals, and provide semantic search and graph analysis over the vault.
- **Claude reaches Obsidian through one door**, the stdio adapter's `trinc` profile (server
  `trinc-obsidian`). Copilot keeps its own door; Raycast's was retired on 2026-11-21.
- **Models.** The engine is **100% Claude**. Obsidian's Copilot chat defaults to hosted
  `copilot-plus-flash`; its agent mode runs on Copilot's claude backend (opencode was removed on 2026-11-28). No local LLM runtime
  remains: Ollama was removed on 2026-11-12, and its last code paths on 2026-12-01 (see Retired).

---

## 2. Live component map

Ports and owners as read with `lsof` on 2026-10-23, with Obsidian open. On 2026-11-24 (bridges-uds) the three
bridges moved from loopback TCP to Unix sockets in `~/.local/state/trinc/run/` (directory 0700, sockets 0600);
their rows show the socket. The Security Bridge, Security Everything's plugin, followed onto its own socket on
2026-11-26 and was removed from My Digital Garden on 2026-12-08 (Retired, below). Checked again on 2026-12-01
with `netstat -anv`: no Obsidian process holds a TCP listener. Read again with `netstat -anv` on 2026-12-18, while
the Supabase VM ran: its three loopback listeners (since 2026-12-17) are the only TCP listeners TRINC has.

```
Obsidian — owns three bridges, all on Unix sockets; all of them die when Obsidian quits
├── obsidian-bridge-launcher ─spawns─> canonical vault bridge    vault-bridge.sock    (node child process)
│       vault engine: the launcher's fd-3 pipe into app.vault         no TCP port (since the 2026-11-25 deploy; :27124 before)
│       routes /healthz /metrics /mcp/events POST /mcp/tool; bearer token + replay guard
├── command-center ──────────────────> Command Center bridge     command-center.sock  32 tools
│       7 vault + 16 obsidian_trinc_* + 7 zk_* + 2 video_pipeline_*; 0600 token file
│       └─spawns─> node scripts/run-workflow.js   (the engine, on demand)
├── trinc-viz-studio ────────────────> Viz Studio bridge         viz-studio.sock      12 viz_* tools
│       every render is written under Visualizations/
├── copilot (vendored fork)
│       chat: hosted copilot-plus-flash; MCP client for TOOLS only -> the three bridge sockets (src/mcp/udsClient.ts)
│       agent mode: Copilot's claude backend (since 2026-11-28; opencode and its :4096 server are gone);
│       its two Copilot-built servers are trinc-stdio-proxy.mjs on command-center.sock, the token file
│       read at every call: copilot-video (2026-11-29), limited to the 2 video_pipeline_* tools, and
│       copilot-zettelkasten (2026-12-01), limited to the 7 zk_* analyses, with chat's timeout per call
│   (vault-zettelkasten retired 2026-12-01: its ZettelkastenService, LLM linking and scheduled vault scans
│    run inside command-center, api at plugins["command-center"].zk; related notes from vault-search.sock)
└── personal plugins (sources outside this repo, in ~/Code): origin-nest,
    contextual-wiki-definitions, claude-console-mirror

Bridge sockets live in ~/.local/state/trinc/run/ (dir 0700, sockets 0600); nothing listens on TCP 8798-8801.

Claude's one door (Claude Code, repo .mcp.json "trinc-obsidian")
└── stdio adapter, profile trinc ──> command-center.sock and viz-studio.sock   (its only profile; it holds no vault-bridge client)

vault-search (launchd com.trevorrobey.vault-search, Claude/trinc-vault-search; since 2026-12-01, replacing Miyo)
└── qmd keyword + vector search, Miyo's API ──> vault-search.sock only   (clients: engine read-back, vault bridge, Copilot fork)

Research memory: a node:sqlite file (~/.local/share/trinc/research-memory/packs.sqlite), no listener

SearXNG (launchd com.trevorrobey.searxng, Claude/searxng-search-mcp/searxng/searxng-uds.py; socket only since 2026-12-01)
└── private metasearch ──> searxng.sock only   (clients: the searxng-search MCP, the engine's business lane and section gate)

Self-hosted Supabase (Podman VM trinc-supabase, ops/supabase/, since 2026-12-17; starts only on trinc-supabase.py up)
└── TRINC's local research Postgres ──> https://127.0.0.1:8443 only   (Caddy, own mkcert leaf; Postgres has no host port)
    while the VM runs, Podman also listens on 127.0.0.1:52310 (gvproxy: SSH into the VM) and 127.0.0.1:52316
    (krunkit: the VM's control API, plain HTTP, no login, no data; accepted as it is)

Supabase's three are TRINC's only loopback TCP listeners, each an operator decision, and no in-repo HTTPS proxy
runs: SearXNG's :8891 proxy and :8890 upstream went on 2026-12-01 (Miyo's and Qdrant's the same day, Ollama's
earlier).
```

There is **no persistent engine service**: the engine is a subprocess started per run.

---

## 3. The research engine

### 3.1 Invocation

```bash
node scripts/run-workflow.js --template <template_id> --inputs '<json>' --confirm
```

- `--confirm` is mandatory; the runner exits 1 without it. It is the operator's approval for that run: the
  runner hands the engine `operatorApproved: true`, which role-router's Phase-15 check
  (`PHASE15_HUMAN_APPROVAL_REQUIRED`, fail-closed) requires before a research role is dispatched.
- The YubiKey `--operator-approve` gate (a one-shot token from `operator-approve-gate arm`) was retired on
  2026-12-04 with Security Everything; the flag is still accepted and ignored, and
  `scripts/verify-operator-gate-policy.sh` (in `phase2:gates`) fails if the gate's files, or code that calls
  the gate or reads its token state, come back.
  The runner has no `--provider` flag (an unknown flag prints the usage text and exits 1), and
  `config/role-provider-map.json` pins scout, analyst and synthesizer to `claude-code`, so every workflow run
  spends model capacity. The practice lane is `scripts/run-research-task.js ... --provider mock`, which never
  reaches the citation gate and cannot be packaged. (Corrected 2026-11-16: this line used to promise a
  `--provider mock` workflow run.)
- The script re-execs itself once with `NODE_EXTRA_CA_CERTS` set to the mkcert root CA, for HTTPS loopback
  services. The engine dials none now: the last TLS proxy went on 2026-12-01, and LLM Guard on 2026-12-04.
- From Claude Code, start runs through the door instead (`obsidian_trinc_run_workflow`): a
  plugin-dispatched run also gets the post-run chain (§3.7). `status.post_run_done` is the only reliable
  "everything finished" signal; the engine reports `completed` before that chain runs.

### 3.2 Ten templates, one pipeline

`config/workflow-templates/*.json`. All ten declare the same pipeline:

```
research (mission) → quality_check (quality_audit) → build_dataset (dataset)
                   → package (offer) → approve → export
```

| Template | Lane |
|---|---|
| `drug-discovery-full`, `pharmacovigilance-report`, `clinical-trial-landscape`, `target-validation-pack`, `rare-disease-brief`, `general-research-pack`, `trial-design-benchmark` | biomedical |
| `business-research-pack`, `cost-reduction-analysis`, `market-landscape` | business (`research_profile: business`) |

### 3.3 Model routing — 100% Claude

`config/role-provider-map.json` (`phase34-role-provider-map-v1`) is authoritative:

| Role | Provider | Model | Fallback |
|---|---|---|---|
| `analyst`, `synthesizer` | `claude-code` | `claude-opus-4-8` | `""` |
| `scout` (since 2026-12-01; Opus 4.8 before) | `claude-code` | `claude-sonnet-4-6` | `""` |
| `default` (every other role) | `claude-code` | `claude-sonnet-4-6` | `""` |

Every fallback is empty on purpose: a failure surfaces the real error instead of chasing a backend that no
longer exists. Billing is the flat Claude Max subscription, not per-token API use.

**How Claude is called** (`trinc-bridge/core/llm-adapter.js`): the `claude` CLI as a child process,
prompt on stdin, no tools, and **isolated from the operator's own setup** —
`claude -p --output-format json --model <id> --allowedTools "" --tools "" --strict-mcp-config --mcp-config
config/claude-code-print-mcp.json --setting-sources "" --no-session-persistence` with
`CLAUDE_CODE_DISABLE_CLAUDE_MDS=1` in the environment. Without that isolation every role call booted every
MCP server and loaded the operator's instruction files (found and fixed 2026-09-22). Until 2026-11-23 a
role call was also offered 28 built-in tools: `--allowedTools ""` only empties the permission allow-list,
and `--tools ""` is what removes them. Re-probe it after any Claude CLI upgrade; the probe is in the
engine's `CLAUDE.md`.

**Agent identity.** `scout`, `analyst` and `synthesizer` each own `config/agents/<role>/{SOUL.md,
AGENTS.md, sessions/}`; the business lane adds `SOUL.business.md`. These `AGENTS.md` files are role
identities read by the engine, not opencode instructions.

### 3.4 Citation integrity — the product's core

Hard gates in `trinc-bridge/core/workflow-engine.js`; logic in `citation-gate.js` and `section-gate.js`.

- **Runtime grounding.** Every identifier cited in the report must appear among the identifiers actually
  retrieved during that run. `minGroundedCitationRatio` is **0.75**, read fail-closed from
  `config/agent-config.json`.
- **Verdicts:** `PASS` ships; `UNVERIFIED`, `INSUFFICIENT_EVIDENCE` (nothing retrieved) and `NO_CITATIONS`
  block.
- **Retraction screen:** cited DOIs against Crossref, cited PMIDs against PubMed, every DOI
  reverse-resolved to a PMID and cross-checked, and (since 2026-11-16) a cited PMCID through the PMID or
  DOI its PMC record lists. Any retracted work blocks (`PHASE30_CITATION_RETRACTED`).
- **Re-resolution when the report is assembled:** every cited PMID, PMCID, NCT, ISRCTN, EudraCT and DOI
  (and PubChem, UniProt and ChEMBL id), and since 2026-11-16 every NCT number the graveyard memo and the
  design benchmark list, is re-resolved against its issuing registry
  (`trinc-bridge/mcp/citation-reresolver/`). Each is stamped VERIFIED / UNRESOLVED / UNCHECKED in the
  reproducibility manifest; any UNRESOLVED id blocks. This proves an identifier resolves to a real record,
  not that the source's conclusions are right.
- **Business lane ids:** `WEB:` (a stored snapshot of the exact page text read; re-resolution re-hashes the
  snapshot), `SEC:`, `WB:`, `BLS:`, `EUROSTAT:` (and `CENSUS:` / `EIA:`, dormant until free keys exist),
  plus OpenAlex DOIs. The gate judges model-written text only; the deterministic Evidence Brief that
  replaces the business scout is not graded.
- **Section coverage (quality audit):** once the density check passes, one search per report section
  (`section-gate.js`). A source grades A (a record's own id, not a preprint), B (a preprint, or an id only
  mentioned in text), C (a host on the primary-domain allowlist) or D (dropped). The step fails closed
  (`PHASE30_CITATION_COVERAGE_ZERO`) only when a section's search ran in full and found no A–C source; a
  search that could not run in full and found nothing marks the section UNCHECKED. The `science` topic
  queries Europe PMC + Crossref directly (`trinc-bridge/mcp/scholarly-search/`, since 2026-11-15), not
  SearXNG: a genuine zero is only both answering with no hits, one source down while the other found
  nothing is UNCHECKED, and a section counted from one source is recorded (`source_errors`,
  `unanswered_sources`) and marked † in `citation-integrity.md`. Crossref's public pool allows one request
  per second, so that leg is paced and retries a 429 once.

Blocking codes are all `PHASE30_*`. There are no `PHASE29_*` codes; Phase 29 is a label.

### 3.5 Deliverables

`trinc-bridge/monetization/deliverable-packager.js` writes the bundle into
`workspace/releases/offer-<offerId>/`, sealed by `manifest.json` and `checksums.txt` (SHA-256 per file).

| Deliverable | How it is made |
|---|---|
| `report.md`, `evidence-appendix.md`, `tables.csv`, `sample-preview.md` | Claude-written, then gated |
| `citation-integrity.md` | deterministic — grade A/B/C/D from the grounded ratio, F + BLOCKED on any retraction; since 2026-11-16 with its rubric and, under the grade, the registry result, the delivery decision and the attribution check |
| `graveyard-memo.md` | deterministic — terminated/withdrawn/suspended programs in the indication, NCT-traced, with the sponsor's own stop reason or "(none stated)". Its amendment-risk band reads "Not available" while ClinicalTrials.gov's history endpoint refuses the fetcher (HTTP 403 since 2026-10-08) |
| `search-coverage.md` | deterministic — every search and what it returned, honest zero results kept apart from failed sources |
| `reproducibility-manifest.{json,md}` | deterministic — from the re-resolution pass |
| `design-benchmark.{md,csv}` | deterministic — the trial-design-benchmark comparison matrix |

Run state (citation verification, seed input, interaction log) stays in `workspace/workflows/<workflowId>/`.

### 3.6 Data sources and tooling

- **ToolUniverse:** a Python subprocess (`uv run --no-sync --directory vendor/tooluniverse tooluniverse-smcp-stdio
  --compact-mode`), JSON-RPC over stdio, 2,719 tools (v1.5.7).
- **Adapters** in `trinc-bridge/mcp/`: Europe PMC preprints, NIH RePORTER, arXiv, Semantic Scholar,
  Open Targets (GraphQL), SEC EDGAR, the scholarly search (`scholarly-search/`: Europe PMC + Crossref,
  free and keyless, behind the section gate), SearXNG (the business lane's general-web evidence and any
  non-science section search), the business sources (`business-sources/`: web evidence,
  OpenAlex, SEC filings, World Bank, BLS, Eurostat, Census, EIA), the citation re-resolver, the Crossref
  and PubMed retraction screens, and `ctgov-supplemental` (stop reasons and change history). PubMed and
  ClinicalTrials.gov searches run through ToolUniverse.
- **Context-only lanes:** vault read-back (`obsidian-bridge-mcp`, vault-search over `vault-search.sock` since
  2026-12-01; its `miyoSearchContext` name is an alias kept from Miyo, which used `:8743`) and research-memory
  priors (`research-memory-mcp`) are rendered with identifiers withheld and never count as citations.
- **The registry:** `config/connector-registry.json` is the source of truth for every connector; run
  `npm run audit:connectors` after any change.

### 3.7 After a run: the engine writes the vault itself

On a completed, citation-PASS, non-mock run, `run-workflow.js` writes the notes into
`My Digital Garden/TRINC/<template>/<date> <inputs>/` through `trinc-bridge/vault/workflow-vault-publisher.js`
(path-guarded, headless, `config/vault-publish.json` `enabled: true`), adds a deterministic
`Graph Analysis.md` (Medical Zettelkasten in-process), and ingests the run into research memory
(`researchMemory.enabled: true`, offline embedder). The Command Center plugin then **rehydrates** from
`artifacts.vault_notes` and adds only its enrichment: the chat bubble, vault-search indexing (its post-run
stage keeps the name `miyo`, an alias from before 2026-12-01) and Zettelkasten linking. No visuals are produced
automatically.

---

## 4. Obsidian side

**Plugin IDs are frozen**: `command-center`, `obsidian-bridge-launcher`, `trinc-viz-studio`,
`contextual-wiki-definitions`. Copilot's MCP tool ids, server ids, the 0600 token paths
and the folders under `.obsidian/plugins/` all key on them. Display names are free to change.
`vault-zettelkasten` is retired (2026-12-01, merged into `command-center`; see [Retired](#retired--do-not-reintroduce)):
its id stays reserved.

| Plugin | Source | Role |
|---|---|---|
| `obsidian-bridge-launcher` | `Claude/obsidian-bridge-launcher` | spawns the canonical vault bridge (`dist/index.js --transport=uds`, socket `vault-bridge.sock`); owns the fd-3 IPC: console capture and, since 2026-11-25, the bridge's six vault operations (`src/vaultIpc.ts`; commands only from `src/commandPolicy.ts`'s exact ids); `console.eval` is a denied, audited stub |
| `command-center` | `Claude/obsidian-command-center` | dispatches runs, owns `command-center.sock`, runs the post-run enrichment; since 2026-12-01 also the in-process Zettelkasten analyses on hosted `copilot-plus-flash` (merged from `vault-zettelkasten`; api at `.zk`) and the one semantic-search client (`vault-search.sock`) |
| `trinc-viz-studio` | `Claude/obsidian-viz-studio` | owns `viz-studio.sock`; diagrams, charts, canvases, explainer cards, stat tiles, mockups, interactive HTML |
| `copilot` | `Copilot-Everything/repos/obsidian-copilot-mcp-v4` | chat + agent mode; MCP client for tools only |
| `origin-nest`, `contextual-wiki-definitions`, `claude-console-mirror` | `~/Code/<name>` (personal) | vault tooling, deployed copies |

Production deploys go through `ops/tr-suite/deploy.sh` only (registry `ops/tr-suite/manifest.json`);
`ops/tr-suite/verify.sh` checks for drift.

**Claude's door in detail** (`Copilot-Everything/bridges/obsidian-stdio-adapter/`, profile `trinc`,
v0.5.0, 27 tools): run dispatch, status, results, history, artifacts, cancel, citation integrity, delivery
evidence, memory search, engine health and a restricted vault publish on Command Center's socket; read-only
`obsidian_search_notes` / `obsidian_read_note`; the 12 `viz_*` renders on Viz Studio's socket, with `folder`,
`targetNote`, `targetCanvas`, `useActiveTab`, `useActiveNote` and `overwrite` stripped and refused so
renders land only in `Visualizations/`. No create, append or command execution. Regression guard:
`npm run test:profiles` (61 checks with Obsidian open, 2026-11-18).

---

## 5. Security invariants

- **HTTPS-only.** Every TCP listener owned by repo code is HTTPS and refuses to start on a certificate
  failure; no plaintext fallback of any kind. `bash scripts/lint-transport-monorepo.sh --strict` enforces
  it. Plaintext `:11434` and `:1234` stay in the lint's forbidden list.
- **Loopback TCP for self-hosted Supabase (2026-12-17, operator decisions).** While the Podman VM `trinc-supabase`
  runs, three listeners exist on `127.0.0.1`, none of them repo code: `:8443`, Supabase's HTTPS (Caddy with a
  dedicated mkcert leaf, carried to the Mac by Podman's `gvproxy`; the API paths need a key, Studio its login);
  `:52310`, `gvproxy`'s SSH into the VM (key login); and `:52316`, `krunkit`'s control API, plain HTTP with no
  login and no data, through which the VM can be stopped or paused. The operator accepted `:52316` as it is,
  because Podman fixes that address in its own code. Postgres has no host port. `trinc-supabase.py up` refuses any
  other published port, and `health` fails if `gvproxy` or `krunkit` listens anywhere else. Record:
  `ops/security/supabase-podman-2026-12-17.md`.
- **No TCP for the three bridges (2026-11-24, bridges-uds).** The vault bridge, Command Center and Viz
  Studio serve plain HTTP/1.1 on 0600 Unix sockets in the 0700 run directory `~/.local/state/trinc/run/`,
  through one helper kept byte-identical in three files on the lint's `LEGITIMATE_NON_TCP` list. A looser
  directory chain, a foreign or live socket at the name, or a path over 103 bytes is refused with a stable
  `UdsListenerError` code; nothing falls back to TCP. Clients check the same chain and the socket mode before
  sending a token, bind each server id to its socket name, and pin the connection to the path. Record:
  `ops/security/bridges-uds-2026-11-24.md`.
- **Bridge auth.** The vault bridge uses a bearer token plus replay protection (nonce, timestamp, body
  SHA-256); Command Center and Viz Studio use 32-byte tokens in 0600 files outside the vault. The tokens stay
  on the sockets as defence in depth against other processes of the same uid.
- **Browser guard (2026-10-24).** Before any route and before auth, all three bridges refuse what a web page
  could send: 403 to any `Origin`, any `Referer`, or a `Sec-Fetch-Site` other than `none`. On a TCP arrival the
  guard also answers 421 to a Host other than
  `127.0.0.1`/`localhost`/`[::1]`; the three bridge sockets have no port, so it skips that check there (Node
  sends `Host: localhost`, or `localhost:80` with a pinned connection), and no browser can dial a socket, so
  the guard is defence in depth. They send no CORS headers. The helper is three byte-identical copies
  (`browserGuard.ts` / `browser-guard.ts`), compared by `ops/tr-suite/verify.sh`. It deliberately ignores
  `Sec-Fetch-Mode`/`-Dest`. Live check after any bridge redeploy (Obsidian open):
  `node ops/tr-suite/bridge-guard-live-check.mjs` (read-only: on each socket `/healthz` 200, an
  unauthenticated POST 401, `Origin`, `Referer` and cross-site `Sec-Fetch-Site` 403, `OPTIONS` 405, no
  `Access-Control-*` header; then a TCP tripwire: nothing may accept a connection on 8798-8800 at `127.0.0.1`
  or `[::1]`).
- **Consent.** The YubiKey gates (real engine runs, privileged commands, the browser pane, the gated MCP
  servers) and the session-gate hook were retired with Security Everything on 2026-12-04, by operator
  decision. A real engine run now needs the operator's `--confirm` (from Claude Code, the operator's own
  request for that run); YubiKey commit signing stays.
- **Secrets never live in plugin `data.json`.** Keys live in the Keychain or 0600 files.
- **Posture.** Research artifacts only, not validated for clinical decision support. No PHI. No autonomous
  publish, post, login or purchase.

---

## 6. Verification

```bash
bash /Users/myhome/TRINC/scripts/lint-transport-monorepo.sh --strict          # exit 0
bash /Users/myhome/TRINC/ops/tr-suite/verify.sh                               # 0 FAIL
cd "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations" && npm test   # 1331/1331 on 2026-10-23
cd "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations" && node scripts/audit-connector-coverage.js
cd /Users/myhome/TRINC/Copilot-Everything/bridges/obsidian-stdio-adapter && npm run test:profiles   # 52 PASS with Obsidian open
node /Users/myhome/TRINC/ops/tr-suite/uds-health.mjs                          # the three bridge sockets (Obsidian open), searxng.sock, vault-search.sock
node /Users/myhome/TRINC/ops/tr-suite/bridge-guard-live-check.mjs             # guard cases + TCP tripwire, Obsidian open
/usr/bin/python3 -I /Users/myhome/TRINC/ops/supabase/trinc-supabase.py health  # self-hosted Supabase, while its VM runs
```

---

## 7. Found during the 2026-10-23 verification

- **Ollama has no model.** The Homebrew service (`homebrew.mxcl.ollama`) serves `:11434` behind the `:11435` proxy, but `ollama list` is
  empty and the model store holds no blobs. Older docs describe a `granite4.1:8b` BYOK lane for Copilot;
  it is not installed now. Either reinstall a model or retire the proxy: the operator's call.
  **Operator decision 2026-11-04:** the model warmer `Copilot-Everything/scripts/ollama-preload.sh` was removed.
  No `com.trevorrobey.ollama-preload` plist existed in `~/Library/LaunchAgents`, nothing called the script, and
  its default `granite4.1:8b` is not installed. **Closed:** the operator retired Ollama instead. It and its
  `:11435` proxy were removed from the Mac on 2026-11-12, and its last code paths on 2026-12-01 (see Retired).
- **The amendment-risk band is unavailable** while ClinicalTrials.gov's history endpoint answers HTTP 403
  (since 2026-10-08). The memo says so; sales copy that advertises the band needs checking.
- **The business lane has never run live.** It is built and unit-tested; the first run needs the
  operator's go.

---

## Retired — do not reintroduce

| Thing | Status |
|---|---|
| **The OpenClaw name and credit** ("Powered by OpenClaw"; the door `openclaw-obsidian` and its `obsidian_openclaw_*` tools; `openclaw-bridge/`, `openclaw.json`, `OPENCLAW_*`; `~/.config/openclaw-command-center`; `openclaw-stdio-proxy`; the adapter profile `openclaw`; Command Center's `openclawPath`; the vault folder `OpenClaw/` with front matter `openclaw/*`) | Retired by the operator's decision of 2026-12-02 (everything is **powered by TRINC**; the homepage changed that day) and relabelled on 2026-12-10. The engine never contained OpenClaw code; it borrowed a few conventions from the open-source project (provenance in the engine's `NOTICE.md`). Every name became its TRINC twin (`trinc-obsidian`, `obsidian_trinc_*`, `trinc-bridge/`, `trinc.json`, `TRINC_*`, `~/.config/trinc-command-center`, `trinc-stdio-proxy`, profile `trinc`, `trincPath`, `TRINC/`); cutover runbook `ops/trinc-relabel/README.md`. Kept on purpose: dated history and evidence, and the 33 sealed deliverable copies in the vault. Never reintroduce OpenClaw as a name, credit, door or env prefix; a server registered as `openclaw-obsidian` is an unknown server, not the door. |
| **The engine's bridge gateway on `127.0.0.1:18789`** (`openclaw-bridge/bridge/server.ts`, `worker.ts`, `state-store.ts`, `types.ts`, `bridge-auth.js`, `bridge-routing.js`, `mcp-transport.js`, `openclaw-bridge/core/runtime-config.js`, the `gateway` sections of `security/runtime-policy.js` and `openclaw.json`, and their tests) | Removed 2026-12-10 with the relabel (operator decision of 2026-12-02). It was modelled on OpenClaw's local gateway and was never started: no npm script or runner launched it, and only policy gates and contract tests named it. The execution router, `research-api.js` and `mcp-method-registry.js` stay. `verify-phase26-policy.sh` FAILs if a removed file comes back, and `runtime-policy.js` / `validate-runtime-policy.js` reject a `gateway` section. Nothing of this repo listens on 18789, so a listener there is not TRINC's. |
| **SearXNG on TCP** (the plaintext upstream on `:8890`; `Copilot-Everything/scripts/searxng-tls-proxy.mjs`, its `:8891` listener and its launchd unit `com.trevorrobey.searxng-tls-proxy`; `Copilot-Everything/scripts/install-tls-proxies.sh`; the connector's `SEARXNG_BASE_URL` and the searxng-search registrations' `NODE_EXTRA_CA_CERTS`) | Retired 2026-12-01 by operator decision (record `ops/security/searxng-uds-2026-12-01.md`). SearXNG serves only on `searxng.sock`, through `Claude/searxng-search-mcp/searxng/searxng-uds.py`, which binds the socket by the bridges' rules and hands it to Werkzeug; the connector reaches it only through `src/searxng-socket.js`, and the engine through the connector. The proxy's plist and staged copy went to the Trash; the repo files are in `057ad85`. Never put SearXNG back on a port or behind a proxy: a listener on `8890` or `8891` is a finding. |
| **Miyo, entirely** (Miyo.app and `~/Library/Application Support/Miyo`, `~/.miyo` with its CLI and `miyo-*` skills, the claude.ai/Claude Desktop Miyo extension and the `miyo` MCP server, the `md.miyo.chatsync` native-messaging hosts in six browsers, the `:8742` service with its `:8743` HTTPS proxy, and Miyo's child Qdrant on `:6333`/`:6334` with its `:6433` proxy) | Removed 2026-12-01 by operator decision, because Miyo could not move to a Unix socket: its service binds only `MIYO_HOST`/`MIYO_PORT`, so `:8742` stayed open to every local process. Replaced by `vault-search` (qmd behind the Miyo API on `vault-search.sock`; record `ops/security/vault-search-2026-12-01.md`). Everything went to the Trash first. The same day, research memory's 8 packs were re-ingested into their new node:sqlite store and passed parity. The operator then had the Trash items and the Qdrant backup deleted permanently, so no copy of Miyo's files remains. Never reinstall Miyo or a TCP Qdrant for vault search; a listener on any of those ports is a finding. |
| **The Security Bridge** (`trinc-security-bridge`, Security Everything's plugin: its HTTPS listener on `127.0.0.1:8801`, then `security-bridge.sock`) | `:8801` retired 2026-11-26 by Security Everything's release OBW-4 (the operator's choice of 2026-11-25; record `~/Security Everything/docs/obsidian-security-bridge.md`), when the bridge moved its HTTPS (pinned certificate, signed requests) onto `~/.local/state/trinc-security-bridge/run/security-bridge.sock`. Its broker and its source went with Security Everything on 2026-12-04. The plugin, still enabled in My Digital Garden with nothing dialling it, was removed on 2026-12-08 (operator decision): it left the vault's `community-plugins.json`, its plugin folder, its state folder (`~/.local/state/trinc-security-bridge/`) and its certificate folder (`~/.config/trinc-security-bridge/`) went to the Trash, which was emptied later that evening, so no copy remains, and its `ops/tr-suite/manifest.json` entry was removed. A listener on 8801, a `security-bridge.sock` or the plugin coming back is a finding. |
| **The `vault-zettelkasten` plugin** (`Claude/obsidian-vault-zettelkasten`, its own Miyo and Qdrant clients and its `miyoBaseUrl` / `qdrantBaseUrl` settings) | Retired 2026-12-01 by operator work order ("Merge Vault Zettelkasten into Command Center"): two plugins that only worked as a pair. The engine moved with git history into `Claude/obsidian-command-center/src/zettelkasten/engine/`; Command Center exposes the same api as `app.plugins.plugins["command-center"].zk`, runs the scheduled reports, and has one semantic-search client (`src/semantic-search/`, vault-search on `vault-search.sock`). D2 was done the same day: Contextual Wiki Definitions reads `plugins["command-center"].zk` since its v1.7.1, and the vault copy is switched off, so Command Center runs the scheduled jobs; its folder goes after about a week of clean runs. Never redeploy it, never reuse the id, and never give a plugin its own search client again: a new backend implements `SemanticSearch`. Tombstone: `retired_plugins` in `ops/tr-suite/manifest.json` (checked by `verify.sh`). |
| **The vault bridge's Local REST API backend** (`RestApiBackend`, `src/config/envLocal.ts` and the bridge's `.env.local` loading; its calls to `https://127.0.0.1:27124`) | Retired 2026-11-25 by operator decision (decision record `ops/security/vault-ipc-2026-11-25.md`). The six vault operations run in Obsidian's renderer behind obsidian-bridge-launcher 0.2.0's private fd-3 pipe (`src/vaultIpc.ts`), and commands run only from the launcher's exact-id list (`src/commandPolicy.ts`). The plugin itself was permanently deleted on 2026-11-28 by operator decision, ending the soak early: its API key and its CA private key (the certificate is CA:TRUE) had reached model providers. There is no rollback to it: never route vault operations back through a TCP plugin, and never add a silent fallback to one. |
| **TCP and mkcert TLS for the three bridges** (`:8798`, `:8799`, `:8800`; `httpTransport.ts`, `start:https` and `--transport=https`, the bridges' TLS env, the `bridgePort` settings, the clients' CA trust, `official-plugin-direct-mcp-cutover.sh` and `official-plugin-enable-write-mcp.sh`) | Retired 2026-11-24 (bridges-uds; decision record `ops/security/bridges-uds-2026-11-24.md`). The bridges serve the same routes on Unix sockets in `~/.local/state/trinc/run/`. Never re-add a TCP listener or a TCP fallback for them: a client that dials the freed ports hands its token to whatever holds them. The two official-plugin scripts refuse to run: they overwrote Copilot's MCP config with one `http://` server and printed the token. Back out only through the record's cold rollback, never piecemeal. |
| **Ollama model warmer** (`Copilot-Everything/scripts/ollama-preload.sh`, launchd label `com.trevorrobey.ollama-preload`) | Removed 2026-11-04 by operator decision: no plist was installed, nothing called it, and its model is not installed. (The `:11435` TLS proxy went with Ollama on 2026-11-12.) |
| **Ollama, and the last Ollama / LM Studio code paths** (Ollama itself: the Homebrew service on `:11434` and its `:11435` TLS proxy; then the engine adapter's `local` lane (`callLocalOllama` in `trinc-bridge/core/llm-adapter.js`) with its only helper `trinc-bridge/core/tls-diagnostic.js`; `Copilot-Everything/scripts/official-plugin-add-ollama-model.sh`; and the searxng-search connector's local-LLM reranker, `src/rerank.js` with `SEARXNG_RERANK_*` and the search tool's `rerank` option) | Ollama was removed from the Mac on 2026-11-12. The code paths were deleted on 2026-12-01 by operator decision (no Ollama or LM Studio, and nothing tied to them; connector 1.2.0). Kept on purpose: the transport lint's port bans and the brand watch on both names (Security Everything's exposure audit and Falcon's Loopback Upstream Watch went with it on 2026-12-04). Never reinstall either runtime or restore an engine `local` provider; a listener on 11434, 11435, 1234 or 1235 is a finding. The engine's local retrieval models (research memory's embedder, vault-search's) are a separate, deliberate choice and stay. |
| **Claude → opencode delegation worker** (`opencode-mcp`, `_opencode-bridge/`, the repo `AGENTS.md` mirrors) | Retired 2026-10-23. opencode itself was removed on 2026-11-28 (next row). |
| **opencode, entirely** (the Homebrew CLI and `OpenCode.app`, Copilot's opencode backend, `~/.config/opencode` with the se-parity loader, `~/.local/share/opencode`, the vault's `.opencode/`, `opencode serve` on `:4096`) | Removed 2026-11-28 by operator decision (no longer needed at all), after that day's Copilot-agent incident (Security Everything `docs/copilot-agent-audit-2026-11-28.md`): the agent, on opencode with `copilot-plus/deepseek-v4-pro` in auto mode, read the Local REST API key. Copilot's Agent Mode runs on its claude backend. Everything was permanently deleted the same night (Homebrew's records through the `_brew` account). Never reinstall it or re-add an opencode backend; an opencode binary, folder or `:4096` listener reappearing is a finding. |
| **Stdio adapter `claude` profile** and `Copilot-Everything/.mcp.json` `obsidian-bridge` | Retired 2026-10-23 (unused; was an ungated write lane). |
| **Stdio adapter `raycast` profile**, `raycast-launch.sh` and the adapter's `:8798` client | Retired 2026-11-21 by operator decision: Raycast is removed, and both video workflows run from the Copilot agent (the `copilot-video-download` skill, then Command Center's built-in pipeline). The profile refuses to start, and `npm run test:profiles` fails if a video tool, a Raycast tool or the `:8798` client comes back. Its vault tools (the 7 `obsidian_*` tools and `raycast_daily_open`) had gone on 2026-11-18: an ungated write lane around the YubiKey-gated `Obsidian Vault` server (Security Everything `mcp-gates/OBSIDIAN-VAULT-GATE.md`). |
| **Command Center's Raycast video path** (the `videoBackend` setting, the `raycast://` deeplink dispatch, a link on `video_pipeline_run`) | Removed 2026-11-21 (`5fe8472`). `video_pipeline_run` takes a local file or folder; a link is downloaded first by the `copilot-video-download` skill's script, except (2026-11-22, operator decision) a LinkedIn Learning lesson, a Kaltura video or a Strayer library film, which Command Center hands to Downie from a compiled-in list. The run log keeps its old folder, `~/.local/share/raycast-obsidian/`, on purpose. |
| **Engine `viz-bridge-mcp` adapter** | Retired 2026-10-23, never called. Registry tombstone `viz-bridge`. |
| **Engine adapters `chembl-mcp`, `clinicaltrials-mcp`, `pubmed-mcp`, `huggingface-mcp`, `npi-mcp`, `icd10-mcp`, `owkin-mcp`** | Removed 2026-11-04, never called (added 2026-04-27). Registry: `pubmed` and `clinicaltrials-gov` re-pointed at ToolUniverse; the other five are tombstones. |
| **`:8798` `research_publish`**, `scripts/publish-to-vault.js`, `scripts/atlas-stub-creator.js` | Tombstoned 2026-09-22, removed 2026-10-23. The engine writes run notes itself. |
| **Raycast extension** (Obsidian Bridge Fork) and three personal plugins inside the repo | Moved to `~/Code` 2026-10-23. The extension was then retired with Raycast on 2026-11-21: nothing in this repo starts it, and the operator archives its source and uninstalls Raycast. The three personal plugins' installed builds still work. |
| **Copilot fork 3.3.3** (`repos/obsidian-copilot-mcp`) | Retired 2026-10-21; the live fork is the 4.0.0 port. |
| **term-bridge** (`mcp__term-bridge__*`, `tb-gate`) | Retired 2026-07-28. |
| **LM Studio** (`:1234`, proxy `:1235`) | Decommissioned 2026-07-16. Its last code paths went on 2026-12-01 (see the Ollama row). |
| **scholar-sidekick, courtlistener, Tavily, Zoho** connectors | Removed 2026-08-27, 2026-09-15, 2026-07-04 (superseded by `searxng-search`), 2026-10-21 respectively. |
| **Traefik `:11480/:11481`, Prometheus `:9090`, Grafana `:3001`, PM2** | Dead; no scrape target or app ever existed. |
| **InfraNodus / TrevNodus** | Removed 2026-05-06. |
| **Backend emulator `:8789`** | Retired 2026-04-11; Zettelkasten runs in-process. |
| **`claude-cli-bridge` / `claude mcp serve`** | Retired 2026-05-31. The engine's own `claude -p` call (§3.3) is the supported path. |
| **chrome-devtools-mcp, sentinel-cdp-mcp** | Removed. The browser surfaces are the Claude Browser pane and Claude in Chrome (permanent since 2026-11-18; Chrome Profile 2 only); no CDP-based browser MCP comes back. |
| **`trevor-robey-inc-agents/`, `trevor-robey-inc/`** | Flat-merged 2026-05-19 into `Trevor Robey Intelligence Network Citations/`. |
| **Persistent gateway `:18789`** | Removed 2026-04-27 (an unrelated homebrew product). |
