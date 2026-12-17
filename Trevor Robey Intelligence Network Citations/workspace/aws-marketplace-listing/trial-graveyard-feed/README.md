# Trial Graveyard Feed v1.1

A register of the clinical trials that ClinicalTrials.gov lists as terminated, withdrawn or suspended, in 12
therapeutic areas. Each row is one trial, with:
- the sponsor's own stated reason for stopping, as the registry gives it;
- a stop-reason code derived from that text by fixed rules;
- the lead sponsor and its class, the start and completion dates, the enrollment, the conditions and the
  interventions;
- whether the registry holds posted results;
- a link to the trial's ClinicalTrials.gov record.

Every value is rendered by code, from the registry's records or from the feed's own documented additions. No
language model writes, summarizes or infers any of it.

## How you receive it

The feed is sold on AWS Marketplace as a Data as a Service product.
1. After you subscribe, you register through the listing's **Set up your account** step.
2. Your AWS account is then given read access to the feed's Amazon S3 bucket.

The bucket uses Requester Pays: your AWS account pays the standard Amazon S3 request and data transfer charges
for what it downloads. The listing's usage instructions name the bucket, the permissions your IAM identity
needs and the commands to download the feed.

The latest revision is under `current/`, and `revisions/<as_of>/` holds each revision published, under its
`as_of` date.

## This revision

- **Data processed:** 2026-12-16 (US Pacific time). This is the `as_of` date on every row.
- **Records retrieved:** from the ClinicalTrials.gov API v2. Each area's `data-dictionary.md` gives the exact
  retrieval time in UTC, which had already reached 2026-12-17.
- **Versions:** feed 1.1; stop-reason rules 1.0.

| Therapeutic area (condition query) | Folder | Stopped trials | Census | With a stated reason | Of those, coded |
|---|---|---|---|---|---|
| Alzheimer disease | `alzheimer-disease/` | 440 | complete | 378 (85.9%) | 318 (84.1%) |
| amyotrophic lateral sclerosis | `amyotrophic-lateral-sclerosis/` | 116 | complete | 105 (90.5%) | 83 (79.0%) |
| breast cancer | `breast-cancer/` | 2,052 | complete | 1,828 (89.1%) | 1,546 (84.6%) |
| glioblastoma | `glioblastoma/` | 395 | complete | 357 (90.4%) | 303 (84.9%) |
| idiopathic pulmonary fibrosis | `idiopathic-pulmonary-fibrosis/` | 79 | complete | 72 (91.1%) | 65 (90.3%) |
| multiple sclerosis | `multiple-sclerosis/` | 396 | complete | 339 (85.6%) | 286 (84.4%) |
| non-small cell lung cancer | `non-small-cell-lung-cancer/` | 1,432 | complete | 1,282 (89.5%) | 1,114 (86.9%) |
| nonalcoholic steatohepatitis | `nonalcoholic-steatohepatitis/` | 156 | complete | 143 (91.7%) | 130 (90.9%) |
| pancreatic cancer | `pancreatic-cancer/` | 759 | complete | 705 (92.9%) | 595 (84.4%) |
| Parkinson disease | `parkinson-disease/` | 426 | complete | 384 (90.1%) | 325 (84.6%) |
| prostate cancer | `prostate-cancer/` | 1,066 | complete | 977 (91.7%) | 814 (83.3%) |
| sickle cell disease | `sickle-cell-disease/` | 184 | complete | 177 (96.2%) | 144 (81.4%) |
| **All 12 areas** | | **7,501 rows** | **12 of 12 complete** | **6,747 (89.9%)** | **5,723 (84.8%)** |

**Complete** means the feed retrieved every terminated, withdrawn and suspended trial that ClinicalTrials.gov
counted for that condition query on the processing date. The registry matches on condition terms, so:
- an area includes multi-condition and basket trials that list the term;
- a different name for the same disease returns a different set. Measured on 2026-07-30, "NSCLC" returned 1,401
  records where "non-small cell lung cancer" returned 1,391.

Completeness is for the term queried, not for every way a condition can be named.

**Trials in more than one area.** A trial whose conditions match more than one area's query appears in each of
those areas' files. The 7,501 rows hold 7,058 distinct trials: 332 trials appear in two or more areas, one of
them in five. `nct_id` is unique within an area, so deduplicate on `nct_id` when you combine areas.

## Layout

