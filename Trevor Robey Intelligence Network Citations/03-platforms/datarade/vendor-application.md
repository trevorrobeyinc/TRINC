# Datarade Vendor Application — Trevor Robey Intelligence Network Citations LLC

> **PARKED 2026-10-24: the channel is deferred until the business is operating** (see
> [`go-live-checklist.md`](go-live-checklist.md)). This file's tier and delivery sections are stale (retired
> Standard / Custom / Enterprise tiers; Snowflake / BigQuery / API delivery that is not built). Refresh from
> `OFFERINGS.md` before any re-application; do not reuse them.

> **The Sample Pack attached on 2026-05-11 is WITHDRAWN (2026-12-02).** Its citations do not match its claims
> (the check is in `workspace/aws-marketplace-listing/pharmacovigilance-sample-pack/MANIFEST.md`). Datarade received
> it with this application. Never attach it again: a re-application needs a sample from a gate-PASS run, so the
> "no collateral rework needed" line below no longer holds, and neither does the "Sample availability" section.

> **Status (2026-06-10): SUBMITTED → DECLINED. Do not treat this as un-submitted.** The intake form was **submitted 2026-05-11** (brand-current Sample Pack + Data Dictionary; HubSpot CDN UUID `f2e8abb3-7742-4ffe-aa8e-00e5f0f0d1dc`) and cleared intake; the **2026-05-20 onboarding call ended in a decline — reason: "the business is not yet established"** (no operating track record), not a product problem. Re-apply after establishment proof (CA SOS LLC approval + a few dated closed-deal engagements); no collateral rework needed. Per-call record: [`onboarding-call-notes.md`](onboarding-call-notes.md). The "Submit by 2026-04-28" line below was a pre-submission target and is now historical.

**Submission target**: https://datarade.ai/company/contact/data-providers
**Drafted**: 2026-04-26 · **Updated**: 2026-05-06 (LLC formation filed) · **Original submit target (historical)**: Tue 2026-04-28 · **Actually submitted**: 2026-05-11 · **Outcome**: declined 2026-05-20 ("not yet established")

Paste-ready blocks mapped to Datarade's intake form. Each `##` heading corresponds to a form field. *(Note: a "typo'd contact email" in legacy collateral is tracked separately on `go-live-checklist.md` gate #1 — confirm the address before any resubmission.)*

---

## Company info

| Field | Value |
|---|---|
| Company (legal) | Trevor Robey Intelligence Network Citations LLC |
| Brand / trading name | Trevor Robey, INC. (powered by TRINC) — *INC = Intelligence Network Citations* |
| Disclosure line | *"Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company. INC = Intelligence Network Citations."* |
| Website | https://trevorobeyinc.com |
| Primary contact | Trevor Robey · trevor@trevorobeyinc.com |
| Country | United States |
| Year founded | 2025 |
| Company size | Solo founder / specialist provider |

## Geographic coverage

Worldwide for source data (US, EU, UK, Switzerland, Japan via primary databases). Headquartered United States. Buyer access unrestricted by geography.

## Data categories (Datarade taxonomy)

Select all that apply on the Datarade form:

- **Pharma Data**
- **Drug Discovery Data**
- **Pharmacovigilance Data**
- **Clinical Trial Data**
- **Biomedical Research Data**
- **Healthcare Provider Data** (peripheral — only when target validation packs reference investigator sites)

## Products / datasets

Six pack templates, each delivered as PDF + structured Parquet/CSV appendix with full citation manifest:

1. **Drug Discovery Intelligence Pack** — compound profiling, ADMET properties, target-compound mapping, molecular interaction networks, competitive landscape. citations per report (count varies by topic; each grounded in retrieved evidence). Sources: PubChem, ChEMBL, RxNorm, OpenFDA, UniProt.

2. **Pharmacovigilance Safety Report** — adverse event signal detection, AEMS (formerly FAERS, daily updates since Aug 2025) disproportionality analysis (ROR, PRR), drug interaction profiling, clinical action recommendations. citations per report (count varies by topic; each grounded in retrieved evidence). Sources: OpenFDA AEMS, DailyMed, RxNorm, PubMed, EudraVigilance public reports.

