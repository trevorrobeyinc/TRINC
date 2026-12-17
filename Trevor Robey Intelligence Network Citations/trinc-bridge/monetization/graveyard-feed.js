"use strict";

// graveyard-feed.js: renders the Trial Graveyard Feed, version 1.1 (2026-12-16): one therapeutic
// area's register of stopped ClinicalTrials.gov trials, from the records
// ../mcp/ctgov-supplemental/ctgov-supplemental.js returns with `feedFields: true`. Deterministic: no
// model, no network and no clock (the caller passes every date), so the same records always render
// the same bytes.
//
// v1.1 replaced the v1.0 renderer in this file, in place: the feed has one renderer. v1.0 is at
// commit 9b4a4183. What changed:
//   - The five protocol-churn columns are gone. They were empty or UNKNOWN on every row, because
//     ClinicalTrials.gov answered every change-history request with HTTP 403 from 2026-10-08, and the
//     builder no longer makes the request.
//   - Rows are in NCT-number order, so the free sample (the first rows) is the same from one build to
//     the next instead of following the order the registry happened to return.
//   - Registry fields from the same search call: lead sponsor and its class, start and completion
//     dates with their types, enrollment and its type, conditions, interventions and has_results.
//   - A coded stop reason (../mcp/ctgov-supplemental/stop-reason-category.js), with the sponsor's
//     text kept beside it as the evidence.
//   - Text stays UTF-8. v1.0 deleted every non-ASCII character, which would cut every accented letter
//     out of a sponsor's name; v1.1 changes only what the dictionary lists under "Source, and changes
//     made to the registry data".
// Both tiers come from one sorted list, so the free sample is a prefix of the paid register by
// construction, and the dictionary each tier ships names only that tier's own files.

const {
  classifyStopReason,
  STOP_REASON_RULES_VERSION,
  STOP_REASON_CATEGORIES,
  CATEGORY_IDS,
  NOT_STATED,
  UNCLASSIFIED,
} = require("../mcp/ctgov-supplemental/stop-reason-category.js");

const FEED_VERSION = "1.1";
const LIST_SEPARATOR = " | ";
const SAMPLE_ROWS_DEFAULT = 5;
const SAMPLE_ROWS_MAX = 50;

const REGISTER_COLUMNS = Object.freeze([
  "nct_id", "title", "overall_status", "phase", "why_stopped",
  "stop_reason_category", "stop_reason_categories", "stop_reason_rules_version",
  "lead_sponsor", "lead_sponsor_class",
  "start_date", "start_date_type", "completion_date", "completion_date_type",
  "enrollment", "enrollment_type",
  "conditions", "interventions", "has_results",
  "study_url", "indication", "as_of",
]);
const CITATION_COLUMNS = Object.freeze(["identifier_type", "identifier", "source_database", "nct_id", "context"]);

const FEED_FILES = Object.freeze({
  paid: Object.freeze({
    register: "register.csv",
    citations: "citation-index.csv",
    dictionary: "data-dictionary.md",
  }),
  free: Object.freeze({
    register: "register-sample.csv",
    citations: "citation-index-sample.csv",
    dictionary: "data-dictionary.md",
    notice: "SAMPLE-NOTICE.md",
  }),
});

// The registry's own vocabularies, as the dictionary documents them. A build counts every value it
// ships, so a value outside these lists shows up in summary.json instead of contradicting the copy.
const SPONSOR_CLASSES = Object.freeze(["INDUSTRY", "NIH", "FED", "OTHER_GOV", "INDIV", "NETWORK", "AMBIG", "OTHER", "UNKNOWN"]);
const DATE_TYPES = Object.freeze(["ACTUAL", "ESTIMATED"]);

const ENTITY_DISCLOSURE =
  "Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company.";
const SOURCE_LINE =
  "Source: ClinicalTrials.gov, the clinical study registry of the U.S. National Library of Medicine (https://clinicaltrials.gov).";

