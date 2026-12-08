# Competitive landscape and unique business proposition (2026-12-08)

**Status: research for the operator. This is not customer copy.** Every competitor fact below is that vendor's own
claim unless the row says otherwise, and each carries a source from the numbered list at the end. Before any line
leaves the repo, run `trinc-business:brand-check`. Prices for TRINC's own offers come only from
[`OFFERINGS.md`](../OFFERINGS.md), and this file quotes none. Searched 2026-12-08. Funding, prices and launch dates go
stale fast, so re-check the "perishable" list at the end before quoting any of them.

Companion document: [`engine-blueprint-2026-12.md`](engine-blueprint-2026-12.md) (what TRINC's own engine is, and the
modules that make the proposition below true).

## 1. The niche

TRINC sells citation-traced biomedical due diligence to biotech investors and pharma business development: one
question answered in about five days, with every cited paper and trial checked against the evidence retrieved and
again at its registry, retractions screened, anything unconfirmed flagged, and an audit trail shipped with the report
([`OFFERINGS.md:5`](../OFFERINGS.md)). Buyers compare that against four alternatives: an intelligence platform they
already license, a consultancy, an expert network, or doing it themselves with a general AI model.

## 2. Who else is in it

| Category | Player | What it does in 2026 | Sources |
|---|---|---|---|
| Incumbents, now agentic | Norstella Atlas / Atlas CI | Agentic competitive intelligence built on Citeline, Evaluate, MMIT and Panalgo data, with source attribution on outputs. Launched 2026-08-04. | [S1] [S2] [S3] [S4] |
| | Clarivate Cortellis | Agentic AI rolled out across Cortellis (announced 2026-08-06); an AI assistant grounded in curated Cortellis and OFF-X data. | [S5] [S6] |
| | AlphaSense | Deep Research with inline citations; a Due Diligence Workspace (May 2026 release notes); clinical trial and drug data; 200,000+ expert interview transcripts (vendor figure). | [S7] [S8] [S9] [S10] |
| | Patsnap | Eureka LS agent platform (2025, upgraded from Hiro LS); Synapse drug intelligence (vendor: 131,000+ drugs, 1 million trials), whose data sits behind Patsnap's LS MCP service. | [S11] [S12] |
| | Causaly | Agentic Research (2025-09); Scientific Workflows (2026-05-28); a Microsoft collaboration announced at Build 2026 (R&D World coverage). | [S13] [S14] [S15] |
| Do it yourself | Claude for Life Sciences | Claude with connectors including PubMed, Benchling, 10x Genomics, BioRender and Wiley Scholar Gateway, later Medidata. | [S16] [S17] |
| | OpenAI GPT-Rosalind | Life-sciences model (2026-04, trusted access); available globally to eligible organizations from 2026-09; published pricing from 2026-10-05; a Codex research plugin reaching 50+ scientific tools and data sources. | [S18] [S19] |
| AI-native diligence (closest to TRINC) | Prudentia Sciences | AI asset diligence, valuation and data-room synthesis for pharma, biotech and investors; a Datasite data-room partnership; $7M seed led by GV (2025-01) and a $20M Series A led by McKesson Ventures (2026-01). | [S20] [S21] [S22] |
| | Perceptic | "Weeks to hours" for scientific diligence (company claim); $12M seed led by Accel (2026-05); CSL is the one named customer. | [S23] [S24] |
| | PharmaLens, Revonode, Floatz | AI diligence reports and memos for investors and BD (their own sites; nothing independent found). | [S25] [S26] [S27] |
| Probability of success | Intelligencia AI | Machine-learning probability of technical and regulatory success; self-reported 80%+ prospective and 91% retrospective accuracy. No independent validation found. | [S28] [S29] |
| | Insilico inClinico | Trial-outcome prediction; ROC AUC 0.88 on a quasi-prospective set, validated internally and with partners. | [S30] |
| Literature AI | Elicit | Research reports and systematic reviews; Pro about $49 per user per month billed annually (re-check before quoting). | [S31] [S32] |
| | scite | Smart Citations (each citing statement classed as supporting, contrasting or mentioning), Reference Check, retraction alerts, an MCP server. | [S33] [S34] |
| | Edison Scientific Kosmos | Reports that link each conclusion to code or citations. In its own evaluation 79.4% of 102 sampled statements were accurate; synthesis statements only 57.9%. | [S35] [S36] |
| Evidence synthesis | DistillerSR, Nested Knowledge, Laser AI | Systematic-review software with living reviews. Cochrane selected Laser AI and Nested Knowledge from 48 submissions. | [S37] [S38] [S39] |
| Integrity (publisher side) | STM Integrity Hub, Clear Skies, Signals | Paper-mill screening for publishers. A January 2026 STM report, as summarized in the pages found, puts the Hub at 15 tools, 35+ publishers and about 125,000 papers screened a month. | [S40] [S41] |
| People | Alacrita, hVIVo, Certara | Human scientific diligence for investors. A Cooley deck gives 2 to 4 weeks as typical for venture financings and collaborations, longer for M&A. Fees are not published. | [S42] [S43] [S44] [S45] |
| | GLG, AlphaSights, Guidepoint | Expert calls at about $1,000 to $1,500 an hour typical, up to $5,000+ for top experts (third-party estimates). | [S46] [S47] [S48] |

