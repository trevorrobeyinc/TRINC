# trevor-robey-inc

Business workspace for **Trevor Robey, INC.** — citation-traced biomedical due diligence at **trevorobeyinc.com**. Powered by TRINC.

> *Trevor Robey, INC. is the wordmark of **Trevor Robey Intelligence Network Citations LLC**, a California limited liability company (filed 2026-05-06; **CA SOS Entity No. B20260217250**, approved 2026-06-18). INC = Intelligence Network Citations. See [`00-business-formation/llc/certificate-of-formation.md`](./00-business-formation/llc/certificate-of-formation.md).*

This directory is the canonical home for everything the [`trevor-robey-inc Commercial Launch Playbook.md`](./trevor-robey-inc%20Commercial%20Launch%20Playbook.md) prescribes. Every folder below corresponds to a specific section of that playbook. Files are placeholders unless noted; fill them in as you work the 30-day plan.

> **Status:** Real directory inside the `TRINC` monorepo — the consolidated **`Trevor Robey Intelligence Network Citations/`** folder (flat-merged 2026-05-19 from the former `trevor-robey-inc/` brand dir + `trevor-robey-inc-agents/` engine dir; those folder names no longer exist on disk).

---

## Folder map → playbook section

| Folder | Playbook reference | Purpose |
|---|---|---|
| [`trevor-robey-inc Commercial Launch Playbook.md`](./trevor-robey-inc%20Commercial%20Launch%20Playbook.md) | (root file) | The 30-day source of truth. Moved here from `~/Downloads`. Renamed from "OpenClaw Commercial Launch Playbook.md" on 2026-04-30. |
| `00-business-formation/` | §5 items 7–10 | LLC, banking, insurance, tax, compliance (OFAC, HIPAA, GDPR, conflicts log). |
| `01-brand-system/` | (Trevor Robey, INC. brand wordmark) | `brand-system.md` (logo usage, IBM Plex typography, color tokens), brand identity, personal brand, Figma reference. `logo/` holds the TR logo files and lockups, and `profile-images/` the AWS Marketplace, Google Business Profile, LinkedIn and og images (both since 2026-12-17); `google-business-profile/` holds the older Google cover. `founder-profiles/` (since 2026-12-13) holds Trevor's personal hiring and contributor profiles and his resume; it is personal, not collateral. The empty logo, typography, color-token and marketplace-visual placeholder files were removed 2026-11-04. |
| _(product-pack collateral)_ | §3 + §7.4 | Product one-pagers, teasers, catalog, and samples live in `workspace/collateral/`. The duplicate `02-product-packs/` tree (un-rebranded, carrying stale overclaims) was removed 2026-07-13. |
| `03-platforms/` | §2 + §7.7 | Datarade, AWS Data Exchange, HuggingFace gated dataset, Kaggle SEO breadcrumb, Google Workspace, rejected channels (Outlier/Mindrift, Kaggle-as-paid), business identity map. The tier-1 aggregator, Databricks, Snowflake, Substack/Patreon and Ocean Protocol placeholder stubs were removed 2026-11-04. |
| `04-pricing-benchmarks/` | §3 | trevor-robey-inc pricing ladder ($9,950 / $14,950 / $19,950 anchors + tactical SKUs) + five competitor benchmarks (GlobalData, DealForma, Citeline, Cortellis, Definitive Healthcare). |
| `07-outbound/` | §1 + §4 Week 2 | Cold-email templates by persona, LinkedIn openers, 9-touch sequence cadence, SDR contractor brief. |
| `08-contracts-legal/` | §5 items 3–9 | Common Paper MSA / SOW / NDA / DPA, IP license structure, LoL, indemnification, refund policy, payment terms, vendor security questionnaires (SIG-Lite, CAIQ-Lite). |
| `09-source-licenses/` | §5 item 1 + §6 item 2 | Per-source license register (FAERS/AEMS, ChEMBL share-alike, ClinicalTrials.gov, PubMed, PubChem, UniProt, **DrugBank STOP-SHIP**). |
| `11-financial-ops/` | §5 item 5 | Stripe Invoicing (ACH primary, card fallback), Bonsai bundle, P&L, invoices archive, vendor onboarding checklist. Prices come only from `OFFERINGS.md`. |
| `12-pipeline-tracking/` | §4 Week 4 KPIs | Discovery calls log, NDA pipeline, signed deals, end-of-month KPIs. |
| `14-due-diligence-checklist/` | §6 | The five YES/NO items required before any pack ships. |
| `15-first-sale-risk-mitigation/` | §5 | The 10-item checklist to run if a $50K custom inquiry arrives in Week 2. |

_Removed 2026-11-04 as unfilled one-line placeholders: `06-target-accounts/`, `10-quality-pipeline/` and `13-supplementary-research/` (restore from commit `5ecc33b` if one is ever written). The five YES/NO quality items live in `14-due-diligence-checklist/`._

---

## What's already filled in vs. placeholder

