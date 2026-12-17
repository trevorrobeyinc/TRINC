# Trial Graveyard Feed v1.1: data dictionary

**Area:** amyotrophic lateral sclerosis (ClinicalTrials.gov condition query "amyotrophic lateral sclerosis")

**Data processed:** 2026-12-16. Records retrieved from the ClinicalTrials.gov API v2 at 2026-12-17T02:11:29.398Z (UTC).

One row per study that ClinicalTrials.gov lists as terminated, withdrawn or suspended for this condition
query, in NCT-number order. Every value is rendered by code from the registry's own record (no language
model is involved), and every row resolves to https://clinicaltrials.gov/study/<nct_id>. The source is
public, and the feed carries no patient-level data.

This is the free sample: the first 5 rows of this area's full register, in the
same order and the identical schema.

## register-sample.csv

UTF-8 comma-separated values with a header row and LF line endings. A field is quoted when it holds a
comma or a quotation mark, and a quotation mark inside it is doubled, as RFC 4180 describes. No value
holds a line break.

| Column | Description |
|---|---|
| nct_id | The ClinicalTrials.gov identifier: the key of every file. |
| title | The study's brief title; its NCT number when the registry gives none. |
| overall_status | TERMINATED, WITHDRAWN or SUSPENDED, as the registry states it. |
| phase | The study's phase or phases, joined with "/" (for example PHASE2/PHASE3). NA means the registry marks the phase not applicable; empty means it gives none. |
| why_stopped | The sponsor's stop reason as the registry states it, after the text clean-up under "Changes made to the registry data". Empty when the sponsor gave none. |
| stop_reason_category | One code for the stop reason: the first category in the order of the table under "Stop-reason codes" that the rules match. not_stated when why_stopped is empty; unclassified when no rule matches. |
| stop_reason_categories | Every category the rules match, in that order, joined with " \| ". The same value as stop_reason_category when that is not_stated or unclassified. |
| stop_reason_rules_version | The version of the rules that produced both codes (1.0). Codes are comparable only within one version. |
| lead_sponsor | The lead sponsor's name, as registered. |
| lead_sponsor_class | The registry's class for the lead sponsor: INDUSTRY, NIH, FED, OTHER_GOV, INDIV, NETWORK, AMBIG, OTHER, UNKNOWN. |
| start_date | The study start date as registered: YYYY-MM or YYYY-MM-DD. |
| start_date_type | ACTUAL or ESTIMATED; empty when the registry gives no type. |
| completion_date | The study completion date as registered: YYYY-MM or YYYY-MM-DD. |
| completion_date_type | ACTUAL or ESTIMATED; empty when the registry gives no type. |
| enrollment | The enrollment count as registered; empty when the registry gives none. |
| enrollment_type | ACTUAL or ESTIMATED; empty when the registry gives no type. |
| conditions | The study's registered conditions, joined with " \| ". |
| interventions | The study's registered interventions, each written TYPE: name (for example DRUG: Placebo), joined with " \| ". |
| has_results | true when the registry holds posted results for the study, false when it does not. |
| study_url | https://clinicaltrials.gov/study/<nct_id> |
| indication | The condition query this file was built from. |
| as_of | The date the data were processed. |

**Trials in more than one area.** A trial whose conditions match more than one area's query appears in
each of those areas' files. nct_id is unique within one area's file, not across areas: deduplicate on
nct_id when you combine areas.

## citation-index-sample.csv

| Column | Description |
|---|---|
| identifier_type | Always NCT. |
| identifier | The NCT number. |
| source_database | ClinicalTrials.gov. |
| nct_id | The key back to register-sample.csv. |
| context | overall_status, then the sponsor's stop reason when one is stated. |

Every nct_id in register-sample.csv appears exactly once in citation-index-sample.csv, and the reverse.

## Stop-reason codes (rules version 1.0)

