# CONNECTOR-ALIGNMENT — which connector serves which business function

> **Snapshot (2026-07-16).** A human-readable map of every connector to its business function, and — the part that trips people up — **which connectors the research engine can actually use vs. which only work in chat.** The machine-readable source of truth is [`config/connector-registry.json`](config/connector-registry.json) (39 connectors, schema-versioned, with `bound_roles` and `bound_workflow_steps` per connector); this doc summarizes and explains it. When the two diverge, the registry wins. Recommendations are tagged *(recommendation)*.

> **Update (2026-10-21).** The registry now holds **62** connectors (27 subprocess-mcp · 11
> tooluniverse-tool · 24 claude-host-mcp) and a second prefetch map: the engine's business research
> profile (Table A.2). Its `operator_surfaces` ledger was checked against all three host configs
> (`~/.claude.json`, the repo `.mcp.json`, `claude_desktop_config.json`) and is complete (Table C).
> Counts in the tables below are their 2026-07-16 snapshot unless marked; `npm run audit:connectors`
> gives the live ones.

> **Update (2026-12-17), integrated the same day.** The operator installed new claude.ai connectors from Claude
> Duet, listed in [`docs/claude-ai-connectors-2026-12-17.md`](docs/claude-ai-connectors-2026-12-17.md). The
> registry now holds **79** connectors (30 subprocess-mcp · 13 tooluniverse-tool · 36 claude-host-mcp). Eight
> entries were re-pointed to the new installs, nine added (OpenAlex, SciSpace, Wiley Scholar Gateway, Google
> Calendar, Drive, Docs, Sheets, Slides and Stripe), three recorded as declined by the operator (BioRender, the
> hosted Supabase connector and PayPal), and four that no longer load were tombstoned. Tables B and C below are
> up to date with it. None of these connectors reaches the engine.

## The one thing to understand: three execution surfaces

The registry sorts every connector into one of three "surfaces." This is the single most important distinction and the source of most confusion:

| Surface | Count | Can the `run-workflow.js` engine use it? | Meaning |
|---|---|---|---|
| **subprocess-mcp** | 12 | ✅ Yes | A real project MCP under `trinc-bridge/mcp/<slug>-mcp/`. This is what actually feeds your reports. |
| **tooluniverse-tool** | 4 | ✅ Yes (via ToolUniverse prefetch) | Exposed through the vendored Harvard ToolUniverse (v1.5.7, ~2,719 tools). |
| **claude-host-mcp** | 23 | ❌ No | Authenticated at the Claude.ai / Claude Code session level. **Chat-supervisory only** — useful when *you* are in a chat, but invisible to the automated workflow engine unless someone builds a subprocess adapter. |

So when you see "PubMed" or "ChEMBL" available in your Claude chat, that does **not** mean the report engine is using that same connector. The engine reaches PubMed and ClinicalTrials.gov through ToolUniverse and its own local fetchers, and has no ChEMBL connector at all (ChEMBL ids arrive inside Open Targets records). *(Corrected 2026-11-04: this said "the engine uses its own subprocess copies"; those adapter folders were never called and have been removed.)* Several sources exist at **both** layers (a lean engine path, a richer host version for chat) — that overlap is intentional and documented per-connector in the registry.

## Table A — Connectors the engine actually uses (15 product data sources)

> Was 16 until `scrape` was removed on 2026-09-18. The live count is authoritative from
> `config/connector-registry.json` via `npm run audit:connectors`, not from this heading.

These are the `subprocess-mcp` (12) + `tooluniverse-tool` (4) connectors. They are the only ones that flow into deliverables.

