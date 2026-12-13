# Paper plan: a citation-integrity methods preprint (for Google Scholar)

Drafted 2026-12-12. The goal: give Google Scholar one real, indexed article by you, so the Scholar profile can be
finished and linked from Outlier. Scholar's setup won't finish without one (tested 2026-12-12). The paper should also
work as credible TRINC collateral for biotech investors and pharma BD.

**Status (2026-12-12): drafted.** The paper is `docs/papers/citation-gate-2026/paper.md` on branch
`claude/citation-gate-paper` of the TRINC repo, with its benchmark (ground truth, runner and results) beside it. It
replaces the draft abstract below. That abstract described the grounding check too strongly: the real check is a
report-level floor (75% of cited identifiers), with `[UNVERIFIED]` marks on the rest. The benchmark called the
gate's modules directly, so no engine run and no `--confirm` were needed.

## Recommendation

A short methods paper on TRINC's citation-integrity gate, with a small seeded-error benchmark and a prominent limits
section. You can write it fastest from what already exists. Its topic, LLMs citing papers that don't exist, matters to
a wide audience, and every claim it makes about the engine can be checked against `SYSTEM-REALITY.md`.

- **Type:** a methods paper or technical report, posted as a preprint, 6-10 pages plus references.
- **Author block:** Trevor Robey, Trevor Robey Intelligence Network Citations LLC, Fair Oaks, California, USA. Use the
  legal name only, so no wordmark disclosure is needed (see the guardrails).
- **License:** CC BY 4.0, chosen on 2026-12-12 (decision 5).
- **Where:** bioRxiv, chosen on 2026-12-12 (decision 2). This plan first recommended Zenodo, which was wrong for the
  goal: Zenodo's own FAQ says Google Scholar does not index Zenodo. See "Posting it so Scholar finds it".

## Working titles

1. Registry Re-resolution as a Citation-Integrity Gate for AI-Assisted Biomedical Due Diligence (recommended)
2. Checking Cited Identifiers at Their Registries: Design and Limits of a Citation Gate for Multi-Agent Research
   Reports
3. Flagging Fabricated and Retracted Identifiers Before Delivery: A Registry-Backed Gate for LLM-Drafted Biomedical
   Reports

## Draft abstract

Numbers in [brackets] come from the benchmark. Before posting, check every claim about the engine against `SYSTEM-REALITY.md`.

> Large language models can draft biomedical literature summaries quickly, but studies have found that they often
> cite papers that do not exist or misstate the details of real ones [1-3]. For investors and business-development
> teams who act on such summaries, an unverifiable citation is a material risk. We describe the citation-integrity
> gate of TRINC, a multi-agent research engine built on Claude agents that produces biomedical due-diligence reports.
> Each cited paper or trial identifier written in a form the engine's extractor reads (PubMed IDs, PMC IDs, DOIs,
> and ClinicalTrials.gov NCT, ISRCTN and EudraCT numbers) is checked twice: against the evidence the agents
> retrieved, and by re-resolving it at its registry when the report is assembled. PubChem CIDs and UniProt
> accessions are re-resolved as well. Cited DOIs, PubMed IDs and PMC IDs are also screened for retractions through
> Crossref and PubMed. Each result is recorded in a reproducibility manifest that ships with the report, and
> identifiers that cannot be confirmed are flagged. On a seeded-error benchmark of [N] identifiers, the gate flagged
> [x] of [y] fabricated identifiers and [a] of [b] retracted papers, with [z] false alarms on [m] real identifiers.
> We also report its limits: re-resolution proves that a record exists, not that it supports the sentence citing
> it; citations written in forms the extractor does not read are not checked; and a EudraCT number the EU register
> does not return is marked unchecked rather than unresolved.

## Outline

