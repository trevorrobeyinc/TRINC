# Phase 1 app brainstorm (2026-12-16)

**Status:** the brainstorm is done, and nothing has been built. Later on 2026-12-16 the operator heard that AWS Data
Exchange is closing, and said the app no longer matters to them. They then put DaaS first
([`../03-platforms/aws-marketplace-daas/`](../03-platforms/aws-marketplace-daas/README.md)), so the app is paused and
the pick waits.
**Plan:** [business-buildout-plan-2026-12.md](business-buildout-plan-2026-12.md), Phase 1.

## How it was made

The operator asked for more app ideas, and for where the business sits as an informatics business ("i was very vague
about the app for this i realize so that's why i want you to come up with other ideas regarding this app and how
informatics is what this technically falls into as an industry").

- A workflow ran on 2026-12-16 (run `wf_1bb246a7-8ea`). It had:
  - two research agents, one on the informatics taxonomy and NAICS, one on the market;
  - six idea lenses: revenue, an informatics product, the AWS data product, operations, trust and proof, and
    Claude-native;
  - one adversarial checker per lens;
  - a merge;
  - a completeness critic.
- The operator asked to "speed the workflow up and finish the rest of it out here", so the check of the critic's gap
  ideas and the three judges were stopped. The planning session scored the 17 candidates itself on the judges' three
  criteria. The critic's gap ideas were not checked; they are listed in section 5, for later.
- Each lens's checker tested every candidate against the artifact platform's limits and the repo's rules. None was
  dropped. All 17 needed changes, and the merge applied them.
- The workflow's agents created, edited and published nothing. One agent read census.gov and nationalacademies.org in
  the Claude Browser pane, read-only and with no sign-in.

## 1. Where the business sits: informatics is the discipline, not the industry

- **The discipline:** biomedical informatics, AMIA's umbrella field (Kulikowski et al., JAMIA 2012;
  https://doi.org/10.1136/amiajnl-2012-001053).
- **The primary subfield: clinical research informatics (CRI).**
  - Embi and Payne (JAMIA 2009; https://doi.org/10.1197/jamia.M3005) define CRI as the sub-domain of biomedical
    informatics that develops and evaluates methods and systems for designing and running clinical research, and for
    analysing, interpreting and sharing the information it produces.
  - Everything this business sells reuses trial-registry information: the proven SKU (the Trial Design Benchmark
    Pack, $4,950), Failed Trial Archaeology, the graveyard memo and the Trial Graveyard Feed.
- **The method that qualifies the product: research-integrity informatics, or meta-research** (Ioannidis et al., PLoS
  Biol 2015; https://doi.org/10.1371/journal.pbio.1002264). The citation gate checks three things: cited records were
  retrieved, they resolve at their registries, and they have not been found retracted. It does not check that the
  science is right.
- **The commercial category:** life-sciences competitive intelligence and due diligence. This names the buyer's
  function, not a field of informatics.
- **Partial fits:**
  - biomedical information retrieval and language processing: the method layer;
  - data curation: the feed;
  - pharmacovigilance informatics: a capability only, because the Pharmacovigilance Pack is not sold now.
- **Adjacent, but not the business:** translational bioinformatics, bioinformatics, cheminformatics and bibliometrics.
  "Citation verification" is accurate for this business. "Citation analysis" would mislead: bibliometrics measures
  influence, not whether a record exists.
- **Not this business:** clinical informatics (patient care) and public health informatics. NOTICE.md rules out
  clinical decision support and PHI.
- **The industry code:**
  - NAICS has no informatics industry. The census.gov 2022 keyword search, run 2026-12-16, found 0 records for
    "informatics" and 0 for "bioinformatics". NAICS classifies a business by what it sells.
  - The code on file stays **541690, Other Scientific and Technical Consulting Services** (operator decision #36,
    2026-11-06; https://www.census.gov/naics/?input=541690&year=2022&details=541690).
  - 541990 is the fallback, only for a form that refuses 541690.
  - Possible later secondaries: 513140 (compilations of public records) if the feed earns, and 541715 if funded R&D
    becomes the main activity.
- **A positioning line that fits the copy rules** (from the taxonomy agent; run `trinc-business:brand-check` before
  using it): "Clinical research informatics, applied to biotech due diligence: answers built from trial registries and
  the biomedical literature, with every cited paper and trial checked twice, against the evidence retrieved and at its
  registry."

## 2. Time-critical: AWS Data Exchange is closing

Read on AWS's documentation on 2026-12-16:
- https://docs.aws.amazon.com/data-exchange/latest/userguide/data-exchange-end-of-support.html
- https://docs.aws.amazon.com/marketplace/latest/userguide/daas-publishing-requirements.html
- https://docs.aws.amazon.com/marketplace/latest/userguide/daas-products.html

The dates:
- **2026-12-15:** AWS announced the end of AWS Data Exchange (ADX). Data as a Service (DaaS) on AWS Marketplace became
  available the same day.
- **2027-01-15:** ADX stops accepting new subscribers, and existing ADX sellers can no longer create new ADX products.
  Existing ADX customers can still accept new agreements with an existing ADX seller, if the term ends on or before
  2028-02-28.
- **2028-02-28:** ADX ends: its console, API, products and subscriptions.

What DaaS needs: AWS recommends it as the replacement.
- The seller hosts and delivers the data: an API, files, S3, a warehouse share or a portal.
- The seller runs a registration URL, maps each buyer to an account, and revokes access when the agreement ends.
- DaaS listings may not carry personal medical or health information, and must disclose how the data is handled.

What it means for the plan:
- No ADX product of ours was ever listed (STATUS.md: the feed is "not listed"), so nothing live is affected.
- Only option 1 below has a deadline. DaaS has none.
- A DaaS listing needs a registration and delivery endpoint that the seller runs. The infra freeze rules that out until
  the first AWS product ships.

**The operator's decision.** The options:
1. **List the feed on ADX before 2027-01-15.**
   - Feed v1.1 comes first: about three days of Claude's work.
   - The business bank account and the payout swap come before a paid listing.
   - After the cutoff, only existing ADX customers can subscribe, and ADX ends 2028-02-28.
2. **Plan Phase 4 for DaaS,** with an infra-freeze exception for its registration and delivery endpoint.
3. **Set the AWS feed aside,** and keep the first sale on the Benchmark Pack's direct route.

Unchecked: whether a DaaS product satisfies the AWS Marketplace rule (recorded 2026-11-04) that AWS-billed services
need a public product first.

## 3. The candidates, ranked

Each candidate was scored from 1 to 5 on three criteria. Ties are broken by revenue, then build.
- **Revenue:** it moves the business to its first paid order or its first AWS listing within about 60 days.
- **Build:** Claude can build it now, given the platform's limits, the rules and the unfinished work it depends on.
- **Informatics:** an R&D informatics, competitive-intelligence or diligence buyer would see it as serious
  informatics tooling.

| # | Candidate (workflow id) | Used by | Effort | Revenue | Build | Informatics | Total | Why |
|---|---|---|---|---|---|---|---|---|
| 1 | Pre-registered proof run (trust-4) | prospects | S | 4 | 5 | 4 | 13 | The first order needs a fresh run anyway, because the buyer-ZIP builder refuses all eight sealed releases. Publishing the pass criteria before that run makes it the strongest proof. One small page. |
| 2 | ALS sample explorer (trust-1) | prospects | M | 4 | 4 | 5 | 13 | A prospect's analyst can audit the proven SKU's sample in ten minutes: five random identifiers to open at their registries, and every headline count traced to its trials. Works for every viewer. |
| 3 | Registry trigger desk (revenue-1) | operator | M | 5 | 4 | 3 | 12 | Runs STATUS step 5, the only planned route to the first sale, which has not started. It leaves drafts in Gmail; the operator sends them. |
| 4 | Agreed Question desk and condition-term lab (native-3) | operator | M | 4 | 4 | 4 | 12 | Every sale goes through the step from a reply to an order. It lives in the trigger desk's artifact and waits for a first reply. |
| 5 | Drift Watch (trust-6) | operator | M | 3 | 4 | 4 | 11 | Keeps the public proof true: before each outbound batch it flags a new retraction or a changed trial. |
| 6 | Benchmark scoping atlas (revenue-4) | prospects | M | 3 | 4 | 4 | 11 | A prospect checks that their indication fills a cohort and copies an Agreed Question. Worth it once outreach sends traffic; overlaps `/intake`. |
| 7 | Citation gate benchmark explorer (informatics-4) | public | S | 2 | 4 | 5 | 11 | The strongest research-integrity proof (81 seeded identifiers), but it stays private until the preprint posts. |
| 8 | Release and claims desk (ops-4) | operator | M | 3 | 3 | 4 | 10 | Catches an attribution or number mismatch before a delivery turns into a refund. Not needed until the first signed order. |
| 9 | Every Miss, Named (trust-3) | public | S | 2 | 4 | 4 | 10 | A dated log of what the checks caught and missed, each with its fix. Cheap and honest, but it needs careful framing. |
| 10 | Stop-reason coding workbench (data-1) | operator | M | 2 | 3 | 5 | 10 | The most serious informatics work in the set (a measured error rate per stop-reason category), but it feeds the AWS feed, whose route is now open. |
| 11 | Endpoint family curation board (informatics-6) | operator | M | 2 | 3 | 5 | 10 | Fills real gaps (no mortality family, six unplaced trials in run #7), but not before a second indication sells. |
| 12 | Blind Challenge (trust-5) | prospects | M | 2 | 3 | 5 | 10 | A blinded test run by the buyer is the best validation, but it needs a new script and should follow the preprint and the explorer. |
| 13 | Trial-to-publication linkage map (informatics-5) | mixed | M | 2 | 3 | 4 | 9 | Shows which papers name each trial, as a dated floor. Registry links are sparse, and it is not part of the Pack. |
| 14 | Trial Graveyard Feed data sheet (data-2) | AWS data buyers | M | 2 | 2 | 5 | 9 | The data sheet a data team needs before buying, but it waits on feed v1.1 and the AWS route. |
| 15 | Answer desk (ops-5) | operator | M | 2 | 4 | 2 | 8 | Sourced answers for vendor forms. Low value until the first form arrives; the markdown checklist works today. |
| 16 | Why trials stop: an atlas (data-4) | mixed | M | 2 | 2 | 4 | 8 | A public atlas of why trials stop. Built last, after the workbench and v1.1. |
| 17 | Feed revision release desk (data-3) | operator | M | 1 | 2 | 4 | 7 | Release checks for monthly feed revisions. No listing or subscriber exists yet. |

The three ideas from the planning questions survive in merged form:
- the buyer sample explorer is #2;
- the cohort-and-quote helper is #4;
- the business console's outreach pipeline is #3. Its money-and-filing clocks are one-off STATUS tasks, so they were
  folded in rather than built on their own.

## 4. Recommendation: three artifacts, not seventeen

The critic made two points. Seventeen pages whose embedded data goes stale is too much upkeep for one operator. And
seven candidates use no capability at all: they are plain web pages. Grouped:

- **A. A private sales desk: the Phase 1 app.** One private artifact, installable as a Mac app. It uses what only
  Claude's app platform gives: the operator's own Clinical Trials and Gmail connectors, saved data and the desktop
  app. Its tabs, in build order:
  1. **Leads (#3):** STATUS step 5's two ClinicalTrials.gov triggers, across every indication whose cohort fills. One
     Gmail draft per lead, which the page never sends, and the day-4 follow-up clock.
  2. **Replies (#4):** built when the first reply arrives. It checks the condition term, drafts the Agreed Question and
     drafts a quote reply.
  3. **Proof check (#5):** re-reads every identifier the public proof cites, before each outbound batch.
  4. **Delivery (#8):** built after the first signed order.
- **B. Proof pages for buyers.** These are plain pages, so they could also live on trevorobeyinc.com:
  - the pre-registered proof run (#1);
  - the ALS sample explorer (#2), rebuilt from that run;
  - later, the benchmark explorer (#7) once the preprint posts, and Every Miss, Named (#9).
- **C. The feed workbench (#10, #14, #16, #17):** waits for the AWS decision in section 2.

**The recommended first pick: the Leads tab of A.** STATUS step 5 is the only planned route to the first sale, and it
has not started. Two things must happen before a yes can be contracted or invoiced:
- good standing: the LLC-12 and the FTB 3522 are past due (STATUS.md);
- the business bank account.

Until both are done, the desk shows a banner.

## 5. Gap ideas from the critic (unchecked, for later)

- **SBIR/STTR TABA vendor kit for medical-startup founders.**
  - One page explaining how a founder names the LLC as the TABA vendor for a Benchmark Pack. TABA pays up to $6,500
    per Phase I project (OFFERINGS.md).
  - It is blocked first by a canon conflict: OFFERINGS.md's founder note says the tactical SKUs are not offered to
    this segment yet.
- **Buyer's audit kit.**
  - A page a paying client opens with their own delivered ZIP. It checks hashes, identifiers and counts in the
    browser, and assembles a complete Citation-Audit SLA claim.
  - It needs a releasable ZIP. The operator decides whether TRINCReader is retired beside it.
- **Claim-support answer key.**
  - A blind labelling page where the operator and invited outside annotators grade report sentences against the
    abstracts they cite. This is the human answer key that a sentence-level claim check would need.
  - Indirect; it comes after the trigger desk is running.

## 6. Other findings to act on

- **Targeting.** Incumbents sell trial-design benchmarking to clinical development and clinical operations teams
  (Citeline names medical and clinical operations teams as the users of Protocol SmartDesign). The repo's outbound
  titles centre on CI, quant and alternative-data analysts. Weigh this when matching the trigger desk's leads to
  people.
- **Copy conflicts in `07-outbound/`.** `cold-email-templates/email-quant-analyst.md` claims MNPI compliance, which is
  a legal conclusion, and the templates pitch packs that are not sold now. Run `trinc-marketing:collateral-audit`
  before any send.
- **Proof supply.** There is one releasable sample, ALS. A second proof run in an indication whose cohort fills, such
  as IPF, would strengthen every page prospects see. That is an engine run on the operator's go, not an app.
- **Shared limits.** `sample()` calls in private pages spend the operator's own Claude limits, which the engine's role
  calls also draw on.
- **Measuring.** There are no analytics by design, and the connector cannot read view counts. Judge the desk by emails
  sent, quotes answered and hours saved.

## Rules any build follows

- Prices only from `OFFERINGS.md`, copied exactly.
- Copy buyers see:
  - the entity disclosure verbatim, and "Powered by TRINC";
  - never "Zero hallucinations" or "Every claim, sourced.";
  - the citation checks described only as `SYSTEM-REALITY.md` allows.
- Never in anything a buyer sees: a ChEMBL id, content from a source without a redistribution licence, or the
  amendment-risk band. Wherever ClinicalTrials.gov data shows, it carries its attribution.
- No client question or data goes into a shared page. A paying client's run stays CLI-only, with `--customer-run`.
- Nothing a viewer clicks starts an engine run, and pages draft but never send.
- `trinc-business:brand-check` runs before anything goes to a buyer.

## Sources

- Workflow results: run `wf_1bb246a7-8ea`. Its journal sits in the planning session's transcript folder under
  `~/.claude/projects/`, not in the repo.
- AWS: the three pages listed in section 2.
- Definitions and the NAICS code: the links in section 1.
- Repo: `OFFERINGS.md`, `/Users/myhome/TRINC/STATUS.md`, `SYSTEM-REALITY.md`, `NOTICE.md`,
  `08-contracts-legal/decision-sheet-2026-11.md` (#36) and `11-financial-ops/vendor-onboarding-checklist.md`.
