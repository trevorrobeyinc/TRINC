# claude.ai connectors installed from Claude Duet — inventory of 2026-12-17

> **Documentation only** (operator, 2026-12-17). The operator installed these connectors from Claude Duet in
> claude.ai, to be integrated with TRINC later. This page records what they are and where the repo's records stand.
> Nothing was configured: `config/connector-registry.json`, `config/plugin-bindings.json` and both prefetch maps are
> unchanged. Integrating them is a later session's work (section 6), and every step that sends, publishes, pays or
> creates infrastructure stays the operator's decision.

> **Integrated later the same day (2026-12-17).** Sections 2, 4 and 6 describe the repo before the integration;
> `config/connector-registry.json`, `config/plugin-bindings.json`, `PLUGIN-BINDINGS.md` and `CONNECTOR-ALIGNMENT.md`
> are current now. The operator's decisions:
> - **Kept**, because they cost nothing: PubMed, Clinical Trials, ChEMBL, bioRxiv, OpenAlex, Consensus, SciSpace,
>   Wiley Scholar Gateway, Hugging Face and Context7, and the Google Workspace set (Gmail, drafts only; Calendar,
>   Drive, Docs, Sheets and Slides). Claude Docs stays in the `operator_surfaces` ledger.
> - **Declined**, each tombstoned in the registry: BioRender (its free plan bars commercial and publication use), the
>   hosted Supabase connector (Supabase goes self-hosted on Podman, in its own session) and PayPal (uninstalled;
>   Stripe is the invoicing rail, registry `stripe`, with the same money rule as section 5's item 2).
>
> BioRender, SciSpace, Wiley Scholar Gateway and Stripe were installed after this inventory was read. Four connectors
> expected from Claude Duet loaded in no session that day, a fresh one included: Arca FDA, Trials & PubMed (one
> connector), ICD-10 Codes, Open Targets and CMS Coverage. The claude.ai directory lists all four, but this account
> shows each as not connected, so none has an install id and none has a registry entry yet. The audit now skips the
> Desktop packages withheld from Claude Code (section 4), and its plugin section shows zero ⚠ again.

## How this was read

- `session_connectors_status` in a Claude Code Desktop session on 2026-12-17, about 05:50 PST (worktree branch
  `claude/distracted-morse-92d1cf` at `5e4a5ce8`). The 17 rows of kind `connector` are the claude.ai account's
  connectors as that session saw them, all `connected`.
- The registry and the bindings at the same commit, and the read-only `node scripts/audit-connector-coverage.js`
  (section 4).
- Tool names come from the session's tool list. A connector's tool prefix is `mcp__<connector id>__`; a reinstalled
  connector gets a new id, so a prefix the registry recorded earlier no longer matches.

## 1. The connectors (17, all connected)

16 of the 17 prefixes are new to the repo. Only Claude Docs was recorded before (2026-10-21, in the registry's
`operator_surfaces` ledger).

| Connector | Tool prefix | Tools | What it reaches | In the repo today |
|---|---|---|---|---|
| Hugging Face | `mcp__06721f43-f043-476b-a869-f17d8fef8aa8__` | 11 | Hub repos and files, jobs, sandboxes (`create_repo`, `hf_fs_write`, `hf_jobs`, `hf_sandbox_exec`) | `huggingface-host-rich`, at the old `8f9ee7eb…` |
| Clinical Trials | `mcp__11fd19cc-4d76-4805-828c-d0a1c489853e__` | 6 | ClinicalTrials.gov search, trial details, sponsors, investigators, endpoint analysis, eligibility | `clinicaltrials-enriched`, at the old `e1fbcace…` |
| Claude Docs | `mcp__1a59c906-04da-521d-bda7-7f71b9f9e01c__` | 8 | Claude's own documents: create, read, update, batch, query, export, delete, guide | recorded: the `operator_surfaces` ledger ("documents") |
| ChEMBL | `mcp__37cba5ae-8e7e-4d10-a9b2-29870afee4c9__` | 6 | Compounds, targets, bioactivity, mechanism, drugs, ADMET | `drug-search-admet`, at the old `efb88440…` |
| Consensus | `mcp__4540ff30-7d78-4ef9-90ef-61a5570c250f__` | 14 | Paper search with claim support, collections, threads | `consensus`, at `mcp__plugin_bio-research_consensus__` |
| Google Sheets | `mcp__640ed309-7673-49f9-ba23-6c943ca0d75d__` | 9 | Read and write values and formulas, insert rows, copy sheets | none |
| Google Slides | `mcp__68ba3331-2079-4ce2-b0b1-10c123c2b7db__` | 4 | Read and update presentations | none |
| Supabase | `mcp__6cd71c37-6fbb-4df5-952c-18f48892dca2__` | 37 | Projects, branches, SQL, migrations, edge functions, logs, costs (`create_project`, `confirm_cost`, `execute_sql`) | none |
| Google Calendar | `mcp__799078d2-d1ab-4c73-ae09-a26d6e8cc216__` | 9 | Calendars and events: list, search, create, update, delete, respond | none (`~~calendar` is bound by name only) |
| bioRxiv | `mcp__7a48a4a0-284b-4da0-b006-82ff1df55ef4__` | 7 | Preprints by date and category, funders, published versions, statistics | `biorxiv-medrxiv`, at the old `d3109d6a…` |
| PayPal | `mcp__8943f0c8-d0ab-4922-94af-be0686ecb2cf__` | 5 | `create_invoice`, `send_invoice`, `list_invoices`, `list_transactions`, `list_disputes` | none |
| Gmail | `mcp__a90a3b5e-2577-4e76-b6af-c77b09c550e8__` | 31 | Threads, messages, drafts, labels; `send_message`, `reply`, `forward` | `gmail`, at the old `ef0bc6fb…` |
| OpenAlex | `mcp__afc17758-f69c-4ad0-85c0-b06bfc399275__` | 19 | Works, authors and other entities, citations, reference resolution, curations | none |
| Context7 | `mcp__c9d9ea8f-1ffc-4aba-87ea-9f21dca1617a__` | 2 | Library and framework documentation | `context7-library-docs`, at `mcp__context7__` |
| Google Docs | `mcp__d82d94c1-4c05-4d21-a9a0-bf932b9d17bc__` | 2 | Read and update a document | none |
| PubMed | `mcp__f1f47e79-6adc-4bcf-bde5-1d3d7c2125dc__` | 7 | Search, metadata, related articles, PMC full text, citation lookup, id conversion | `pubmed-fulltext`, at the old `6cb39404…` |
| Google Drive | `mcp__f24b7219-f58a-44b5-896f-9617aa92c0e2__` | 15 | Search, read, download, create, update, copy, share, trash, revisions | none |

The same session also had these servers, which are not claude.ai connectors:

- **Plugin servers:** `plugin:paypal:paypal-sandbox` (46 tools), and the bio-research plugin's `pubmed` (7), `biorxiv`
  (7), `c-trials` (6), `chembl` (6) and `ot` (5), which serve the same sources as four of the connectors above, plus
  Open Targets. `plugin:pdf-viewer:pdf` (9).
- **Project servers** (`.mcp.json`): `searxng-search` (5), `perseus-business` (57), `trinc-content` (12),
  `trinc-obsidian` (27).
- **User scope:** `alphaxiv` (needs auth) and `xcode` (failed with "Connection closed"; its registration needs Xcode
  open).
- **App-provided:** `claude-artifacts` (42), `easel` (1, a `chart` tool) and `scheduled-tasks` (6).

## 2. Where the repo's records stand (unchanged today)

### 2a. Registry entries that name an older prefix of the same service (8)

Each pair was matched by the tools the entry lists against the connector's tools.

| Registry entry | Prefix it names | Today's connector | Tool list |
|---|---|---|---|
| `biorxiv-medrxiv` | `mcp__d3109d6a-2eec-4d76-b38b-e7e707fff0e7__` | bioRxiv | same tools |
| `huggingface-host-rich` | `mcp__8f9ee7eb-f037-4a08-9908-87bc7dc9fe80__` | Hugging Face | **changed**: 3 of the entry's 9 tools remain (`hub_repo_details`, `hf_whoami`, `dynamic_space`); its other 6 (`hub_repo_search`, `paper_search`, `space_search`, `hf_doc_search`, `hf_doc_fetch`, `hf_hub_query`) are gone, and today's 11 add repos, files, jobs and sandboxes |
| `gmail` | `mcp__ef0bc6fb-ada9-4068-8666-760f1ec94e4f__` | Gmail | the entry lists 6 tools (drafts, labels, thread search and read), all still offered; today's 31 add sending (`send_message`, `reply`, `forward`), trash and spam |
| `pubmed-fulltext` | `mcp__6cb39404-df07-4b18-8c1e-84348b5903de__` | PubMed | same tools |
| `drug-search-admet` | `mcp__efb88440-c38c-4fba-aeb7-f3270490e9dc__` | ChEMBL | same tools |
| `clinicaltrials-enriched` | `mcp__e1fbcace-eff5-41e6-95c2-69e2dedf64b3__` | Clinical Trials | same tools |
| `context7-library-docs` | `mcp__context7__` | Context7 | same tools |
| `consensus` | `mcp__plugin_bio-research_consensus__` (a plugin server no session shows today) | Consensus | the entry lists `search`; today there are 14 tools |

### 2b. Recorded prefixes that no session showed today (9)

`tavily` (`11a574c2…`; its entry already reads superseded by searxng-search), `npi-host-validate` (`1af02170…`),
`icd10-host-enriched` (`7872ec95…`), `semantic-search-host` (`7bb47381…`), `patsnap` (`87f03f9c…`),
`synthesize-bio` (`c61b22f1…`, blocked on an operator decision), `open-targets-graphql`'s `host_surface_tool_prefix`
(`deb8af66…`; the bio-research plugin's `ot` server reaches Open Targets today),
`excluded_infrastructure.tool_prefixes[5]` (`e0f5f089…`), and the visualize copy in the `operator_surfaces` ledger's
"claude.ai account connectors (documents; visualize)" line (`6f616b42…`; this session's visualize tools are
`mcp__visualize__*`).

A note for reading these entries: `adapter_status: missing` on a `claude-host-mcp` entry means only that no
subprocess adapter exists. It is the normal state of a chat-only connector (`scheduled-tasks` and `mcp-registry` carry
it and are present), not a sign that the connector is gone.

### 2c. Connectors with no registry entry (8)

OpenAlex, Supabase, PayPal, Google Sheets, Google Slides, Google Docs, Google Drive and Google Calendar. The PayPal
plugin's `paypal-sandbox` server, `easel` and `claude-artifacts` have none either. OpenAlex as a source is in the
registry twice, for the engine's own access (`openalex-tooluniverse`, a ToolUniverse tool, and `openalex-works`, the
business lane's subprocess adapter, both `wired`), but not as this connector.

### 2d. Bindings (`config/plugin-bindings.json`, last reconciled 2026-12-08)

- `~~email` → Gmail, bound, **draft only**. The Gmail connector is now a live MCP path to the mailbox.
- `~~calendar` → Google Calendar, bound by name with no registry id. The connector is now a path to it.
- `~~office suite` → Google Workspace. The Docs, Sheets, Slides and Drive connectors reach it.
- `~~literature` lists `consensus` among its registry ids, at the dead plugin prefix. OpenAlex is a candidate.
- `~~data warehouse` is unbound. Its fallback text is stale twice over: it names the feed's `data/` folder (the v1.0
  build; v1.1 is `refresh-2026-12-16/`) and the Qdrant store on `:6433`, removed with Miyo on 2026-12-01. Supabase is
  not a binding for it without an operator decision (section 5).
- No category covers payments, so PayPal has none.

### 2e. `CONNECTOR-ALIGNMENT.md`

Table B's operator-tools line ("as of 2026-10-21") and Table C's `gmail` row say no MCP path to the mailbox is live.
The Gmail connector is one now. Its gaps item 1 calls Scholar Gateway a connected connector; no session showed one
today.

## 3. Also on this Mac: Desktop plugins (not connectors)

The Desktop app's plugin list for the Mac's second Claude account holds 15 plugins whose package folders are dated
2026-12-14 to 2026-12-17. This page records them because they change the audit, not as part of what was installed
from Claude Duet.

- **Claude Science** (catalog `claude-science`): `claude-science` (19 skills; a local server named `code` in its
  `.mcp.json`) and 12 `sci-*` plugins of one skill each: drug research, gene regulation, human genetics, cancer
  genomics, protein structure, biomedical literature, single cell, protein design, pathways, small molecules, gene
  and protein lookup, and omics datasets. Their manifest withholds all 13 from Claude Code and from non-chat sessions
  (`withheldFromApplications`), so no Claude Code session, and no engine run, loads them. Four declare servers
  inline in their `plugin.json`: drug research (`chembl`, `clinical-trials`, `pubmed`), cancer genomics
  (`clinical-trials`, `pubmed`), biomedical literature (`biorxiv`, `pubmed`) and small molecules (`chembl`).
- **Anthropic plugin directory:** PayPal (the `paypal-sandbox` server, with 7 `paypal:*` skills and commands) and
  Superpowers (15 `superpowers:*` skills). Neither is withheld; this Claude Code session loads both.

## 4. Audit baseline (2026-12-17, read-only)

`node scripts/audit-connector-coverage.js` exited 0. Root `CLAUDE.md` asks for zero ⚠ in its plugin section, and
there is now one: "Plugin-INLINE MCP servers", for the four Claude Science packages above. The audit scans the
Desktop app's plugin packages and does not read `withheldFromApplications`. Elsewhere it still reports 5 MEDIUM
adapter gaps (`pubmed-fulltext`, `drug-search-admet`, `clinicaltrials-enriched`, `consensus`, `patsnap`) and 2
entries needing investigation (`semantic-search-host`, `rxnorm-tooluniverse`), as before.

## 5. Constraints that bind the integration

1. **The engine never sees these connectors.** Engine role calls run with `--tools ""`, `--strict-mcp-config` and
   `--setting-sources ""` (`trinc-bridge/core/llm-adapter.js:213-253`), so no account connector or Desktop plugin
   reaches a workflow run. A source becomes engine evidence only as a subprocess adapter or a ToolUniverse prefetch
   tool in the registry, behind the citation gate. Until then, whatever the research connectors (PubMed, Clinical
   Trials, ChEMBL, bioRxiv, OpenAlex, Consensus, Hugging Face) return is analyst-lane context
   (`trinc-bioresearch:ad-hoc-research`), never gated evidence.
2. **Money (PayPal).** `create_invoice` and `send_invoice` bill a customer. The repo records no PayPal account:
   `STATUS.md:18` says the AWS Marketplace payout is the only way to receive money today. Adding PayPal as a payment
   rail is the operator's decision first. Prices come only from `OFFERINGS.md`, and each invoice or send needs the
   operator's explicit approval. The plugin's server is a sandbox.
3. **New infrastructure (Supabase).** A Supabase project is a new service. The infra freeze holds until the first AWS
   product ships, and its one exception is the `trinc-daas-feed` stack (`STATUS.md:124`). `create_project` and
   `confirm_cost` can start billing.
4. **Sending (Gmail, Calendar).** `send_message`, `reply` and `forward` send as the operator, and `~~email` stays
   draft only. Creating or changing a calendar event, such as a deadline from `trinc-business:compliance-calendar`,
   is the operator's call each time.
5. **Publishing (Hugging Face).** `create_repo` and `hf_fs_write` publish. The gated teaser
   (`03-platforms/huggingface/gated-teaser/`) goes up only on the operator's go.
6. **Backups stay on the Drive mount.** `TRINC/Monorepo/`, `TRINC/Backups/`, `Skills-Integrations/` and
   `NotebookLM/` are refreshed through the DriveFS mount with the proofs root `CLAUDE.md` describes. The Drive
   connector's `create_file`, `update_file` and `trash_file` stay away from them: NotebookLM binds a source to one
   Drive file, so a recreated file leaves a dead source.
7. **Auth stays in claude.ai.** The connectors are signed in there by the operator. No connector credential goes
   into the registry or any repo file.

## 6. For the integration session

**When:** this folder's `CLAUDE.md` asks that a connector authenticated at the Claude-host level get a registry
entry within 7 days of its authentication, and `npm run audit:connectors` after it. The install date is not recorded
here; counted from this inventory, the entries are due by **2026-12-24**.

1. Settle with the operator which connectors TRINC wants. Record each "no" with `trinc-engineering:stack-decision`,
   so a later session does not propose it again.
2. In `config/connector-registry.json`: re-point the 8 entries in 2a, prefixes and tool lists; tombstone or mark the
   9 prefixes in 2b; add entries (chat-only `claude-host-mcp`) for the wanted connectors in 2c; update the
   `operator_surfaces` ledger line.
3. In `config/plugin-bindings.json` and `PLUGIN-BINDINGS.md`: the five bindings in 2d.
4. Decide how the audit should treat Desktop packages withheld from Claude Code, so its plugin section shows zero ⚠
   again.
5. Bring `CONNECTOR-ALIGNMENT.md` Tables B and C up to date (Gmail, Scholar Gateway), and the skills that name
   connectors. `trinc-bioresearch:problem-selection` names `consensus` and Scholar Gateway.
6. Run `node scripts/audit-connector-coverage.js` from the engine folder and `bash ops/tr-suite/verify.sh` from the
   repo root.