## 3. Why "cited" is not the same as "supported"

Every serious competitor now attaches sources. The research says attaching a source and being supported by it are
different things:

- **SourceCheckup** (Stanford; *Nature Communications* 2025): 50% to 90% of LLM answers to medical questions were not
  fully supported by the sources they cited; even GPT-4o with web search left about 30% of individual statements
  unsupported. [E1] [E2] [E3]
- **"Cited but Not Verified"** (arXiv, 2026-05): across 14 models, the factual accuracy of a citation is the hardest
  dimension, and deeper search makes it worse while the surface metrics stay flat. [E4] Perplexity's DRACO benchmark
  and a 2026 study of reference hallucinations in deep-research agents point the same way. [E5] [E6]
- **Trial summaries:** LLM summaries of randomized trials introduce numeric and directional errors in key elements, and
  LLM judges miss many of them (FACTPICO; TreatFact). [E7] [E8]
- **The literature itself moves the goalposts.** COMPare (*Trials* 2019) compared trial reports with their protocols
  and registry entries in five leading journals: pre-specified primary outcomes were correctly reported in a mean of
  76% of trials, secondary outcomes in 55%, and each trial carried about 5.4 undeclared extra outcomes. [E9] [E10] [E11]
- **Spin:** more than 40% of reports of trials with a nonsignificant primary outcome carried spin in at least two
  sections (Boutron, *JAMA* 2010); clinicians rated 42% of drug-efficacy abstracts as spun (Woodbridge, *JGIM* 2018).
  [E12] [E13]
- **Counting papers is not counting trials:** covert duplicate publication inflated ondansetron's apparent efficacy by
  about 23% in a meta-analysis (Tramèr, *BMJ* 1997). [E14]
- **Forecasts:** no public, Brier-scored track record of biotech readout forecasts was found, and the studies found
  suggest individual expert forecasts of trial outcomes are weakly informative, with aggregation helping. [E17] [E18]

**TRINC's own proof.** Run #7 (ALS, 2026-11-04) passed every citation check the engine has, and its report still says
"14 of 20 trials" use ALSFRS-R as a primary endpoint
(`workspace/releases/offer-6e024a207af1d5e62c6a15ef/deliverables/report.md:81` and `:226`). The run's own
deterministic `design-benchmark.csv`, built from the same registry records, shows 9 of 20. The identifiers were all
real; the number was written by a model. That is the error class the engine blueprint closes first.

## 4. Capability matrix

✓ = claimed in a source found; ~ = partial; blank = not claimed in any source found. A blank means "not found", not
"proven absent".

| | Inline attribution | Retrieval-traced ship gate | Registry re-resolution | Retraction screen | Claim-level verdicts | Numbers computed by code | Goalpost check | Independent-trial count | Traceable base rates | Scored forecasts | Exhibit monitoring | Refund-backed SLA |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Norstella Atlas / Cortellis | ✓ | | | | | ~ | | | ~ aggregate | | ~ alerts | |
| AlphaSense | ✓ | | | | | | | | | | ✓ | |
| Elicit / scite / Kosmos | ✓ | | | scite ✓ | ~ Kosmos (evaluation, not per report) | | | | | | scite ✓ | |
| AI diligence startups | ✓ | | | | | | | | | | | |
| Intelligencia / inClinico | | | | | | | | | ~ opaque ML | ~ self-reported | | |
| Do it yourself (Claude, GPT-Rosalind) | ✓ | | | | | | | | | | | |
| Consultancies | ✓ human | | | | ~ human | ~ | ~ | ~ | ~ | | | |
| **TRINC today** | ✓ | ✓ | ✓ | ✓ | | ~ memo, benchmark | | | | | | ✓ |
| **TRINC after the blueprint** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | building | ✓ | ✓ |