3. **Clinical Trial Landscape Analysis** — global trial registry mapping, competitive pipeline, phase transition probability, endpoint benchmarking. citations per report (count varies by topic; each grounded in retrieved evidence). Sources: ClinicalTrials.gov (NCT IDs), PubMed, WHO ICTRP.

4. **Target Validation Intelligence Pack** — target-disease association evidence scoring, pathway analysis, PPI network mapping, validation matrix. citations per report (count varies by topic; each grounded in retrieved evidence). Sources: OpenTargets, UniProt, HPA, PubMed, ChEMBL, RxNorm.

5. **Rare Disease Research Brief** — orphan drug mapping, genetic disease profiling, rare disease intelligence. citations per report (count varies by topic; each grounded in retrieved evidence). Sources: GARD, Orphanet, PubMed, ClinicalTrials.gov.

6. **General Research Pack** — custom-topic research synthesis on any biomedical question. Sources: full public-domain stack from packs 1–5.

## Use cases supported

- **Competitive intelligence** for pharma R&D, BD/licensing, and corporate strategy teams
- **Pipeline benchmarking** for biotech-focused alternative-data quants and hedge funds
- **Target validation** for biotech R&D and target-discovery scientists
- **Pharmacovigilance signal triage** for safety + regulatory teams
- **Asset-evaluation diligence** for boutique life-sciences consultancies
- **Academic research** for citation-grounded literature reviews

## Delivery methods

