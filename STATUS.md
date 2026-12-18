# Status — Trevor Robey, INC.

> One page: where the business stands and what moves it next. **Rewritten 2026-11-04 as a money-first plan**
> after the 26 older "TR-INC Biz" sessions were folded into one hub session and archived. Three independent planners
> drafted the plan (fastest first dollar, recurring revenue, risk-first); skeptics then checked its claims
> against the web and the repo. The evidence is in the 2026-11-04 entry on
> [`_continuity/CONTINUITY.md`](_continuity/CONTINUITY.md). The previous version of this page is
> `git show cf1c6b0:STATUS.md`; the last full handoff is
> [`_continuity/handoffs/HANDOFF-2026-10-21.md`](_continuity/handoffs/HANDOFF-2026-10-21.md).

## Where it stands (2026-11-04)

| | |
|---|---|
| Revenue | **$0.** Nothing listed; no calls, NDAs or deals (`12-pipeline-tracking/` is all zero). |
| Entity | LLC, CA No. B20260217250, approved 2026-06-18. **EIN issued 2026-12-13** (`00-business-formation/llc/ein-confirmation.md`). **Behind on filings:** LLC-12 (due 2026-08-04, 90 days after the filing; this said 2026-09-16 until 2026-11-06) and the $800 FTB 3522 (due 2026-08-15) are past due. Suspension follows notices, not the due date, and contracts a suspended LLC makes are *voidable* by the other party (R&TC §23304.1). **bizfile, 2026-11-06:** Active, with SOS, FTB, Agent and VCFCF standing all Good (not suspended); the bizfile login has User Access, so the LLC-12 can be filed online with no PIN (`compliance-calendar.md`). |
| Workspace | 🔴 Card declined; the suspension date **(2026-11-02) has passed** and no fix is recorded. Workspace carries trevor@ and `aws@`, the AWS root email. Google reactivates "within a few hours" only after a working **primary** payment method is set; a one-off payment can fall back into suspension. |
| Money rails | **AWS Marketplace payout works** (ACH ending 262; "Publish paid and free products" since 2026-07-22). It is the only way to receive money today. **Ending 262 is the operator's personal Varo account** (2026-12-10), whose terms bar business use: swap it for the business account before the first paid listing. **There is no direct-sale rail:** no business bank account yet (the EIN that blocked it came 2026-12-13; opening it is next), and the Stripe/invoicing and banking folders are placeholders. |
| Paper | **Drafted, but the sales contract can't go out yet.** Drafted on 2026-11-04 (`8f238ac`): the Mutual NDA cover page (`08-contracts-legal/common-paper/mutual-nda.md`: the LLC as Party 1, California law, Sacramento County courts) and the sales contract, which is the Order Form/SOW (`common-paper/sow-template.md`) with the refund policy behind the "refund-backed" SLA (Exhibit A, `refund-policy-boilerplate.md`) and the payment terms (Exhibit B, `payment-terms.md`). The 41 decisions of 2026-11-06 are applied to all four (`bd9abf23`; step 3 below). None has been reviewed by counsel: that is deferred until funds allow, and recommended before a first signature. Each of the sales contract's three documents says not to send it for signature until bizfile shows the LLC as Active, the LLC-12 is filed and the FTB 3522 is paid; the Entity row lists the last two as past due. `08-contracts-legal/`'s other 11 files (all but those four and its decision sheet) are still placeholders. `workspace/legal/nda-mutual-template.md` is now a pointer to the new NDA, and `workspace/legal/CommonPaper-Mutual-NDA-v2.pdf` (a saved 404 web page, not an NDA) was removed 2026-11-04. For AWS sales, the standard DSA chosen earlier belonged to AWS Data Exchange: under Data as a Service the legal terms are open (`03-platforms/aws-marketplace-daas/decision-sheet.md` item 5), and the custom DSA stays unpublished until counsel has reviewed it. |
| Proven SKUs | **Trial Design Benchmark Pack** ($4,950): 3 gate-PASS runs, all NSCLC; run #6 `workflow-6cc2f82c` is 45/45 VERIFIED. **Failed Trial Archaeology** ($14,950): heart failure `workflow-72f0c288`, 47/47. The Pack fills a 20-of-M cohort in all 13 indications checked; passing the gate outside NSCLC is unproven. Investor Pre-Mortem has no fulfilment path. Neither proven SKU has a packaged sample. |
| Feed | Trial Graveyard Feed **v1.1**, built 2026-12-16 (`refresh-2026-12-16/`, in the repo): 7,501 rows across 12 areas (7,058 distinct trials). Not listed and not priced (`03-platforms/aws-marketplace-daas/decision-sheet.md` item 1); it will sell as one Data as a Service product from the stack `trinc-daas-feed`, deployed 2026-12-16 (step 7). v1.1 drops v1.0's five protocol-history columns (CT.gov's history endpoint has answered HTTP 403 since 2026-10-08) and adds the lead sponsor and its class, dates, enrollment, conditions, interventions, `has_results` and a coded `stop_reason_category`, with the sponsor's own words kept in `why_stopped`. The 2026-11-04 verdict, **not worth paying for as built**, was about v1.0: its live columns were all free in AACT and the CT.gov API, and its five paid columns were empty or "UNKNOWN" on every row. |
| Engine | Works. Engine suite 1352/1355 (2026-11-01, unchanged). The business lane is built but has never run live. |
| Repo | Today's signed commits (`d208f2d` engine, `8f238ac` legal, `b48f9d1` sales, `4d8eff6` status, `25f1c93` backup record) were pushed to GitHub on 2026-11-04 at 15:28; later local commits wait for the next operator push. Backup cut 2026-11-04: `TRINC-FULL-backup-20261104-1519` (HEAD `4d8eff6`) in `~/Documents` and on ExtraCurricular, plus the business-Drive copy `TRINC/Monorepo/` (the only snapshot there since the two older ones were trashed 2026-11-04). The research-memory transformers port is merged; on the Mac it still needs `npm ci --ignore-scripts && npm run build` and the integration test (board, 2026-11-02). |

