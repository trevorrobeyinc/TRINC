# trevor-robey-inc Commercial Launch Playbook (next 30 days)

> **Renamed 2026-04-30** from "OpenClaw Commercial Launch Playbook.md". Brand stack updated: OpenClaw is the open-source agent framework that powers the engine, not the commercial brand. Commercial brand: **trevor-robey-inc** (Trevor Robey Inc.). Pricing ladder rewritten for the new offering structure (Investor Pre-Mortem $9,950–$19,950 anchor; Failed Trial Archaeology $14,950 flanking; tactical SKUs at $2,500–$4,950; Pharmacovigilance Pack retained as tactical SKU at $2,500–$4,950). Canonical SKU table lives in `OFFERINGS.md`.
>
> *Tagline:* **Every citation, checked. Every risk, named. In days, not weeks.**
>
> *Elevator:* Citation-traced biomedical due diligence for biotech investors and pharma BD. Five days. Every cited paper and trial checked twice, against the evidence retrieved and at its registry, with retractions screened and anything unconfirmed flagged. Audit trail included.

> **WITHDRAWN 2026-12-02: the pharmacovigilance sample this playbook plans around.** Its citations do not match its
> claims (the check is in [`MANIFEST.md`](workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/MANIFEST.md)).
> Every step below that publishes, lists, attaches or reuses it is void: the Hugging Face gated dataset, the free AWS
> listing, the Snowflake free citation-index listing (that pack's citation table) and the Datarade Sample Pack, so a
> Datarade re-application is no longer "no rework needed". Datarade received the pack with the 2026-05-11
> application; it was never published on Hugging Face (checked 2026-12-02). A sample for any of these channels must
> come from a gate-PASS run.

> ### STATUS UPDATE — 2026-05-04 (table kept live; rows current as of 2026-05-26 — see PROGRESS LOG 2026-05-26 below)
>
> The April 30 channel sequence (Datarade #1 → AWS DX #2 → HF #3) is partially blocked. Updated standing:
>
> | # | Channel | Status | Action |
> |---|---|---|---|
> | 1 | **Datarade** | 🔴 REJECTED 2026-05-20 — the onboarding/sales call (2026-05-20 10:30 AM, Google Meet) ended in a **decline; reason given: the business is not yet established** (too new / no operating track record). The intake form had been ✅ SUBMITTED 2026-05-11 (brand-current Sample Pack PDF + Data Dictionary, HubSpot CDN UUID `f2e8abb3-7742-4ffe-aa8e-00e5f0f0d1dc`) and cleared intake fine — the block is vendor establishment, not the product. The `app.monda.ai` vendor portal stays gated behind that bar. | **Re-apply once "established":** target CA SOS LLC approval + a handful of closed direct-sale engagements (dated revenue / testimonials) as track-record proof, then resubmit — no product/collateral rework needed. Interim: run paid commerce off-platform via direct sale; keep marketplace presence through the two free listings (HuggingFace row 3, Snowflake row 5). |
> | 2 | **AWS Marketplace + AWS Data Exchange** | 🟡 AWAITING REPLY (follow-up #3 sent 2026-05-23) — initially REJECTED 2026-05-03 ("proposed solution does not currently meet these criteria"; likely cause: no AWS-native angle in seller profile + Software-products classification mismatch for a data-product business). **AWS then reached back out to assist toward approval.** Operator sent **2 emails to the AWS management team** (~2026-05-09 and ~2026-05-11); **no reply since — ~2 weeks of silence as of 2026-05-23**. **Follow-up #3 drafted 2026-05-23** (to be sent from `trevor@trevorobeyinc.com`, re-stating readiness and asking for the specific next step); draft + full thread now logged at [`03-platforms/aws-data-exchange/correspondence-2026-05.md`](03-platforms/aws-data-exchange/correspondence-2026-05.md). Listing artifacts (DSA, dataset CSVs, listing copy, MANIFEST) remain staged in [`trevor-robey-inc-agents/workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/`](workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/) and need no rework when approval lands. **Account access is now established** (2026-05-26): account `833390816446` via IAM Identity Center SSO + YubiKey FIDO2, ReadOnly for the AI / Admin for the operator — [`account-access.md`](03-platforms/aws-data-exchange/account-access.md). | Send the 2026-05-23 follow-up, then allow ~5–7 business days. If still silent by ~2026-06-02, escalate via the AWS Marketplace Seller Operations "Contact Us" case form (subcategory "Onboarding Request"). On any reply that triggers a wizard step, follow the 8-step upload sequence in [`MANIFEST.md`](workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/MANIFEST.md). Paste all 3 email texts into the correspondence file as they go out / arrive. |
> | 3 | **HuggingFace gated dataset** | 🟢 UNBLOCKED — no review gate, instant signup. Top-of-funnel only (no native commerce layer). | Push live this week per Section 2 #3. Lead capture, not direct revenue. |
> | **5** | **Snowflake Marketplace** ⭐ NEW — added 2026-05-04 | 🟢 PARTIALLY UNBLOCKED — free-listing path is ~1 business day approval. Paid-listing monetization requires a Partner Manager vetting call (Datarade-shape gate). | **NEXT ACTION** — publish a FREE citation-index listing within 1 business day to get inside the marketplace where Section 1 target accounts (AstraZeneca, GSK, AbbVie, biotech investor data teams) actively shop. Route paid conversion off-platform via direct sale until the operator is ready for the paid-listing vetting call. |
>
> **Trade-off named explicitly:** No channel exists that has BOTH (a) Datarade-grade buyer audience AND (b) zero gate AND (c) on-platform paid commerce. Snowflake free-listing is the best feasible point on that curve — gets the operator inside the audience surface within ~1 day, while paid commerce continues via direct sale (the Demand-Validation Report's primary motion anyway).

> ### PROGRESS LOG — 2026-05-19 (folder consolidation + channel state)
>
> **Repo consolidation done.** The two former sibling folders `trevor-robey-inc/`
> (brand canon) and `trevor-robey-inc-agents/` (engine) were **flat-merged** into a
> single directory using the official business name: **`Trevor Robey Intelligence
> Network Citations/`**. History preserved via `git mv` (1,195 tracked renames);
> git submodule path auto-updated; `~/Code/trevor-robey-inc-agents` symlink
> re-pointed so the Command Center plugin still resolves `scripts/run-workflow.js`;
> `scripts/lint-transport-monorepo.sh` walk-root updated; brand `README.md` →
> `README.brand.md` (only collision). All invariants re-verified green
> (monorepo HTTPS lint exit 0, phase-29 policy ALL PASSED, bridge `lint:transport`
> OK). Rollback anchor: git tag `pre-flat-merge-2026-05-19` (= `main` @ `20ea572`).
> This playbook's broken cross-folder links (`../trevor-robey-inc-agents/…`,
> `../OFFERINGS.md`) were rewritten to same-folder paths as part of the merge.
>
> **Channel state on this date:**
> - **Datarade** 🟡 — sales/onboarding meeting is **TOMORROW, 2026-05-20 at
>   10:30 AM** (Google Meet). Prep doc:
>   [`05-launch-plan/week-4-may18-may22/datarade-onboarding-call.md`](05-launch-plan/week-4-may18-may22/datarade-onboarding-call.md).
>   Counterparty name to confirm in minute one (calendar: *Jack McGrath*; operator
>   note: *Richard*). This is the "Datarade interview" the operator is preparing for.
> - **AWS Marketplace / Data Exchange** 🟡 — rejection (2026-05-03) reversed; AWS
>   reached back out to assist. Operator sent **2 emails to AWS management
>   (~2026-05-11), still awaiting reply** as of 2026-05-19 (≈8 days, no response).
>   **NEXT ACTIONS (sequenced, not yet done):** (1) file the 2 sent-email texts into
>   `03-platforms/aws-data-exchange/correspondence-2026-05.md` so the appeal trail
>   is auditable; (2) draft a concise, polite follow-up to AWS management
>   referencing the prior thread and asking for the specific next step / wizard
>   stage; (3) on AWS reply, follow the 8-step sequence in
>   [`workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/MANIFEST.md`](workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/MANIFEST.md).
> - **Next operator-assisted step after this:** MCP browser-tool walkthrough of
>   operator-supplied URLs (AWS seller console / Datarade-Monda portal) to guide
>   live navigation. Staged, not started.

> ### PROGRESS LOG — 2026-05-23 (Datarade declined; AWS follow-up #3)
>
> **Channel state on this date:**
> - **Datarade** 🔴 **REJECTED** — the 2026-05-20 onboarding call ended in a
>   decline; **reason given: the business is not yet established** (too new / no
>   operating track record). This flips STATUS UPDATE row 1 from 🟡 IN REVIEW to
>   🔴 REJECTED. **Re-apply path:** establishment proof — CA SOS LLC approval +
>   a handful of closed direct-sale engagements (dated revenue / testimonials) —
>   then resubmit. No product or collateral rework needed; the Sample Pack +
>   Data Dictionary already cleared Datarade's intake. Per-platform record:
>   [`03-platforms/datarade/onboarding-call-notes.md`](03-platforms/datarade/onboarding-call-notes.md).
> - **AWS Marketplace / Data Exchange** 🟡 — still **no reply** to the 2 emails
>   sent ~2026-05-09 and ~2026-05-11; ≈2 weeks of silence. **Today:** drafted
>   **follow-up #3** — concise, references the prior thread + the
>   rejection-reversal, asks for the specific next step / wizard stage. Sends from
>   `trevor@trevorobeyinc.com` (the Zoho business mailbox — the thread is NOT in
>   the connected personal Gmail, so it can't be auto-drafted; send manually).
>   Draft + correspondence log:
>   [`03-platforms/aws-data-exchange/correspondence-2026-05.md`](03-platforms/aws-data-exchange/correspondence-2026-05.md).
>   Escalation if silent by ~2026-06-02: Seller Operations "Contact Us" case form.
> - **Net standing:** the original Datarade #1 → AWS #2 → HF #3 sequence now has
>   Datarade closed until "established" and AWS mid-appeal (a 60–180-day channel
>   regardless), so **near-term marketplace presence rests on the two zero-gate
>   free listings** — HuggingFace gated dataset (row 3) and a Snowflake free
>   citation-index listing (row 5, ~1-day approval) — with off-platform direct
>   sale as the real revenue motion. Establishment proof (LLC approval + first
>   closed deals) is now the gating asset that unlocks BOTH the Datarade re-apply
>   AND the Snowflake paid-listing vetting call.

> ### PROGRESS LOG — 2026-05-26 (AWS account access established: SSO + YubiKey + read-only MCP)
>
> **Not a channel-status change — an access-infrastructure change.** The AWS
> *account* is now reachable through a hardware-gated, least-privilege setup; the
> Data Exchange *seller qualification* remains 🟡 awaiting reply (unchanged from
> 2026-05-23). What was set up:
> - **IAM Identity Center (Organization instance `ssoins-722314a77ded4856`)** on
>   account `833390816446` (Org `o-dram9st6t2`). Sign-in via the access portal
>   `https://d-90660e72bc.awsapps.com/start`; second factor = **YubiKey 5 NFC
>   FIPS (FIDO2)**. No long-lived keys on disk; root has MFA + no access keys.
> - **Two roles:** `AdministratorAccess` (operator-only — all consequential
>   seller / Data Exchange / S3 work) and `ReadOnlyAccess` (the AI / AWS API MCP
>   Server — read/describe/list only, cannot mutate). Hard rule carried into the
>   runbook: the AI stays ReadOnly; admin only with explicit per-action operator
>   permission.
> - **Runbook impact:** the stale "root + IAM user with `aws-marketplace:*` keys"
>   model in the setup guides was replaced. Canonical access doc created at
>   [`03-platforms/aws-data-exchange/account-access.md`](03-platforms/aws-data-exchange/account-access.md);
>   [`setup-guide.md`](03-platforms/aws-data-exchange/setup-guide.md),
>   [`seller-registration.md`](03-platforms/aws-data-exchange/seller-registration.md),
>   and [`public-seller-profile.md`](03-platforms/aws-data-exchange/public-seller-profile.md)
>   updated to point at it.
> - **Why it matters now:** when AWS replies and a wizard step opens, the operator
>   can sign in and act same-day; the AI can read live account / listing state to
>   assist (read-only) with no new credential wiring. Setup narrative:
>   `context-handoff-aws-mcp-yubikey-sso-setup.md` (archived locally in `.archive/context-handoffs/`, gitignored).

> ### PROGRESS LOG — 2026-05-28 (AWS MFA hardened: second YubiKey enrolled as backup)
>
> A **second FIDO2 security key** — **YubiKey 5C NFC FIPS** (USB-C) — was
> enrolled on the IAM Identity Center user `Trevoralexanderrobey` alongside the
> primary **YubiKey 5 NFC FIPS** (USB-A). Either key independently completes
> sign-in. Purpose: prevent catastrophic account lockout if one key is lost or
> damaged. For the redundancy to be meaningful, the two keys must be stored
> **separately** (daily-carry vs. off-site/safe). Canonical access doc updated:
> [`account-access.md`](03-platforms/aws-data-exchange/account-access.md).

> ### PROGRESS LOG — 2026-06-10 (AWS seller APPROVED, but disbursement blocked by stalled account review)
>
> **Channel state correction (operator-confirmed):**
> - **AWS Marketplace / Data Exchange** 🟡→ **seller APPROVED.** The portal now shows
>   the seller profile approved (this supersedes the May "rejected" framing — STATUS
>   UPDATE row 2 above is now historical). **New blocker:** adding the **disbursement
>   method** returns a console notification error — *"your account is still being
>   reviewed"* — so payouts can't be configured and no paid listing can go live.
>   **~34 days (since ~early May) with no response from AWS.** Net: approved seller +
>   a secondary account review that is stuck and gating disbursement.
>   ~~**NEXT ACTION:** send the disbursement/account-review escalation letter (section
>   **[6]** in [`03-platforms/aws-data-exchange/correspondence-2026-05.md`](03-platforms/aws-data-exchange/correspondence-2026-05.md))
>   via the AWS Marketplace Management Portal → Support → Seller Operations →
>   Account/Onboarding (acct `833390816446`, seller `trevor-robey-inc`). If no reply
>   in 5–7 business days, request a phone callback.~~ **✅ SUPERSEDED 2026-07-22 — the
>   escalation letter was never needed and is now MOOT (do not send).** The operator added
>   the disbursement method directly; account status flipped to ✓ "Publish paid and free
>   products." The free Pharmacovigilance sample is staged and the account is now clear —
>   the remaining gate is AWS's own product review on an actual listing submission.
> - **Engine note (2026-06-10):** a live test run showed the OpenClaw workflow engine
>   halts at a human-approval gate it cannot satisfy from any production path — see
>   [`docs/history/THE-WHOLE-SYSTEM-2026-06-10.md`](../docs/history/THE-WHOLE-SYSTEM-2026-06-10.md) §0a. Does not affect the AWS/GTM track,
>   but it means no research report has been produced yet; fix is a small approval wire.

> ### PROGRESS LOG — 2026-06-12 (engine: citation-integrity layer shipped + two new deliverables; first complete report produced)
>
> **Engine-capability change (product-relevant; not a channel-status change).** The
> OpenClaw research engine gained a zero-fabrication **citation-integrity layer** and two
> new cost-avoidance deliverables. All shipped, unit-tested, and live-verified on an armed
> heart-failure run that completed end-to-end (the first complete report the engine has
> produced — supersedes the 2026-06-10 "no research report produced yet" note above).
> What this changes for the offering:
> - **Citation grounding gate.** Every identifier cited in an assembled report is
>   cross-checked at the report level against the union of source records the engine
>   *actually retrieved at runtime*. A cited id is "grounded" if it was present in fetched
>   evidence, else "ungrounded" (likely model-introduced). Per the never-hallucinate doctrine
>   (operator ruling 2026-07-10) the report-level gate (`verifyReportCitations`) returns a
>   **multi-state verdict**, not a silent pass: **PASS** (grounded ratio ≥ the floor — the only
>   shippable state); **UNVERIFIED** (ratio below the floor; `PHASE30_CITATION_UNVERIFIED`);
>   **INSUFFICIENT_EVIDENCE** (zero runtime evidence was fetched; `PHASE30_CITATION_INSUFFICIENT_EVIDENCE`
>   — a recorded honest-zero that now **BLOCKS**, closing the doctrine hole where zero-evidence runs
>   silently auto-passed); and **NO_CITATIONS** (evidence fetched but the report cited nothing;
>   `PHASE30_CITATION_NONE`). The floor `minGroundedCitationRatio` is now a **required** value in
>   `config/agent-config.json` = **0.75** (the B-grade floor), read fail-closed (missing/invalid →
>   strict 0.75 default + a warning) and replacing the old hardcoded 0.34/0.5 defaults. Only **PASS**
>   ships; surviving ungrounded cites are annotated inline `[UNVERIFIED]`.
>   The buildPrompt path also carries an ABSOLUTE-RULE "ZERO FABRICATION" clause (never
>   invent a PMID/NCT/DOI; say "[no verifiable citation found]" instead).
>   **Honest scope (corrected 2026-09-22):** citations are **grounded in the source records actually
>   retrieved at runtime + DOI retraction-screened (Crossref)**, and — since the post-research
>   integrity layer (validated 2026-07-10) — **re-resolved per identifier (PMID, NCT, DOI) against
>   the issuing public registry at delivery**, each stamped VERIFIED / UNRESOLVED / UNCHECKED in the
>   reproducibility manifest. Re-resolution proves an identifier resolves to a real source record,
>   not that the source's conclusions are correct. Ground truth: `SYSTEM-REALITY.md` → "GAP CLOSED".
> - **Retraction screen.** Each cited DOI is checked against Crossref; a report citing any
>   retracted paper hard-stops (`PHASE30_CITATION_RETRACTED`). Fail-soft — a Crossref network
>   error yields no retractions and can never wrongly block a report.
> - **NEW deliverable — `deliverables/citation-integrity.md`** (Citation Integrity &
>   Provenance ledger): a graded provenance ledger (grade A/B/C/D from the grounded ratio;
>   F/"BLOCKED" on any retraction) shipped in every mission bundle and sealed in the bundle
>   checksums. It is the report's audit-trail spine — the concrete artifact behind this
>   playbook's "audit trail included" / "refund-backed citation-audit SLA" claims.
> - **NEW deliverable — `deliverables/graveyard-memo.md`** (Graveyard Memo + protocol
>   Amendment-Risk): a memo of prior terminated/withdrawn/suspended programs in the
>   indication, each NCT-traced with the sponsor's stated stop reason (or an explicit
>   "(none stated by sponsor)" — never invented) and a resolvable
>   clinicaltrials.gov/study/<NCT> link. (The LOW/MODERATE/HIGH protocol amendment-risk
>   band from trial change-history is PAUSED since 2026-10-08: ClinicalTrials.gov refuses the
>   change-history requests; the memo says "Not available for this run" — do not sell the
>   band until a supported source exists.) Rendered deterministically from the fetched records
>   (no LLM), so every claim is verifiable. This is the engine substance behind the
>   **Failed Trial Archaeology** offering ($14,950).
>
> No GTM/channel impact — but the product now has the literal "every claim, sourced; audit
> trail included" artifacts in-bundle. See [`HOW-IT-WORKS.md`](../HOW-IT-WORKS.md).

**Bottom line:** trevor-robey-inc enters a market that has been waiting for a citation-disciplined alternative — every claim PMID/NCT/ChEMBL-traced, refund-backed citation-audit SLA, audit-trail-included at investor-grade price. Two of Trevor's six "distribution platforms" (Outlier.ai, Mindrift.ai) are not marketplaces at all; the highest-leverage move in the next seven days is a Datarade vendor application paired with a gated HuggingFace teaser dataset — those two listings can be live by Friday May 1, 2026 with zero contractor spend. AWS Data Exchange should be initiated in parallel but treated as a 60–180 day enterprise channel, not a Week-1 revenue source. DrugBank must be removed from every public pack until a commercial license is signed, and FAERS is now AEMS with daily updates as of March 11, 2026 — the Pharmacovigilance Pack copy needs that update before any cold email goes out. The 12 named target accounts below all show concrete 2025–2026 buying signals. The lead public offering is **Investor Pre-Mortem** ($9,950 anchor / $14,950 standard / $19,950 custom with KOL primary research), positioned against McKinsey diligence ($150K–$750K, 2–6 weeks) and ChatGPT (free, 30%+ citation hallucination). Pharmacovigilance Pack remains as the tactical demonstration listing on Datarade and HuggingFace at the existing $2,500–$4,950 tier; it is no longer the lead product.

---

## Section 1 — Named target accounts

The 15 accounts below were filtered from the operator's candidate list against three criteria: a verifiable 2025–2026 public buying signal, headcount within scope, and US/EU/UK/Switzerland geography. No decision-maker names are asserted with paired LinkedIn URLs unless both were verifiable; otherwise titles only. All URLs were live during research on April 26, 2026.

### Persona 1 — Competitive Intelligence Director, pharma 200–10,000 HC

| Company | Fit rationale | Decision-maker | Buying signal |
|---|---|---|---|
| **AstraZeneca** — https://www.astrazeneca.com | "$80B by 2030" ambition with 20 new launches and a $50B US R&D/manufacturing investment commits the company to continuous external CI on each launch landscape. | Senior Director, Competitive Intelligence (Oncology R&D); also CI Director — Early R&D, Cardiovascular, Renal & Metabolism. Title only. | Active CI Director req posted Nov 6, 2025 (Boston/Barcelona): https://careers.astrazeneca.com/job/boston/competitive-intelligence-director-new-technology-early-r-and-d/7684/82219797152; $80B ambition release: https://www.astrazeneca.com/media-centre/press-releases/2024/astrazeneca-to-deliver-80bn-revenue-by-2030.html |
| **AbbVie** — https://www.abbvie.com | Closed >$5B in 2025 BD (Capstan $2.1B, ISB-2001 trispecific, ADARx, RemeGen) to rebuild post-Humira pipeline; unusually heavy in-licensing cadence requires continuous third-party CI on ADCs, tLNP/CAR-T, trispecifics. | Director, Competitive & Strategic Insights (Oncology / Immunology). Title only. | Director CSI Oncology posting: https://careers.abbvie.com/en/job/director-competitive-and-strategic-insights-csi-oncology-in-boston-ma-jid-6429; Associate Director CI (Boston): https://careers.abbvie.com/en/job/associate-director-competitive-intelligence-in-boston-ma-jid-7266; Capstan deal: https://news.abbvie.com/2025-06-30-AbbVie-to-Acquire-Capstan-Therapeutics |
| **GSK** — https://www.gsk.com | Five 2025 FDA approvals plus 14 launch opportunities through 2031, IDRx ($1.15B Jan 2025), Hengrui ($12B Jul 2025), and the BP Asset IX/efimosfermin MASH deal all drive direct demand for external CI on Oncology, Specialty Care, RI&I. | Head of Global CI Oncology (London); CI Director — Specialty Care; ViiV US CI & Market Research Lead. Title only. | Head of Global CI Oncology mirror: https://www.talentify.io/job/head-of-global-competitive-intelligence-oncology-gci-london-england-gsk-356794; ViiV CI lead: https://www.linkedin.com/jobs/view/viiv-gsk-us-competitive-intelligence-market-research-lead-at-gsk-4365450576; FY25 results: https://www.gsk.com/en-gb/media/press-releases/gsk-delivers-strong-2025-performance-and-re-affirms-long-term-outlooks/ |

**Rejected:** Sanofi (most 2025–2026 CI reqs based in Hyderabad — out of scope); Bayer, Boehringer, UCB, Ipsen, Servier, Recordati, Almirall, Lundbeck, Alkermes, Jazz, Indivior — no public 2025–2026 CI buying signals located.

### Persona 2 — Quant / alt-data buyer, biotech-focused hedge funds

| Fund | Fit rationale | Decision-maker | Buying signal |
|---|---|---|---|
| **Citadel — Surveyor Capital + Data Strategies Group** — https://www.citadel.com | Surveyor is a dedicated biotech pod (~$35B AUM, hired Maria Aronov as Head of BioTech Operations Nov 2024); central Data Strategies Group builds models on petabyte-scale alt data used across all pods including healthcare. | Quantitative Researcher, Data Strategies Group; Head of BioTech Operations, Surveyor (Maria Aronov — employer/role verified via TheOrg, personal LinkedIn `[inferred]` not located). | Quant Researcher DSG: https://www.citadel.com/careers/details/quantitative-researcher-data-strategies-group/; Quant Developer DSG: https://www.citadel.com/careers/details/quantitative-developer-data-strategies-group/; Aronov role: https://theorg.com/org/citadel/org-chart/maria-aronov |
| **Point72 — MI-Data + Cubist Systematic Strategies** — https://www.point72.com | Operates an explicit Market Intelligence (MI-Data) team that "works with alternative data to uncover insights about companies, industries"; Cubist publicly states it is "passionate about data" and engages directly with vendors. | Sector Analyst, MI-Data (healthcare); Head of Cubist Data Services. Title only. | Sector Analyst MI-Data: https://careers.point72.com/CSJobDetail?jobName=sector-analyst-mi-data&jobCode=IVS-0012929; Cubist Data Scientist: https://careers.point72.com/CSJobDetail?jobName=data-scientist&jobCode=CSS-0012997; Cubist Data Analyst: https://job-boards.greenhouse.io/point72/jobs/7045938002 |
| **RA Capital — TechAtlas + Quantitative Research & Strategy** — https://www.racap.com | TechAtlas is a ~45-person in-house research/analytics division (mostly PhDs) mapping disease-specific competitive landscapes; dedicated Quantitative Research & Strategy team led by Director Alex Martinez-Forte "leverages healthcare data to inform commercial investments." | Director, Quantitative Research & Strategy (Alex Martinez-Forte — verified via RA team page; LinkedIn `[inferred]` not located). | RA team page (TechAtlas + QR&S team listed): https://www.racap.com/about-us/our-team; capability description: https://www.racap.com/about-us/what-we-do; PitchBook activity (latest investment April 2026): https://pitchbook.com/profiles/investor/41009-68 |

**Rejected:** Logos Capital, Perceptive, Avoro, Baker Bros, BVF, Cormorant, Deerfield, OrbiMed, Polar — no 2025–2026 alt-data org or hiring signal located in primary searches.

### Persona 3 — Target Discovery Scientist, biotech 50–5,000 HC

| Company | Fit rationale | Decision-maker | Buying signal |
|---|---|---|---|
| **Recursion Pharmaceuticals** — https://www.recursion.com | Recursion OS markets "rapidly identify[ing] new targets" via >50 PB of phenomic/transcriptomic data; integrated post-Exscientia operates target-discovery automation in Salt Lake City and Milton Park, UK. | Executive Director of Computational Biology (Dr. Kelly Zalocusky — role verified via ELRIG 2025 keynote; LinkedIn `[inferred]` not located); also Najat Khan, CR&DO/CCO (verified in 2024–2025 interviews). | ELRIG 2025 keynote coverage: https://www.labmate-online.com/news/laboratory-events-news/128/breaking-news/recursion-showcases-high-content-imaging-and-artificial-intelligence-platform-to-rebuild-drug-discovery-efficiency/66254; jobs board: https://job-boards.greenhouse.io/recursionpharmaceuticals |
| **Isomorphic Labs** — https://www.isomorphiclabs.com | AlphaFold-derived AI drug-design (London + Lausanne) with stated mission to "explore previously intractable targets with strong disease associations" — explicit external-CI use case. | Head of Computational Biology / CSO. Title only (Hassabis CEO, Murdoch President, Jaderberg President verified but not the buying title). | $600M first external round announced Mar 31, 2025 with explicit "expand team" mandate: https://www.prnewswire.com/news-releases/isomorphic-labs-announces-600-million-funding-to-further-develop-its-next-generation-ai-drug-design-engine-and-advance-therapeutic-programs-into-the-clinic-302415534.html |
| **Iambic Therapeutics** — https://www.iambic.ai | Enchant and NeuralPLexer platforms enable "identification of novel chemical modalities for engaging difficult-to-address biological targets." | Chief Scientific Officer — Dr. Peter Olson (appointed Dec 11, 2024; press release verified; LinkedIn `[inferred]` not located). | $100M+ oversubscribed round Nov 10, 2025: https://www.iambic.ai/post/iambic-raises-over-100-million; Takeda multi-year up-to-$1.7B collaboration Feb 9, 2026: https://www.businesswire.com/news/home/20260209143930/en/Iambic-Announces-Collaboration-with-Takeda-to-Advance-AI-Driven-Design-of-Small-Molecules; Olson appointment: https://www.iambic.ai/post/iambic-therapeutics-announces-appointment-of-peter-olson-ph-d-as-chief-scientific-officer |

### Persona 4 — Academic / boutique consultancy

| Firm | Fit rationale | Decision-maker | Buying signal |
|---|---|---|---|
| **Trinity Life Sciences** — https://trinitylifesciences.com | ~30-year-old life-sciences advisory (Waltham + US/EU/UK) with explicit "Insights & Analytics" practice consuming external biomedical/pipeline intelligence to feed forecasting and benchmarking for ~350 pharma/biotech/medtech clients. | Director of Research / Knowledge Manager. Title only (Scott Evangelista CEO appointed Nov 17, 2025 verified). | Strategic brand transformation Oct 2, 2025 announcing $100M+ AI/tech investment: https://trinitylifesciences.com/company/press-releases/strategic-brand-transformation-2025/; APACME acquisition Nov 3, 2025: https://trinitylifesciences.com/company/press-releases/trinity-expands-global-footprint-with-acquisition-of-eversanas-apacme-advisory-services/; careers page: https://trinitylifesciences.com/company/careers/ |
| **Clarivate — Cortellis Life Sciences Intelligence** — https://clarivate.com/life-sciences-healthcare/cortellis/ | Cortellis Drug Discovery Intelligence and CI modules curate target/MoA/pipeline data for top-50 pharma; consultants augment proprietary databases with external research-pack content in target whitespace. | Head of Pharma Practice / Director of Research. Title only. | Anthropic Claude / MCP partnership for AI workflows announced 2025: https://clarivate.com/life-sciences-healthcare/cortellis/; Feb 2026 public exploration of LS&H segment sale (Morgan Stanley advisor) typically increases external research partnerships during transition period `[inferred]` from secondary coverage; primary IR confirmation pending. |
| **ClearView Healthcare Partners** — https://clearviewhcp.com | Boston-headquartered life-sciences strategy boutique (NYC, SF, London, Zurich offices); ~50% of consultants hold life-sciences PhDs and engagements span asset strategy, target/indication selection, CI — heavy buyer of citation-backed evidence packs. | Senior Partner / Knowledge Manager. Title only. | Active full-time analyst hiring summer 2025 across Boston, NYC, SF: https://clearviewhcp.com/careers/explore-opportunities/opportunities-for-undergraduate-students/; SF analyst posting: https://www.talentify.io/job/entry-level-analyst-start-date-summer-2025-san-francisco-california-clearview-healthcare-partners-ojzjufwfnl-equal-1 |

### Wild cards (3) — well-funded biotechs and AI-bio crossovers with public buying signals

| Company | Fit rationale | Decision-maker | Buying signal |
|---|---|---|---|
| **Xaira Therapeutics** — https://xaira.com `[inferred — corporate URL not directly verified, confirm before outreach]` | AI-bio crossover launched April 2024 with $1B funding (one of the largest biotech raises in history); targets "validated targets that are underserved by current technology" — intensive external target-landscape and CI need. Bay Area, Seattle, London. | CSO / Head of Computational Biology. Title only (CEO Marc Tessier-Lavigne and Co-founder Hetu Kamisetty verified). | $1B launch press: https://www.fiercebiotech.com/biotech/new-ai-drug-discovery-powerhouse-xaira-rises-1b-funding; ~80-employee buildout coverage: https://www.geekwire.com/2024/inside-the-seattle-labs-of-xaira-the-ai-powered-startup-launched-with-1b-from-investors/ |
| **Formation Bio** — https://www.formation.bio | NYC AI-native pharma (formerly TrialSpark); business model is rapid asset evaluation requiring outside CI on adjacent indications, comp-set positioning, pipeline whitespace. | CSO / Head of Translational Research. Title only (Co-founder/CEO Benjamine Liu verified). | $545M EUR Sanofi licensing deal Jun 23, 2025: https://www.fiercebiotech.com/biotech/sanofi-signs-545m-eur-deal-explore-formations-jaksyk-inhibitor-new-indication; CNBC Disruptor 50 2025: https://www.cnbc.com/2025/06/10/formation-bio-cnbc-disruptor-50.html |
| **EvolutionaryScale** — https://www.evolutionaryscale.ai | NYC AI-bio frontier lab (PBC) spun out of Meta FAIR; ESM3 sells via AWS Bedrock and NVIDIA BioNeMo to "nine of the top ten global pharmaceutical companies" — they themselves buy external biomedical-research intelligence to inform model evaluation and competitive positioning. | CSO / Head of Computational Biology. Title only (Co-founder/Chief Scientist Alexander Rives, Co-founder/VP Engineering Tom Sercu verified). | ESM3 *Science* publication and Forge API public beta Jan 2025: https://www.evolutionaryscale.ai/blog/esm3-release; $142M seed Jun 2024 (Lux, NVentures, Amazon): https://press.aboutamazon.com/aws/2024/6/evolutionaryscale-launches-with-esm3-a-milestone-ai-model-for-biology; NVIDIA BioNeMo distribution: https://blogs.nvidia.com/blog/evolutionaryscale-esm3-generative-ai-nim-bionemo-h100/ |

---

## Section 2 — Platform launch sequence

Two of the operator's six "distribution platforms" are misclassified. **Outlier.ai (Scale AI) and Mindrift.ai (Toloka) are RLHF / expert-labeling labor markets**, not data marketplaces. They pay Trevor's *time* at $30–$118/hr to label AI-training data; they cannot host an OpenClaw research-pack listing. Treat them as a side-cash channel only — never a product channel. **Kaggle has no commerce layer for datasets** — useful only as a free SEO/credibility breadcrumb that points to a paid listing elsewhere.

The defensible top three are **Datarade, AWS Data Exchange, and HuggingFace Hub (gated)**, in that order.

### #1 Datarade — fastest revenue path for citation-backed research packs

Datarade is the only platform of the six purpose-built for selling **report-style data products at $2,500–$120K+ price points**. Listing is free on the Basic Subscription; KYC is days; fulfillment happens off-platform so Trevor invoices buyers directly and keeps 100% of revenue on Basic. The SEO storefront drives inbound enterprise leads that fit the Custom and Enterprise tiers naturally — buyers at $15K+ want to talk to a human anyway.

- **Onboarding URL:** https://datarade.ai/company/contact/data-providers (live; the legacy `/become-a-data-vendor` path returned 403 to fetcher but search snippets confirmed the intake form).
- **File formats:** Format-agnostic at listing level; PDF reports are explicitly supported. Sister platform Monda (https://monda.ai) handles CSV/JSON/XML/API delivery if needed later.
- **Metadata schema:** Storefront + product pages requiring data category (560+ taxonomies), use cases, geographic coverage, pricing model, delivery method, sample availability, GDPR/CCPA flags, update frequency.
- **Vendor verification:** KYC of legal entity (single-member LLC works); media check; "Verified data provider" badge available on Professional tier `[inferred]`.
- **Payouts:** Off-platform — vendor invoices buyer directly. Datarade collects commission on closed deals.
- **Revenue share:** Basic subscription is free for vendor listing. The Monda commerce tier shows **30% commission on Standard / 20% on Professional** of closed deal value (https://monda.ai/pricing). Standalone Datarade marketplace listing without Monda may differ — confirm on the intake call.
- **Time-to-first-listing:** **3–10 days** `[inferred]` from KYC fast-track + free provisioning.
- **Time-to-first-revenue:** **30–120 days** `[inferred]` based on B2B inbound-lead → close cycles. **No published solo-operator case study with dated dollar figures was located** — Datarade testimonials are qualitative ("enables us to publish our datasets in several channels"). Validate by direct outreach to Datarade's vendor success team.

### #2 AWS Data Exchange — highest-trust enterprise channel, but slow

Pharma buyers (Moderna, Takeda, Novo Nordisk, Vyaire) are confirmed active subscribers on the platform. The 3% public listing fee is the lowest revenue share among commerce-enabled options, with private offers tiered down to 1.5% for $10M+ contracts — ideal for OpenClaw's Enterprise tier. PDFs, CSV, Parquet, and APIs are all supported natively. The reason this is #2 not #1 is the 2–6 week qualification gate plus 60–180 day enterprise procurement cycles for first revenue.

- **Onboarding URL:** https://docs.aws.amazon.com/data-exchange/latest/userguide/provider-getting-started.html → register at https://aws.amazon.com/marketplace/management/ → file an AWS Support case requesting Data Exchange qualification.
- **File formats:** S3-hosted assets — CSV, Parquet, JSON, PDF, images; Redshift datashares; Lake Formation datasets (preview); APIs via API Gateway.
- **Metadata schema:** Product details, logo, support contact, Data Subscription Agreement (DSA), categories, regions, update frequency, dataset/revision/asset hierarchy, refund policy.
- **Vendor verification:** Multi-step KYC including AWS account in good standing, business entity in eligible jurisdiction, public seller profile, tax interview (W-9/W-8), bank account, and a separate Data Exchange qualification reviewed manually by AWS Marketplace Seller Operations. Sensitive data routes through the Extended Provider Program with additional review.
- **Payouts:** **Monthly disbursement** to registered bank account on a rolling cadence based on account anniversary — funds disbursed only after AWS collects from subscriber, so net effective ~30–60 days from invoice.
- **Revenue share / fees:** **3% on public listings** post-Jan 2024 fee restructure; **2% for $1M–$10M private offers, 1.5% over $10M, 1.5% on renewals**, +0.5% for CPPO. S3 storage ~$0.023/GB/mo separate.
- **Time-to-first-listing:** **2–6 weeks** (Clazar's published guide states 1–4 weeks for AWS Marketplace registration if information is accurate, plus the additional Data Exchange qualification review).
- **Time-to-first-revenue:** **60–180 days** `[inferred]`. Public seller success stories (Acoer, IQVIA, Verisk, S&P Global, Foursquare) are heavily enterprise — **no solo-operator biomedical case study with revenue + timeline located**. AWS publishes healthcare *buyer* case studies (Moderna, Takeda) but not solo-seller ones.

### #3 HuggingFace Hub gated dataset — strategic top-of-funnel, not direct revenue

HF Hub does not have a native paid-dataset commerce layer. There is no Stripe checkout for datasets; "paid biomedical dataset" examples (argilla/medical-domain, etc.) are open and free with revenue happening via the parent company's separate enterprise SaaS. What HF *does* offer is the **gated dataset feature** (https://huggingface.co/docs/hub/datasets-gated), which lets the operator capture lead intent — Company name, country, intended use — before granting access. Convert qualified leads to paid sales off-platform; HF takes 0%.

- **Onboarding URL:** https://huggingface.co/join → create dataset repo → enable gating in repo settings.
- **File formats:** Parquet (preferred for the dataset viewer), CSV, JSON/JSONL, Arrow, audio, images, WebDataset. PDFs uploadable but not viewer-rendered. Per-file 50GB practical limit.
- **Metadata schema:** YAML front-matter in README.md (license, language, task_categories, tags, source_datasets) plus optional `extra_gated_fields` (Company, Country, intended use, license acknowledgment); `extra_gated_eu_disallowed: true` available.
- **Vendor verification:** None platform-side — author manually approves access requests via UI or API.
- **Payouts:** None — HF does not handle commerce. Operator collects payment off-platform.
- **Revenue share / fees:** 0% from HF on any off-platform sale. Storage above 1TB is $18/TB/mo on Pay-as-you-go; optional $9 PRO subscription.
- **Time-to-first-listing:** **<1 day** (free signup → upload → gate).
- **Time-to-first-revenue:** **Indeterminate** — depends entirely on outbound conversion of access-requesters. **No published solo-operator HF gated-dataset revenue case study was located.**

### #5 Snowflake Marketplace — fastest audience-exposure channel after Datarade is gated (added 2026-05-04; **note 2026-07-22: AWS is no longer "rejected" — it's cleared for paid selling, so Snowflake is now a complementary channel, not an AWS fallback**)

Snowflake Marketplace was previously cataloged in §7.7 Tier 2 as a cloud-native enterprise marketplace but not promoted to Section 2 because Datarade was assumed primary and Snowflake's paid-listing vetting was assumed equivalent to Datarade's. That assessment was correct for paid listings but missed the free-listing path: free listings on Snowflake Marketplace approve in **~1 business day** ([provider workflows docs](https://docs.snowflake.com/en/collaboration/provider-listings-workflows)). That path puts trevor-robey-inc inside the marketplace where the Section 1 target accounts (AstraZeneca, AbbVie, GSK, plus biotech investor data teams at Citadel/RA Capital/Point72) actively shop for data products — without waiting on Datarade's review or AWS's reapply window.

The strategic fit: Snowflake's healthcare & life sciences vertical is a documented Snowflake priority ([Snowflake HCLS solutions page](https://www.snowflake.com/en/solutions/industries/healthcare-and-life-sciences/)) with major pharma customers actively running data-team workloads on the platform. The free-listing path serves the same top-of-funnel function HuggingFace gated does for AI/ML buyers — but in front of biomedical data-team buyers instead of ML developers. The structured citation indexes that back every Pharmacovigilance Pack and Investor Pre-Mortem (PMID + NCT + ChEMBL CID + DOI columns) are a perfect Snowflake Marketplace shape — table-shaped data, queryable via standard SQL, no PDF-to-Snowflake conversion needed.

- **Onboarding URL:** Sign in to Snowsight → Marketplace → Provider Studio → Profiles → Create profile ([provider becoming docs](https://docs.snowflake.com/en/collaboration/provider-becoming)). Requires an existing Snowflake account (free trial works for initial setup).
- **File formats:** Snowflake-native tables/views (data is shared via Secure Data Sharing, not file download). The operator delivers the citation index as a normalized Snowflake table; consumers query it with SQL in their own Snowflake account. PDFs and supplementary docs link from the listing description, not as the primary asset.
- **Vendor verification — free listings:** Snowflake reviews provider profile (business name, website, contact info) within ~1 business day. Listing metadata reviewed within ~1 business day. No vetting call required for free listings.
- **Vendor verification — paid listings:** "Before submitting a paid listing, partners must engage with their Snowflake Partner Manager to review and validate their monetization strategy. On-Demand customers who do not have a Snowflake Partner Manager may request approval by submitting [a] case form to Snowflake for review. The review may include a vetting call to evaluate the provider's go-to-market readiness for offering paid listings on Snowflake Marketplace." ([provider and consumer policies](https://docs.snowflake.com/en/collaboration/provider-consumer-policies))
- **Payouts:** Stripe-routed for paid listings ([set up Stripe to get paid for listings](https://docs.snowflake.com/en/collaboration/provider-becoming) — referenced in same doc). For free-listing path: payment happens off-platform via direct invoice from operator.
- **Revenue share / fees:** Snowflake's published commission for paid Marketplace listings is not pinned to a single public number per the docs scanned 2026-05-04; **confirm rate before any paid-listing submission**. Free listings are 0% to Snowflake.
- **Time-to-first-listing (free path):** **1 business day** (profile approval) + 1 business day (listing metadata approval) ≈ **2 business days end-to-end**.
- **Time-to-first-revenue:** Same off-platform direct-sale model as the HuggingFace gated approach. Snowflake Marketplace doesn't generate revenue directly on the free path; it generates **qualified inbound contact** from biotech/pharma data teams who request the listing.

**First-day deliverables (free-listing path):**

1. **Pharmacovigilance Citation Index — Sample** (FREE listing, sample subset). The underlying citation table for the existing redacted Pharmacovigilance Pack teaser, materialized as a Snowflake table with columns: `event_id, drug_name, indication, pmid, nct_id, faers_aems_case_id, source_url, date_first_observed, severity_grade`. Consumers receive read access to this sample table; full version routes to off-platform contract.
2. **Citation-Methodology Brief** (FREE listing, PDF link in description). The methodology document explaining the Citation-Audit SLA and refund-backed quality gate. Builds trust before paid conversion.

**Strategic positioning vs the other channels:**

- Snowflake free-listing fills the gap between HF gated (AI/ML audience) and Datarade (data-buyer audience, gated). Snowflake's audience overlaps directly with Section 1 Persona 1 (Pharma CI Director) and Persona 2 (Quant/alt-data buyer at biotech-focused hedge funds) — the two personas with the highest deal-size potential.
- Do NOT submit a paid listing yet — that triggers the vetting call. Use the free path to capture audience exposure first.
- Once Datarade clears review and 5+ direct-sale conversions land, then submit the Snowflake paid-listing vetting case with traction proof.

**Rejected:** Kaggle (no commerce, ToS leans non-commercial); Outlier.ai and Mindrift.ai (labor markets, not product channels — including them would cannibalize the time needed to build the product).

---

## Section 3 — 2026 pricing benchmarks

> **Pricing ladder updated 2026-04-30.** trevor-robey-inc retired the Standard / Premium / Custom / Enterprise-ARR ladder ($2,500 / $4,950–$14,950 / $15K–$35K / $60K–$120K+). The new ladder is single-deliverable-driven: **Investor Pre-Mortem $9,950 / $14,950 / $19,950 (+ KOL primary)**, **Failed Trial Archaeology $14,950**, tactical SKUs $4,950 (Conference Synthesis Brief, Trial Design Benchmark Pack), Cross-Silo Connector Report $9,950–$24,950, Plain-Language Patient Brief $2,500. Pharmacovigilance Pack tactical at $2,500–$4,950 (existing marketplace tier preserved). Canonical SKU table in `OFFERINGS.md`. The competitive comparisons in the table below still reference the retired tactical price band ($2,500–$4,950) because that is where trevor-robey-inc's Pharmacovigilance Pack and Plain-Language Patient Brief now sit; the new lead products (Investor Pre-Mortem at $9,950–$19,950, Failed Trial Archaeology at $14,950) are positioned against McKinsey biotech diligence ($150K–$750K, 2–6 weeks) and AlphaSense enterprise seats ($50K–$100K/yr) — the row added at the end of the Synthesis paragraph below covers that comparison.

This market is bimodal and notoriously opaque. Below sit GlobalData's $995–$1,950 single-user reports; above sit subscription platforms (DealForma, Citeline Pharmaprojects, Cortellis, Definitive Healthcare) that all hide pricing behind "Contact for quote." trevor-robey-inc's tactical SKUs ($2,500–$4,950) land in an under-occupied middle; the lead Investor Pre-Mortem ($9,950–$19,950) sits in the McKinsey-displacement band that AlphaSense charges as a software seat ($50K–$100K/yr).

| # | Product | Vendor | Listed price + license | vs OpenClaw Standard | Reasoning |
|---|---|---|---|---|---|
| 1 | **GlobalData Thematic Reports** — https://www.globaldata.com/store/report/tech-in-pharma-bundle/ ; https://www.globaldata.com/store/report/innovations-in-pharma-bundle/ | GlobalData Plc | **$995–$1,950 per single-user PDF** report; 5–7-report bundles discounted | **OpenClaw priced ~2–3× HIGH** | The closest direct analogue: a citation-backed analyst-curated research pack as a deliverable file. Brand premium of GlobalData (290+ datasets, 2,000+ analysts) yet $995–$1,950 list. OpenClaw must justify the premium with deeper citation sourcing across PubMed/ChEMBL/FAERS, faster turnaround, or custom scoping that GlobalData's catalog reports don't offer. |
| 2 | **DealForma — Individual / Premium** — https://dealforma.com/pricing/ | DealForma LLC | **$18,000/yr Individual; $32,000/yr Premium** (publicly listed — rare in this space). Annual subscription, per-seat, includes 10–20 hrs analyst support; data export. | **OpenClaw Custom tier ($15K–$35K) priced RIGHT — at parity** | DealForma is the affordable Evaluate Pharma alternative; $18K/yr ≈ what 4–7 OpenClaw Standard packs would cost. Suggests Standard one-off pricing under-monetizes buyers who need 2–3 packs/year — a packaged "annual research credit" SKU at ~$15K could capture that. |
| 3 | **Citeline Pharmaprojects** — https://www.citeline.com/en/products-services/clinical/pharmaprojects | Citeline (Norstella) | **Price NOT public — contact-for-quote.** Third-party signal (Salesmotion 2026 https://salesmotion.io/clarivate-alternatives): single modules **mid-to-high five figures/yr (~$50K–$90K)**; multi-product bundles **six figures/yr ($100K–$300K+)**. Annual enterprise subscription, per-seat. | **OpenClaw Standard priced LOW (10–20×); Enterprise tier sits at low end of one Citeline module** | Considered the global pipeline gold standard. OpenClaw cannot compete on coverage breadth at any tier, but Standard is a legitimate drop-in for a single research question that a Pharmaprojects user would otherwise burn an analyst hour to extract. |
| 4 | **Clarivate Cortellis Drug Discovery Intelligence** — https://clarivate.com/products/biopharma/research-development/pre-clinical-intelligence-analytics/ | Clarivate Plc | **Price NOT public.** Used by 85% of top-20 pharma. Clarivate LS&H division generated $390M in 2025 across hundreds of customers, implying **~$200K–$1M+ ACVs** at the high end `[inferred]`. Annual subscription, per-seat, modular. | **OpenClaw Standard priced LOW (20–40×)** | Legacy enterprise incumbent. OpenClaw's Standard isn't a competitor — it's a substitute for the marginal "I just need this one PROTAC landscape" question. Enterprise tier at $60K–$120K sits well below typical Cortellis ACVs and is positionable as "good enough for boutique users." |
| 5 | **Definitive Healthcare — Atlas / Populi** — https://www.definitivehc.com/pricing | Definitive Healthcare | **Price NOT public** (page exists, no $ shown). Vendr/Ampliz crowdsourced data: **starter ~$25K–$40K/yr (1–2 seats), redline ~$100K**, multi-year contracts with 5% annual uplifts common. Annual subscription, modular by suite. | **OpenClaw Standard priced LOW (5–10×) vs starter; Custom ($15K–$35K) sits below DH starter** | DH is provider/HCO-focused (less direct overlap with OpenClaw's molecule/target/PV scope) but a useful anchor for "healthcare commercial intelligence platform" pricing. |

**Synthesis (2026-04-30 ladder).** trevor-robey-inc occupies two pricing zones at once. Tactical SKUs ($2,500–$4,950: Pharmacovigilance Pack, Plain-Language Patient Brief, Conference Synthesis Brief, Trial Design Benchmark Pack) sit in an under-occupied middle band against GlobalData's $995–$1,950 single-user reports and below DealForma's $18K/yr seats — clear positioning gap for biotech / academic / boutique-consultancy buyers priced out of Cortellis, with the citation-discipline gate as the differentiator vs GlobalData. The lead Investor Pre-Mortem ($9,950 anchor / $14,950 standard / $19,950 custom with KOL primary research) and flanking Failed Trial Archaeology ($14,950) target a different buyer entirely: biotech investors and pharma BD/licensing teams who otherwise spend $150K–$750K on McKinsey biotech diligence (2–6 weeks) or $50K–$100K/yr on AlphaSense enterprise seats. The Investor Pre-Mortem sits between STAT Reports ($399, BIOTECanada 2024) and McKinsey diligence — the exact mid-band where AlphaSense charges $50K–$100K/yr but for a software interface, not a finished citation-traced dossier. Custom enterprise engagements with cloud-data-platform delivery (Snowflake / AWS / BigQuery) remain available for ongoing portfolio coverage but are no longer a public ladder tier. The largest pricing-transparency gap that would calibrate further is a single confirmed Citeline contract value (SEC filing, government RFP award, or FOIA-released university procurement) and a Cortellis single-seat list price.

**Pricing-transparency observation.** Datarade's own profile of Evaluate Pharma states *"Evaluate has not published pricing information for their data services. This is common practice for data vendors and providers."* trevor-robey-inc's tactical advantage is being **price-transparent** in a category where opacity is the norm — publish the Investor Pre-Mortem anchor ($9,950) and the Pharmacovigilance Pack tactical tier ($2,500–$4,950) on the landing page; require contact only for $19,950 custom Pre-Mortem with KOL primary research, custom enterprise engagements, and Cross-Silo Connector Reports.

---

## Section 4 — 4-week launch plan

**Operating assumptions.** 4 focused operator hours per day, Monday–Friday. Day 1 = Monday April 27, 2026. Contractor rates use 2026 Upwork/Contra/Fiverr Pro market data: technical writer (biomedical) $75–$150/hr, contracts attorney (Common Paper-fluent) $250–$450/hr (or $1,500–$3,500 flat for MSA + SOW pair), graphic/visual designer for marketplace listing assets $50–$100/hr, voice-of-customer/SDR-for-hire $35–$75/hr.

### Week 1 — Datarade and HuggingFace live by Friday; AWS qualification submitted

| Day | Hours | Tasks |
|---|---|---|
| **Mon Apr 27** | 1.0h | Form/confirm Trevor Robey Intelligence Network Citations LLC operating documents (LLC filed at CA SOS 2026-05-06, receipt B20260217250) — confirm registered agent (self at principal office; Northwest available at $125/yr as upgrade), bank account at Mercury or Relay separate from personal, EIN on file (apply post-approval). |
| | 1.5h | Open Vouch + Hiscox + Embroker quote requests in parallel for $1M/$2M E&O + $1M Cyber. Explicitly ask each: "Does the policy cover claims arising from AI/LLM-generated content?" Target binding by Friday May 1. |
| | 1.5h | Draft Datarade vendor application: storefront copy, product taxonomy (target "Pharma data" + "Drug discovery data" + "Pharmacovigilance data"), six pack templates as separate listings or one master listing with variants, pricing model = "one-off + custom + subscription", redacted pharmacovigilance sample as the public sample. **Solo task.** |
| **Tue Apr 28** | 2.0h | Submit Datarade application at https://datarade.ai/company/contact/data-providers. Attach redacted pharmacovigilance sample. Target Wednesday review call. **Solo task.** |
| | 2.0h | Update pharmacovigilance pack copy: replace every "FAERS quarterly" reference with **"AEMS daily, real-time since Aug 2025; FAERS-to-AEMS migration completed Mar 11, 2026."** Update FDA disclaimer language verbatim. Add Source License Register appendix listing each source's license. Remove every DrugBank field from public sample and all public marketing collateral. |
| **Wed Apr 29** | 1.0h | Take Datarade vendor onboarding call if scheduled; confirm exact commission terms for standalone listing vs Monda. |
| | 1.5h | Create HuggingFace organization `trevorrobey-inc`, create gated dataset repo `openclaw-pharmacovigilance-teaser`. Write README.md YAML front-matter with `extra_gated_fields: [Company, Country, Intended use, Email]` and `extra_gated_eu_disallowed: false`. Upload only the redacted teaser as a Parquet + PDF dual asset. |
| | 1.5h | Build the citation-reproducibility validator (Python ≤200 lines): DOI HEAD checks against doi.org, PMID checks via NCBI E-utilities `efetch`, Crossref metadata-match, Unpaywall OA status. Output JSON Reproducibility Manifest. **Solo task.** |
| **Thu Apr 30** | 1.5h | Initiate AWS Marketplace seller registration at https://aws.amazon.com/marketplace/management/. Complete tax interview (W-9), bank verification, public seller profile. File AWS Support case requesting Data Exchange qualification with healthcare/biomedical category. |
| | 1.5h | Run the validator across the redacted pharmacovigilance sample. Fix any DOI/PMID failures. Run Microsoft Presidio (https://github.com/microsoft/presidio) locally on the same content for PHI/PII screening; pass condition = zero high-confidence matches outside cited author names. |
| | 1.0h | Engage contracts attorney for fixed-fee MSA + SOW + DPA pair built off Common Paper standards (https://commonpaper.com/standards/mutual-nda/, https://commonpaper.com/standards/cloud-service-agreement/, https://commonpaper.com/standards/dpa/). **Contractor — flat $1,500–$3,500.** Target turnaround Wed May 13. |
| **Fri May 1** | 1.5h | Push Datarade storefront live (assuming approval); confirm metadata, pricing-model display, sample-download link. Add Trevor Robey, INC. landing page (https://trevorobeyinc.com) as the canonical "About" link. |
| | 1.0h | Push HuggingFace gated dataset live; verify `extra_gated_fields` flow by submitting a test access request from a separate account. |
| | 1.5h | Bind E&O + Cyber policy with whichever provider responded best on AI/LLM content coverage. Target Vouch first, Hiscox second. **Cost:** $1,500–$3,500/yr 2026 estimate for solo data/AI consultancy. |

### Week 2 (May 4–8) — Outbound to Section 1 targets; AWS qualification continues

Outbound budget: 60 cold emails + 30 LinkedIn openers across 12 named accounts, ~9 touches per account distributed across decision-maker title + one lateral contact. Use the operator's existing cold email templates and LinkedIn openers. Sequence priority by buying-signal heat: AbbVie (active CSI Oncology + Associate Director CI Boston reqs), AstraZeneca (Nov 2025 CI Director req), Iambic (Takeda $1.7B Feb 2026 partnership), GSK, RA Capital QR&S, Citadel DSG, Recursion, Trinity LS, Formation Bio, ClearView, Point72 MI-Data, Isomorphic, EvolutionaryScale, Xaira, Clarivate. Reference the specific job posting or partnership URL in the first sentence of every cold email — every named account has a verified URL in Section 1. Pin-test the 2-page teaser deliverable + the gated HuggingFace teaser as the soft asset. Run 1.0h/day on outbound, 0.5h/day on response triage, 1.0h/day on AWS Data Exchange product-creation work (DSA draft, dataset hierarchy, refund policy), 1.5h/day on the second pack deliverable (drug discovery template completed end-to-end through the validator + Presidio + freshness check). **Contractor — voice-of-customer/SDR-for-hire $35–$75/hr to research and personalize outbound to the 12 named decision-maker titles using the verified job postings; budget 8 hours = $300–$600.** End of Week 2: ≥1 discovery call booked, ideally 2–3.

### Week 3 (May 11–15) — First-deal preparation, contract templates, AWS listing live

Receive MSA + SOW + DPA back from contracts attorney by Wed May 13; redline, finalize, and post a Common Paper Cover Page + Standard Terms reference page on the landing site. Pre-build SIG-Lite and CAIQ-Lite vendor-security questionnaire answers (template at https://sharedassessments.org). Stand up Stripe Invoicing with ACH (0.8% capped at $5) as primary rail, card fallback (2.9%+30¢); optional Bonsai (https://www.hellobonsai.com) for proposal/contract bundling at ~$25–$45/mo. Prepare a one-page Source License Register template that ships with every pack (DrugBank flagged as "license required — not included unless contracted"). Wire the LLM-as-judge layer (Ragas https://docs.ragas.io) into the validator pipeline as a second-pass faithfulness/answer-relevance/context-precision check. AWS Data Exchange listing should clear qualification this week or next; if cleared, create the first product (pharmacovigilance pack as PDF + structured Parquet appendix), set DSA from the attorney pair, set refund policy mirroring Common Paper's "Service Credits / Sole Remedy" pattern, list at $4,950 single-purchase plus a $25K/yr 6-pack subscription private offer for enterprise inbound. **Contractor — graphic designer $50–$100/hr × 4 hours = $200–$400 for marketplace listing visuals, logo polish, sample-pack cover.** Run the same outbound cadence from Week 2 on the bottom 6 of the 12 accounts not yet touched.

### Week 4 (May 18–22) — Iterate, second deliverable shipped, qualify pipeline

Publish the second pack template — recommend **target validation** (highest ICP overlap with the AI-bio crossover cohort: Recursion, Isomorphic, Iambic, Xaira, Formation, EvolutionaryScale all map to it) — through the full validator + Presidio + Ragas + freshness pipeline. Drop a free sample on Kaggle as a SEO/credibility breadcrumb pointing to the paid Datarade and AWS listings; this is not a revenue play, it's a discovery surface. Run a second outbound wave to Persona 2 (RA Capital, Citadel, Point72) emphasizing alt-data utility — alt-data buyers convert faster than pharma CI directors `[inferred]`. Triage live discovery calls; for any inquiry approaching $50K, run **Section 5** end-to-end before quoting. **Contractor — biomedical technical writer $75–$150/hr × 6 hours = $450–$900 for second pack copy polish.** End of month review against three KPIs: live listings on Datarade + HF + AWS (target 3/3), discovery calls held (target ≥3), signed NDAs in pipeline (target ≥1).

**Total Week-1-to-4 contractor spend (low/high):** $2,450 low / $5,400 high — well within the cash flow generated by even a single Standard-tier sale.

---

## Section 5 — First-sale risk mitigation checklist

If a $50K custom inquiry arrives in Week 2, run this list in order before saying yes. Estimated total: 1–2 weeks, most of it parallelizable with insurance/LLC work that should already be done from Week 1.

**1. Source License Register (one page, attached to SOW).** Confirm and document each cited source's 2025–2026 license terms in writing:

| Source | License | Action |
|---|---|---|
| **FAERS / AEMS** (FAERS migrated to AEMS Mar 11, 2026; daily updates since Aug 22, 2025) | US Govt work → public domain (https://www.fda.gov/drugs/surveillance/fdas-adverse-event-reporting-system-faers) | Include FDA disclaimer verbatim in pack. |
| **ChEMBL** | CC BY-SA 3.0 Unported (https://chembl.gitbook.io/chembl-interface-documentation/about, https://www.ebi.ac.uk/licencing/) | 🚩 **Share-alike flag.** Get counsel's opinion on whether selective extracts + LLM summaries are a "derivative" obligated to share-alike. Conservative posture: cite specific ChEMBL IDs + version (e.g., "ChEMBL_36, Sept 2025"); present derived analyses, not raw rows. |
| **ClinicalTrials.gov** | Public domain (https://clinicaltrials.gov/about-site/terms-conditions) | Use freely; attribute NLM. |
| **PubMed** | Citation metadata + abstracts free; full text varies (https://www.nlm.nih.gov/web_policies.html, https://www.ncbi.nlm.nih.gov/pmc/about/copyright/) | Quote/excerpt full text only where article is in PMC Open Access Subset; otherwise paraphrase + DOI link. |
| **PubChem** | Public domain (https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines, https://pubchem.ncbi.nlm.nih.gov/docs/downloads — note: the URL `pubchem.ncbi.nlm.nih.gov/docs/data-attribution` was not located, use the citation-guidelines page) | Use freely. |
| **UniProt** | CC BY 4.0 (https://www.uniprot.org/help/license) | Attribution string required. |
| **DrugBank** | Default web access CC BY-NC 4.0; **commercial use, derivative datasets, fee-for-service reporting prohibited without paid commercial license** (https://go.drugbank.com/legal/terms_of_use, https://trust.drugbank.com/drugbank-trust-center/terms-of-use; ToS updated Sept 17, 2025) | 🚩 **STOP-SHIP unless commercial license active.** Email sales@drugbank.com **before** quoting if any DrugBank field is in the pack; pricing not public, typically 5-figure annual minimums `[inferred]`. **Default alternative:** rebuild equivalent fields from RxNorm, DailyMed, OpenFDA labels, ChEMBL drug pipeline data and drop DrugBank entirely. |

**2. Citation reproducibility audit.** Run the in-house Python validator (≤200 lines): DOI HEAD checks at https://doi.org per the DOI Resolution Doc (https://www.doi.org/the-identifier/resources/factsheets/doi-resolution-documentation/), PMID validation via NCBI E-utilities `efetch` (https://www.ncbi.nlm.nih.gov/books/NBK25501/, respect 3 req/sec or 10/sec with API key), Crossref metadata-match (https://api.crossref.org, docs at https://github.com/CrossRef/rest-api-doc), Unpaywall OA reachability (https://api.unpaywall.org). Output JSON manifest attached to pack as Reproducibility Manifest. Pass condition: 100% DOI 200/302, 100% PMID valid, metadata Levenshtein distance <5.

**3. NDA template — Common Paper Mutual NDA (https://commonpaper.com/standards/mutual-nda/).** Free, CC BY 4.0. Standard Terms incorporated by reference, only the Cover Page is signed — fastest path through buyer procurement; ~74% close at fixed term per Common Paper's own benchmark. Customizations on the Cover Page: Purpose = "evaluation of a custom pharmacovigilance research engagement"; Term = 3 years (vs. default 2); explicit carve-out preserving Trevor Robey Intelligence Network Citations LLC's right to use public-domain source data outside the engagement; do NOT add a residuals clause (weakens trade-secret protection on methodology). Fallback if buyer's counsel insists on their own template: Bonterms Mutual NDA (https://bonterms.com). Skip Y Combinator docs (great for SAFEs, not standalone NDAs), Ironclad (CLM, not template-only), SignWell (not lawyer-committee-vetted), DocuSign templates (weaker for B2B mutual data deals).

**4. Contract structure: fixed-fee, milestone-based SOW under a short MSA; licensed deliverable, not work-for-hire.** Use Common Paper's MSA + Order Form pair (https://commonpaper.com/standards/cloud-service-agreement/) as the base. Three named milestones with written acceptance memos (5 business days deemed accepted). Grant client a perpetual non-exclusive license to the deliverable for internal use; **retain ownership of methodology, code, prompts, and templates.** Carve out an explicit right to create derivative anonymized "industry insights" if data licenses permit (subject to ChEMBL share-alike and DrugBank prohibitions). Limitation of liability: cap at fees paid; carve-outs only for IP indemnity, confidentiality breach, gross negligence/willful misconduct; mutual exclusion of consequential damages. Bold-face "no medical advice" disclaimer on every deliverable page mirroring FAERS disclaimer language. Promise the Reproducibility Manifest plus 30-day post-delivery citation-correction window — operational differentiator.

**5. Payment terms: 50% deposit on signing, 50% on final acceptance; net-0 to net-15 each invoice.** No net-30 on a first deal. If buyer is Fortune-500 with mandatory net-60, switch to 25%/25%/50% on three milestones to keep cash flowing. Primary rail: Stripe Invoicing (ACH 0.8% capped at $5; card fallback 2.9% + 30¢). Optional bundling: Bonsai (https://www.hellobonsai.com) for proposal+contract+invoice at $25–$45/mo. Skip Stripe Connect — that's a marketplace product, not 1:1 invoicing. Skip Escrow.com (https://www.escrow.com) for domestic Fortune-500 buyers; reserve it for cross-border or unknown counterparties (fees 0.89%–3.25%). Wire instructions inside the SOW signature block, never emailed separately (BEC fraud risk).

**6. Refund policy boilerplate.** "All Fees are non-refundable except as expressly stated. If Client identifies a Material Defect (defined as a citation that does not resolve to its claimed source, or a factual error in a primary claim) within 30 days of delivery, Provider's sole obligation is to correct the deliverable at no additional cost within 15 business days. Client's exclusive remedy for any unremedied Material Defect is termination of the SOW and refund of fees attributable to the affected milestone." Pattern lifted from Common Paper Cloud Service Agreement (https://commonpaper.com/standards/cloud-service-agreement/) "Service Credits / Sole Remedy" structure; Bonterms Cloud Terms have the same shape.

**7. Entity setup confirmation.** LLC must be in place before the SOW is signed — a $50K invoice into a personal account exposes Trevor's personal assets. Recommended for a US-resident solo services LLC: file in home state via **Northwest Registered Agent** (~$165 first year, ~$125/yr ongoing — best fit; Stripe Atlas at $500 (https://stripe.com/atlas) and Clerky at $427–$799 (https://www.clerky.com) are overkill for a solo services entity not raising VC. Firstbase.io at $399 + $349/yr (https://www.firstbase.io) is fine for non-residents/Wyoming option. Elect S-corp tax treatment after revenue exceeds ~$60K/yr `[inferred standard practice; consult CPA]`.

**8. E&O / professional liability + cyber.** Bind $1M per claim / $2M aggregate, defense outside limits, claims-made with retroactive date = LLC formation date. **Get parallel quotes from Vouch (https://www.vouch.us), Hiscox (https://www.hiscox.com/small-business-insurance), Embroker (https://www.embroker.com).** 2026 estimates for solo data/AI consultancy with <$250K projected revenue: Hiscox $540–$1,080/yr standalone; Vouch ~$1,500–$3,500/yr E&O+Cyber bundle; Embroker $2,000–$4,500/yr full tech-startup bundle. **Coverage gotchas to verify in writing:** does the policy cover claims arising from AI/LLM-generated content (many 2024–2025 forms still exclude); defense costs outside (not eroding) the limit; retroactive date = LLC formation date; no "regulatory investigation" exclusion (pharmacovigilance work could attract FDA inquiries).

**9. Indemnification clause structure.** Mutual indemnity for IP infringement; one-way client indemnity for content client supplies; one-way Trevor Robey Intelligence Network Citations LLC indemnity only for third-party claims that the deliverable infringed third-party IP, capped at the LoL. Never agree to uncapped indemnity — the single most common over-reach in enterprise paper.

**10. Other pre-flight items a senior commercial-ops person would add.** HIPAA assessment in writing — confirm buyer is not sending any PHI; if yes, BAA required and 3× the quote. OFAC/BIS screen on the legal entity AND ultimate beneficial owner via SAM.gov consolidated screening (https://sanctionssearch.ofac.treas.gov) — 5 minutes, one-shot. GDPR/UK GDPR — if buyer or end-users are EU/UK, attach SCC Module Two (Controller→Processor) addendum or rely on Common Paper DPA (https://commonpaper.com/standards/dpa/); UK IDTA addendum if UK is involved. Data residency clause — state explicitly that data and deliverables are stored only in US-based services (Stripe US, Notion US workspace, Anthropic/OpenAI US endpoints); pharma vendor security questionnaires demand it. Pre-build SIG-Lite answers. Have current W-9 and Certificate of Insurance ready to attach to SOW. Confirm state sales-tax position with CPA before invoicing — TX, OH, SD tax "data processing" or "information services" and a missed determination wipes 6–8% of margin `[inferred — depends on home state]`. Maintain a written client conflicts log; pharmacovigilance buyers will ask.

---

## Section 6 — Pre-publication due-diligence checklist (5 YES/NO items, <30 min each)

Before any pack ships to Datarade, AWS Data Exchange, or HuggingFace gated, all five must be YES.

**1. Citation reproducibility — do all DOIs/PMIDs in the pack resolve to live primary sources?** Tool: in-house Python validator using DOI HEAD checks at https://doi.org, NCBI E-utilities `efetch` for PMIDs (https://www.ncbi.nlm.nih.gov/books/NBK25501/), Crossref metadata-match (https://api.crossref.org), Unpaywall OA status (https://api.unpaywall.org). Pass condition: 100% of DOIs return 200/302 to publisher; 100% of PMIDs return valid `<PubmedArticle>`; metadata fields match within Levenshtein distance <5. Time: ~5 min for typical pack <200 citations.

**2. License compliance — are all source databases cleared for the intended commercial use?** ✅ FAERS/AEMS public; ✅ ClinicalTrials.gov public; ✅ PubChem public; ⚠️ UniProt CC BY 4.0 attribution present in appendix; 🚩 ChEMBL CC BY-SA 3.0 — confirm whether outputs are a "derivative work" obligated to share-alike (https://chembl.gitbook.io/chembl-interface-documentation/about, https://creativecommons.org/licenses/by-sa/3.0/); 🚩 **DrugBank — STOP-SHIP unless commercial license signed** (https://go.drugbank.com/legal/terms_of_use). Pre-flight tool: a static License Register Markdown file in the pack repo, plus a regex gate scanning the deliverable for DrugBank IDs (`DB\d{5}`); if matched and no commercial license active, fail the build. Time: ~10 min re-verification, <1 min for the regex gate.

**3. PHI/PII screening — no patient identifiers in the pack.** Recommended tool for solo Mac operator: **Microsoft Presidio** (https://github.com/microsoft/presidio) — free, open-source, runs locally so no PHI ever leaves the laptop; out-of-the-box recognizers cover the 18 HIPAA Safe Harbor PHI types (https://github.com/microsoft/presidio-research/blob/master/docs/requirements/industry/hipaa/readme.md). AWS Comprehend Medical (https://aws.amazon.com/comprehend/medical/) and Google Cloud Healthcare API DLP (https://cloud.google.com/healthcare-api) are HIPAA-eligible but require sending text to cloud and a BAA — overkill at solo scale. Pass condition: zero high-confidence Presidio matches (score >0.6) other than intentionally allowed entity types (cited paper authors). Time: ~3 min per pack.

**4. Freshness / staleness windows — is every cited source within max age?**

| Source | Actual 2026 cadence | Max staleness rule |
|---|---|---|
| FAERS / AEMS | Daily/real-time since Aug 22, 2025; FAERS→AEMS migration completed Mar 11, 2026 (https://fis.fda.gov/extensions/FPD-QDE-FAERS/FPD-QDE-FAERS.html still posts quarterly extracts) | ≤30 days for safety signals; ≤90 days for trend analyses |
| ClinicalTrials.gov | Real-time (responsible parties update continuously) | ≤14 days for trial-status claims |
| ChEMBL | ~6–9 month major release cycle (ChEMBL 35 Dec 2024 → ChEMBL 36 Sept 2025 — https://chembl.gitbook.io/chembl-interface-documentation/downloads) | Latest release; flag pack version explicitly; refresh within 60 days of new release |
| PubMed | Daily | ≤7 days since last sync |
| DrugBank | Quarterly major releases `[inferred]` (https://go.drugbank.com/releases/latest) | ≤90 days AND only if commercial license active |
| UniProt | ~8-week cadence (~6/yr) `[inferred]` | ≤60 days |

Pack header must state `Data sources last refreshed: YYYY-MM-DD` and each row must be ≤ its threshold. Tool: small `freshness.yaml` + 10-line check script. Time: ~3 min.

**5. Hallucination / citation-correctness audit (operator's choice).** Two-layer audit. **Layer 1:** LLM-as-judge cross-validation — for every citation-bearing claim, a separate model (different vendor than the pack-authoring model) verifies (a) source exists, (b) source supports the specific claim, (c) directionality matches. Output per-claim `{verified, evidence_quote, confidence}`. **Layer 2:** manual 10% random spot-check by Trevor — pull 10% of citations, open source PDF, confirm. Tooling: **Ragas** (https://docs.ragas.io) for RAG-evaluation `faithfulness`, `answer_relevance`, `context_precision` metrics — best fit for citation-grounded packs; **TruLens** (https://www.trulens.org) for ongoing monitoring dashboards if scaling; **DeepEval** as lighter-weight alternative. Pass rule: Layer 1 ≥95% verified at confidence ≥0.7; Layer 2 = 100% of manual sample pass; any Layer 1 failures corrected before ship. Time: Layer 1 ~15 min runtime; Layer 2 ~10–15 min.

---

## Highest-leverage action in the next seven days

Submit the **Datarade vendor application by end-of-day Tuesday April 28** with the redacted pharmacovigilance sample as the public asset, and push the **HuggingFace gated dataset live by Friday May 1** with `extra_gated_fields` capturing Company, Country, Email, and Intended Use. These two listings cost zero contractor dollars, can both be live in Week 1, and immediately establish two distinct top-of-funnel surfaces — Datarade for inbound pharma/biotech enterprise leads, HuggingFace for inbound AI/ML developer leads from the operator's wild-card cohort (Recursion, Isomorphic, Iambic, Xaira, Formation Bio, EvolutionaryScale). Everything else in the 30-day plan compounds off those two listings being live and capturing access requests by the time outbound starts in Week 2. While that runs, file the AWS Data Exchange qualification request the same week so the 2–6 week clock starts immediately on the channel that will eventually carry the Enterprise tier — and bind the E&O + Cyber policy with Vouch or Hiscox before any outbound message goes out, because the first $50K inquiry will demand a Certificate of Insurance before they'll talk price.

---

## Section 7 — Supplementary research: monetization models, buyer profiling, and distribution networks for independent B2B research assets

*Appended 2026-04-26. Sources: secondary research bundle covering MIT data-monetization frameworks, Bain/NewtonX B2B buyer-group studies, Ipsos panel-blending guidance, ESOMAR AI-quality standards, and platform-level commission/onboarding data.*

### 7.1 Architecture of data monetization and the intelligence economy

The global data marketplace platform sector was valued at ~$1.49 billion in 2024 with projections reaching $5.73 billion by 2030 (CAGR 25.2%); alternative econometric models forecast $8.38 billion by 2033 (CAGR 21.44%). Large enterprises allocate ~$80M/yr (≈2% of revenue) to data budgets. MIT research identifies four data-monetization strategies — internal optimization, wrapping (product enhancement), and direct selling — and for independent analysts/boutique intelligence firms operating dedicated domains, **direct selling is the primary value-capture mechanism**.

Bain & NewtonX research finds brand familiarity functions as "decision-insurance" in B2B procurement: ~81% of B2B purchases go to vendors the buying group already knew on day one; only 4% go to vendors known solely by specialized internal experts. Buyer groups pay 3:1 more for known vendors. Consequently, independent publishers must prioritize brand building, authoritative distribution, and meticulous product structuring.

### 7.2 Buyer-cohort psychographics

**Private equity / institutional buy-side.** Operates on the "Four P's" due-diligence framework spanning commercial, financial, tax/regulatory/legal, and integrity/ESG diligence. Independent researchers can structure deliverables to explicitly answer the questions posed during these evaluation periods. Key opportunity: third-party verification of market conditions to detect anomalies in seller-disclosed data (the "grey zone" between legal disclosure and optimistic framing).

**Startup founders.** Suffer from market-validation uncertainty, credibility challenges, and limited strategic bandwidth. Pre-packaged citation-traced asset dossiers give them independent facts to support fundraising; without external data, founders operate on intuition, leading to misplaced capital and missed opportunities.

**Marketing agencies & consultancies.** Procure external data to inform strategic advice and digital campaigns. The labor-intensive processes of data collection, cleaning, and verification represent operational bottlenecks they prefer to outsource. Access to verified B2B contact data and real-time search trends drives higher conversion rates and superior client retention.

### 7.3 B2B data vendor competitive landscape

| Vendor | Specialization | Coverage |
|---|---|---|
| Cognism | List building for marketers/SDRs | Global, variable depth |
| Lead411 | B2B contact data + intent signals | Primarily US |
| Adapt.io | Flexible subscriptions, SMB/mid-market | Global, strong in NA |
| Ampliz | **Healthcare-specific prospecting** | Global healthcare, strongest NA + emerging markets |
| Datanyze | LinkedIn-driven prospecting | Primarily US |
| UpLead | Verified data filtering | Global, strong NA |
| Demandbase | Enterprise ABM at scale | Global account-level |
| Forager.ai | Real-time B2B prospecting | Global, real-time scraping |
| Salutary Data | Boutique curated/customized lists | Niche, highly verified |

**Strategic implication for Trevor Robey Intelligence Network Citations LLC** (operating as "Trevor Robey, INC."): independent sellers compete with these massive platforms by adopting the boutique model — curating highly specific, manually verified datasets for hyper-niche industries (e.g., biomedical research intelligence) that algorithmic scrapers overlook.

### 7.4 Tiered architecture of intelligence reports

| Tier | Length | Audience | Price band |
|---|---|---|---|
| Market Overview Reports | Brief | Job seekers, generalist execs, initial vetting | **<$1,000** (often free as lead-gen magnets) |
| Full-Market Reports | 90–500+ pages | Industry experts, founders securing funding | **$1,500–$6,000** |
| Product Detail / Niche Market Reports | Specialized single-category | Corp-dev teams analyzing specific targets | Niche-dependent |
| Enterprise-Grade Deep Dives | Up to 1,000 pages | Corp-dev + institutional investors | **$8,000–$10,000+** |
| Custom / Bespoke Engagements | Project-scoped | Specific clients | **$500–$5,000+** per engagement |

**Core components of a premium B2B research deliverable**: Executive Summary + Strategic Objectives → Market Sizing & Demand Analysis (TAM, economic indicators, saturation) → Competitive Landscape Mapping (features, pricing, brand messaging) → Buyer Behavior & Pain Point Analysis → Content/SEO Gap Analysis → Methodological Appendix (relegate raw data, transcripts, statistical modeling so the main document stays under 20 pages for executive readership).

**Format agnosticism**: institutional buyers increasingly demand raw, manipulatable data — Excel models, CSV, API endpoints, Snowflake/Databricks integration — not just static PDFs.

### 7.5 Cost-per-lead benchmarks for data-pack pricing anchoring

When the research pack is weighted toward B2B contact lists or lead-gen metrics, anchor pricing against standard CPL:

| Industry | Avg CPL | Avg Conversion Rate |
|---|---|---|
| Attorneys & Legal Services | $131.63 | 5.09% |
| Business Services | $103.54 | 5.14% |
| Apparel / Fashion / Jewelry | $101.49 | 3.99% |
| Real Estate | $100.48 | 3.28% |
| Finance & Insurance | $83.93 | 2.55% |
| Dentists & Dental Services | $83.93 | 9.08% |
| Healthcare (Physicians) | $56.83 | 11.62% |

A pack of 1,000 verified legal leads can be anchored against the ~$131,000 it would cost a law firm to generate those leads via paid digital channels.

### 7.6 Publisher economics

Average pre-publication production cost for a high-quality market/academic asset: **~$6,000** (proofreading + indexing £2,300, typesetting £1,100, cover £150, digital editions + site maintenance £400, distribution setup £350, marketing £500, overhead £1,200). Sample P&L for a $17 retail product at 10,000 units ($170K gross): 55% trade discounts, 8.8% printing/hosting, 7.2% royalties, 5.8% production, 5.8% marketing, 11.8% overhead → **net margin 5.5%** ($9,300). The economic punchline: aggressively control production costs (use AI to compress typesetting/proofreading) and prioritize **direct-to-consumer distribution** to eliminate the 55% trade-discount tax.

### 7.7 Distribution channel taxonomy

#### Tier 1 — Traditional market research aggregators
| Platform | Onboarding | Notes |
|---|---|---|
| **ReportLinker** | **Publisher partnership application** (company name, avg retail price, annual report volume). Revenue-sharing model. Fast payments + instant visibility to corporate audience. | No call mentioned in onboarding flow — application-based. |
| **Research and Markets** | Listing-based | One of the world's largest market research stores — institutional exposure at the cost of significant commissions. |
| **MarketResearch.com** | Listing-based | Vast spectrum of data providers, global + regional coverage. |
| **Grand View Research** | Listing + custom-research arm | Both syndicated studies and custom research using domain-expert teams. |

#### Tier 2 — Cloud-native enterprise data marketplaces
| Marketplace | Ecosystem | Strength |
|---|---|---|
| AWS Data Exchange | AWS | Seamless AWS service integration |
| Snowflake Data Marketplace | Snowflake Data Cloud | Native sharing, no ETL |
| Databricks Marketplace | Databricks Lakehouse | Optimized for AI/ML workloads |
| SAP Datasphere Marketplace | SAP Enterprise Apps | Integrated for SAP customers |
| Datarade | Independent data discovery | AI-driven discovery for independent sellers |
| BigGeo Marketplace | Geospatial-specific | Map visualization + data partitioning |
| Nasdaq Data Link | Financial / institutional | Premier platform for verified financial datasets |

#### Tier 3 — Creator-centric platforms (high autonomy, favorable revenue splits)


**Substack & Patreon**: subscription/recurring revenue. Mix of free macro-analysis + gated premium deep-dives behind paywall builds predictable MRR. Bypasses algorithmic social feeds.

#### Tier 4 — Decentralized / Web3 data marketplaces

**Ocean Protocol** (Ethereum): connects providers and consumers via AMM model with dynamic supply/demand pricing. Data published as ERC-721 data NFTs + ERC-20 datatokens. **"Compute-to-Data"**: private data is monetized without raw data leaving the provider's servers — consumer's algorithms travel to the data and return only analytical results. Game-changing for healthcare records, proprietary financial models, anything requiring confidentiality.

**Streamr Network**: peer-to-peer for **real-time live data feeds** — financial sentiment, supply chain logistics, IoT sensor data — without centralized cloud dependencies.

### 7.8 Active outbound sourcing — RFPs and government contracting

| Platform | Use |
|---|---|
| **The RFP Database / BidNet Direct** | Aggregates active bids across business services, market research, strategic planning. Can analyze closed/awarded solicitations for historical pricing benchmarks. |
| **GSA portal** (federal/state) | Monitor "Sources Sought" / RFI notices (used as market research before formal RFP). When a solicitation transitions to "Sealed bid / Invitation for bids," contracts go to lowest qualified vendor with no further negotiation. |
| **ProcurementIQ** | Pricing data + supplier intelligence + negotiation levers across thousands of categories. Lets sellers preemptively address procurement objections and align with established benchmarks. |

### 7.9 Community-led growth — async cred building before any sync conversation

#### Slack communities (real-time access to executives, founders, agency owners)

| Community | Audience | Members |
|---|---|---|
| **Online Geniuses** | Marketing agency owners, VPs, CMOs | 35,000+ |
| **Demand Curve** | Growth marketers, tech | (size n/a) — granular technical data sets |
| **Traffic Think Tank** | SEO specialists, agency owners | 7-figure agencies — search trend analyses |
| **Product School** | Product managers, tech leaders | 30,000+ — user demographics + competitive feature analyses |
| **Superpath** | Content marketers | (size n/a) — content marketing strategy/execution |
| **Startup Chat / Startups Live** | Startup founders, investors, advisors | 5,200+ — market validation, pitch deck stats, investor outreach |

#### LinkedIn groups + organic content
- **Market Research Professionals** — 92,000+ members
- **Consumer Insights Interest Group** — 53,000+ members
- **Marketing Research & Insights Group** — 35,000+ members
- **Competitive/Market Intelligence Professionals** — direct access to corporate strategy + due-diligence analysts

Strategy: publish executive summaries, methodological teardowns, visually compelling data charts on the main feed with `#MarketingStrategy`, `#DigitalMarketing`, `#CompetitiveIntelligence`. Dual purpose — capture organic attention + warm prospects before a transactional landing page.

### 7.10 Strategic synthesis (operationalized)

**Four operating principles distilled from the supplementary research:**

1. **Bifurcated product suite.** Free executive summaries via LinkedIn for top-of-funnel + lead capture. Premium $1,500–$5,000+ data packs reserved for direct enterprise sales or syndicated aggregator listings.
2. **Format agnosticism.** Move beyond static PDF — Excel models, CSV, API endpoints, eventually Snowflake/Databricks integration as buyers scale.
3. **Strategic distribution alliances.** Don't rely solely on organic SEO. Submit to revenue-sharing platforms (ReportLinker, Datarade), explore tokenization on Ocean Protocol for proprietary data, actively bid on RFPs via BidNet Direct.

---

## POST-MORTEM — original 30-day plan (Apr 27 – May 22)

> **Honest accounting (2026-06-10).** The original plan expired ~19 days ago. What actually happened vs. what was planned. Channel detail in the STATUS UPDATE / PROGRESS LOG entries above; full audit in [`audit/business-reality-2026-06/00-audit-report.md`](audit/business-reality-2026-06/00-audit-report.md).

| Planned | What happened |
|---|---|
| Submit Datarade by ~Apr 28 → storefront live | Submitted **2026-05-11**; onboarding call 2026-05-20; **DECLINED** — "business not yet established." |
| File AWS Data Exchange in parallel | App **rejected 2026-05-03**; AWS re-outreach; 2 operator emails; follow-up #3 drafted 2026-05-23 — **but the thread can't be found in any mailbox (2026-06-10) and escalation (2026-06-02) lapsed.** AWS *account* access set up (SSO + 2 YubiKeys, 2026-05-26/28). |
| Push HuggingFace gated dataset live (~May 1) | **Not done.** |
| Snowflake free listing (~1 day) | **Not done.** |
| Cold outbound to 12 named accounts | **Not started** — `12-pipeline-tracking/*` all empty. |
| Engage contracts attorney | Templates staged (Common Paper); no signed engagement recorded. |

**Net:** product engine and collateral are ready; **commercial execution stalled at the channel gates.** $0 revenue, 0 live listings, 0 calls. The two gated marketplaces (Datarade, AWS) both want an "establishment" track record that doesn't exist yet — so the plan that led with them was sequenced backwards for a brand-new solo entity.

---

## REVISED 30-DAY PLAN — 2026-06-10 → 2026-07-10

> **Strategy (2026-06-10):** artifact + direct outbound first. Get one live citable artifact out (zero gatekeeper), then run the **direct-sale motion** — which is both the real near-term revenue source *and* the "establishment" proof that re-opens Datarade and Snowflake. Marketplaces come last, with proof in hand. **All sends/submissions are operator-executed and manual** (per the manual-only external-action rule); this plan prepares the moves, it does not auto-execute them. Log every touch in [`12-pipeline-tracking/`](12-pipeline-tracking/).

### Week 1 (Jun 10–16) — one live artifact + unblock the stall

> **WITHDRAWN 2026-12-02: step 1 below.** It publishes the withdrawn pharmacovigilance sample pack (see the banner at
> the top).

1. **Publish the free Pharmacovigilance sample pack on HuggingFace** as a gated dataset. It's the only channel with **zero review gate** → your first public, citable artifact and a lead-capture surface. Artifacts already staged in `workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/`; reuse the brand-current Sample Pack + Data Dictionary from the Datarade submission (HubSpot UUID `f2e8abb3-…`). *(recommendation: this is the single highest-leverage move this week.)*
2. **AWS — verify-first, do not blind-send.** Before sending follow-up #3: (a) check `trevorrobeyinc@gmail.com` (separate alias inbox); (b) sign into the AWS console (IAM Identity Center SSO, acct `833390816446`, [`03-platforms/aws-data-exchange/account-access.md`](03-platforms/aws-data-exchange/account-access.md)) and read the Marketplace/Data Exchange **case history** — the thread most likely lives there, not in email. If found, paste verbatim into [`correspondence-2026-05.md`](03-platforms/aws-data-exchange/correspondence-2026-05.md) then send follow-up #3 / file the Seller-Operations "Onboarding Request" case. If not found, treat AWS as **not actually in progress** and deprioritize behind outbound.

### Week 2 (Jun 17–23) — direct outbound (the real revenue motion)
3. **Cold outbound to the named target accounts** using existing templates ([`07-outbound/`](07-outbound/)). Lead with **Persona 1 (pharma CI)** — AstraZeneca, GSK, AbbVie — and **Persona 3 (target-discovery)** — Iambic, Recursion, Isomorphic — the clearest fit for citation-traced due diligence. Then Persona 2 quant (Point72, Citadel, RA Capital) and Persona 4 academic/boutique (ClearView, Trinity, Clarivate). **Goal: book ≥3 discovery calls.** Log every touch in [`12-pipeline-tracking/discovery-calls.md`](12-pipeline-tracking/discovery-calls.md). Outbound drafts can be staged via the gmail/zoho-mail connectors but **sent manually**.

### Week 3 (Jun 24–30) — convert
4. **Discovery call → NDA → SOW.** Common Paper Mutual NDA ([`08-contracts-legal/`](08-contracts-legal/)), then a scoped SOW for an **Investor Pre-Mortem ($9,950 anchor)** or **Failed Trial Archaeology ($14,950)**. Even one closed engagement is the establishment proof Datarade demanded. Record in [`nda-pipeline.md`](12-pipeline-tracking/nda-pipeline.md) → [`signed-deals.md`](12-pipeline-tracking/signed-deals.md). Before delivering: run the pre-publication gates (PHI screen, citation density, **DrugBank `DB\d{5}` gate** — [`09-source-licenses/drugbank-regex-gate.md`](09-source-licenses/drugbank-regex-gate.md)).

### Week 4 (Jul 1–10) — re-approach gated channels with proof
5. **Snowflake free citation-index listing** (~1-day approval) — gets inside the buyer surface where target accounts shop; route paid conversion off-platform.
6. **Datarade re-apply** *only if* ≥1 dated engagement/testimonial now exists (it was declined for lack of establishment, not product — no rework needed).

**Keep / defer:**
- **Keep:** HuggingFace (live this week), direct outbound (the only motion that yields revenue + the establishment proof), Snowflake free listing, AWS (only after verify-first confirms a real thread).
- **Defer:** Kaggle / Databricks / Ocean Protocol / RFP channels (no buyer proximity for a $10–20K diligence product at $0 traction — revisit after the first 2–3 closed deals).

**Success criteria by Jul 10:** 1 live HuggingFace artifact · ≥3 discovery calls logged · ≥1 NDA out · AWS thread verified (found or formally restarted) · ideally first signed SOW.
4. **Embed in professional communities.** Persistent helpful presence in Slack + LinkedIn groups transitions an independent researcher from transactional vendor to indispensable strategic partner. This is the **async cred-building substitute for live calls**.

---

## CONTINUATION — 2026-07-22 (AWS cleared for paid + Workspace live; new 30-day window)

> The REVISED 30-DAY PLAN above ran **2026-06-10 → 2026-07-10** and has expired. This block is the
> current dated plan. Two things changed the game since: (1) **AWS is cleared for paid selling** —
> disbursement method added 2026-07-22, Marketplace Account status "Publish paid and free products",
> the whole account-qualification chain is done (`03-platforms/aws-data-exchange/seller-registration.md`);
> and (2) **Google Workspace is live** for trevorobeyinc.com (Zoho→Gmail cutover 2026-07-22). Business
> state is still **pre-revenue** ($0 · 0 live listings · 0 calls · 0 deals) — the intake funnel is live
> but undriven.

**What the AWS approval changes.** AWS moves from "stuck / verify-first" to an *available paid channel*.
It is no longer a fallback behind Snowflake — a first **paid** AWS Data Exchange listing is now a real
credibility/lead-source play. It still is not the near-term *revenue* motion (that remains direct
outbound), but it is a live asset instead of a blocked one.

### Week 1 (Jul 22–28) — get the first live artifacts out

> **WITHDRAWN 2026-12-02: steps 1 and 3, and the free pack in step 2.** They publish the withdrawn pharmacovigilance
> sample or its citation table (see the banner at the top). The first product staged for AWS is now the Trial Graveyard
> Feed (operator decision 2026-10-20).

1. **Publish the free Pharmacovigilance sample on HuggingFace** (zero gate) — still the fastest first
   public, citable artifact. Bundle staged in `workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/`.
2. **Publish the first AWS listing** now that the account is cleared: the free Pharmacovigilance Sample
   Pack first (no payout risk), then stage a **paid** Investor Pre-Mortem / Failed Trial Archaeology
   listing. Goes through AWS's own product review (5–7 business-day first-listing window). Operator
   executes the publish (manual-only rule); the repo prepares the listing.
3. **Snowflake free citation-index listing** (~1-day approval) — inside the buyer surface.

### Week 2 (Jul 29 – Aug 4) — direct outbound (the revenue motion)
4. **Cold outbound to the 12 named accounts** from `07-outbound/` (now sending from the business
   Google Workspace / Gmail identity, not Zoho). Lead Persona 1 (pharma CI) + Persona 3
   (target-discovery). **Goal: ≥3 discovery calls.** Log in `12-pipeline-tracking/discovery-calls.md`.

### Week 3 (Aug 5–11) — convert
5. **Discovery call → NDA (Common Paper) → scoped SOW** for an Investor Pre-Mortem ($9,950 anchor) or
   Failed Trial Archaeology ($14,950). One closed engagement is the establishment proof Datarade wanted.
   Run the pre-publication gates before delivery (PHI screen, citation density, DrugBank `DB\d{5}` gate).

### Week 4 (Aug 12–18) — re-approach gated channels with proof
6. **Datarade re-apply** once ≥1 dated engagement/testimonial exists (declined for establishment, not
   product — no rework). Hard deadlines from the identity map: **$800 CA Franchise Tax due 2026-08-15**
   (FTB) and the LLC **Statement of Information (~2026-09-16)**.

**Success criteria by ~Aug 18:** 1 live HuggingFace artifact · ≥1 AWS listing live (free, then a paid
listing submitted) · ≥3 discovery calls logged · ≥1 NDA out · ideally first signed SOW.

**Operating posture unchanged:** all sends/submissions are operator-executed and manual; this plan
prepares the moves, it does not auto-execute them. Log every touch in `12-pipeline-tracking/`.