// Built from character codes so this file stays ASCII.
const ch = (...codes) => String.fromCharCode(...codes);
const SINGLE_QUOTES = new RegExp(`[${ch(0x2018, 0x2019, 0x201a, 0x201b, 0x2032)}]`, "g");
const DOUBLE_QUOTES = new RegExp(`[${ch(0x201c, 0x201d, 0x201e, 0x201f, 0x2033)}]`, "g");
const DASHES = new RegExp(`[${ch(0x2010)}-${ch(0x2015)}${ch(0x2212)}]`, "g");
const ELLIPSIS = new RegExp(ch(0x2026), "g");
// Control characters, and the invisible format characters (zero-width space and joiners, word joiner).
const INVISIBLE = new RegExp(`[${ch(0)}-${ch(0x1f)}${ch(0x7f)}-${ch(0x9f)}${ch(0x200b)}-${ch(0x200d)}${ch(0x2060)}]`, "g");

// The one text clean-up the feed applies, documented word for word in the dictionary: Unicode NFC;
// curly quotes, dashes and the ellipsis character to their ASCII forms; any run of whitespace (line
// breaks and non-breaking spaces included) to one space; control and zero-width characters removed.
function normalizeText(value) {
  if (value == null) return "";
  return String(value)
    .normalize("NFC")
    .replace(SINGLE_QUOTES, "'")
    .replace(DOUBLE_QUOTES, '"')
    .replace(DASHES, "-")
    .replace(ELLIPSIS, "...")
    .replace(/\s+/g, " ")
    .replace(INVISIBLE, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

// RFC 4180: quote a field that holds a comma, a quote or a line break, doubling inner quotes.
function csvField(value) {
  const s = value == null ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvLines(rows) {
  return rows.map((row) => row.map(csvField).join(",")).join("\n") + "\n";
}

// One record per NCT number, in NCT-number order. NCT numbers are "NCT" plus eight digits, so a plain
// string comparison is the numeric order.
function sortedUniqueRecords(records) {
  const byId = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    const id = record && typeof record.nctId === "string" ? record.nctId.trim() : "";
    if (!id || byId.has(id)) continue;
    byId.set(id, record);
  }
  return [...byId.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((id) => byId.get(id));
}

function clampSampleRows(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return SAMPLE_ROWS_DEFAULT;
  return Math.min(Math.max(n, 1), SAMPLE_ROWS_MAX);
}

function emptyStopReasonStats() {
  const zero = () => Object.fromEntries(CATEGORY_IDS.map((id) => [id, 0]));
  return {
    rules_version: STOP_REASON_RULES_VERSION,
    stated: 0,
    not_stated: 0,
    coded: 0,
    unclassified: 0,
    coverage_pct: null,
    primary: zero(),
    any: zero(),
  };
}

function countInto(counts, value) {
  const key = value || "(empty)";
  counts[key] = (counts[key] || 0) + 1;
}

// One register row, its citation row and what it adds to the build's counts.
function renderRecord(record, context, tally) {
  const registry = record.registry;
  if (!registry || typeof registry !== "object") {
    // Fail closed: a record fetched without `feedFields: true` has no registry values, and rendering it
    // would ship empty sponsor and date columns that look like the registry's own blanks.
    throw new Error(`record ${record.nctId} has no registry fields; build the fetcher with feedFields: true`);
  }
  const nctId = record.nctId.trim();
  const status = normalizeText(record.status);
  const whyStopped = normalizeText(record.whyStopped);
  const code = classifyStopReason(whyStopped, { status });

  // " | " separates list items, so a "|" inside one item becomes "/" (the registry names one device
  // "TRANBERG(R)|Thermal Therapy System"); the dictionary's "Lists" bullet says so. Repeats are removed
  // after normalization as well as in the connector, because normalizing can make two spellings one.
  const listItem = (item) => {
    const value = normalizeText(item);
    if (!value.includes("|")) return value;
    tally.list_pipes_replaced += 1;
    return value.replace(/\|/g, "/");
  };
  const uniqueItems = (items) => {
    const seen = new Set();
    return items.filter((item) => {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const conditions = uniqueItems((Array.isArray(registry.conditions) ? registry.conditions : []).map(listItem));
  const interventions = uniqueItems((Array.isArray(registry.interventions) ? registry.interventions : [])
    .map((item) => {
      const type = listItem(item && item.type);
      const name = listItem(item && item.name);
      return type && name ? `${type}: ${name}` : type || name;
    }));

  const sponsorClass = normalizeText(registry.leadSponsorClass);
  const startDateType = normalizeText(registry.startDateType);
  const completionDateType = normalizeText(registry.completionDateType);
  const enrollmentType = normalizeText(registry.enrollmentType);
  countInto(tally.lead_sponsor_class, sponsorClass);
  countInto(tally.date_types, startDateType);
  countInto(tally.date_types, completionDateType);
  countInto(tally.enrollment_types, enrollmentType);
  if (registry.hasResults === true) tally.has_results += 1;

  const stats = tally.stop_reason;
  if (code.category === NOT_STATED) {
    stats.not_stated += 1;
  } else {
    stats.stated += 1;
    if (code.category === UNCLASSIFIED) {
      stats.unclassified += 1;
    } else {
      stats.coded += 1;
      stats.primary[code.category] += 1;
      for (const id of code.categories) stats.any[id] += 1;
    }
  }

  const register = [
    nctId,
    normalizeText(record.title) || nctId,
    status,
    normalizeText(record.phase),
    whyStopped,
    code.category,
    code.categories.length ? code.categories.join(LIST_SEPARATOR) : code.category,
    code.version,
    normalizeText(registry.leadSponsor),
    sponsorClass,
    normalizeText(registry.startDate),
    startDateType,
    normalizeText(registry.completionDate),
    completionDateType,
    Number.isFinite(registry.enrollmentCount) ? String(registry.enrollmentCount) : "",
    enrollmentType,
    conditions.join(LIST_SEPARATOR),
    interventions.join(LIST_SEPARATOR),
    registry.hasResults === true ? "true" : registry.hasResults === false ? "false" : "",
    `https://clinicaltrials.gov/study/${nctId}`,
    context.indication,
    context.asOf,
  ];
  const citation = ["NCT", nctId, "ClinicalTrials.gov", nctId, whyStopped ? `${status}: ${whyStopped}` : status];
  return { register, citation };
}

function codeTableLines() {
  return [
    "| Code | Category | Meaning |",
    "|---|---|---|",
    ...STOP_REASON_CATEGORIES.map((c) => `| ${c.id} | ${c.label} | ${c.description} |`),
    `| ${NOT_STATED} | (none) | The sponsor gave no stop reason; why_stopped is empty. |`,
    `| ${UNCLASSIFIED} | (none) | The sponsor gave a reason that no rule matches. |`,
  ];
}

function coverageSentence(stats) {
  const pct = stats.coverage_pct === null ? "n/a" : `${stats.coverage_pct}%`;
  return `In this area's full register, ${stats.coded} of the ${stats.stated} trials with a stated reason carry a ` +
    `code (${pct}); ${stats.unclassified} are ${UNCLASSIFIED}, and ${stats.not_stated} state no reason.`;
}

function renderDataDictionary(opts) {
  const free = opts.tier === "free";
  const files = free ? FEED_FILES.free : FEED_FILES.paid;
  const { indication, asOf, retrievedAt, stats } = opts;
  return [
    `# Trial Graveyard Feed v${FEED_VERSION}: data dictionary`,
    "",
    `**Area:** ${indication} (ClinicalTrials.gov condition query "${indication}")`,
    "",
    `**Data processed:** ${asOf}. Records retrieved from the ClinicalTrials.gov API v2 at ${retrievedAt} (UTC).`,
    "",
    "One row per study that ClinicalTrials.gov lists as terminated, withdrawn or suspended for this condition",
    "query, in NCT-number order. Every value is rendered by code from the registry's own record (no language",
    "model is involved), and every row resolves to https://clinicaltrials.gov/study/<nct_id>. The source is",
    "public, and the feed carries no patient-level data.",
    "",
    ...(free
      ? [
        `This is the free sample: the first ${opts.rows} row${opts.rows === 1 ? "" : "s"} of this area's full register, in the`,
        "same order and the identical schema.",
        "",
      ]
      : []),
    `## ${files.register}`,
    "",
    "UTF-8 comma-separated values with a header row and LF line endings. A field is quoted when it holds a",
    "comma or a quotation mark, and a quotation mark inside it is doubled, as RFC 4180 describes. No value",
    "holds a line break.",
    "",
    "| Column | Description |",
    "|---|---|",
    "| nct_id | The ClinicalTrials.gov identifier: the key of every file. |",
    "| title | The study's brief title; its NCT number when the registry gives none. |",
    "| overall_status | TERMINATED, WITHDRAWN or SUSPENDED, as the registry states it. |",
    "| phase | The study's phase or phases, joined with \"/\" (for example PHASE2/PHASE3). NA means the registry marks the phase not applicable; empty means it gives none. |",
    "| why_stopped | The sponsor's stop reason as the registry states it, after the text clean-up under \"Changes made to the registry data\". Empty when the sponsor gave none. |",
    "| stop_reason_category | One code for the stop reason: the first category in the order of the table under \"Stop-reason codes\" that the rules match. not_stated when why_stopped is empty; unclassified when no rule matches. |",
    "| stop_reason_categories | Every category the rules match, in that order, joined with \" \\| \". The same value as stop_reason_category when that is not_stated or unclassified. |",
    `| stop_reason_rules_version | The version of the rules that produced both codes (${STOP_REASON_RULES_VERSION}). Codes are comparable only within one version. |`,
    "| lead_sponsor | The lead sponsor's name, as registered. |",
    `| lead_sponsor_class | The registry's class for the lead sponsor: ${SPONSOR_CLASSES.join(", ")}. |`,
    "| start_date | The study start date as registered: YYYY-MM or YYYY-MM-DD. |",
    `| start_date_type | ${DATE_TYPES.join(" or ")}; empty when the registry gives no type. |`,
    "| completion_date | The study completion date as registered: YYYY-MM or YYYY-MM-DD. |",
    `| completion_date_type | ${DATE_TYPES.join(" or ")}; empty when the registry gives no type. |`,
    "| enrollment | The enrollment count as registered; empty when the registry gives none. |",
    `| enrollment_type | ${DATE_TYPES.join(" or ")}; empty when the registry gives no type. |`,
    "| conditions | The study's registered conditions, joined with \" \\| \". |",
    "| interventions | The study's registered interventions, each written TYPE: name (for example DRUG: Placebo), joined with \" \\| \". |",
    "| has_results | true when the registry holds posted results for the study, false when it does not. |",
    "| study_url | https://clinicaltrials.gov/study/<nct_id> |",
    "| indication | The condition query this file was built from. |",
    "| as_of | The date the data were processed. |",
    "",
    "**Trials in more than one area.** A trial whose conditions match more than one area's query appears in",
    "each of those areas' files. nct_id is unique within one area's file, not across areas: deduplicate on",
    "nct_id when you combine areas.",
    "",
    `## ${files.citations}`,
    "",
    "| Column | Description |",
    "|---|---|",
    "| identifier_type | Always NCT. |",
    "| identifier | The NCT number. |",
    "| source_database | ClinicalTrials.gov. |",
    `| nct_id | The key back to ${files.register}. |`,
    "| context | overall_status, then the sponsor's stop reason when one is stated. |",
    "",
    `Every nct_id in ${files.register} appears exactly once in ${files.citations}, and the reverse.`,
    "",
    `## Stop-reason codes (rules version ${STOP_REASON_RULES_VERSION})`,
    "",
    "The codes come from fixed rules: regular expressions over the sponsor's words in why_stopped, read one",
    "clause at a time (overall_status matters for one rule only). No language model is involved, so the same",
    "text always gets the same code. A reason the sponsor names only to deny it (\"not related to any safety",
    "concern\") does not count. The codes are a reading aid: the sponsor's words stay in why_stopped as the",
    "evidence, so check a code against its text before relying on it.",
    "",
    ...codeTableLines(),
    "",
    coverageSentence(stats),
    "",
    "## Source, and changes made to the registry data",
    "",
    SOURCE_LINE,
    `Data processed ${asOf}; records retrieved from the ClinicalTrials.gov API v2 at ${retrievedAt} (UTC), with the`,
    `condition query "${indication}" and the statuses TERMINATED, WITHDRAWN and SUSPENDED.`,
    "",
    "The feed changes the registry's data in these ways, and no others:",
    "",
    "- **Selection.** Only the fields listed above, for studies with one of those three statuses. A study the",
    "  registry returned twice is kept once.",
    "- **Order.** Rows are sorted by nct_id.",
    "- **Text.** Every text value is Unicode-normalized (NFC); curly quotes, dashes and the ellipsis character",
    "  become their plain ASCII forms (' \" - ...); any run of whitespace, line breaks included, becomes one",
    "  space; control and zero-width characters are removed. Backslashes the registry puts before some",
    "  characters in its text (as in \\< or \\[) are kept as returned.",
    "- **Lists.** Phases are joined with \"/\". Conditions and interventions are joined with \" | \" in the",
    "  registry's order, with repeats removed (letter case ignored, first spelling kept), so an intervention",
    "  listed once per arm appears once. An intervention is written TYPE: name. A \"|\" inside one name",
    "  becomes \"/\", so \" | \" only ever separates items.",
    "- **Added.** stop_reason_category, stop_reason_categories and stop_reason_rules_version are derived from",
    "  why_stopped by the rules above; study_url, indication and as_of are added by the feed; and a study the",
    "  registry gives no brief title gets its NCT number as its title.",
    "",
    "Protocol change history is not included: ClinicalTrials.gov answered the feed's requests for it with",
    "HTTP 403 from 2026-10-08, and the feed does not work around a refusal.",
    "",
    "---",
    "",
    ENTITY_DISCLOSURE,
    "",
  ].join("\n");
}

function renderSampleNotice(opts) {
  const { indication, asOf, sampleTotal, fullTotal, eligibleTotal, censusComplete, stats } = opts;
  const pct = stats.coverage_pct === null ? "n/a" : `${stats.coverage_pct}%`;
  return [
    `# Free sample: Trial Graveyard Feed v${FEED_VERSION} (${indication})`,
    "",
    `This sample holds the first ${sampleTotal} of the ${fullTotal} stopped trials in the ${indication} register, in`,
    `NCT-number order, processed ${asOf}, in the same schema as the full register, so you can check the data and`,
    "the format before you buy.",
    "",
    censusComplete === true
      ? `The full register is **complete** for the ClinicalTrials.gov condition query "${indication}": all ` +
        `${fullTotal} of the ${eligibleTotal} terminated, withdrawn and suspended trials the registry counted.`
      : `The full register holds ${fullTotal} of the ${eligibleTotal === null || eligibleTotal === undefined ? "(uncounted)" : eligibleTotal} ` +
        `terminated, withdrawn and suspended trials the registry counted for the condition query "${indication}". ` +
        "This build is a **PARTIAL** retrieval, not a census.",
    "",
    `**Stop-reason codes.** In the full register, ${stats.coded} of the ${stats.stated} trials with a stated reason`,
    `carry a code (${pct}, rules version ${STOP_REASON_RULES_VERSION}). data-dictionary.md lists the codes and every`,
    "change the feed makes to the registry's data.",
    "",
    "**Condition search is term-based.** A different name for the same condition returns a different set",
    "(measured 2026-07-30: \"NSCLC\" returned 1,401 records where \"non-small cell lung cancer\" returned 1,391).",
    "Completeness above is for the term queried, not for every way the condition can be named.",
    "",
    `${SOURCE_LINE} Every row resolves to a public ClinicalTrials.gov record; the feed carries no patient-level data.`,
    "",
    "---",
    "",
    ENTITY_DISCLOSURE,
    "",
  ].join("\n");
}

// buildTrialGraveyardFeed(records, opts) -> { paid, free, summary }
//   records: ctgov-supplemental census records fetched with `feedFields: true`.
//   opts.indication: the condition query. opts.asOf: YYYY-MM-DD, the processing date.
//   opts.retrievedAt: when the records were retrieved (ISO 8601). opts.sampleRows: free-tier rows (1-50).
//   opts.census: { eligibleTotal, complete, pagesWalked, droppedNoNct, droppedDuplicate, fetchError }.
function buildTrialGraveyardFeed(records, opts = {}) {
  const indication = normalizeText(opts.indication);
  const asOf = String(opts.asOf || "").trim();
  const retrievedAt = String(opts.retrievedAt || "").trim();
  if (!indication) throw new Error("indication is required");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error(`asOf must be YYYY-MM-DD, got "${asOf}"`);
  // The dictionary labels this time UTC, so only a UTC ISO 8601 time is accepted.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(retrievedAt)) {
    throw new Error(`retrievedAt must be an ISO 8601 UTC time ending in Z, got "${retrievedAt}"`);
  }
  const sampleRows = clampSampleRows(opts.sampleRows);
  const census = opts.census || {};
  const eligibleTotal = Number.isFinite(census.eligibleTotal) ? census.eligibleTotal : null;

  const tally = {
    stop_reason: emptyStopReasonStats(),
    lead_sponsor_class: {},
    date_types: {},
    enrollment_types: {},
    has_results: 0,
    list_pipes_replaced: 0,
  };
  const context = { indication, asOf };
  const rendered = sortedUniqueRecords(records).map((record) => renderRecord(record, context, tally));
  const stats = tally.stop_reason;
  stats.coverage_pct = stats.stated ? Math.round((stats.coded / stats.stated) * 1000) / 10 : null;

  const total = rendered.length;
  const sample = rendered.slice(0, sampleRows);
  const censusComplete = census.complete === true;
  const dictionaryOpts = { indication, asOf, retrievedAt, stats };

  const paid = {
    [FEED_FILES.paid.register]: csvLines([REGISTER_COLUMNS, ...rendered.map((r) => r.register)]),
    [FEED_FILES.paid.citations]: csvLines([CITATION_COLUMNS, ...rendered.map((r) => r.citation)]),
    [FEED_FILES.paid.dictionary]: renderDataDictionary({ ...dictionaryOpts, tier: "paid", rows: total }),
  };
  const free = {
    [FEED_FILES.free.register]: csvLines([REGISTER_COLUMNS, ...sample.map((r) => r.register)]),
    [FEED_FILES.free.citations]: csvLines([CITATION_COLUMNS, ...sample.map((r) => r.citation)]),
    [FEED_FILES.free.dictionary]: renderDataDictionary({ ...dictionaryOpts, tier: "free", rows: sample.length }),
    [FEED_FILES.free.notice]: renderSampleNotice({
      indication, asOf, sampleTotal: sample.length, fullTotal: total, eligibleTotal, censusComplete, stats,
    }),
  };

  const summary = {
    feed_version: FEED_VERSION,
    condition: indication,
    as_of: asOf,
    retrieved_at: retrievedAt,
    census: {
      eligible_total: eligibleTotal,
      complete: censusComplete,
      pages_walked: Number.isFinite(census.pagesWalked) ? census.pagesWalked : null,
      dropped_no_nct: Number.isFinite(census.droppedNoNct) ? census.droppedNoNct : null,
      dropped_duplicate: Number.isFinite(census.droppedDuplicate) ? census.droppedDuplicate : null,
      fetch_error: census.fetchError === true,
    },
    paid: { total, no_reason_count: stats.not_stated, files: Object.keys(paid) },
    free: { total: sample.length, sample_rows: sampleRows, order: "nct_id ascending", files: Object.keys(free) },
    stop_reason: stats,
    lead_sponsor_class: tally.lead_sponsor_class,
    date_types: tally.date_types,
    enrollment_types: tally.enrollment_types,
    has_results: tally.has_results,
    list_pipes_replaced: tally.list_pipes_replaced,
    protocol_history: "not requested (ClinicalTrials.gov answered with HTTP 403 from 2026-10-08)",
  };
  return { paid, free, summary };
}

module.exports = {
  buildTrialGraveyardFeed,
  normalizeText,
  csvField,
  sortedUniqueRecords,
  FEED_VERSION,
  LIST_SEPARATOR,
  REGISTER_COLUMNS,
  CITATION_COLUMNS,
  FEED_FILES,
  SPONSOR_CLASSES,
  DATE_TYPES,
  ENTITY_DISCLOSURE,
};