## The plan, in order

The owner is in brackets. Prices come only from `OFFERINGS.md`; the feed numbers are your 2026-10-20 ones, still on hold.

1. **[you] Today, 45–60 min: get business mail back.** Sign in to admin.google.com as trevor@ → Billing. Decide on AI Expanded Access, set a working card as **primary**, pay the balance, and add a backup card (`Trevor Robey Intelligence Network Citations/03-platforms/google-workspace/google-workspace.md` §8). Then test it:
   - Mail from outside reaches trevor@ and aws@.
   - Mail from trevor@ to an outside Gmail shows SPF, DKIM and DMARC passing.

   Check the AWS console's own notifications, because mail to aws@ since 11-02 may be lost, and read the two AWS "[ACTION REQUIRED]" emails. Skim today's DMARC reports and stay at `p=quarantine`. ~~Finally, pull in your terminal~~ (done 2026-11-04).
2. **[you] Tomorrow, about 2 h in one sitting: good standing.** Follow `00-business-formation/compliance/filing-walkthrough-2026-10.md`:
   - EIN online (free). Save the CP 575 outside the repo.
   - FTB 3522 by Web Pay, $800, entity ID `20260217250`.
   - LLC-12 on bizfile, $20 (login in Bitwarden under `sos.ca.gov`). If the login fails, request the PIN letter and keep going.

   Then apply for the business bank account. Also ask AWS to change the Marketplace legal name from "Trevor Robey Inc" to the LLC (likely through Partner Central support). That runs in parallel; it doesn't block anything.