TRINC's "today" row is in the code: the retrieval-traced gate (`core/citation-gate.js`), re-resolution
(`mcp/citation-reresolver/`), the retraction screens (`mcp/crossref-retraction`, `mcp/pubmed-retraction`), the
deterministic graveyard memo and design benchmark (`monetization/`), and the refund-backed Citation-Audit SLA
([`OFFERINGS.md:74`](../OFFERINGS.md)).

**Prior art to respect.** scite's Smart Citations classify how *published papers* cite each other; that is close to a
claim verdict, but it grades the literature, not the report a buyer receives. RegCheck (2026 preprints) compares a
ClinicalTrials.gov entry with a manuscript and reported 85.6% accuracy on misreporting detection, revised to 94.8%
after re-adjudication. [E15] [E16] So a goalpost check is not a new idea; shipping one for every cited trial inside a
diligence report is what none of the players above claims.

## 5. White space and the proposition

None of the players found checks each claim in the delivered report against the exact passage it cites and ships the
verdicts. None computes the registry numbers in code instead of letting a model write them, checks registered against
published endpoints for the trials it cites, counts independent trials rather than papers, or keeps a scored forecast
record. Those are the fronts TRINC can own with engineering rather than with data licences or headcount.

**Unique business proposition (draft; the operator approves it, and brand-check runs before any use):**

> *Biotech diligence you can audit claim by claim: every sentence checked against the exact passage it cites, every
> registry number computed by code rather than written by a model, and every exhibit re-checked until your deal
> closes, with a refund if a citation fails.*

Proof points the engine itself would produce, so the copy is never ahead of the code:
1. **A claim ledger** in every bundle: each claim, its passage and its verdict, with the unsupported-claim rate
   printed up front (blueprint module 3).
2. **A fact table**: every registry number links to its records and its formula (module 2, the first build).
3. **A goalpost check**: registered against published primary endpoints for every cited trial with a linked paper
   (module 4).

## 6. The honest answer to "why not just use Claude, GPT-Rosalind or AlphaSense?"

A buyer can draft a diligence memo with any of them, and for a quick read they should. What they do not get is a
report that refuses to ship when its citations do not trace to retrieved evidence, re-resolves every identifier at its
registry when the report is assembled, prints numbers that code computed from named records, grades each claim
against its passage, and comes with an audit trail and a refund-backed SLA. The answer is not "our model is smarter":
the model is rented, and the same Claude a buyer can rent writes TRINC's prose. The answer is everything TRINC's own
code does around the model, and the measured error rate that comes out of it (module 9).

## 7. Threats, and what answers each

| Threat | Answer |
|---|---|
| An incumbent (Norstella, AlphaSense, Clarivate) adds claim-level checks | They are platforms tuned for breadth; a per-report verdict ledger with a refund behind it is a services posture they are unlikely to copy soon. The durable answer is a published, measured error rate (module 9) and a scored forecast record (module 7), which take time to accumulate. |
| Do-it-yourself AI gets good enough for small funds | Sell the audit trail and the guarantee, not the prose. Keep the per-report price below one week of a consultancy and a handful of expert calls (prices: `OFFERINGS.md`). |
| A funded AI diligence startup (Prudentia, Perceptic) targets the same buyer | Do not fight on speed or data-room integration. Fight on verifiability, which they do not claim. |
| Academic tools such as RegCheck become products | Build the goalpost check on public registries now and cite the prior art honestly; the value is in running it inside every report. |
| A copy claim outruns the engine | Copy rules below; brand-check before anything ships. |

## 8. Fronts to leave alone

Data breadth (Norstella, Clarivate, Patsnap), expert transcripts (AlphaSense), data-room diligence and valuation
(Prudentia with Datasite), "weeks to hours" speed (Perceptic) and opaque machine-learning odds (Intelligencia). Five
days still beats a consultancy's 2 to 4 weeks; it no longer beats AI startups, so speed is not the headline.

## 9. Copy rules (until the operator changes them)

- No "only", "first" or "better than" until module 9 has measured it against named alternatives.
- The tagline stays as it is until module 3 is live and verified on real runs; after that, "Every claim, checked." is
  possible. "Every claim, sourced." stays retired (root `CLAUDE.md`).
- Never quote a competitor's number as fact; say whose claim it is.
- **Live copy finding (follow-up, not fixed here):** `07-outbound/prospect-targeting-guide.md:215` promises a
  "cryptographic provenance chain" for citations, which does not exist, and quotes an unsourced "30-70%" hallucination
  rate. Section 3 above has sourced figures to replace it with.

## Perishable facts (re-check before quoting)

Elicit's price [S31]; GPT-Rosalind's availability and pricing [S18] [S19]; every funding figure [S20]–[S24];
Intelligencia's and inClinico's accuracy claims [S28] [S30]; expert-call rates [S46]–[S48].