**Already populated (copied from existing collateral):**
- `01-brand-system/brand-system.md` — full brand-system source-of-truth
- `01-brand-system/personal-brand.md` — Trevor's personal/founder brand ("Truth Seeker, Receipt Keeper. — Real data beats sweet hallucination. You decide."), **distinct from the company tagline**; founder-voice surfaces only
- `workspace/collateral/landing-page/index.html` — the source of trevorobeyinc.com (inline SVG TR monogram lives here; this is the canonical "graphic file"). The stale copy that used to sit at `01-brand-system/landing-page/index.html` (retired "verified citations per report" counts, and the withdrawn sample below) was deleted with that sample's withdrawal; it was never what the site served.
- The pharmacovigilance teaser page (`01-brand-system/landing-page/assets/*-pharmacovigilance-teaser.html`) was **taken off the live site on 2026-12-02 and then deleted**: its citations do not match its claims. Its sources (`workspace/collateral/samples/pharmacovigilance-*.md`) stay in the repo under a WITHDRAWN banner, as the record.
- `workspace/collateral/catalog/product-catalog.md` — product catalog (the `02-product-packs/` duplicate was removed 2026-07-13; this is the canonical copy)
- `workspace/collateral/one-pagers/*.md`, `workspace/collateral/teasers/*.md` — one-pagers + teasers
- `03-platforms/datarade/vendor-application.md` — paste-ready Datarade application (Tue Apr 28 submission)
- `03-platforms/{datarade,aws-data-exchange,huggingface,kaggle-seo-breadcrumb}/*setup*.md` — platform-specific setup guides
- `07-outbound/cold-email-templates/email-{ci-director,quant-analyst,target-discovery,academic-researcher}.md`
- `07-outbound/linkedin-openers/linkedin-connection-templates.md`
- `07-outbound/prospect-targeting-guide.md`

**Everything else is a placeholder** — a one-line stub naming the deliverable and pointing back to the playbook section it belongs to. Fill them in as the 30-day plan progresses.

---

## Note on "graphic files"

The TR monogram was built as **inline SVG inside HTML**, and the canonical pixels still ship from `workspace/collateral/landing-page/index.html`. Since 2026-12-17 it also exists as files: `01-brand-system/logo/` holds the monogram with fixed inks and two lockups, and `01-brand-system/profile-images/` holds the AWS Marketplace seller and product logos, the three listing images, the Google Business Profile logo and cover, the LinkedIn banner and an og:image, each rendered from its board in Claude. Their READMEs say how to rebuild them. (The empty placeholder folders under `01-brand-system/marketplace-listing-visuals/` that marked where each export should land were removed 2026-11-04.)

The Figma file (`cAlmeot0lXqqcIDecpQjdO`, trevorobeyinc-team education-Pro) holds 5 logo variants and the 7-token color collection — kept as history only since 2026-12-17, when the Claude Design System "Trevor Robey, INC." replaced it (`01-brand-system/figma-reference.md`).

---

## Source-of-truth pointers (do not break these)

These paths are referenced by other systems in the monorepo. Files were **copied** into this folder, not moved, so the originals remain authoritative:

| Original (do not move) | Used by |
|---|---|
| `/Users/myhome/trinc-landing-deploy/public/index.html` (the folder was `openclaw-landing-deploy` until 2026-12-10) | Cloudflare Worker `shy-grass-fccd` deploys trevorobeyinc.com from here. (External to monorepo — not consolidated.) |
| `Trevor Robey Intelligence Network Citations/workspace/collateral/` (this monorepo) | Command Center plugin (powered by TRINC) reads from here. (Path migrated from `~/Code/trevor-robey-inc-agents/workspace/collateral/` on the prior machine during the 2026-05-07 consolidation, then flat-merged into the current folder 2026-05-19.) |

Edit the brand kit (`brand-system.md` and the other `01-brand-system/` documents) directly in `01-brand-system/`: it is canonical, and the older `workspace/collateral/brand-system.md` copy was removed 2026-11-04. Landing-page and other collateral copy is still edited at `Trevor Robey Intelligence Network Citations/workspace/collateral/` (relative to the monorepo root) and copied back here.

---

## Highest-leverage actions in the next seven days

Per the playbook's bottom-line:

1. **Tue Apr 28** — Submit Datarade vendor application (`03-platforms/datarade/vendor-application.md`).
2. **Fri May 1** — Push HuggingFace gated dataset live (`03-platforms/huggingface/`) + bind E&O+Cyber policy (`00-business-formation/insurance/`).
3. In parallel — file AWS Data Exchange qualification (`03-platforms/aws-data-exchange/seller-registration.md`).
4. Engage contracts attorney for fixed-fee MSA + SOW + DPA pair, target turnaround Wed May 13.
5. Update pharmacovigilance copy: replace every "FAERS quarterly" with **"AEMS daily, real-time since Aug 2025; FAERS-to-AEMS migration completed Mar 11, 2026."**
6. Remove every DrugBank field from public sample/marketing collateral.