| # | Section | What it says | Confirm against |
|---|---|---|---|
| 1 | Introduction | LLMs fabricate and garble citations [1-3]. Most retractions stem from misconduct, and the share of papers retracted for fraud rose about tenfold from 1975 to 2012 [4]. Due-diligence buyers need evidence they can trace. Contributions: the gate, its status vocabulary, the benchmark and the limits. | - |
| 2 | Identifiers and registries | What each identifier is and where it resolves: PubMed (PMID, PMCID), Crossref (DOI), ClinicalTrials.gov (NCT) [5], ISRCTN, the EU trials register (EudraCT), PubChem and UniProt. | The resolver list |
| 3 | System overview | The agents research, the report is assembled, the gate runs, and a sealed bundle with an audit trail is handed over. Figure 1. | The delivery facts |
| 4 | Method | 4.1 Extraction: which written forms are read. 4.2 The check against retrieved evidence. 4.3 Registry re-resolution when the report is assembled, with the date recorded. 4.4 Retraction screening through Crossref and PubMed; a PMCID is screened through the PMID or DOI its PMC record lists. 4.5 The statuses the manifest uses (VERIFIED, UNRESOLVED and UNCHECKED among them) and which ones block delivery. 4.6 The reproducibility manifest. | `SYSTEM-REALITY.md`, its tagline row and section 3 |
| 5 | Evaluation | The seeded-error benchmark (below). Optional: status counts across internal sample reports, labeled as internal samples. | The benchmark output |
| 6 | Limits | A record existing doesn't mean it supports the claim. Citations in forms the extractor doesn't read aren't checked. Retraction screening covers DOIs, PMIDs and PMCIDs only. The check runs when the report is assembled, not at delivery. An EudraCT number missing from the EU register counts as UNCHECKED, not UNRESOLVED. ChEMBL ids re-resolve but never ship. | `SYSTEM-REALITY.md` |
| 7 | Related work | The citation-hallucination studies [1-3], research on retractions [4] and trial-registry reporting [5]. Add only references you have verified. | - |
| 8 | Conclusion | What the gate guarantees, and what it doesn't. | - |
| - | Statements | Competing interests: you founded the LLC that sells this service. AI assistance: needed if Claude helps draft or edit. Data and code availability. | - |

## Figures and tables

- **Figure 1:** the pipeline from the agents to the sealed bundle, with the two checks marked.
- **Table 1:** the identifier types, with each one's resolver, what a successful check proves, and its edge cases.
- **Table 2:** benchmark results for each error class: counts, detection rate and false alarms.
- **Table 3 (optional):** status counts across internal sample reports.

## The seeded-error benchmark

Small, reproducible, and honest about what it measures.

| Set | What goes in | Expected result |
|---|---|---|
| Real | Identifiers sampled from PubMed, ClinicalTrials.gov and the other registries | Resolves; this set measures false alarms |
| Fabricated | Well-formed but nonexistent PMIDs, DOIs, NCT numbers and the like | UNRESOLVED |
| Retracted | Real papers PubMed lists as retracted (the "Retracted Publication" type) | A retraction flag |
| Edge cases | EudraCT numbers the EU register doesn't return; citations written in forms the extractor doesn't read | UNCHECKED; not checked at all, which documents the limit |

Publish the identifier lists and the resulting manifests as supplementary data with the paper. Each engine run needs
your `--confirm`.

## Claim guardrails

These come from the brand canon (the brand-check skill, checked against the repo on 2026-10-23 and updated since).
Where the two disagree the repo wins, so confirm each point against `SYSTEM-REALITY.md` while writing.

- Say "identifiers in the forms the extractor reads". Never say "every citation", "every reference" or "every source".
- Re-resolution happens "when the report is assembled", never "at delivery". The bundle states the date.
- A resolved identifier proves the record exists. It doesn't prove the record supports the claim.
- Call a count "verified" only if it is a reproducibility manifest's VERIFIED count. Otherwise call them "cited
  identifiers".
- Retraction screening is Crossref + PubMed. The Retraction Watch entries that Crossref serves are read; the
  Retraction Watch dataset itself is not used.
- No prices, customers, testimonials or results. Revenue is zero, so every number comes from the benchmark or from
  internal sample runs, labeled as such.
- Never use the retired lines: "Every claim, sourced.", "zero hallucinations" (or "no hallucinations",
  "hallucination-free"), "Powered by OpenClaw".
- Never name the drug database that the business holds no redistribution licence for.
- Delivery is one sealed ZIP bundle handed over manually, with no API and no webhooks. Don't mention the paused
  amendment-risk band.
- If the wordmark "Trevor Robey, INC." appears anywhere, add this disclosure word for word: "Trevor Robey, INC. is the
  wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company." Using only
  the legal name avoids the need.
- Run the brand-check skill on the final PDF before posting.

## Verified references to start from

Source: PubMed, checked on 2026-12-12. Each PMID and DOI resolves, and the title and authors match.