3. **[Claude drafts, you decide] Days 1–3: the minimum signable paper.**
   - A real mutual NDA naming the LLC, replacing the 404 file and the template.
   - A refund policy that defines the Citation-Audit SLA. A material defect is a cited identifier that is ungrounded, retracted or UNRESOLVED at delivery. The remedy is correct-and-redeliver first, then a refund capped at the fee.
   - A one-page order form/SOW for the two proven SKUs.
   - A W-9 and vendor-onboarding checklist.

   **Decided by you, 2026-11-04:**
   - **Governing law:** California.
   - **Refunds, fix first:** the buyer claims within 30 days of delivery; we correct and redeliver within 15 business days; if it's still defective, a refund capped at the fee paid, as the sole remedy.
   - **Payment:** Net 30 after delivery. The cash arrives about a month after delivery, and the business bank account must exist before the first invoice.
   - **Counsel:** deferred for lack of budget. Book the recommended hour, before a first signature, once funds allow; until then every document says it hasn't been reviewed by counsel, and no ChEMBL identifiers go in paid deliverables.

   Drafting started 2026-11-04. **Decision sheet (2026-11-06):** `Trevor Robey Intelligence Network Citations/08-contracts-legal/decision-sheet-2026-11.md` turns the drafts' 132 `[DECIDE]` markers into 41 decisions, each listed once with my pick and every place it appears. **You answered "all picks" on 2026-11-06, and every answer is applied** across the paper, the samples and `OFFERINGS.md` (no `[DECIDE]` left; prices unchanged). The main decisions:
   - title Managing Member; Sacramento County courts;
   - NDA: 1 year, with confidentiality 3 years from the last disclosure;
   - payment terms attached as Exhibit B; an open claim doesn't pause the invoice; no late-payment interest; no AWS route yet;
   - a misattributed author counts as a Material Defect, with no materiality test; a full-fee refund within 10 business days;
   - liability capped at fees paid or payable; the licence covers affiliates, advisers and co-investors, and ends on a refund;
   - Benchmark turnaround 5 business days (now in `OFFERINGS.md`); Failed Trial Archaeology held.
   
   Still open: the W-9 tax classification (a tax preparer) and the fictitious-business-name question (the counsel hour).
