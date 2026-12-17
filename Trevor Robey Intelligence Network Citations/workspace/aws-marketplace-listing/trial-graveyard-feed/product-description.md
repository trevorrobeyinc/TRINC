# Trial Graveyard Feed v1.1: listing copy for AWS Marketplace (Data as a Service)

> **Operator notes, not for buyers.** Only the fenced blocks below go into Partner Central.
>
> **Decided on 2026-12-16:**
> - Data as a Service on AWS Marketplace, as one product: all 12 areas at one price, with contract pricing.
> - The price is yours: decision sheet item 1, then `OFFERINGS.md`. Nothing on this page sets one.
>
> **No refresh schedule is promised** (decision sheet item 10). If you choose one, change these together:
> - this page;
> - the "How you receive it" section of `README.md`;
> - the `SCHEDULE` line of the copy check in `scripts/build-graveyard-feed.js`.
>
> **Where the numbers come from.** Every number here comes from `refresh-2026-12-16/`. All 12 of its areas pass
> the feed-refresh check:
> - each register has its `summary.json` row count, in NCT order, with each trial once;
> - the citation index matches the register one to one;
> - each free sample is the first rows of its paid files;
> - every file is present;
> - every list and stop-reason code is well formed;
> - no shipped file fails the shipment gate's licence check or holds a compound-database id.
>
> The same run checks this page, `README.md` and `NOTICE.md`: the entity disclosure verbatim, no price, no
> schedule, and the licence check.
>
> **What to upload** (DaaS `RUNBOOK.md`, step 3):
> - the 12 area folders of `refresh-2026-12-16/`;
> - at the top, this folder's `README.md` and `NOTICE.md`.
>
> Upload neither of these:
> - `refresh-2026-12-16/refresh.log`, which is the build's own record;
> - anything from `data/`, which is the 2026-07-30 build (v1.0, 6 areas).
>
> Each area's `free/` folder holds a 5-row sample (60 rows in all), in case the listing offers sample data.
>
> **Written for AWS Data Exchange and superseded:**
> - `UPLOAD-RUNBOOK.md`, `offers.md` and `LISTING-DRAFT-2026-10-20.md`;
> - the v1.0 staging folder `refresh-2026-10-21/`.
>
> **Contact.** The buyer texts give `trevor@trevorobeyinc.com`: `README.md`, `NOTICE.md`, the long description
> below and the DaaS `usage-instructions.md`. The October listing copy chose
> `support@trevorobeyinc.com` for the Support contact field, because AWS shows that address publicly and asks for a
> managed alias, not a personal inbox. Make the two agree before you submit.
>
> **After a later refresh,** run `scripts/refresh-graveyard-feeds.sh`, then update from the new `summary.json`
> files:
> - the tables in `README.md` and in the long description;
> - the dates in `README.md` and `NOTICE.md`.

---

## Product title

`Trial Graveyard Feed - Stopped Clinical Trials with Sponsor Stop Reasons` (72 characters)

## Short description (214 characters, plain ASCII)

```text
Stopped clinical trials (terminated, withdrawn, suspended) in 12 therapeutic areas from ClinicalTrials.gov, with the sponsor's stop reason where stated, a rule-based reason code, lead sponsor, dates and enrollment.
```

## Categories

Healthcare · Life Sciences

## Support contact

See the contact note above.

## Logo and images

They are drawn for this listing, in `01-brand-system/profile-images/`. Its `README.md` says where each one goes and
gives a title and a description for each listing image.
- Product logo: `aws-product-logo-640x320.png` (PNG, 640 x 320, transparent).
- Listing images, in this order: `aws-listing-1-what-it-is-1560x878.png`, `aws-listing-2-areas-1560x878.png` and
  `aws-listing-3-files-1560x878.png` (PNG, 1560 x 878, no transparency).
- The seller profile's logo, `aws-seller-logo-220x220.png`, goes in Partner Central's profile settings, not on the
  product.

The older `01-brand-system/logo-300x150-transparent-inc.png` is superseded (`01-brand-system/logo/README.md`).

## Data-handling disclosure

The DaaS data-handling disclosure is `../../../03-platforms/aws-marketplace-daas/data-handling.md`. The feed holds:
- no patient-level data and no personal health information;
- some individuals' names, as the public registry shows them. In v1.1, `lead_sponsor` names a person for two trials
  (class `INDIV`), and at least four stop reasons name a doctor.

So a sentence saying the feed holds no personal data at all would not be true.

---

## Long description (4,929 characters; Markdown; paste everything inside the fence)