- **Standard tier**: secure email delivery of signed/encrypted PDF + structured Parquet/CSV appendix within 72 hours of order confirmation
- **Custom tier**: native cloud delivery via Snowflake share, AWS S3 pre-signed URL, Google BigQuery shared dataset, or SFTP secure transfer
- **Enterprise tier**: API access (REST/JSON), private dataset endpoint, SLA-backed
- All tiers include a Citation-Integrity Ledger — a graded provenance ledger in which every cited PMID, NCT, RxCUI, ChEMBL ID, PubChem CID, UniProt ID, and DOI is grounded against the source records retrieved at runtime, cited DOIs are retraction-screened against Crossref, and every cited PMID, NCT and DOI is re-resolved against its issuing public registry at delivery with the result recorded in a reproducibility manifest *(re-resolution confirms the identifier resolves to a real source record; it does not validate the source's scientific conclusions)*

## Pricing model (2026-04-30 ladder)

| SKU | Price | Buyer profile |
|---|---|---|
| **Investor Pre-Mortem (PRIMARY)** | $9,950 anchor / $14,950 standard / $19,950 custom (+ KOL primary research) | Biotech hedge funds, biotech-specialist VC, pharma BD/licensing |
| **Failed Trial Archaeology (FLANKING)** | $14,950 | Pharma R&D CI, biotech VC diligence |
| Conference Synthesis Brief | $4,950 / conference | Pharma R&D, investors, BD (event-driven) |
| Trial Design Benchmark Pack | $4,950 | Biotech R&D, pharma CI |
| Cross-Silo Connector Report | $9,950 – $24,950 | Pharma R&D, biotech partnerships |
| Plain-Language Patient Brief | $2,500 | Patient Advocacy Groups, trial sponsors |
| Pharmacovigilance Pack (tactical) | $2,500 – $4,950 per report | Mid-market pharma safety teams (existing marketplace tier preserved) |

One-off, custom, and subscription billing supported. Off-platform fulfillment — buyer invoiced directly via Stripe ACH (preferred) or wire. Custom enterprise engagements with cloud-data-platform delivery (Snowflake / AWS / BigQuery) handled as scoped contracts via discovery call.

## Sample availability

- **Public 2-page teaser** (no NDA) — Pharmacovigilance Signal Synthesis on Immune Checkpoint Inhibitors. Available on request via the trevorobeyinc.com landing page CTA or by direct email to trevor@trevorobeyinc.com.
- **Full 48-page redacted sample deliverable** — same topic, full structure, available post-NDA (Common Paper Mutual NDA template, 3-day signature turnaround typical).
- Both samples reflect the production output format including the Source License Register and Citation-Integrity Ledger appendices.

## Update frequency

- **Standard tier packs**: produced on-demand per buyer order; sources are current as of delivery date with each citation timestamped.
- **Cross-Silo Connector Reports and custom enterprise engagements**: quarterly refresh on request; included in scope for engagements ≥ 6 months.
- **Ongoing portfolio coverage (custom-scoped)**: per-pack refresh cadence configurable (typical: monthly for AEMS-driven Pharmacovigilance Pack, quarterly for pipeline + clinical-trial landscape work, semi-annual for target validation).

## Compliance posture

| Area | Posture |
|---|---|
| **GDPR / UK GDPR** | All sources are public-domain or open-licensed primary databases. No personal data transferred. SCC Module Two addendum available for EU/UK buyers; UK IDTA addendum available. |
| **CCPA** | No California consumer personal information processed or sold. |
| **HIPAA** | No PHI in deliverables. Pharmacovigilance reports use de-identified, aggregate-only signal data. BAA available for healthcare entity buyers. |
| **PHI / PII screening** | Microsoft Presidio (HIPAA Safe Harbor 18-PHI-type recognizer set) run on every deliverable pre-publication. Pass condition: zero high-confidence matches outside cited paper authors. |
| **Citation integrity** | Every cited PMID, NCT, RxCUI, ChEMBL ID, PubChem CID, UniProt ID, and DOI is grounded at build-time against the source records retrieved at runtime; cited DOIs are retraction-screened against Crossref. Every cited PMID, NCT and DOI is additionally re-resolved against its issuing public registry at delivery and recorded in a reproducibility manifest (VERIFIED / UNRESOLVED / UNCHECKED). A graded citation-integrity ledger is attached to every pack. *(Re-resolution confirms the identifier resolves to a real source record; it does not validate the source's scientific conclusions.)* |
| **Source licensing** | See Source License Register below. |

## Source license register

Proactive disclosure of every source database used and its license terms.

| Source | License | Inclusion |
|---|---|---|
| AEMS (formerly FAERS) | US Government work — public domain | ✅ Included |
| ClinicalTrials.gov | US Government work — public domain | ✅ Included |
| PubMed (citation metadata + PMC OA full text) | Free for any use; full-text restricted to PMC Open Access Subset | ✅ Included with attribution |
| PubChem | Public domain (NIH/NLM) | ✅ Included |
| RxNorm | Public domain (US federal data) | ✅ Included |
| OpenFDA | Public domain (FDA) | ✅ Included |
| UniProt | CC BY 4.0 | ✅ Included with attribution string |
| ChEMBL | CC BY-SA 3.0 | ✅ Included as derived analyses with version cited (e.g., ChEMBL_36, Sept 2025); raw rows not redistributed |
| OpenTargets, GARD, Orphanet, HPA | Open-license, public | ✅ Included |
| **DrugBank** | Commercial-license-required | ❌ **NOT INCLUDED** — no DrugBank data ships in any pack. The project does **not** currently hold a DrugBank commercial license, so do not advertise a "DrugBank-licensed pack." If a buyer needs DrugBank-derived fields, that is a separate engagement contingent on first signing a DrugBank commercial license. See [`../../09-source-licenses/drugbank-stop-ship-unless-licensed.md`](../../09-source-licenses/drugbank-stop-ship-unless-licensed.md). |
| EudraVigilance (public reports) | Public reports only — no licensed extracts | ✅ Public-portion only |

This register ships in every deliverable as an appendix.

## Vendor pitch — Variant B chosen for Datarade storefront

### ✅ Variant B — Hedge fund / alt-data framing (PASTE THIS into Datarade's free-text "describe your data" field)

> Citation-traced biomedical due diligence for biotech-focused alt-data and quant teams. Every claim — pipeline phase, adverse event ROR, target-disease evidence score, trial enrollment trend — traces to public-domain identifiers (NCT, PMID, AEMS report IDs), each grounded against the source records retrieved at runtime and delivered with a graded citation-integrity ledger, refund-backed citation-audit SLA. Lead offering: Investor Pre-Mortem (per-asset risk dossier; trial design + comparable failures + KOL sentiment + IP runway) at $9,950 anchor / $14,950 standard / $19,950 custom (with KOL primary research), 5–10 business day Speed SLA. Tactical SKUs $2,500–$4,950 (Pharmacovigilance Pack, Conference Synthesis Brief, Trial Design Benchmark Pack, Plain-Language Patient Brief). Cross-Silo Connector Report $9,950–$24,950. Custom enterprise engagements with cloud-data-platform delivery via discovery call.

**Why this one for Datarade**: alt-data quants close in 2–6 weeks vs 3–9 months for pharma procurement; the citation-integrity-ledger + public-domain-citations differentiator is strongest in this audience; price-per-deal sits in the solo-operator-friendly $15K–$50K sweet spot. Targets: Citadel Surveyor + Data Strategies Group, Point72 MI-Data, RA Capital QR&S.

### Repurposed for Week 2 cold-email outreach (NOT for Datarade)

#### Variant A — for pharma CI directors

> Trevor Robey, INC. (Trevor Robey Intelligence Network Citations LLC) produces citation-backed biomedical research packs for pharma CI, biotech R&D, and life-sciences consulting buyers. Every claim traces to a public-domain identifier — PMID, NCT, RxCUI, ChEMBL, UniProt, PubChem CID, DOI — grounded against the source records retrieved at runtime, with a graded citation-integrity ledger attached. Six pack templates from drug discovery to pharmacovigilance, $2,500–$4,950 per single-topic Standard pack, $15,000–$35,000 Custom Missions, $60K+ ARR Enterprise. 72-hour secure delivery; Snowflake / AWS / BigQuery for Custom and above.

**Use for**: AbbVie (Director, Competitive & Strategic Insights — Oncology), AstraZeneca (Senior Director, Competitive Intelligence — Oncology R&D), GSK (Head of Global CI Oncology).

#### Variant C — for boutique consultancy / academic

> Citation-backed biomedical research synthesis priced for boutique life-sciences consultancies, academic researchers, and biotech pre-IND teams who need verifiable evidence packs without enterprise-database overhead. Each pack ships with 135+ to 289+ grounded citations across PubMed, ClinicalTrials.gov, AEMS, ChEMBL, RxNorm, UniProt, and PubChem. Six standardized templates from drug discovery to rare disease briefs, $2,500–$4,950 per Standard pack, 72-hour secure delivery. No paywalled-source dependencies — every cited identifier is a public-domain reference grounded in the evidence retrieved at runtime.

**Use for**: ClearView Healthcare Partners, Trinity Life Sciences, Clarivate.

## Attachments / links to provide

When Datarade asks for supporting materials, supply:

1. https://trevorobeyinc.com — canonical company URL
2. `pharmacovigilance-2page-teaser.md` (rendered to PDF) — public sample
3. `pharmacovigilance-sample-deliverable.md` (rendered to PDF, post-NDA) — full sample
4. `product-catalog.md` (rendered to PDF) — full product line
5. `brand-system.md` — internal reference; not for buyer-facing
6. Common Paper Mutual NDA link — https://commonpaper.com/standards/mutual-nda/

## Submission notes

- Datarade Basic vendor subscription is free; commission only on closed deals (commission rate confirmed during onboarding call — Monda commerce tier per playbook lists 30% Standard / 20% Professional)
- Off-platform fulfillment — buyer-vendor relationship is direct after Datarade introduces
- Vendor success team typically schedules an intake call within 3 business days of submission; ask explicitly about: (a) commission rate, (b) which Datarade taxonomy auto-tags drive most inbound, (c) timeline to storefront live (~3–10 days observed)

## Post-submission expectations

| Milestone | Realistic timeline |
|---|---|
| Datarade vendor success intake call | 1–3 business days post-submission |
| Storefront approved + listing live | 3–10 business days |
| First inbound buyer inquiry | 30–120 days (depends on outbound parallel effort, marketplace SEO ranking) |
| First closed deal | 60–180 days for Standard tier (per Datarade self-reported B2B norms) |

---

*Drafted: 2026-04-26 · Source: workspace/collateral/{catalog,samples,outbound,brand-system}.md · Live site: https://trevorobeyinc.com*