| Connector | Business function | Auth |
|---|---|---|
| **pubmed** | Peer-reviewed literature with PMID provenance — every workflow | optional NCBI_API_KEY |
| **scholar-gateway-semantic-scholar** | Citation-context literature lane — every workflow | optional Semantic Scholar key |
| **clinicaltrials-gov** | Trial discovery / eligibility / status | none |
| ~~**chembl**~~ | **REMOVED 2026-11-04** — the `chembl-mcp` adapter folder was never called by the engine. ChEMBL ids still reach reports inside Open Targets records and are re-resolved against the ChEMBL API at delivery. Registry tombstone. | — |
| **faers-tooluniverse** | FDA adverse-event signals — load-bearing for Pharmacovigilance | optional FDA_API_KEY |
| **opentargets-tooluniverse** | Drug-ID resolution | none |
| **europepmc** | Broader open-access literature than PubMed | none |
| **arxiv** | Preprints (comp-bio, bioinformatics, ML) | none |
| ~~**npi-registry**~~ | **REMOVED 2026-11-04** — the `npi-mcp` adapter folder was never called. Chat-side: `npi-host-validate` (Table B). Registry tombstone. | — |
| ~~**icd10**~~ | **REMOVED 2026-11-04** — the `icd10-mcp` adapter folder was never called. Chat-side: `icd10-host-enriched` (Table B). Registry tombstone. | — |
| ~~**huggingface-metadata**~~ | **REMOVED 2026-11-04** — the `huggingface-mcp` adapter folder was never called. Chat-side: `huggingface-host-rich` (Table B). Registry tombstone. | — |
| ~~**owkin**~~ | **REMOVED 2026-11-04** — the `owkin-mcp` adapter folder was never called, and Owkin is not used. Registry tombstone. | — |
| ~~**scrape**~~ | **REMOVED 2026-09-18** — the whitelisted-host adapter and its sidecar are deleted, not disabled. Its one working source (eLife) was restored 2026-09-19 as a key-free SearXNG `json_engine` against the public eLife API. Do not rebuild; the verify-phase gates fail the build if browser automation returns. | — |
| **newsletter-publisher** | Marketing-pack distribution — **Phase 24, disabled** | vendor-issued |
| **notion-sync** | Prospect-tracking handoff — **Phase 24, disabled** | OAuth (done) |
| **searxng-search** | Private web metasearch (key-free; superseded tavily 2026-07-04) — beyond-cutoff open-web lane | none |

> *Note:* `newsletter-publisher` and `notion-sync` are wired as subprocess connectors but belong to Phase 24, which is **disabled** — they are not active in the research flow. See [`SYSTEM-REALITY.md`](SYSTEM-REALITY.md) §4.
>
> *Added after this table was written (all engine-reachable, see the registry for each):*
> `open-targets-graphql` (07-24), `ctgov-design-benchmark` (NCT-traced, the Trial Design Benchmark
> Pack's cohort), `sec-edgar` and `nih-reporter` (09-19, context-only — they cannot ground a
> citation), `europepmc-preprints` (09-19, DOI-bearing), the
> ToolUniverse tools `dailymed`, `openfda-enforcement`, `fda-drug-labeling`, `fda-orange-book`,
> `openalex`, `doaj` (and `rxnorm`, needs investigation), plus the business-profile sources in Table A.2.

## Table B — Chat-only connectors (`claude-host-mcp`: 36 on 2026-12-17, 26 live, 10 tombstoned or declined)