| Path | What it holds |
|---|---|
| `README.md` | This file. |
| `NOTICE.md` | The source, every change the feed makes to the registry's data, and the terms of use. |
| `<area>/paid/register.csv` | One row per stopped trial. |
| `<area>/paid/citation-index.csv` | One row per trial, tying it to its ClinicalTrials.gov record. |
| `<area>/paid/data-dictionary.md` | Every column, the stop-reason codes, and the changes made, for that area. |
| `<area>/free/` | The free sample: the first 5 rows of the register and the citation index, with their own data dictionary and `SAMPLE-NOTICE.md`. |
| `<area>/summary.json` | The build's counts for the area: rows, census, stop-reason coverage. |

## Columns of register.csv

UTF-8 comma-separated values with a header row and LF line endings. Rows are in NCT-number order. Each area's
`data-dictionary.md` defines every column.

- `nct_id`, `title`, `overall_status`, `phase`.
- `why_stopped`: the sponsor's stated stop reason, as the registry gives it. It is empty when the sponsor gave
  none.
- `stop_reason_category`, `stop_reason_categories`, `stop_reason_rules_version`: the codes below.
- `lead_sponsor`, `lead_sponsor_class`.
- `start_date`, `start_date_type`, `completion_date`, `completion_date_type`.
- `enrollment`, `enrollment_type`.
- `conditions`, `interventions`: lists joined with `" | "`.
- `has_results`.
- `study_url`, `indication`, `as_of`.

Because the order is fixed, two revisions can be compared row by row. Their differences come from changes in
the registry, or from a new rules version, which every row names. Rows still change between revisions: a newly
stopped trial is added, and a trial whose registry record changes can leave an area. Key on `nct_id`, not on
row position.

## Stop-reason codes

The codes come from fixed rules: regular expressions over the sponsor's words in `why_stopped`, read one clause
at a time. The same text always gets the same code.
- `stop_reason_category` is the first category, in the order below, that the rules match.
- `stop_reason_categories` lists every match.
- A reason the sponsor names only to deny it ("not related to any safety concern") does not count.

The codes are a reading aid. `why_stopped` stays in every row as the evidence, so check a code against its text
before relying on it.

| Code | Category | Rows coded with it | Rows where the rules match it |
|---|---|---|---|
| `safety` | Safety or toxicity | 194 | 194 |
| `efficacy` | Efficacy or futility | 504 | 521 |
| `covid19` | COVID-19 | 185 | 188 |
| `drug_supply` | Drug or device supply | 120 | 133 |
| `regulatory_ethics` | Regulatory or ethics | 175 | 188 |
| `enrollment` | Enrollment or recruitment | 1,812 | 1,906 |
| `external_evidence` | Outside evidence or landscape | 134 | 233 |
| `funding` | Funding | 578 | 691 |
| `investigator_site` | Investigator or site | 415 | 517 |
| `design_operational` | Design, feasibility or operations | 219 | 341 |
| `objectives_met` | Objectives met or enough data | 30 | 39 |
| `monitoring_committee` | Monitoring committee | 25 | 81 |
| `sponsor_business` | Sponsor or business decision | 1,095 | 1,310 |
| `not_started` | Never started | 237 | 369 |
| `unclassified` | A stated reason no rule matches | 1,024 | |
| `not_stated` | No stated reason | 754 | |

The counts are rows across all 12 areas in this revision. Each area's data dictionary defines every category
and gives that area's coverage.

## What the feed changes in the registry's data

`NOTICE.md` lists every change, and each area's data dictionary repeats the list. In short:
- the feed keeps only the fields above, for trials with those three statuses;
- rows are sorted by NCT number;
- text is cleaned up in documented ways (Unicode normalization, plain quotes and dashes, whitespace collapsed);
- lists are joined, with repeats removed;
- the stop-reason codes, the study link, the area and the date are added.

Nothing else is changed, and nothing is inferred.

## Not included

- **Protocol change history.** ClinicalTrials.gov answered the feed's requests for it with HTTP 403 from
  2026-10-08, and the feed does not work around a refusal.
- **Patient-level data of any kind.** Rows are trial-level registry facts. The registry's public sponsor and
  stop-reason fields can name an individual. In this revision two trials have a person as lead sponsor
  (class `INDIV`), and a few stop reasons name an investigator, as the registry shows them.

## Use

Research and informational use only. Not clinical decision support, and not a basis for diagnosis, treatment or
any patient-care decision. Each row reflects the public registry record as of its `as_of` date, and
ClinicalTrials.gov may update, correct or withdraw records after that date.

Source: ClinicalTrials.gov, the clinical study registry of the U.S. National Library of Medicine
(https://clinicaltrials.gov).

Questions: trevor@trevorobeyinc.com · https://trevorobeyinc.com

---

Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company.