## Sources

**Incumbents**
- [S1] Norstella press release, Atlas: https://ai.norstella.com/press-release/norstella-launches-atlas-agentic-ai-platform-biopharma/
- [S2] PRWeb, Norstella launches Atlas: https://www.prweb.com/releases/norstella-launches-atlas-an-agentic-ai-platform-built-on-biopharmas-most-connected-data-302840900.html
- [S3] Evaluate, Atlas CI: https://www.evaluate.com/solutions/norstella-atlas/
- [S4] R&D World on Atlas: https://www.rdworldonline.com/norstella-launches-atlas-a-biopharma-agentic-platform-that-can-train-you/
- [S5] Clarivate, agentic AI across Cortellis: https://clarivate.com/news/clarivate-scales-agentic-ai-across-cortellis-to-advance-drug-development/
- [S6] Clarivate AI for R&D: https://clarivate.com/ai/life-sciences-healthcare/research-development/
- [S7] AlphaSense, Deep Research: https://alpha-sense.com/resources/product-articles/introducing-deep-research-in-alphasense/
- [S8] AlphaSense product updates, May 2026: https://help.alpha-sense.com/hc/en-us/articles/52207495181203-AlphaSense-Product-Updates-May-2026
- [S9] AlphaSense life sciences platform: https://www.alpha-sense.com/press/alphasense-strengthens-its-life-sciences-platform/
- [S10] AlphaSense, life-sciences due diligence: https://www.alpha-sense.com/resources/product-articles/how-to-conduct-due-diligence-for-life-sciences-with-superanalyst/
- [S11] Patsnap, Hiro LS upgraded to Eureka LS: https://synapse.patsnap.com/blog/hiro-ls-has-been-fully-upgraded-to-eureka-ls
- [S12] Patsnap Synapse drug intelligence: https://www.patsnap.com/resources/blog/articles/patsnap-synapse-drug-intelligence-2025
- [S13] Causaly agentic AI platform: https://www.causaly.com/news/causaly-introduces-first-agentic-ai-platform-built-for-life-sciences-research-and-development
- [S14] Causaly Scientific Workflows: https://www.causaly.com/news/causaly-introduces-scientific-workflows-to-turn-expert-scientific-methods-into-repeatable-ai-executed-processes-in-life-sciences
- [S15] R&D World on Causaly: https://www.rdworldonline.com/?p=82016

**Do it yourself**
- [S16] Anthropic, Claude for Life Sciences: https://www.anthropic.com/news/claude-for-life-sciences
- [S17] Anthropic, healthcare and life sciences: https://www.anthropic.com/news/healthcare-life-sciences
- [S18] OpenAI, introducing GPT-Rosalind: https://openai.com/index/introducing-gpt-rosalind/
- [S19] OpenAI, new GPT-Rosalind capabilities: https://openai.com/index/introducing-new-capabilities-to-gpt-rosalind

**AI-native diligence**
- [S20] Business Wire, Prudentia launch and seed: https://www.businesswire.com/news/home/20250109121564/en/Prudentia-Sciences-Launches-with-7M-in-Funding-to-Transform-the-Life-Sciences-Marketplace-for-Dealmaking
- [S21] McKesson Ventures, Prudentia Series A: https://ventures.mckesson.com/prudentia-sciences-announces-series-a-led-by-mckesson-ventures-accelerating-due-diligence-for-life-sciences-dealmaking/
- [S22] Business Wire, Prudentia Series A: https://www.businesswire.com/news/home/20260106972777/en
- [S23] Fortune, Perceptic seed: https://fortune.com/2026/05/26/exclusive-perceptic-a-startup-automating-drug-discovery-end-to-end-for-big-pharma-emerges-from-stealth-with-12-million-in-seed-funding/
- [S24] Accel on Perceptic: https://www.accel.com/news/our-investment-in-perceptic-the-ai-operating-system-for-drug-discovery-and-development
- [S25] PharmaLens: https://www.pharmalens.ai/
- [S26] Revonode: https://revonode.ai/
- [S27] Floatz: https://floatz.ai/

**Probability of success**
- [S28] Intelligencia AI (Fierce Pharma, sponsored): https://www.fiercepharma.com/sponsored/ai-driven-approach-identifies-promising-early-stage-assets-and-biotech-companies-0
- [S29] ZS partnership page: https://zs.com/about/partnerships/intelligencia-ai
- [S30] VentureBeat on inClinico: https://venturebeat.com/ai/insilico-medicines-generative-ai-tool-inclinico-demonstrates-high-accuracy-in-predicting-clinical-trial-outcomes

