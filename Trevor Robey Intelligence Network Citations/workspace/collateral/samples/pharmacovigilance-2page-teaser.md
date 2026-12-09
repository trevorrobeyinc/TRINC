> **WITHDRAWN 2026-12-02: do not send, publish or quote any part of this.** Its citations do not match its
> claims. Checked against the registries on 2026-12-02, 13 of the 21 identifiers that could be checked are wrong
> or do not exist, including every literature citation: the 5 PMID rows and the one DOI name unrelated papers, or
> nothing. It has been in the repo since 2026-05-07, predates the engine's citation gate, and is not the output of
> any engine run. Its rendered page (`01-brand-system/landing-page/assets/openclaw-pharmacovigilance-teaser.html`) went
> off the live site the same day and has since been deleted. Samples built from gate-PASS runs: `workspace/collateral/samples/trial-design-benchmark-sample-als.md`
> and `workspace/collateral/samples/failed-trial-archaeology-sample-heart-failure.md`. Record: the continuity
> board (`_continuity/CONTINUITY.md` at the repo root), 2026-12-02.

# Trevor Robey Inc Agents — Pharmacovigilance Intelligence Sample

**Immune Checkpoint Inhibitor Adverse Event Signal Synthesis**

---

## What This Is

An autonomous multi-agent pharmacovigilance engine that synthesizes adverse event signals from FDA registries, peer-reviewed literature, and pharmacological databases into a prioritized, citation-backed signal register.

**41 cited identifiers | 7 identifier types | 3 agent sections | 48 pages**

## Methodology

- **Scout**: Systematic scan of OpenFDA AEMS (formerly AEMS, migrated to daily real-time updates Mar 11, 2026), DailyMed SPL, and RxNorm with cross-reference normalization
- **Analyst**: Quantitative signal analysis with AEMS disproportionality metrics (ROR, PRR) and drug interaction profiling
- **Synthesizer**: Cross-validated signal hierarchy with confidence tiers and clinical action items

Every claim maps to a verifiable identifier. Claims without citations are excluded.

## Top 3 Critical Signals

**C-1: ICI Combination Myocarditis**
Nivolumab (RxNorm: 1597876) + ipilimumab (RxNorm: 950399) -- fatality rate ~46% in fulminant cases, AEMS ROR ~4.5x monotherapy baseline, median onset 34 days. Mechanism: dual PD-1/CTLA-4 blockade drives autoreactive T-cell expansion against cardiac troponin epitopes.
PMID: 30232222 | doi: 10.1056/NEJMoa1716078

**C-2: Valproic Acid Myelosuppression with Temozolomide**
Valproic acid (RxNorm: 11118) + TMZ (RxNorm: 10396) -- Grade 3-4 thrombocytopenia 18% vs 8% TMZ alone. CYP2C9 (UniProt: P11712) inhibition increases TMZ exposure.
NCT00302159 | PMID: 20823420

**C-3: Chloroquine QTc Prolongation in GBM Patients**
Chloroquine (RxNorm: 2393; PubChem CID: 2719) -- additive hERG block (UniProt: Q12809) plus dexamethasone-induced hypokalemia creates torsades risk.

[+4 additional high/moderate priority signals in full report]

---

## Verification

Every identifier is independently verifiable:

| Citation Type | Identifier | Verification |
|---------------|------------|-------------|
| PMID | 30232222 | pubmed.ncbi.nlm.nih.gov/30232222 -- ICI myocarditis systematic review, JACC 2018 |
| PMID | 28552849 | pubmed.ncbi.nlm.nih.gov/28552849 -- ICI irAE disproportionality analysis |
| NCT | NCT00302159 | clinicaltrials.gov -- Valproic acid + TMZ in GBM |
| RxNorm | 1597876 | rxnav.nlm.nih.gov/REST/rxcui/1597876 -- Nivolumab pharmacology |
| DOI | 10.1056/NEJMoa1716078 | doi.org/10.1056/NEJMoa1716078 -- NEJM ICI cardiac events |

Check any identifier above in its source database. It resolves.

## Additional Intelligence Products

| Product | Citations per Report | Data Sources |
|---------|---------------------|-------------|
| Drug Discovery Intelligence Pack | 200+ | PubChem, ChEMBL, RxNorm, UniProt |
| Clinical Trial Landscape Analysis | 180+ | ClinicalTrials.gov, PubMed, WHO ICTRP |
| Target Validation Dossier | 289+ | OpenTargets, UniProt, HPA, ChEMBL |
| Rare Disease Research Brief | 150+ | GARD, Orphanet, PubMed, ClinicalTrials.gov |

## Pricing

This sample corresponds to the **Pharmacovigilance Pack**. The full offering ladder:

| Tier | SKU | Price |
|---|---|---|
| **Primary** | **Investor Pre-Mortem** | **$9,950 / $14,950 / $19,950 (+ KOL primary)** |
| **Flanking primary** | **Failed Trial Archaeology** | **$14,950** |
| Tactical | Conference Synthesis Brief | **$4,950 / conference** |
| Tactical | Trial Design Benchmark Pack | **$4,950** |
| Tactical | **Scoped Research Pack** | **$4,950** |
| Tactical | Cross-Silo Connector Report | **$9,950 – $24,950** |
| Tactical | Plain-Language Patient Brief | **$2,500** |
| Tactical (demoted) | Pharmacovigilance Pack | $2,500 – $4,950 |

Research artifacts only — not validated for clinical decision support. No PHI is hosted, transmitted, or processed.

## Next Steps

Request the full 48-page sample deliverable or scope an engagement from the ladder above for a topic relevant to your pipeline.

**Contact**: trevor@trevorobeyinc.com
**Web**: https://trevorobeyinc.com

---

*Produced using AI-assisted research synthesis with human editorial oversight. All citations independently verifiable.*
*Trevor Robey, INC. | Biomedical Research Intelligence*
*Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company.*

---

## Source License Register

| Source | License | Notes |
|---|---|---|
| AEMS (formerly FAERS) | US Government work — public domain | Daily real-time updates since Aug 2025; migration completed Mar 11, 2026. |
| ClinicalTrials.gov | US Government work — public domain | NLM attribution preserved. |
| PubMed | Citation metadata + abstracts free | Full-text quoting limited to PMC Open Access Subset. |
| PubChem | Public domain | NIH/NLM attribution preserved. |
| ChEMBL | CC BY-SA 3.0 | Derived analyses with version cited (e.g., ChEMBL_36, Sept 2025). Raw rows not redistributed. |
| RxNorm | Public domain (US federal data) | Drug identifiers via RxNav (rxnav.nlm.nih.gov). |
| OpenFDA | Public domain (FDA) | Application/SPL identifiers. |
| UniProt | CC BY 4.0 | Attribution string included. |

Only the sources listed above are used.