Available to you in a Claude chat, **not** to the workflow engine. Many are richer versions of Table A sources (use them for hands-on research; don't assume a report used them). Each connector's per-action rules (which tools need the operator's go) are in its registry entry.

- **Richer biomedical duplicates of Table A:** pubmed-fulltext (PMC full text), clinicaltrials-enriched (endpoint analysis), open-targets-graphql (the host copy is the bio-research plugin's `ot` server; the engine has its own adapter), biorxiv-medrxiv, tooluniverse-host. **No engine counterpart since 2026-11-04** (the never-called project adapters were removed): drug-search-admet (ADMET + mechanism), huggingface-host-rich (Hub metadata only, never weight files; each write or compute tool needs the operator's go). pubmed-fulltext, drug-search-admet, clinicaltrials-enriched, biorxiv-medrxiv, context7-library-docs, consensus, huggingface-host-rich and gmail were re-pointed to their 2026-12-17 installs.
- **Literature (2026-12-17):** consensus (now the claude.ai connector, free plan), openalex-host (its `resolve_references` checks a whole bibliography, the chat-side citation check since scholar-sidekick was retired), scispace (cites its own page URLs: re-cite by PMID or DOI before anything ships), wiley-scholar-gateway (Wiley full-text search, free plan: 30 queries, resetting 2027-01-01).
- **Specialty research:** synthesize-bio (generative genomics GEM-1; adapter `missing(design-corrected)`, a supervised remote-MCP client, **not** a prefetch source; its host connector was not present on 2026-12-17, and the adapter decision is still the operator's), tavily (**SUPERSEDED 2026-07-04** by searxng-search — registry tombstone, bound to nothing).
- **Pipeline plumbing:** obsidian-bridge (vault READ-BACK, context-only — vault-search over its Unix socket `vault-search.sock` since 2026-12-01, when it replaced Miyo's `:8743`, with the vault bridge's socket `vault-bridge.sock` as fallback; **notes are written by the engine's own post-run publisher, not through this connector**, since 2026-09-22), research-memory (WIRED 2026-09-22: engine-side ingest + `research_memory_priors`, context-only, offline embedder; its store is the node:sqlite file `~/.local/share/trinc/research-memory/packs.sqlite` since 2026-12-01, when the Qdrant store behind `:6433` went with Miyo), scheduled-tasks, mcp-registry.
- **Operator tools (not product data):** github, gmail (live again since 2026-12-17 through the claude.ai Gmail connector, **drafts only**: every send, reply or forward is the operator's call), filesystem-sandboxed, sequential-thinking, context7-library-docs. **Business (2026-12-17):** google-calendar (reading is fine; creating, changing or answering an event is the operator's call), google-drive, google-docs, google-sheets and google-slides (the Drive connector stays out of `TRINC/Monorepo/`, `Backups/`, `Skills-Integrations/` and `NotebookLM/`), stripe (the planned invoicing rail: any invoice, payment link, price, refund or account change needs the operator's go, with the amount and who pays named; prices only from `OFFERINGS.md`).
- **Declined by the operator (2026-12-17), tombstoned so they don't come back:** biorender (its free plan bars commercial and publication use), supabase-hosted (Supabase runs self-hosted on Podman instead; the hosted connector manages cloud projects that can cost money), paypal (Stripe instead).
- **Absent since 2026-12-17, tombstoned:** semantic-search-host, icd10-host-enriched, npi-host-validate and patsnap no longer load in any session, so `~~patent` is unbound.
- **Procurement-gated KOL (documentation-only, added 2026-07-16):** guidepoint-expert-network, third-bridge-expert-network — `tools:[]`, adapter_status `identified-procurement-gated`; connect on the first signed KOL deal ($19,950 tier), pick one.

## Table A.1 — Citation-integrity engine fetchers (2026-06-12, not in the surface table)

The post-research citation-integrity layer added two engine-internal data lanes that sit
outside the three-surface model above (they are neither claude-host nor ToolUniverse tools):

| Lane | Business function | Source | Auth |
|---|---|---|---|
| **ctgov-supplemental** | STOP-REASON ARCHAEOLOGY — searches ClinicalTrials.gov API v2 for TERMINATED/WITHDRAWN/SUSPENDED trials in a condition, returning each trial's `whyStopped` text plus protocol change-history (version count + most-amended modules). A **local fetcher** (not ToolUniverse), routed into role prefetch via a new local-fetcher seam in `tool-prefetch.js` (tool name `ctgov_stopped_trials`); session-cached; each record NCT-traced. | ClinicalTrials.gov API v2 + internal history endpoint | none |
| **crossref-retraction** | DOI RETRACTION SCREEN — checks each cited DOI against Crossref `/works/{DOI}` for retraction (`relation.is-retracted-by` / update-to type `retraction`). Fail-soft: Crossref errors yield no retractions, so a network blip can never wrongly block a report. | Crossref REST | none |

These feed the report-level citation gate (see SYSTEM-REALITY.md). The gate cross-checks every
identifier cited in the assembled report against the union of identifiers **actually retrieved at
runtime**: a cited id is "grounded" if it was present in fetched evidence, else "ungrounded." The
report hard-fails (`PHASE30_CITATION_UNVERIFIED`) below the `minGroundedCitationRatio` threshold,
and hard-stops (`PHASE30_CITATION_RETRACTED`) if any cited DOI is retracted. Citations are thus
**grounded in the source records actually retrieved at runtime + DOI retraction-screened (Crossref)**,
and — since the post-research integrity layer (validated 2026-07-10) — **re-resolved per identifier
against the issuing public registry at delivery** (`citation-reresolver.js`: PMID → NCBI, NCT →
ClinicalTrials.gov v2, DOI → Crossref; VERIFIED / UNRESOLVED / UNCHECKED in the reproducibility
manifest, any UNRESOLVED id blocks delivery). Ground truth: `SYSTEM-REALITY.md` → "GAP CLOSED".

The layer also adds two mission-bundle deliverables: `deliverables/citation-integrity.md` (a graded
provenance ledger A/B/C/D from the grounded ratio; F/BLOCKED on retraction) and
`deliverables/graveyard-memo.md` (terminated/withdrawn/suspended prior programs in the indication,
each NCT-traced with the sponsor's stated stop reason — never invented — and a protocol
amendment-risk band rendered deterministically from the fetched records).

## Table A.2 — Business research profile sources (2026-10-21)

A workflow template with `"research_profile": "business"` (`business-research-pack`,
`cost-reduction-analysis`, `market-landscape`) reads `config/tool-prefetch-map.business.json` instead
of the biomedical map. Same roles, same citation gate, same re-resolution manifest; these four sources
supply identifiers the gate can ground and the re-resolver can check. Registry lane **`research`**
(with `research_profile: business`) — not the `business` lane of Table C. Detail:
[`docs/business-research-lane.md`](docs/business-research-lane.md).

| Connector | Cite as | Re-resolved at delivery by | Auth |
|---|---|---|---|
| **web-evidence** | `WEB: <12 hex>` (hash of the exact page text the model saw) | re-reading and re-hashing the run's stored snapshot — proves *what was read, from where, when*, not that the page is live or correct | none (through `searxng-search`) |
| **sec-filings-citable** | `SEC: <CIK>/<accession>` | the filing's EDGAR `index.json` (403 = UNCHECKED) | none |
| **world-bank-indicators** | `WB: <indicator>` | `/v2/indicator/<id>` — the series exists; the value is quoted as returned | none |
| **openalex-works** | `doi: …` (works without a DOI are dropped) | Crossref, plus the retraction screen | none |

No business-profile run exists on disk yet (2026-10-21); the lane is proven by its offline test suite
only. No plugin server and no Table C surface is in either prefetch map.

## Table C — Infra / ops / operator surfaces (not product)

Every server registered in `~/.claude.json` (user scope), the repo [`.mcp.json`](.mcp.json) and
`claude_desktop_config.json`, checked 2026-10-21 and updated 2026-12-08 for the 2026-12-04 retirements: today
`~/.claude.json` registers `alphaxiv` and `searxng-search` at user scope and `xcode` at local scope for this folder,
the repo `.mcp.json` declares four servers, and `claude_desktop_config.json` lists none. Re-checked 2026-12-17:
unchanged. Full records: the registry's `operator_surfaces`.

| Server | Role |
|---|---|
| ~~**falcon**~~ | **Local falcon MCP RETIRED 2026-10-09.** Falcon itself, reached after that only through Security Everything's Falcon-Strike lane, was retired with Security Everything on 2026-12-04. Not a product data source. |
| ~~**firewalla**~~ · ~~**sudo-gate**~~ · ~~**phone-gate**~~ · ~~**klsense-btt**~~ | **Unregistered 2026-12-04** with Security Everything (`~/IT-Setup/TEARDOWN-RUNBOOK.md`, Phase 5), with the gates behind them. Firewalla is managed in the Firewalla app; root steps are the operator's, in Terminal. |
| **trinc-content** | Content creation for the business channels (YouTube · TikTok · Instagram · Facebook Page · AWS Data Exchange). Registered in the repo [`.mcp.json`](.mcp.json) 2026-09-19. **Source in the monorepo at [`Claude/trinc-content-mcp/`](../Claude/trinc-content-mcp/) since 2026-10-21**; `.mcp.json` launches the staged copy `~/.claude/mcp-servers/trinc-content/` (re-run its `install-connector.sh` after editing). **Ungated since 2026-12-04:** the `operator-approved-gate arm trinc-content` gate (2026-10-21) went with Security Everything. Drafts and gates copy from release-bundle deliverables and the brand canon. **Business lane — must never enter either prefetch map.** Publishing is inert: no channel has a credential and there is no send path in the code. |
| **trinc-obsidian** | Claude's one door into Obsidian (repo `.mcp.json`; dispatch lane 2026-10-07, widened 2026-10-23): starts and watches engine runs on the Command Center bridge (its Unix socket `command-center.sock`), read-only vault search/read there, and Viz renders through the Viz Studio socket (`viz-studio.sock`) written only into `Visualizations/`. It is never an evidence source. Dies with Obsidian. |
| ~~**opencode**~~ | **Retired 2026-10-23** (operator): the Claude → opencode free-model delegation worker is disconnected from every Claude surface. opencode itself was removed from the Mac on 2026-11-28, and the Copilot agent runs on its claude backend; neither is a connector of this engine. |
| ~~**perseus-vault**~~ · **perseus-business** | Agent memory. The machine-global vault was unregistered on 2026-12-04; the business vault (repo `.mcp.json`) stays, ungated since its YubiKey scope went with Security Everything that day. Memory, not evidence. |
| **miyo** · **FilesystemPlus** | Claude Desktop's vault search/edit and filesystem servers. Miyo was removed on 2026-12-01 (vault-search replaced it), and the session gate that exempted it went with Security Everything on 2026-12-04. The engine's own Miyo read-back is separate and context-only. |
| ~~**github**~~ | **Dropped 2026-12-04** with Security Everything's gated launchers (`gh` isn't installed; pushes don't need it). |
| **gmail** | The business mailbox is Gmail. Since 2026-12-17 the claude.ai Gmail connector reaches it, **drafts only** (Table B; registry `gmail`). The local gated `gmail` server, **out of service since 2026-09-05** by operator decision, stays retired and is in no Claude config (its gate scope went with Security Everything on 2026-12-04). |
| **claude.ai account connectors** | Host-managed and signed in through claude.ai, so none of them is in the three host configs above. They reach Claude Code sessions in the Desktop app, each registered in the registry under its own entry (Table B), and none may enter either prefetch map. The full list as of 2026-12-17: `docs/claude-ai-connectors-2026-12-17.md`. |
| ~~**cdp-pipe**~~ | **GONE 2026-09-18.** The browser surfaces are the in-app **Claude Browser pane** (`mcp__Claude_Browser__*`; its `cb` gate went with Security Everything on 2026-12-04) and, since 2026-11-18, Claude in Chrome in Chrome Profile 2. Neither is a product data source. |
| ~~**zoho-mail**~~ · ~~**zoho-trinc**~~ | **RETIRED 2026-10-21** (operator decision): everything is on Google Workspace. **Zoho account closed 2026-10-21; DNS checked clean the same day** (SPF Google-only, no Zoho DKIM or verification record). Never register or bind either again; the session gate no longer lists them, so a new registration would be ungated. Gmail does not hold the Zoho-era history (only 17 pre-cutover conversations were found before the delete), so the 2026-07-22 "1,251/1,251 imported" count is not evidence that it does. Canonical record: `03-platforms/google-workspace/google-workspace.md`. |

The AWS Management Console is reached through the in-app **Claude Browser pane**, operator-driven (its `cb`
YubiKey gate went with Security Everything on 2026-12-04), not through the product pipeline. *(Corrected 2026-09-19: this line
previously described a Claude-for-Chrome extension profile. That lane was retired 2026-09-18 and no
Chrome extension lane exists or may be installed.)*

## Gaps & recommendations

1. **Unauthenticated connectors — updated 2026-12-17** (corrected before on 2026-10-21, when the
   2026-07-29/31 verification in `PLUGIN-BINDINGS.md` reversed an Owkin-first recommendation). Nothing is
   recommended for authorization now: the operator declined BioRender on 2026-12-17 (its free plan bars
   commercial use), and Wiley is reached through the claude.ai Wiley Scholar Gateway connector, so its
   bio-research plugin copy stays unauthenticated. *(As recorded in `config/plugin-bindings.json` →
   `oauth_posture`)* Synapse only if its datasets are wanted; **do not** authorize Owkin (not used by this
   business; until 2026-11-04 this said it duplicated the engine's `owkin-mcp`, a folder nothing called,
   since removed); read alphaXiv's terms before its first OAuth, then register it within 7 days. The
   `data` plugin's six needs-auth servers all map to NONE — leave them. Synthesize Bio is recorded as
   `blocked-operator-decision` in the registry, and its host connector was not present on 2026-12-17.
2. **Overlap is intentional but undocumented for buyers.** A deliverable should state which lane produced a citation if you ever expose the pipeline to a buyer; the engine uses the lean subprocess lane (since 2026-11-04 that means ToolUniverse plus the project's live local fetchers; the never-called per-source adapters were removed). *(Update 2026-06-12: partially addressed — every mission bundle now ships `deliverables/citation-integrity.md`, a graded provenance ledger attesting that cited identifiers are grounded in the source records actually retrieved at runtime and DOI retraction-screened against Crossref. It does not yet name which connector lane produced each citation.)*
3. **Phase 24 connectors (notion-sync, newsletter-publisher) are wired but disabled.** Leave disabled until there's a reason to publish; revisit alongside the Phase 31 deployment decision.
4. No rogue, duplicate, or dead-path registrations were found — the alignment work here is **documentation**, not reconfiguration. *(Re-checked 2026-10-21 against all three host configs: still true. Two audit blind spots were found instead — the script reads only the biomedical prefetch map and scans only rpm plugin packages; both were checked by hand, and a tested patch is proposed to the hub session. Both are closed now: the audit reads both prefetch maps and scans the CLI plugin packages.)* *(Corrected 2026-11-04:
   seven dead-path registrations did exist. `chembl`, `clinicaltrials-gov`, `pubmed`, `huggingface-metadata`,
   `npi-registry`, `icd10` and `owkin` named adapter folders that nothing called. The folders were removed;
   `pubmed` and `clinicaltrials-gov` were re-pointed at ToolUniverse, which is how they always ran, and the
   other five were tombstoned.)*