The codes come from fixed rules: regular expressions over the sponsor's words in why_stopped, read one
clause at a time (overall_status matters for one rule only). No language model is involved, so the same
text always gets the same code. A reason the sponsor names only to deny it ("not related to any safety
concern") does not count. The codes are a reading aid: the sponsor's words stay in why_stopped as the
evidence, so check a code against its text before relying on it.

| Code | Category | Meaning |
|---|---|---|
| safety | Safety or toxicity | Adverse events, toxicity, deaths, poor tolerability, or an unfavourable benefit-risk balance. |
| efficacy | Efficacy or futility | Lack of efficacy, futility, a missed primary endpoint, a low probability of success or an interim-analysis decision; in rare cases a positive result. |
| covid19 | COVID-19 | The COVID-19 pandemic or the measures taken against it. |
| drug_supply | Drug or device supply | The study drug, device or comparator became unavailable: supply, manufacturing, shortage or expiry. |
| regulatory_ethics | Regulatory or ethics | A regulator, ethics committee or IRB action (including a clinical hold), an approval, compliance or inspection issue, or an ethical concern. |
| enrollment | Enrollment or recruitment | Recruitment or accrual fell short: slow or low enrollment, too few eligible participants, or none enrolled in a trial that tried to enroll. |
| external_evidence | Outside evidence or landscape | Evidence or events from outside the trial: results of other studies, a new standard of care or guideline, a competing approval, or a changed treatment landscape. |
| funding | Funding | Lack or loss of funding, budget or financial support. |
| investigator_site | Investigator or site | The principal investigator left, retired, died or decided to stop; a site closed or dropped out; or study staff were lost. |
| design_operational | Design, feasibility or operations | Problems with the study design or protocol, feasibility, logistics, resources, data or technical issues. |
| objectives_met | Objectives met or enough data | The study no longer needed to continue: it met its objectives, completed as planned, or already had enough participants or data. |
| monitoring_committee | Monitoring committee | An oversight committee recommended or decided the stop: a data monitoring committee (DSMB, DMC or IDMC), a safety or scientific review committee, a protocol review and monitoring committee, or a steering committee. Any grounds the text states carry their own codes. |
| sponsor_business | Sponsor or business decision | A sponsor or company decision: strategy or portfolio prioritisation, commercial reasons, an acquisition, merger, licensing change or company closure, or an administrative or organisational reason. |
| not_started | Never started | The text says only that the study never started, opened or enrolled anyone; for a WITHDRAWN trial, which by definition enrolled no one, a statement that no one enrolled is coded here. |
| not_stated | (none) | The sponsor gave no stop reason; why_stopped is empty. |
| unclassified | (none) | The sponsor gave a reason that no rule matches. |

In this area's full register, 83 of the 105 trials with a stated reason carry a code (79%); 22 are unclassified, and 11 state no reason.

## Source, and changes made to the registry data

Source: ClinicalTrials.gov, the clinical study registry of the U.S. National Library of Medicine (https://clinicaltrials.gov).
Data processed 2026-12-16; records retrieved from the ClinicalTrials.gov API v2 at 2026-12-17T02:11:29.398Z (UTC), with the
condition query "amyotrophic lateral sclerosis" and the statuses TERMINATED, WITHDRAWN and SUSPENDED.

The feed changes the registry's data in these ways, and no others:

- **Selection.** Only the fields listed above, for studies with one of those three statuses. A study the
  registry returned twice is kept once.
- **Order.** Rows are sorted by nct_id.
- **Text.** Every text value is Unicode-normalized (NFC); curly quotes, dashes and the ellipsis character
  become their plain ASCII forms (' " - ...); any run of whitespace, line breaks included, becomes one
  space; control and zero-width characters are removed. Backslashes the registry puts before some
  characters in its text (as in \< or \[) are kept as returned.
- **Lists.** Phases are joined with "/". Conditions and interventions are joined with " | " in the
  registry's order, with repeats removed (letter case ignored, first spelling kept), so an intervention
  listed once per arm appears once. An intervention is written TYPE: name. A "|" inside one name
  becomes "/", so " | " only ever separates items.
- **Added.** stop_reason_category, stop_reason_categories and stop_reason_rules_version are derived from
  why_stopped by the rules above; study_url, indication and as_of are added by the feed; and a study the
  registry gives no brief title gets its NCT number as its title.

Protocol change history is not included: ClinicalTrials.gov answered the feed's requests for it with
HTTP 403 from 2026-10-08, and the feed does not work around a refusal.

---

Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company.
