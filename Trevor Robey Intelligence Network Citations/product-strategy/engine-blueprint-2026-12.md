# TRINC's own research engine: blueprint (2026-12-08)

**Status: approved plan, phase 1 being built.** Name: **TRINC** (the operator's decision of 2026-12-10; "TRINC
Evidence Engine" was only a working name; see "Open decisions"). Companion: [`competitive-landscape-2026-12.md`](competitive-landscape-2026-12.md), which
explains why these modules and not others.

## In plain words first

The engine already belongs to TRINC. It is about 40,500 lines of TRINC's own JavaScript: a clean-room rebuild that kept
a few of OpenClaw's design ideas but runs none of OpenClaw's code. Until the relabel of 2026-12-10 it also kept OpenClaw's
name, as attribution: the folder `openclaw-bridge/` (now `trinc-bridge/`) and the `cleanRoomDerivative: true` flag in its
config. Provenance is in `NOTICE.md`. Its only npm dependency is `zod`.

What TRINC rents is the writer. Three times per run the engine hands Claude a prompt (scout on Sonnet 4.6; analyst and
synthesizer on Opus 4.8, `config/role-provider-map.json`), and Claude writes prose. Everything around those three
calls is TRINC's: what to fetch and from where, what counts as evidence, the citation gate, retraction screens,
registry re-resolution, the deterministic memos, the packaging, the delivery checks.

So "proprietary" does not mean replacing Claude. A rival can rent the same Claude tomorrow. It means making the part
TRINC owns do more of the deciding: **Claude writes; TRINC's code decides what counts as evidence, computes every
number, checks every claim, and measures itself.** Think of a newspaper. The reporter (Claude) is freelance and anyone
can hire them. The newspaper's value is the fact-checking desk, the archive, the corrections policy and its track
record, and those are what this blueprint builds.

## 1. Owned and rented today

| Layer | Status | Where |
|---|---|---|
| Orchestration (mission → dataset → offer → approve → export) | Owned | `core/workflow-engine.js`, `scripts/run-workflow.js` |
| What to retrieve, and from where | Owned | `core/tool-prefetch.js`, `config/tool-prefetch-map.json`, 9 engine fetchers |
| Citation gate, retraction screen, re-resolution, attribution check | Owned | `core/citation-gate.js`, `mcp/{crossref,pubmed}-retraction`, `mcp/citation-reresolver`, `core/citation-attribution.js` |
| Deterministic deliverables | Owned | `monetization/{graveyard-memo,design-benchmark,search-coverage-ledger,integrity-rating}.js` |
| Delivery controls | Owned | `scripts/build-buyer-zip.js`, `scripts/_delivery-checks.js`, `core/customer-run.js` |
| Reasoning and prose | Rented (Claude) | `core/llm-adapter.js`, `config/role-provider-map.json` |
| Biomedical tools | Third-party (Apache-2.0) | `vendor/tooluniverse` (14 tools wired) |
| Data | Public sources | PubMed, ClinicalTrials.gov, Crossref, Open Targets, Europe PMC |

**How it stays proprietary.** As a trade secret: the repo stays private, and the methods, rules, prompts and
taxonomies are never published (with NDAs where they must be shown). Whether AI-assisted code is protected by copyright
depends on human authorship; that is a question for the deferred counsel hour, not something this document settles.

**The gap this blueprint closes.** The engine proves that each cited identifier was retrieved, resolves at its
registry, is not retracted and names the right author. It never checks what a sentence says about the source. Run #7
proved the cost: every citation passed, and the report still said "14 of 20 trials" use ALSFRS-R when its own registry
records say 9 of 20. Runs keep the retrieved identifiers (`fetched_citation_ids`) but not the retrieved text, and
`SYSTEM-REALITY.md` §3 says plainly that no per-citation evidence ledger exists.

## 2. The modules

```
retrieve ─► [1 Evidence Vault] ─► [2 Fact Compiler] ─► Claude roles write with fact-table numbers + passage anchors
                                                       (+ [6 prosecutor] argues the bear case)
  ─► citation gate (exists) ─► [2 number check] + [3 Claim Ledger] + [4 Goalpost Check]
  ─► re-resolution · retraction · attribution (exist) ─► delivery decision (exists; new flags)
  ─► sealed bundle ─► [8 Thesis Watch] + [7 Forecast Ledger] after delivery      [9 Eval harness] guards every step
```

| # | Module | What it does | Builds on | Proof that it works |
|---|---|---|---|---|
| 1 | Evidence Vault | A content-addressed snapshot of every retrieved record, with numbered passages; kept inside the run folder for customer runs | the business lane's snapshot store (`mcp/business-sources/web-evidence.js`); `core/tool-prefetch.js` `renderRecord`; `core/agent-engine.js` `collectEvidenceContent`; `core/customer-run.js` | a manifest re-hash test |
| 2 | Fact Compiler + number check | Deterministic facts (cohort N of M; counts by phase, status, sponsor class and design; enrollment actual against estimated; endpoint families), each with its formula and record ids. The facts go into the benchmark roles' prompt, and a check flags model-typed cohort numbers that disagree with a fact | the records behind `monetization/design-benchmark.js`; `core/tool-prefetch.js`; `core/workflow-engine.js` `buildPostGateArtifacts`; the attribution check's flag-and-mark pattern | run #7: "14 of 20" flagged; the fact says 9 |
| 3 | Claim Ledger | Sentence claims → cited ids → passages. Deterministic checks first (numbers, entities, direction words), then an isolated reviewer call (Sonnet reviews Opus; it sees only the claim and the passages) → SUPPORTED / PARTIAL / UNSUPPORTED / CONTRADICTED / NOT_CHECKABLE. Writes a hash-chained `claim-ledger.md`/`.json` and inline marks; flag `claim_support_below_threshold` (blocking stays off until the operator turns it on) | `core/citation-extractor.js`; the mark code in `core/citation-gate.js`; `core/reproducibility-manifest.js`; BM25 in `mcp/business-sources/evidence-desk.js`; the chain-hash pattern in `monetization/delivery-evidence-ledger.js`; `core/llm-adapter.js` `buildClaudeCodeArgs` | reviewer agreement on a hand-labelled claim set drawn from sealed reports |
| 4 | Goalpost Check + trial dedup | The registered primary outcome against the linked paper's stated primary (switched, added, timeframe changed, consistent), plus spin cues. Papers grouped by NCT, so counts are of independent trials, not papers | `mcp/ctgov-supplemental/`; the PubMed prefetch; the renderer pattern of `monetization/graveyard-memo.js` | COMPare-documented trials as fixtures |
| 5 | Base-Rate Engine | Reference classes with stated selection rules; every rate traceable to an NCT list and rendered as facts | Feed v1.1 coded stop reasons (STATUS step 7); `monetization/graveyard-feed.js`, `graveyard-memo.js` | recomputed from ClinicalTrials.gov or AACT extracts; makes Failed Trial Archaeology producible |
| 6 | Prosecutor role | Searches for disconfirming evidence and writes "what would make this wrong"; its claims go through module 3 | the new-role seam (`ENGINE-CODEBASE-MAP.md` §10) | on a known-failed program, the bear case names the real stop reasons |
| 7 | Forecast Ledger + backtests | Hash-chained forecasts; operator-run resolution; Brier score and reliability; as-of replays (PubMed date limits, AACT monthly static copies) | `analytics/` | calibration measured before any forecast is sold |
| 8 | Thesis Watch | Operator-run re-check of a delivered bundle's exhibits, diffed against its claim ledger (no scheduler while the infrastructure freeze holds) | `mcp/citation-reresolver`, the retraction screens, the ClinicalTrials.gov fetchers | a replay on an older sealed bundle |
| 9 | Evaluation harness | A regression set built from the engine's own real errors; reviewer calibration; later, the same questions run through public deep-research tools for comparison | `tests/` | the gate for every marketing claim |

## 3. Rules every module keeps

These are the repo's existing invariants; the modules inherit them rather than inventing new ones.

- **Deterministic where it can be.** Facts, checks and ledgers are pure functions of stored records: same input, same
  output, no model call. Only module 3's reviewer and module 6's prosecutor call a model, and they go through the same
  isolated role-call path as today's roles.
- **No restricted globals** in `trinc-bridge/` (`Date.now`, `new Date`, `Math.random`, `randomUUID`); use
  `core/time-provider.js` and `core/entropy-provider.js` (`scripts/lint-restricted-globals.sh`).
- **New checks flag first.** Each new check lands as a flag (`DELIVER_WITH_FLAGS` plus an inline mark) and becomes
  blocking only on the operator's decision. The existing fail-closed gates are never loosened.
- **Fail-soft and bounded.** A missing record, fetcher or table means the module omits its output and says so; it
  never blocks a report the gate passed, and it never fills a gap with a guess.
- **One set of records.** A deterministic deliverable and the narrative read the same records ("a fetcher's field
  reaches a model only if `renderRecord` prints it").
- **Customer runs stay sealed.** Nothing from a `--customer-run` leaves its run folder (`core/customer-run.js`).
- **Positive instructions only.** Anything the model is told is a positive allowlist
  (`tests/core/instruction-gate-consistency.test.js`).
- **No new model provider, scheduler or listener** while the infrastructure freeze holds.

## 4. Roadmap (revenue first; each phase is its own change, and the operator approves each commit)

| Phase | Ships | Why now |
|---|---|---|
| 0 | This document, the landscape, and a board entry (2026-12-08) | The operator asked for the study and the blueprint |
| 1 | Module 2 for the Trial Design Benchmark Pack (flag-only) | Proven SKU closest to a sale; deterministic; no extra Claude usage; fixes a real error class |
| 2 | Modules 1 + 3 (flag-only), plus a baseline unsupported-claim rate over the sealed reports (abstracts re-fetched by PMID, since old runs kept no text) | The headline differentiator |
| 3 | Module 4 | The investor hook for Investor Pre-Mortem |
| 4 | Module 5, with Feed v1.1 | Failed Trial Archaeology becomes producible |
| 5 | Module 6 | The bear case |
| 6 | Modules 7 + 8 | The compounding moat, and recurring revenue |
| every phase | Module 9 grows | It backs every claim |

## 5. Phase 1 ("Computed numbers")

**What it is.** The model kept typing cohort numbers ("14 of 20") that the registry records it was given do not
support. Phase 1 makes code compute those numbers once, hands them to the model as a fact table, and checks the
shipped text against the same table afterwards.

- `trinc-bridge/core/fact-compiler.js` compiles facts from the design-benchmark cohort records: cohort N of M;
  counts by phase, status, sponsor class, allocation, masking, intervention model and the three together; enrollment
  actual against estimated; and endpoint families (ALSFRS-R, overall survival and others, matched on acronym or
  spelled-out name, plus acronyms the records define themselves). Each fact carries the NCT numbers behind it and up
  to three denominators: every row, the trials actually carried out (when a status shows one was not), and the trials
  that report the field (when one leaves it blank).
- `trinc-bridge/core/numeral-check.js` finds "N of M trials", "N/M" and "N% of the trials" statements about the
  cohort in every model-written section, matches each to one fact, and compares. A disagreement gets the
  `numeral_mismatch` flag and an inline `[NUMBER MISMATCH: registry records show 9 of 20 — primary outcome names
  ALSFRS-R]` mark after the model's number; nothing is rewritten. A statement it cannot pin to one fact is listed as
  "not checkable", with a reason, and never flagged.
- Wiring: the fact table goes into the prompt of the role that receives the cohort records (`competitive_intel_analyst`),
  ahead of the records; the workflow engine runs the check after the gate whenever the cohort reached a prompt,
  ships `fact-table.md` and `fact-table.json`, and the manifest turns the flag into `DELIVER_WITH_FLAGS`.

**Phase 1 status (2026-12-08): built, tested, committed (`5c42940`).** The build record is in `CHANGELOG.md` (2026-12-08)
and `SYSTEM-REALITY.md` §2–3. On run #7's own records and report it flags the three "14 of 20" lines (the records show
9) and passes the true counts; over the five sealed benchmark reports it raised no false flag. Run #7's mission files
show where the error came from: the literature reviewer never received the cohort records, was handed the analyst's
correct 20-row table, and miscounted it; the synthesizer repeated it.

**Phase 1b status (2026-12-08): built, tested, committed (`5c42940`).** Every later section of a run that fetched the cohort
now gets the same fact sheet, not only the role whose prompt holds the records, since the miscount came from a role that
never saw them. `tool-prefetch.js` keeps the table it compiled for the cohort role and hands each other section of the
same run (matched by mission id) the identical counts as one document after its own sources. Only the opening line
differs, because those sections have no records below it. It is fail-soft: a section that runs first, an empty cohort,
or any error leaves the prompt exactly as before. Proving that a new run prints 9 instead of 14 needs one real Trial
Design Benchmark run, which is the operator's go.

## 6. Open decisions (the operator's)

1. **The engine's name. Decided 2026-12-10 (operator):** the engine is TRINC, credited "Powered by TRINC." in
   `OFFERINGS.md` and on every other surface; "TRINC Evidence Engine" was only a working name. Every OpenClaw name in
   the repo became TRINC the same day (operator decision of 2026-12-02).
2. **When the proposition and tagline change.** The draft proposition in the landscape document is not approved copy.
   The tagline stays until module 3 is live and verified.
3. **When a new flag becomes blocking.** Every new check starts as a flag.
4. **Where historical registry data comes from** for module 7's backtests: AACT's monthly static copies are the
   candidate (no ClinicalTrials.gov history endpoint, which has refused this engine with HTTP 403 since 2026-10-08).
5. **The reviewer-call budget** for module 3: one extra Sonnet call per checked claim batch, measured on the usage meter
   before it is turned on for every run.