1. Walters WH, Wilder EI. Fabrication and errors in the bibliographic citations generated by ChatGPT. Sci Rep.
   2023;13(1):14045. PMID 37679503. [doi:10.1038/s41598-023-41032-5](https://doi.org/10.1038/s41598-023-41032-5)
2. Bhattacharyya M, Miller VM, Bhattacharyya D, Miller LE. High rates of fabricated and inaccurate references in
   ChatGPT-generated medical content. Cureus. 2023;15(5):e39238. PMID 37337480. [doi:10.7759/cureus.39238](https://doi.org/10.7759/cureus.39238)
3. Chelli M, Descamps J, Lavoué V, et al. Hallucination rates and reference accuracy of ChatGPT and Bard for
   systematic reviews: comparative analysis. J Med Internet Res. 2024;26:e53164. PMID 38776130. [doi:10.2196/53164](https://doi.org/10.2196/53164)
4. Fang FC, Steen RG, Casadevall A. Misconduct accounts for the majority of retracted scientific publications. Proc
   Natl Acad Sci U S A. 2012;109(42):17028-33. PMID 23027971. [doi:10.1073/pnas.1212247109](https://doi.org/10.1073/pnas.1212247109). A correction was
   published (Proc Natl Acad Sci U S A. 2013;110(3):1137); cite it alongside.
5. Zarin DA, Tse T, Williams RJ, Carr S. Trial reporting in ClinicalTrials.gov - the final rule. N Engl J Med.
   2016;375(20):1998-2004. PMID 27635471. [doi:10.1056/NEJMsr1611785](https://doi.org/10.1056/NEJMsr1611785)

## Posting it so Scholar finds it

- **bioRxiv (chosen on 2026-12-12):** free. Staff and volunteer scientists screen each preprint before it posts,
  usually in 24-48 hours, and each posted preprint gets a DOI. Subject area: Scientific Communication and Education.
  Upload the paper as one PDF and the benchmark as one supplementary ZIP; an ORCID iD is optional. Google Scholar
  lists bioRxiv preprints (it groups a preprint with any later journal version), but neither Google nor bioRxiv
  publishes a coverage statement or a timing.
- **Zenodo (corrected on 2026-12-12):** this plan first recommended it and said Google Scholar picks up Zenodo
  records. That was wrong: Zenodo's own FAQ says Google Scholar is not indexing Zenodo.
- **SSRN:** SSRN staff screen each paper before it appears, which can take days or longer. Scholar indexes SSRN
  well, and it suits a business-facing paper.
- **arXiv (cs.DL or cs.AI):** the most visible option, but first-time submitters usually need an endorsement.
- Post to one main place, so Scholar doesn't split the paper into duplicate records.
- **Make the PDF easy for Scholar to read:** a text PDF, not a scan. Put the title, the author name "Trevor Robey" and
  the affiliation on page 1, followed by an abstract, and end with a numbered reference list. Use exactly the name the
  Scholar profile uses.
- **Optional:** a free ORCID iD, added at bioRxiv submission, ties the paper to you across sites.

## Timeline

| When | What |
|---|---|
| Days 1-2 | Confirm the facts in `SYSTEM-REALITY.md` and run the benchmark |
| Days 3-5 | Draft, run brand-check, then your review |
| Day 6 | Post it (your click) |
| The weeks after | Scholar indexes it, usually within a few weeks, sometimes longer. Google promises no timing. |
| Then, about 10 minutes | Finish the Scholar profile with the saved fields, select the paper, click Google's verification email, make the profile public, and add the link to Outlier |

## Decisions for you

1. **Paper:** answered on 2026-12-12: methods plus benchmark. (A data paper on the Trial Graveyard Feed remains a good
   second paper, with the feed's completeness caveats.)
2. **Venue:** answered on 2026-12-12: bioRxiv.
3. **How much to reveal:** the paper describes your product's method in public, so decide how much internal detail to
   show. The method can be described without code.
4. **Benchmark runs:** settled. No engine run was needed, because the benchmark called the gate's modules directly.
5. **License:** answered on 2026-12-12: CC BY 4.0.
6. **Contact:** answered on 2026-12-12: the business email is printed as the correspondence address.

## Brand check (2026-12-12)

Checked against the brand canon in the brand-check skill, not against the repo itself. The plan uses none of the
retired lines except to ban them, and it quotes no prices, customers or results. It never names the unlicensed drug
database. The paper's author block uses the legal name without the wordmark, so no disclosure is needed. Every
identifier claim stays within the canon's limits: the extractor's forms, re-resolution when the report is
assembled, retraction screening through Crossref and PubMed, and the EudraCT and ChEMBL edges. The Fair Oaks
location comes from your resume. Re-check the facts against `SYSTEM-REALITY.md` while drafting, because the repo
wins where the two differ.