4. **[Claude builds, you approve] Days 1–3: two samples and one honesty redline.**
   - Benchmark sample from run #6 (`workflow-6cc2f82c`). Never use `workflow-21d82407`: its memo prints "Amendment-risk: HIGH".
   - Archaeology sample from `workflow-72f0c288`, with its amendment section removed (it prints "MODERATE").
   - One redline across the OFFERINGS copy, the landing page, the four outbound templates and the feed listing: remove amendment-risk claims, unsourced statistics and unfulfillable SKUs; add a CAN-SPAM opt-out line and a postal address; qualify the Pre-Mortem SLA.

   You deploy the landing page.

   **Drafted 2026-11-04 and committed the same day (`8f238ac` paper, checklist and AWS request; `b48f9d1` samples and offer sheets):** both samples, both one-page offer sheets, the NDA cover page (Common Paper MNDA v1.0), the Order Form/SOW (Common Paper PSA v1.1), the refund policy (Exhibit A), payment terms (Exhibit B), a vendor-onboarding checklist and the AWS legal-name request. No banned terms; canon prices only. They carry open `[DECIDE]` markers, and every one is your call. **Found while drafting, and it changes the order:**
   - **Benchmark Pack: fixed and proven (2026-11-04, `d208f2d`).** Run #6's narrative guessed sponsors from drug names because the registry fields never reached it. The engine fix (tests 1,360/1,360) was proven the same day by **run #7, ALS** (`workflow-e5947dccdce0e06fde1884b5`):
     - gate PASS 38/38; delivery 38/38 VERIFIED; DELIVER;
     - all 20 sponsors, the 20-of-64 cohort and the phase and sponsor-class counts match the registry.

     That's the Pack's first pass outside NSCLC. **The sample is rebuilt from run #7** (`workspace/collateral/samples/trial-design-benchmark-sample-als.md`, plus the updated offer sheet). Every one of its 30 NCTs traces to run #7, and every table row carries the registry sponsor. The run #6 sample moved to `.archive/superseded-samples-2026-11-04/`.
   - **Still not buyer-ready: run #7's full `report.md`.** The table and the gate are solid, but the model-written prose still has errors no check catches:
     - two **confirmed author misattributions**: `report.md:146-147` credit Feldman et al. (Lancet 2022) to "Chio et al." and Brown & Al-Chalabi (NEJM 2017) to "Paganoni et al.". The DOIs are real and resolve, so the gate and re-resolution passed them;
     - "14 of 20 use ALSFRS-R", where the registry shows 9;
     - an estimated-enrollment, still-recruiting trial listed among the "largest completed-accrual" trials;
     - leftover internal markup (task ids, "Doc 5", `[[…]]`, "ToolUniverse" as the registry source).

     **Guard built (2026-11-04, `d208f2d`):** delivery now compares the author and year written beside each DOI/PMID with the Crossref/NCBI record. A mismatch flags the report (DELIVER_WITH_FLAGS, your decision: flag plus an inline `[ATTRIBUTION MISMATCH: registry lists …]` mark, never block). Tests 1,394/1,394; adversarially reviewed. Run live over the 7 real reports, it found **6 of the 7 papers in run #7's reference table credited to the wrong authors**, with no false alarm elsewhere. **Root cause fixed too (2026-11-04, `d208f2d`):** the model now sees each paper's real authors, and the prompt and role instructions say to name authors only from that line. Prior-run bylines are withheld from context. Tests 1,412/1,412. Run #7's report itself is unchanged, so send the sample, not that report. The next real Benchmark run is the proof that the bylines come out right.
   - **Failed Trial Archaeology, as OFFERINGS describes it, isn't produced by the engine:** no phase filter, no mechanism filter, no pattern-matrix generator, and no template. Hold its sheet. Feed v1.1 (coded stop reasons plus phase and interventions) is the building block that makes it real.
   - **Client confidentiality: built 2026-11-06 (decision #4).** `run-workflow.js --customer-run`, CLI only, never the door. A client's run reads no prior-research read-back, no memory priors and no "Recent sessions" digest. That digest was a leak found the same day: earlier runs' topics went into every role prompt. The run leaves no session record, vault notes or memory pack, and `workflow.json` `customer_run: true` blocks every later backfill. One gap: don't start a customer run while a door run is in flight (the plugin's tracker can latch onto it).
   - **Buyer ZIP: built 2026-11-06 (decision #5).** `scripts/build-buyer-zip.js` packs the deliverable files only, with a fresh `checksums.txt`. It refuses a missing or altered file, BLOCK or UNRESOLVED, any ChEMBL id, and wording retired that day (#6, the benchmark scope note and the ToolUniverse source label; #7, the memo's funding sentence, both fixed in the generators). So every bundle sealed before 2026-11-06 is refused, run #7's included: the first client delivery comes from a fresh run. Engine tests 1,439/1,439. Since 2026-12-10 a Benchmark ZIP also carries the fact table (`fact-table.md` and `fact-table.json`, the counts computed by code from the benchmark's records), which the order form now lists; a Benchmark release without it is refused.
5. **[Claude lists and drafts, you send] Week 2: 40 trigger-matched emails.** Claude builds a list of 30–40 small and mid-size sponsors and boutique firms from read-only CT.gov triggers: a Phase 3 registered in roughly the last 6 months, or a Phase 2 completed in roughly the last 12. It targets indications that match a sample, or whose cohort fills with already-run trials (ALS, IPF). Claude drafts each email. You find the person, send 8–10 a day from trevor@, follow up once on day 4, and log everything in `12-pipeline-tracking/`. Skip the giants for now.
6. **[both] On the first yes: quote, get paid, deliver.**
   - Before you quote, Claude checks read-only that the buyer's indication fills a full cohort.
   - Then: NDA if asked, then the order form. Invoice from the business account on delivery, Net 30 (decided 2026-11-04). Once the feed is public, an AWS private offer is an alternative and uses the working AWS rail (not set up for these services, decision #27).
   - On your go, Claude runs the order from the CLI with `--customer-run --confirm` (never through the door) and checks citation PASS and zero UNRESOLVED. `scripts/build-buyer-zip.js` builds what you send, and you deliver.
7. **[Claude builds, you list] In parallel: Feed v1.1, then list it on AWS Marketplace as Data as a Service (DaaS).**

   **Changed 2026-12-16.** AWS Data Exchange takes no new products or subscribers from 2027-01-15 and ends on 2028-02-28. Its replacement, DaaS on AWS Marketplace, has no deadline, but the seller hosts the delivery. Your decisions that day:
   - DaaS goes first.
   - The infra freeze lifts for one AWS stack, `trinc-daas-feed`. It holds the registration page AWS sends each buyer to, the S3 bucket buyers read from, and email alerts.
   - Contract pricing.
   - One product: all 12 areas, one price.

   The plan, the runbook and the decision sheet are in `Trevor Robey Intelligence Network Citations/03-platforms/aws-marketplace-daas/`.

   First, fill in its `decision-sheet.md`:
   - your price and durations (the 2026-10-20 numbers or new ones);
   - auto-renew;
   - a free trial or none;
   - the refund text, the legal terms and the countries.

   Then Claude builds:
   - **Honest columns:** drop the five dead ones, stop the 403 call, take a stable sorted sample, raise maxRecords.
   - **New fields from the same CT.gov call:** lead sponsor and its class, dates, enrollment and its type, conditions, interventions, hasResults.
   - **A coded stop reason:** a versioned, rule-based `stop_reason_category`, with the sponsor's own words kept as evidence. A 12-rule draft already covers 78.8% of the rows that state a reason.
   - **Truthful listing copy:** CT.gov attribution, the processing date, a description of every modification.
   - **The stack and its runbook.** Built and committed on 2026-12-16, and deployed the same evening: `trinc-daas-feed` reached CREATE_COMPLETE in us-east-1 at 18:14 PST, and the read-only checks in `RUNBOOK.md` step 1 passed. The alert email was confirmed at 18:27 PST, so step 1 is done, and Requester Pays (step 2) went on at 18:35 PST.

   With the stack live, you upload the data, create the product in Partner Central, and test it with a second AWS account. It goes public only after steps 1–2 (including the payout moved off Varo) and once your price is in `OFFERINGS.md`. Each registration names a company and a use case. Whether those contacts may also hear about other services is item 11 of the decision sheet, and the registration page says only what you decide.
8. **[both] Week 3 onward, only when there's a signal.**
   - A monthly delta file (newly stopped trials), which is what makes subscribers renew.
   - ~~Time-limited ADX data grants for interested accounts~~ (ADX takes no new products from 2027-01-15; under DaaS, a free trial or a private offer does this).
   - Check whether a feed-tied "Assessments" professional-services listing passes AWS review. It would carry private offers at OFFERINGS prices, at a 0.5% fee, or 0% in an offer set with a paid feed.
   - Sponsor-to-ticker mapping, only if a buyer asks. For reference, Ozmosi BEAM sells ticker-mapped CT.gov data on ADX at $8,500/month.

   The first business-lane run and the Retainer wait until after the first biomedical sale.

## Not doing now (by decision or by this plan)

- Leading with Investor Pre-Mortem, or selling Conference Synthesis, the Patient Brief, Cross-Silo, the Scoped Research Pack or Pharmacovigilance.
- Parquet or the Enterprise tier; ticker mapping before a buyer asks; any scheduler or new service (the infra freeze holds until the first AWS product ships; it has two exceptions, both your decisions: the DaaS stack `trinc-daas-feed` in step 7 (2026-12-16), and self-hosted Supabase under Podman on this Mac, TRINC's local research Postgres, which starts only when run (2026-12-17; `ops/supabase/README.md`)); turning on a social channel before the first sale.
- The `scripts/distribute.js` ADX adapter, the retrieval_qa dataset path, Datarade (deferred 2026-10-24), Outlier or Mindrift (rejected).
- Working around the CT.gov history 403, or selling the amendment-risk band.
- Taking money into a personal account, or quoting any price not in `OFFERINGS.md`.
- GAM7 (declined). Absorbing the Security Bridge is moot: Security Everything's plugin was removed on 2026-12-08.

## Also open (housekeeping, after steps 1–2)

- ~~Chrome Enterprise Premium trial ends around 2026-11-13: keep or cancel.~~ Kept: bought 2026-11-13, 1 license, $6/month, monthly, on a Google Cloud billing account.
- Workspace housekeeping (about 10 min): turn off the Strayer Outlook forward, remove the GAM7 leftovers, check trevor@'s recovery email.
- ~~Re-seal the `gmail` MCP client (Security Everything lane).~~ Moot since 2026-12-04: Security Everything was retired.
- ~~Bless obsidianwatch with Obsidian open.~~ Moot since 2026-12-04: obsidianwatch went with Security Everything. Run `node scripts/render-business-context.js --apply` after the next commit.
- Dependency work on the Mac: `ops/security/dependency-audit-2026-10.md`, "On the Mac, in this order". Also decide on a Semantic Scholar API key and register the free Census and EIA keys.
- `ops/paths.env`; the CI decision; the stale `trinc-business:compliance-calendar` skill; revoking the InfraNodus keys. The Zoho and security leftovers were on Security Everything's board (2026-11-04 entry), which went with it on 2026-12-04.
- ~~Qdrant gRPC `127.0.0.1:6334` is plaintext with no proxy and is missing from the root `CLAUDE.md` ports table (see Security Everything `docs/mac-listener-inventory-2026-10-24.md`).~~ Moot since 2026-12-01: Qdrant was removed with Miyo, and a listener on 6334 is now a finding.