```markdown
The Trial Graveyard Feed lists the clinical trials that ClinicalTrials.gov records as terminated, withdrawn or suspended, in 12 therapeutic areas. For each trial it gives:
- the sponsor's own stated reason for stopping, as the registry gives it, with the field left empty where the sponsor gave none;
- a stop-reason code derived from that text by fixed rules;
- the lead sponsor and its class, the start and completion dates, and the enrollment;
- the conditions and the interventions;
- whether results are posted;
- a link to the trial's ClinicalTrials.gov record.

Every value is rendered by code, from the registry's records or from the feed's own documented additions: no language model writes, summarizes or infers any of it. Use it to see which development paths others have already stopped, and the reasons they gave, before you fund, license or design a program in the same space.

### Coverage (revision processed 2026-12-16)

| Therapeutic area (condition query) | Stopped trials | Census | With a stated reason | Of those, coded |
|---|---|---|---|---|
| Alzheimer disease | 440 | complete | 378 (85.9%) | 318 (84.1%) |
| amyotrophic lateral sclerosis | 116 | complete | 105 (90.5%) | 83 (79.0%) |
| breast cancer | 2,052 | complete | 1,828 (89.1%) | 1,546 (84.6%) |
| glioblastoma | 395 | complete | 357 (90.4%) | 303 (84.9%) |
| idiopathic pulmonary fibrosis | 79 | complete | 72 (91.1%) | 65 (90.3%) |
| multiple sclerosis | 396 | complete | 339 (85.6%) | 286 (84.4%) |
| non-small cell lung cancer | 1,432 | complete | 1,282 (89.5%) | 1,114 (86.9%) |
| nonalcoholic steatohepatitis | 156 | complete | 143 (91.7%) | 130 (90.9%) |
| pancreatic cancer | 759 | complete | 705 (92.9%) | 595 (84.4%) |
| Parkinson disease | 426 | complete | 384 (90.1%) | 325 (84.6%) |
| prostate cancer | 1,066 | complete | 977 (91.7%) | 814 (83.3%) |
| sickle cell disease | 184 | complete | 177 (96.2%) | 144 (81.4%) |
| All 12 areas | 7,501 rows (7,058 distinct trials) | 12 of 12 complete | 6,747 (89.9%) | 5,723 (84.8%) |

"Complete" means the feed retrieved every terminated, withdrawn and suspended trial that ClinicalTrials.gov counted for that condition query on the processing date. The registry matches on condition terms, so:
- an area includes multi-condition and basket trials that list the term;
- a different name for the same disease can return a different set.

A trial that matches more than one area appears in each of those areas' files, so deduplicate on `nct_id` when you combine areas.

### What each area contains

- `register.csv`: one row per stopped trial, in 22 columns: the NCT number, title, status and phase; the stop reason and its codes; the sponsor, dates and enrollment; the conditions and interventions; the results flag; the study link, the area and the `as_of` date.
- `citation-index.csv`: the NCT provenance trail. Every `nct_id` in the register appears in it exactly once.
- `data-dictionary.md`: every column, the stop-reason codes, and every change the feed makes to the registry's data.

Rows are in NCT-number order, so two revisions can be compared row by row.

### Stop-reason codes

There are 14 categories, among them safety, efficacy, enrollment, funding and sponsor decisions. Fixed rules (rules version 1.0) assign them by reading the sponsor's own words, and a reason named only to deny it does not count. In this revision, 84.8% of the trials with a stated reason carry a code. The sponsor's text stays in every row as the evidence for its code.

### How you receive it

1. After you subscribe, choose Set up your account to register.
2. Your AWS account is then given read access to the feed's Amazon S3 bucket.

The bucket uses Requester Pays: your account pays the standard Amazon S3 request and data transfer charges for what it downloads. Each revision is a complete re-pull of every area, labelled with its `as_of` date.

### Data source and changes

Source: ClinicalTrials.gov, the clinical study registry of the U.S. National Library of Medicine. The feed changes the registry's data only in the ways its data dictionary and NOTICE list: the fields above, NCT-number order, documented text clean-up, joined lists without repeats, and the added codes, study link, area and date.

Protocol change history is not included. The feed holds trial-level facts only, with no patient-level data and no personal health information. It is not affiliated with, or endorsed by, ClinicalTrials.gov or the National Library of Medicine.

Research and informational use only. Not clinical decision support, and not for diagnosis, treatment or any patient-care decision. Each row reflects the public registry record as of its `as_of` date, and the registry may update or withdraw records afterwards.

Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company. Contact: trevor@trevorobeyinc.com · https://trevorobeyinc.com
```

---

## Words this listing must not use

- **A price, or a figure that reads as one.** The price is yours, in `OFFERINGS.md`.
- **A refresh schedule.** None is promised (decision sheet item 10).
- **"All" or "complete" without the condition-query qualifier.** Completeness holds for the term queried, not for
  every name of a disease.
- **The amendment-risk band or the protocol-churn columns.** Both were removed in v1.1.
- **Parquet, Athena-ready or Snowflake-ready.** None of these is built.
- **"No personal data".** The registry's public sponsor and stop-reason fields can name an individual. Say "no
  patient-level data".
