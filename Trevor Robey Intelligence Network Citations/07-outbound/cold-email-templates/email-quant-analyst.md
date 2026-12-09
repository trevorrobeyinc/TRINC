# Cold Email Sequence: Quantitative Analyst at Biotech Hedge Fund

**Hook**: MNPI compliance + zero-ETL ingestion

---

## Email 1

**Subject:** MNPI-compliant clinical signal data / Zero-ETL ingestion

Hi [First Name],

I know your data strategy team is navigating the SEC's intensified scrutiny around alternative data provenance and MNPI compliance.

I run Trevor Robey, INC.; our citation-traced engine maps global clinical trial landscapes and pharmacovigilance signals. Unlike traditional web-scraped alternative data, our datasets cite public registry identifiers (PMID, NCT, DOI), each checked against the evidence retrieved for the report and at its registry, with every result recorded in a reproducibility manifest your Chief Compliance Officer can review.

Our data is heavily structured (JSON/CSV) and available natively via Snowflake or AWS Data Exchange, requiring zero ETL on your end to plug into your predictive models.

Are you open to reviewing a blinded sample schema of our recent oncology trial landscape data this week to evaluate the structure?

Best,
Trevor Robey | Trevor Robey, INC. — citation-traced biomedical due diligence | trevor@trevorobeyinc.com
*Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company. INC = Intelligence Network Citations.*

---

## Follow-Up (Day 3)

**Subject:** Re: MNPI-compliant clinical signal data

Hi [First Name],

Quick follow-up — I wanted to share that our pharmacovigilance datasets contain citations per report (count varies by topic; each grounded in retrieved evidence), each traceable to a PMID, NCT, or PubChem CID and grounded against the evidence actually retrieved (any ungrounded citation is flagged, not hidden).

Happy to send the data dictionary so your team can evaluate schema fit before any commitment.

Best,
Trevor Robey | Trevor Robey, INC. — citation-traced biomedical due diligence | trevor@trevorobeyinc.com
*Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company. INC = Intelligence Network Citations.*

---

## Follow-Up (Day 7)

**Subject:** Compliance-ready clinical data — sample schema

Hi [First Name],

Last note — I've attached a sample from an internal proof run of our Trial Design Benchmark Pack (ALS, November 2026), showing the citation-backed methodology and data structure. Each of the 38 identifiers its report cites was found in the evidence the run retrieved and re-resolved at its registry. Check any of them yourself, for example NCT07322003 at clinicaltrials.gov or PMID 42348198 at PubMed.

[Attach `workspace/collateral/samples/trial-design-benchmark-sample-als.md` with its "Operator notes" part removed. Never attach the pharmacovigilance sample: it was withdrawn on 2026-12-02 because its citations are wrong.]

Full product details and schema specifications: https://trevorobeyinc.com

I've also attached our TARGET_VALIDATION_MATRIX data dictionary showing the exact schema, data types, and masking policies. This is the structure your team would receive via Snowflake Secure Data Sharing.

If the format fits your pipeline, I can set up a blinded preview in under 24 hours.

Best,
Trevor Robey | Trevor Robey, INC. — citation-traced biomedical due diligence | trevor@trevorobeyinc.com
*Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company. INC = Intelligence Network Citations.*
