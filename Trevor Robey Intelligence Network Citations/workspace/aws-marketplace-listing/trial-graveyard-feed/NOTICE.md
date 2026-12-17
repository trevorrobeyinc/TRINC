# Trial Graveyard Feed v1.1: notice

## Source

The feed has one source: ClinicalTrials.gov, the clinical study registry of the U.S. National Library of Medicine
(https://clinicaltrials.gov).
- Records are retrieved through its public API v2 (`/studies`), with one condition query per therapeutic area and
  the overall statuses TERMINATED, WITHDRAWN and SUSPENDED.
- ClinicalTrials.gov records are, in general, in the public domain. The registry's own terms are at
  https://clinicaltrials.gov/about-site/terms-conditions.
- The feed is not affiliated with, or endorsed by, ClinicalTrials.gov, the National Library of Medicine, the
  National Institutes of Health or any other U.S. Government agency.

## When the data were processed

- This revision's data were processed on **2026-12-16** (US Pacific time). That is the `as_of` date on every row.
- They were retrieved from the API the same evening. Each area's `data-dictionary.md` gives its exact retrieval
  time in UTC, which had already reached 2026-12-17.

## Changes made to the registry's data

The feed changes ClinicalTrials.gov's data in these ways, and no others.

- **Selection.** The feed keeps only these registry fields:
  - the NCT number and brief title;
  - the overall status and the why-stopped text;
  - the phases;
  - the lead sponsor's name and class;
  - the start and completion dates, with their types;
  - the enrollment count and its type;
  - the conditions;
  - the interventions' types and names;
  - whether results are posted.

  They are kept for studies with one of the three statuses above. A study the registry returned twice is kept
  once.
- **Order.** Rows are sorted by NCT number.
- **Text.** Every text value is Unicode-normalized (NFC), and then:
  - curly quotes, dashes and the ellipsis character become their plain ASCII forms (' " - ...);
  - any run of whitespace, line breaks included, becomes one space;
  - control and zero-width characters are removed.

  Backslashes the registry puts before some characters in its text (as in \< or \[) are kept as returned.
- **Lists.** Phases are joined with "/". Conditions and interventions are joined with " | ", in the registry's
  order:
  - repeats are removed (letter case ignored, first spelling kept), so an intervention listed once per arm appears
    once;
  - an intervention is written TYPE: name;
  - a "|" inside one name becomes "/", so " | " only ever separates items.
- **Added.**
  - `stop_reason_category`, `stop_reason_categories` and `stop_reason_rules_version` are derived from the
    why-stopped text by fixed rules, which each area's data dictionary lists.
  - `study_url`, `indication` and `as_of` are added by the feed.
  - A study the registry gives no brief title gets its NCT number as its title.
  - Each area's `citation-index.csv` restates every row's NCT number, status and stop reason as its provenance
    record.

No value is inferred, summarized or written by a language model.

## Not included

- **Protocol change history.** ClinicalTrials.gov answered the feed's requests for it with HTTP 403 from
  2026-10-08, and the feed does not work around a refusal.
- **Patient-level data.** Rows are trial-level registry facts, with no personal health information and no data
  about any study participant. The registry's public sponsor and stop-reason fields can name an individual sponsor
  or investigator, and the feed keeps them as the registry shows them.

## Currency

Each row reflects the public registry record as of its `as_of` date. ClinicalTrials.gov may update, correct or
withdraw records after that date.

## Use

Research and informational use only. Not clinical decision support, and not a basis for diagnosis, treatment or any
patient-care decision.

## Provider

Trevor Robey, INC. · trevor@trevorobeyinc.com · https://trevorobeyinc.com · California Secretary of State entity
number B20260217250.

---

Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company.