**Literature AI and evidence synthesis**
- [S31] Elicit pricing: https://elicit.com/pricing
- [S32] Elicit plan updates: https://support.elicit.com/en/articles/2431873
- [S33] scite features: https://scite.ai/features
- [S34] scite release notes, February 2026: https://scite.ai/blog/february-2026-release-notes
- [S35] Kosmos (arXiv 2511.02824): https://arxiv.org/abs/2511.02824
- [S36] R&D World on Kosmos statement accuracy: https://www.rdworldonline.com/?p=84147
- [S37] Cochrane, selected AI tools: https://www.cochrane.org/about-us/news/cochrane-announces-selected-ai-tools-innovative-platform-study
- [S38] National Academies material (RAISE scores): https://www.nationalacademies.org/cdn/materials/a1a53778-5a6d-49a7-b456-cb6429c8957f
- [S39] DistillerSR: https://www.distillersr.com/?p=194

**Integrity and people**
- [S40] Times Higher Education, paper-mill screening: https://www.timeshighereducation.com/news/unseen-efforts-catch-paper-mill-outputs-bear-fruit
- [S41] Royal Society, the cost of research integrity: https://royalsociety.org/blog/2026/10/investing-in-integrity/
- [S42] Alacrita, scientific due diligence: https://alacrita.com/scientific-due-diligence
- [S43] hVIVo, due diligence: https://www.hvivo.com/solutions/drug-development-consulting/due-diligence/
- [S44] Certara, diligence for investors: https://www.certara.com/services/due-diligence-and-asset-evaluation-for-vcs-and-investment-firms
- [S45] Cooley, life-sciences diligence slides: https://www.cooley.com/-/media/cooley/event-material/cooley-rx---life-sciences-litigation---ip-diligence--the-submarine-deal-killer---march-27---final-slides.pdf
- [S46] Inex, expert network pricing: https://inex.one/blog/expert-network-pricing-what-does-an-expert-network-interview-cost-
- [S47] Expert call costs guide: https://unanswered.io/guide/expert-network-call-costs
- [S48] CleverX, expert network costs: https://cleverx.com/blog/how-much-do-expert-networks-cost

**Evidence**
- [E1] SourceCheckup, *Nature Communications* (PMC): https://pmc.ncbi.nlm.nih.gov/articles/PMC12003634/
- [E2] SourceCheckup preprint (arXiv 2402.02008): https://arxiv.org/abs/2402.02008
- [E3] Stanford HAI summary: https://hai.stanford.edu/news/generating-medical-errors-genai-and-erroneous-medical-references
- [E4] "Cited but Not Verified" (arXiv 2605.06635): https://arxiv.org/html/2605.06635
- [E5] DRACO benchmark (arXiv 2602.11685): https://arxiv.org/html/2602.11685v1
- [E6] Reference hallucinations in deep-research agents (arXiv 2604.03173): https://arxiv.org/pdf/2604.03173
- [E7] FACTPICO (ACL 2024): https://aclanthology.org/2024.acl-long.459.pdf
- [E8] TreatFact (arXiv 2402.13758): https://arxiv.org/pdf/2402.13758.pdf
- [E9] COMPare, *Trials* 2019: https://link.springer.com/article/10.1186/s13063-019-3173-2
- [E10] COMPare (PMC): https://pmc.ncbi.nlm.nih.gov/articles/PMC6374909
- [E11] COMPare tracker: https://bennett.ox.ac.uk/trialstracker/compare
- [E12] Boutron et al., *JAMA* 2010 (PubMed 20501928): https://pubmed.ncbi.nlm.nih.gov/20501928/
- [E13] Woodbridge et al., *JGIM* 2018: https://link.springer.com/article/10.1007/s11606-017-4252-2/fulltext.html
- [E14] Tramèr et al., *BMJ* 1997: https://www.bmj.com/content/315/7109/635
- [E15] RegCheck (arXiv 2601.13330): https://arxiv.org/pdf/2601.13330
- [E16] RegCheck misreporting-detection preprint: https://sciety.org/articles/activity/10.64898/2026.07.30.26358885
- [E17] Forecasting trial outcomes (PMC8824379): https://pmc.ncbi.nlm.nih.gov/articles/PMC8824379
- [E18] Forecasting trial outcomes (PMC7455341): https://pmc.ncbi.nlm.nih.gov/articles/PMC7455341
- [E19] AACT static copies (for backtests): https://aact.ctti-clinicaltrials.org/snapshots
- [E20] AACT archive: https://aact.ctti-clinicaltrials.org/archive
