"use strict";

const test = require("node:test");
const assert = require("node:assert");
const {
  buildGraveyardFeed, renderSampleNotice, historyOutcome, FEED_FILES,
} = require("../trinc-bridge/monetization/graveyard-feed.js");

const SAMPLE = [
  { nctId: "NCT00000001", title: "Trial A", status: "TERMINATED", phase: "PHASE2",
    whyStopped: "Low accrual, and futility", changeSummary: { versions: 12, amended_modules: ["Eligibility", "Outcomes"], first: "2019-01-01", last: "2021-06-01" } },
  { nctId: "NCT00000002", title: "Trial B", status: "WITHDRAWN", phase: "PHASE3",
    whyStopped: "", changeSummary: { versions: 6, amended_modules: ["Arms"] } },
  { nctId: "NCT00000003", title: 'Trial "C"', status: "SUSPENDED", phase: "PHASE1",
    whyStopped: 'Sponsor said "pause", then resumed', changeSummary: { versions: 2, amended_modules: [] } },
  { nctId: "NCT00000004", title: "Trial D", status: "TERMINATED", phase: "PHASE2", whyStopped: "Safety — smart “quotes”" }, // non-ASCII -> sanitized, no history -> UNKNOWN
  { nctId: "NCT00000001", title: "DUPLICATE", status: "TERMINATED", phase: "PHASE2", whyStopped: "dup" }, // dedup
  { nctId: "", title: "no-nct", status: "TERMINATED" }, // dropped (no nctId)
];

function parseRows(csv) {
  return csv.trim().split("\n");
}

test("header + row count (dedup + drop no-nct)", () => {
  const f = buildGraveyardFeed(SAMPLE, { indication: "glioblastoma", asOf: "2026-06-19" });
  const rows = parseRows(f.feedCsv);
  assert.match(rows[0], /^nct_id,title,overall_status,phase,why_stopped/);
  assert.equal(rows.length, 1 + 4); // header + 4 unique valid trials
  assert.equal(f.summary.total, 4);
});

test("missing reason -> '(none stated by sponsor)'", () => {
  const f = buildGraveyardFeed(SAMPLE, { asOf: "2026-06-19" });
  assert.match(f.feedCsv, /\(none stated by sponsor\)/);
  assert.equal(f.summary.no_reason_count, 1);
});

test("per-trial amendment bands", () => {
  const f = buildGraveyardFeed(SAMPLE, {});
  assert.deepEqual(f.summary.band_counts, { HIGH: 1, MODERATE: 1, LOW: 1, UNKNOWN: 1 });
});

test("CSV escaping: comma field quoted; internal quotes doubled", () => {
  const f = buildGraveyardFeed(SAMPLE, {});
  // "Low accrual, and futility" must be quoted because it contains a comma
  assert.match(f.feedCsv, /"Low accrual, and futility"/);
  // 'Trial "C"' title -> doubled quotes inside quotes
  assert.match(f.feedCsv, /"Trial ""C"""/);
});

test("non-ASCII is sanitized to ASCII", () => {
  const f = buildGraveyardFeed(SAMPLE, {});
  // em dash -> hyphen, smart quotes -> ascii (value is CSV-escaped, so check the un-quoted prefix)
  assert.match(f.feedCsv, /Safety - smart/);
  assert.ok(!/[^\x00-\x7F]/.test(f.feedCsv), "feed CSV must be pure ASCII");
});

test("cross-file integrity: every nct in register is in citation-index", () => {
  const f = buildGraveyardFeed(SAMPLE, {});
  const regNcts = parseRows(f.feedCsv).slice(1).map((r) => r.split(",")[0]).sort();
  const citRows = parseRows(f.citationIndexCsv).slice(1);
  const citNcts = citRows.map((r) => r.split(",")[1]).sort(); // identifier column
  assert.deepEqual(regNcts, citNcts);
  assert.match(parseRows(f.citationIndexCsv)[0], /^identifier_type,identifier,source_database,nct_id,context/);
});

test("study_url + indication + as_of populated", () => {
  const f = buildGraveyardFeed(SAMPLE, { indication: "glioblastoma", asOf: "2026-06-19" });
  assert.match(f.feedCsv, /https:\/\/clinicaltrials\.gov\/study\/NCT00000001/);
  assert.match(f.feedCsv, /glioblastoma/);
  assert.match(f.feedCsv, /2026-06-19/);
});

test("empty input -> header only, total 0", () => {
  const f = buildGraveyardFeed([], { indication: "x", asOf: "y" });
  assert.equal(parseRows(f.feedCsv).length, 1);
  assert.equal(f.summary.total, 0);
});

// Generated copy of the v1.0 renderer. These strings were hand-corrected in the 2026-10-21 refresh
// staging folder (marker "copy corrected 2026-10-21") and are pinned here. Since v1.1 (2026-12-16) the
// feed build renders with trinc-bridge/mcp/ctgov-supplemental/trial-graveyard-feed.js instead (tests at
// the end of this file); these pin the v1.0 module for as long as it stays in the repo.
const REFUSED = { attempted: 40, succeeded: 0, firstError: "HTTP 403" };

const HISTORY_NOTE_REFUSED =
  "**Protocol-history columns.** `protocol_versions`, `most_amended_modules`, `history_first` and\n" +
  "`history_last` are empty, and `amendment_risk_band` is UNKNOWN, on every row of this revision.\n" +
  "Since 2026-10-08 ClinicalTrials.gov refuses the change-history endpoint (HTTP 403), and this\n" +
  "feed does not work around the refusal. The columns stay in the schema so that a later revision\n" +
  "can fill them without a schema change.\n";
const MULTI_AREA_NOTE =
  "**Trials in more than one area.** A trial whose conditions match more than one area's query\n" +
  "appears in each of those areas' files. `nct_id` is unique within one area's file, not across\n" +
  "areas: deduplicate on `nct_id` when you combine areas.\n";
const NOTICE_REFUSED =
  "Since 2026-10-08 ClinicalTrials.gov refuses the change-history endpoint (HTTP 403), so this " +
  "revision carries every trial and its stop reason with the churn columns empty; the feed does not " +
  "work around the refusal.";
const NOTICE_SAMPLED =
  "Protocol history must be fetched one trial at a time from ClinicalTrials.gov, so it is sampled " +
  "deliberately rather than run across the whole register";

function notice(overrides) {
  return renderSampleNotice({
    condition: "idiopathic pulmonary fibrosis", asOf: "2026-10-21", sampleTotal: 5, fullTotal: 78,
    eligibleTotal: 78, censusComplete: true, churnRows: 0, history: REFUSED, ...overrides,
  });
}

test("copy 1: the free dictionary documents the free files and says it is the sample", () => {
  const free = buildGraveyardFeed(SAMPLE, { tier: "free", history: REFUSED }).dataDictionaryMd;
  assert.match(free, /^## register-sample\.csv$/m);
  assert.match(free, /^## citation-index-sample\.csv$/m);
  assert.ok(free.includes("| nct_id | Foreign key back to register-sample.csv. |"));
  assert.ok(free.includes(
    "Cross-file integrity: every nct_id in register-sample.csv appears exactly once in citation-index-sample.csv.\n"));
  assert.ok(free.includes(
    "Public-domain source; no PHI.\n\n" +
    "This is the free sample: the first 4 rows of the paid feed for this area, in the identical\n" +
    "schema. The paid files are named `register.csv` and `citation-index.csv`.\n\n## register-sample.csv\n"));
  assert.doesNotMatch(free, /^## (register|citation-index)\.csv$/m);

  const paid = buildGraveyardFeed(SAMPLE, { history: REFUSED }).dataDictionaryMd;
  assert.match(paid, /^## register\.csv$/m);
  assert.match(paid, /^## citation-index\.csv$/m);
  assert.ok(!paid.includes("This is the free sample"));
  assert.deepEqual(FEED_FILES.free, { register: "register-sample.csv", citations: "citation-index-sample.csv" });
});

test("copy 2: both dictionaries carry the protocol-history and multi-area notes", () => {
  for (const tier of ["free", "paid"]) {
    const md = buildGraveyardFeed(SAMPLE, { tier, history: REFUSED }).dataDictionaryMd;
    assert.ok(md.includes("| as_of | The feed revision date. |\n\n" + HISTORY_NOTE_REFUSED + "\n" + MULTI_AREA_NOTE + "\n## "),
      `${tier} dictionary`);
  }
  // History came back: the 403 note would be false, so it is absent; the multi-area note stays.
  const ok = buildGraveyardFeed(SAMPLE, { history: { attempted: 4, succeeded: 3, firstError: "" } }).dataDictionaryMd;
  assert.ok(!ok.includes("Protocol-history columns"));
  assert.ok(ok.includes(MULTI_AREA_NOTE));
  // Every request failed, but not with a 403: no refusal is claimed.
  const failed = buildGraveyardFeed(SAMPLE, { history: { attempted: 4, succeeded: 0, firstError: "HTTP 500" } }).dataDictionaryMd;
  assert.ok(failed.includes("Protocol-history columns"));
  assert.ok(failed.includes("(first error: HTTP 500)"));
  assert.ok(!failed.includes("403"));
});

test("copy 3: the sample notice names the 403 refusal, and the sampling cause only when it is true", () => {
  const refused = notice();
  assert.ok(refused.includes(
    "**Protocol-churn coverage.** Amendment-risk and protocol-churn columns are populated for 0 of 78 rows. " +
    NOTICE_REFUSED + "\n\n"));
  assert.ok(!refused.includes("sampled deliberately"));

  // History came back for a subset: the sampling sentence is the true cause.
  const sampled = notice({ churnRows: 40, history: { attempted: 40, succeeded: 40, firstError: "" } });
  assert.ok(sampled.includes("populated for 40 of 78 rows. " + NOTICE_SAMPLED));
  assert.ok(!sampled.includes("403"));

  // History came back for every row: neither cause applies.
  const whole = notice({ fullTotal: 40, eligibleTotal: 40, churnRows: 40, history: { attempted: 40, succeeded: 40 } });
  assert.ok(whole.includes("populated for 40 of 40 rows.\n\n"));
  assert.ok(!whole.includes("sampled deliberately"));

  // Every request failed for another reason: no 403 claimed.
  const failed = notice({ history: { attempted: 40, succeeded: 0, firstError: "HTTP 500" } });
  assert.ok(failed.includes("(first error: HTTP 500)"));
  assert.ok(!failed.includes("403"));
});

test("copy 4: the v1.0 notice keeps its complete** wording", () => {
  assert.match(notice(), /complete\*\*/);
  assert.ok(notice().includes(
    'The paid subscription delivers the **complete** register for the ClinicalTrials.gov condition query ' +
    '"idiopathic pulmonary fibrosis" — all 78 of the 78 terminated/withdrawn/suspended trials the registry counted'));
  const partial = notice({ fullTotal: 2000, eligibleTotal: 2034, censusComplete: false });
  assert.doesNotMatch(partial, /complete\*\*/);
  assert.ok(partial.includes("This revision is a **PARTIAL** retrieval, not a census."));
});

test("historyOutcome: a cause is named only when observed", () => {
  assert.equal(historyOutcome(undefined), "not_attempted");
  assert.equal(historyOutcome({ attempted: 0 }), "not_attempted");
  assert.equal(historyOutcome({ attempted: 3, succeeded: 1, firstError: "HTTP 403" }), "retrieved");
  assert.equal(historyOutcome({ attempted: 3, succeeded: 0, firstError: "HTTP 403" }), "refused");
  assert.equal(historyOutcome({ attempted: 3, succeeded: 0, firstError: "timeout" }), "failed");
  assert.equal(historyOutcome({ attempted: 3, succeeded: 0, firstError: "" }), "failed");
});

// ---------------------------------------------------------------------------------------------------
// Trial Graveyard Feed v1.1 (2026-12-16): the stop-reason rules, the connector's opt-in feed fields,
// the v1.1 renderer, and the build script's staging guard and per-area check.

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  classifyStopReason, STOP_REASON_RULES_VERSION, STOP_REASON_CATEGORIES, CATEGORY_IDS, NOT_STATED, UNCLASSIFIED,
} = require("../trinc-bridge/mcp/ctgov-supplemental/stop-reason-category.js");
const {
  createCtgovSupplemental, CENSUS_HARD_CEILING, CENSUS_MAX_RECORDS_DEFAULT, FEED_FIELDS,
} = require("../trinc-bridge/mcp/ctgov-supplemental/ctgov-supplemental.js");
const v11 = require("../trinc-bridge/mcp/ctgov-supplemental/trial-graveyard-feed.js");
const { isShippedDataPath, verifyStagedArea, verifyListingCopy } = require("../scripts/build-graveyard-feed.js");

const TEST_CONTACT = "test@example.invalid";
const code = (text, status = "TERMINATED") => classifyStopReason(text, { status });
const cats = (text, status) => [...code(text, status).categories];

test("v1.1 stop reasons: the version, the fourteen categories and the two non-codes", () => {
  assert.equal(STOP_REASON_RULES_VERSION, "1.0");
  assert.deepEqual([...CATEGORY_IDS], [
    "safety", "efficacy", "covid19", "drug_supply", "regulatory_ethics", "enrollment", "external_evidence",
    "funding", "investigator_site", "design_operational", "objectives_met", "monitoring_committee",
    "sponsor_business", "not_started",
  ]);
  for (const c of STOP_REASON_CATEGORIES) assert.ok(c.label && c.description, c.id);
  assert.equal(code("").category, NOT_STATED);
  assert.equal(code("   ").category, NOT_STATED);
  assert.deepEqual(cats(""), []);
  assert.equal(code("The weather turned").category, UNCLASSIFIED);
  assert.equal(code("Low accrual").version, "1.0");
});

test("v1.1 stop reasons: one code by the fixed order, and every match listed", () => {
  assert.equal(code("Low accrual and lack of funding").category, "enrollment");
  assert.deepEqual(cats("Low accrual and lack of funding"), ["enrollment", "funding"]);
  assert.equal(code("Unexpected serious adverse events; sponsor decision").category, "safety");
});

test("v1.1 stop reasons: a reason named only to deny it does not count", () => {
  assert.deepEqual(cats("Sponsor decision, the decision is not related to any safety concern."), ["sponsor_business"]);
  assert.ok(!cats("Business decision; not due to safety reasons").includes("safety"));
  // The denial covers what it names, not the reason given after it.
  const portfolio = cats("Not driven by safety, based on portfolio prioritization");
  assert.ok(!portfolio.includes("safety"));
  assert.ok(portfolio.includes("sponsor_business"));
});

test("v1.1 stop reasons: 'no participants enrolled' depends on the status", () => {
  assert.equal(code("No participants were enrolled", "WITHDRAWN").category, "not_started");
  assert.equal(code("No participants were enrolled", "TERMINATED").category, "enrollment");
});

test("v1.1 stop reasons: committees and objectives met have their own codes", () => {
  assert.deepEqual(cats("DSMB recommended stopping for futility"), ["efficacy", "monitoring_committee"]);
  assert.equal(code("Study objectives met").category, "objectives_met");
  assert.equal(code("Sufficient data was collected to perform the primary analysis").category, "objectives_met");
  // A shortfall is not an objective met, and a study that ended early did not complete.
  assert.equal(code("Unable to recruit enough patients").category, "enrollment");
  assert.ok(!cats("Principal Investigator retired before study completed.").includes("objectives_met"));
});

test("v1.1 stop reasons: wording that only looks like a reason", () => {
  // Reviewing unblinded results is not an unblinding problem; an adverse-event rate is not an
  // event-rate design problem; researchers who could not raise money are a funding reason.
  assert.ok(!cats("Terminated on the recommendation of an independent data safety monitoring board following review of unblinded data").includes("design_operational"));
  assert.ok(!cats("Interim analysis shows no benefit, but higher adverse event rates in the experimental arm").includes("design_operational"));
  assert.ok(!cats("Lack of funding. The researchers were unable to secure the necessary financial support").includes("investigator_site"));
});

function fakeCtgov(pages) {
  const calls = [];
  const agents = [];
  const fetchImpl = async (url, init) => {
    calls.push(String(url));
    agents.push(init && init.headers ? init.headers["User-Agent"] : undefined);
    const token = new URL(String(url)).searchParams.get("pageToken");
    const page = pages[token ? Number(token) : 0];
    return { ok: true, json: async () => page };
  };
  return { calls, agents, fetchImpl };
}

const STUDY = {
  hasResults: true,
  protocolSection: {
    identificationModule: { nctId: "NCT00000010", briefTitle: "Example study" },
    statusModule: {
      overallStatus: "TERMINATED", whyStopped: "Low accrual",
      startDateStruct: { date: "2019-03", type: "ACTUAL" }, completionDateStruct: { date: "2021-01-15" },
    },
    designModule: { phases: ["PHASE2", "PHASE3"], enrollmentInfo: { count: 12, type: "ACTUAL" } },
    sponsorCollaboratorsModule: { leadSponsor: { name: "Example University Hospital", class: "OTHER" } },
    conditionsModule: { conditions: ["Condition A", "condition a", " Condition B "] },
    armsInterventionsModule: { interventions: [{ type: "DRUG", name: "Drug X" }, { type: "DRUG", name: "drug x" }, { type: "OTHER", name: "Placebo" }] },
  },
};

test("v1.1 connector: without feedFields the engine's request and records are unchanged", async () => {
  const { calls, fetchImpl } = fakeCtgov([{ totalCount: 1, studies: [STUDY] }]);
  const engine = createCtgovSupplemental({ fetchImpl, includeHistory: false, contactEmail: TEST_CONTACT });
  const [record] = await engine.searchStoppedTrials({ condition: "example", census: true });
  assert.deepEqual(Object.keys(record), ["title", "nctId", "status", "phase", "whyStopped"]);
  assert.equal(new URL(calls[0]).searchParams.get("fields"), FEED_FIELDS.split(",").slice(0, 5).join(","));
});

test("v1.1 connector: feedFields asks for the registry fields in the same call and maps them as stated", async () => {
  const { calls, fetchImpl } = fakeCtgov([{ totalCount: 1, studies: [STUDY] }]);
  const feed = createCtgovSupplemental({ fetchImpl, feedFields: true, includeHistory: false, maxRecords: CENSUS_HARD_CEILING, contactEmail: TEST_CONTACT });
  const records = await feed.searchStoppedTrials({ condition: "example", census: true });
  assert.equal(calls.length, 1, "one search call and no change-history request");
  assert.equal(new URL(calls[0]).searchParams.get("fields"), FEED_FIELDS);
  for (const field of ["protocolSection.sponsorCollaboratorsModule.leadSponsor", "protocolSection.designModule.enrollmentInfo", "hasResults"]) {
    assert.ok(FEED_FIELDS.split(",").includes(field), field);
  }
  assert.deepEqual(records[0].registry, {
    leadSponsor: "Example University Hospital", leadSponsorClass: "OTHER",
    startDate: "2019-03", startDateType: "ACTUAL", completionDate: "2021-01-15", completionDateType: "",
    enrollmentCount: 12, enrollmentType: "ACTUAL",
    conditions: ["Condition A", "Condition B"],
    interventions: [{ type: "DRUG", name: "Drug X" }, { type: "OTHER", name: "Placebo" }],
    hasResults: true,
  });
  assert.equal(records.censusComplete, true);
  assert.equal(records.historyAttempted, 0);
});

test("v1.1 connector: an empty contact sends a plain User-Agent; a contact is named only when given", async () => {
  const plain = fakeCtgov([{ totalCount: 1, studies: [STUDY] }]);
  await createCtgovSupplemental({ fetchImpl: plain.fetchImpl, feedFields: true, includeHistory: false, contactEmail: "" })
    .searchStoppedTrials({ condition: "example", census: true });
  assert.deepEqual(plain.agents, ["TRINC/1.0"]);
  const named = fakeCtgov([{ totalCount: 1, studies: [STUDY] }]);
  await createCtgovSupplemental({ fetchImpl: named.fetchImpl, includeHistory: false, contactEmail: TEST_CONTACT })
    .searchStoppedTrials({ condition: "example", census: true });
  assert.deepEqual(named.agents, [`TRINC/1.0 (mailto:${TEST_CONTACT})`]);
});

test("v1.1 connector: a value the registry does not carry stays empty, never defaulted", async () => {
  const bare = { protocolSection: { identificationModule: { nctId: "NCT00000011" }, statusModule: { overallStatus: "WITHDRAWN" } } };
  const { fetchImpl } = fakeCtgov([{ totalCount: 1, studies: [bare] }]);
  const feed = createCtgovSupplemental({ fetchImpl, feedFields: true, includeHistory: false, contactEmail: TEST_CONTACT });
  const [record] = await feed.searchStoppedTrials({ condition: "example", census: true });
  assert.deepEqual(record.registry, {
    leadSponsor: "", leadSponsorClass: "", startDate: "", startDateType: "", completionDate: "", completionDateType: "",
    enrollmentCount: null, enrollmentType: "", conditions: [], interventions: [], hasResults: null,
  });
});

test("v1.1 connector: the hard ceiling makes a 2,034-trial area a census; the old default did not", async () => {
  assert.equal(CENSUS_HARD_CEILING, 5000);
  const study = (n) => ({ protocolSection: { identificationModule: { nctId: `NCT${String(n).padStart(8, "0")}` }, statusModule: { overallStatus: "TERMINATED" } } });
  const ids = Array.from({ length: 2034 }, (_, i) => study(i + 1));
  const pages = [
    { totalCount: 2034, studies: ids.slice(0, 1000), nextPageToken: "1" },
    { studies: ids.slice(1000, 2000), nextPageToken: "2" },
    { studies: ids.slice(2000) },
  ];
  const full = createCtgovSupplemental({ ...fakeCtgov(pages), feedFields: true, includeHistory: false, maxRecords: CENSUS_HARD_CEILING, contactEmail: TEST_CONTACT });
  const all = await full.searchStoppedTrials({ condition: "example", census: true });
  assert.equal(all.length, 2034);
  assert.equal(all.censusComplete, true);
  const capped = createCtgovSupplemental({ ...fakeCtgov(pages), includeHistory: false, contactEmail: TEST_CONTACT });
  const some = await capped.searchStoppedTrials({ condition: "example", census: true });
  assert.equal(some.length, CENSUS_MAX_RECORDS_DEFAULT);
  assert.equal(some.censusComplete, false);
});

const ch = (...codes) => String.fromCharCode(...codes);
const registry = (overrides = {}) => ({
  leadSponsor: "Example Sponsor", leadSponsorClass: "INDUSTRY", startDate: "2019-03", startDateType: "ACTUAL",
  completionDate: "2021-01-15", completionDateType: "ACTUAL", enrollmentCount: 12, enrollmentType: "ACTUAL",
  conditions: ["Condition A"], interventions: [{ type: "DRUG", name: "Placebo" }], hasResults: false, ...overrides,
});
const RECORDS = [
  { nctId: "NCT00000003", title: "Trial C", status: "TERMINATED", phase: "PHASE2", whyStopped: "Low accrual, lack of funding", registry: registry() },
  { nctId: "NCT00000001", title: "Trial A", status: "WITHDRAWN", phase: "", whyStopped: "", registry: registry({ enrollmentCount: null, hasResults: true }) },
  { nctId: "NCT00000002", title: `Trial ${ch(0x201c)}B${ch(0x201d)}`, status: "SUSPENDED", phase: "PHASE1",
    whyStopped: `Sponsor${ch(0x2019)}s decision${ch(0x2014)}see\nletter`, registry: registry({ leadSponsor: `Ho${ch(0x302)}pital Example` }) },
  { nctId: "NCT00000004", title: "Trial D", status: "TERMINATED", phase: "PHASE3", whyStopped: "The weather turned", registry: registry({ conditions: [], interventions: [] }) },
  { nctId: "NCT00000001", title: "DUPLICATE", status: "TERMINATED", phase: "", whyStopped: "dup", registry: registry() },
];
const OPTS = { indication: "example condition", asOf: "2026-12-16", retrievedAt: "2026-12-16T10:00:00.000Z", sampleRows: 2, census: { eligibleTotal: 4, complete: true } };
const rowsOf = (csv) => csv.replace(/\n$/, "").split("\n");

test("v1.1 renderer: churn columns gone, registry and stop-reason columns in, NCT order, each trial once", () => {
  const out = v11.buildTrialGraveyardFeed(RECORDS, OPTS);
  const lines = rowsOf(out.paid["register.csv"]);
  assert.equal(lines[0], v11.REGISTER_COLUMNS.join(","));
  for (const gone of ["protocol_versions", "most_amended_modules", "amendment_risk_band", "history_first", "history_last"]) {
    assert.ok(!v11.REGISTER_COLUMNS.includes(gone), gone);
  }
  for (const added of ["stop_reason_category", "stop_reason_categories", "lead_sponsor", "lead_sponsor_class", "start_date",
    "completion_date", "enrollment", "enrollment_type", "conditions", "interventions", "has_results"]) {
    assert.ok(v11.REGISTER_COLUMNS.includes(added), added);
  }
  assert.deepEqual(lines.slice(1).map((l) => l.split(",")[0]), ["NCT00000001", "NCT00000002", "NCT00000003", "NCT00000004"]);
  assert.equal(out.summary.paid.total, 4);
  assert.ok(lines[1].startsWith("NCT00000001,Trial A,WITHDRAWN,,,not_stated,not_stated,1.0,"));
  assert.ok(lines[3].includes(',"Low accrual, lack of funding",enrollment,enrollment | funding,1.0,'));
  assert.ok(lines[1].includes(",ACTUAL,,ACTUAL,Condition A,DRUG: Placebo,true,"), "an absent enrollment count stays empty");
  assert.equal(out.summary.stop_reason.stated, 3);
  assert.equal(out.summary.stop_reason.coded, 2);
  assert.equal(out.summary.stop_reason.unclassified, 1);
  assert.equal(out.summary.stop_reason.not_stated, 1);
  assert.equal(out.summary.stop_reason.coverage_pct, 66.7);
});

test("v1.1 renderer: the free sample is the first rows of the paid files, in the same schema", () => {
  const out = v11.buildTrialGraveyardFeed(RECORDS, OPTS);
  const paid = rowsOf(out.paid["register.csv"]);
  const free = rowsOf(out.free["register-sample.csv"]);
  assert.deepEqual(free, paid.slice(0, 3));
  assert.deepEqual(rowsOf(out.free["citation-index-sample.csv"]), rowsOf(out.paid["citation-index.csv"]).slice(0, 3));
  // The order the registry returns does not matter: the sample is the same for any order of the
  // same trials (RECORDS without its deliberate duplicate, where the first copy seen is the one kept).
  const again = v11.buildTrialGraveyardFeed(RECORDS.slice(0, 4).reverse(), OPTS);
  assert.equal(again.free["register-sample.csv"], out.free["register-sample.csv"]);
});

test("v1.1 renderer: text stays UTF-8 and changes only as the dictionary says", () => {
  assert.equal(v11.normalizeText(`Ho${ch(0x302)}pital`), `H${ch(0xf4)}pital`);
  assert.equal(v11.normalizeText(`${ch(0x2018)}a${ch(0x2019)} ${ch(0x201c)}b${ch(0x201d)} c${ch(0x2013)}d${ch(0x2026)}`), `'a' "b" c-d...`);
  assert.equal(v11.normalizeText(` a\t\nb${ch(0xa0)}c${ch(0x200b)}d${ch(1)} `), "a b cd");
  assert.equal(v11.normalizeText(String.raw`\<75% participation`), String.raw`\<75% participation`);
  const out = v11.buildTrialGraveyardFeed(RECORDS, OPTS);
  const line = rowsOf(out.paid["register.csv"])[2];
  assert.ok(line.includes(`H${ch(0xf4)}pital Example`), "accented letters kept");
  assert.ok(line.includes(`"Trial ""B"""`), "quotes doubled inside a quoted field");
  assert.ok(line.includes("Sponsor's decision-see letter"));
});

test("v1.1 renderer: each tier's dictionary names only its own files, and the copy promises no schedule or price", () => {
  const out = v11.buildTrialGraveyardFeed(RECORDS, OPTS);
  const free = out.free["data-dictionary.md"];
  const paid = out.paid["data-dictionary.md"];
  assert.match(free, /^## register-sample\.csv$/m);
  assert.match(free, /^## citation-index-sample\.csv$/m);
  assert.doesNotMatch(free, /\bregister\.csv\b|\bcitation-index\.csv\b/);
  assert.match(paid, /^## register\.csv$/m);
  assert.doesNotMatch(paid, /-sample\.csv|free sample/);
  const copy = [free, paid, out.free["SAMPLE-NOTICE.md"]];
  for (const text of copy) {
    assert.doesNotMatch(text, /monthly|weekly|quarterly|subscri|refreshed|\$\s?\d|price/i);
    assert.equal(text.split(v11.ENTITY_DISCLOSURE).length, 2, "the entity disclosure, verbatim, once");
    assert.doesNotMatch(text, /drugbank|\bDB\d{5,7}\b|\bCHEMBL\d+/i);
    assert.match(text, /ClinicalTrials\.gov/);
  }
  for (const text of [free, paid]) {
    assert.match(text, /Data processed:\*\* 2026-12-16\. Records retrieved from the ClinicalTrials\.gov API v2 at 2026-12-16T10:00:00\.000Z \(UTC\)\./);
    assert.match(text, /UTF-8 comma-separated values with a header row and LF line endings\./);
    assert.match(text, /The feed changes the registry's data in these ways, and no others:/);
  }
  assert.ok(out.free["SAMPLE-NOTICE.md"].includes('The full register is **complete** for the ClinicalTrials.gov condition query "example condition": all 4 of the 4'));
  const partial = v11.buildTrialGraveyardFeed(RECORDS, { ...OPTS, census: { eligibleTotal: 9, complete: false } });
  assert.ok(partial.free["SAMPLE-NOTICE.md"].includes("This build is a **PARTIAL** retrieval, not a census."));
});

test("v1.1 renderer: a record fetched without feedFields is refused, not rendered with blanks", () => {
  assert.throws(
    () => v11.buildTrialGraveyardFeed([{ nctId: "NCT00000001", status: "TERMINATED", whyStopped: "x" }], OPTS),
    /no registry fields; build the fetcher with feedFields: true/,
  );
  assert.throws(() => v11.buildTrialGraveyardFeed(RECORDS, { ...OPTS, asOf: "16/12/2026" }), /asOf must be YYYY-MM-DD/);
  // The dictionary calls the retrieval time UTC, so a local time is refused rather than mislabelled.
  assert.throws(() => v11.buildTrialGraveyardFeed(RECORDS, { ...OPTS, retrievedAt: "2026-12-16T10:00:00-08:00" }), /ISO 8601 UTC time/);
});

test("v1.1 build: an --out inside trial-graveyard-feed/data is refused", () => {
  assert.equal(isShippedDataPath("/repo/workspace/aws-marketplace-listing/trial-graveyard-feed/data/glioblastoma"), true);
  assert.equal(isShippedDataPath("/repo/workspace/aws-marketplace-listing/trial-graveyard-feed/data"), true);
  assert.equal(isShippedDataPath("/repo/workspace/aws-marketplace-listing/trial-graveyard-feed/refresh-2026-12-16/glioblastoma"), false);
  assert.equal(isShippedDataPath("/repo/workspace/distribution/graveyard-feed/data"), false);
});

test("v1.1 build: the staging check passes a rendered area and names what is wrong with a bad one", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graveyard-feed-"));
  try {
    const out = v11.buildTrialGraveyardFeed(RECORDS, OPTS);
    for (const [tier, files] of [["paid", out.paid], ["free", out.free]]) {
      fs.mkdirSync(path.join(dir, tier), { recursive: true });
      for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, tier, name), content);
    }
    fs.writeFileSync(path.join(dir, "summary.json"), JSON.stringify(out.summary));
    const good = verifyStagedArea(dir);
    assert.deepEqual(good.problems, []);
    assert.equal(good.rows, 4);
    assert.equal(good.sampleRows, 2);

    const sample = path.join(dir, "free", "register-sample.csv");
    fs.writeFileSync(sample, fs.readFileSync(sample, "utf8").replace("Trial A", "Trial Z"));
    fs.rmSync(path.join(dir, "paid", "data-dictionary.md"));
    const bad = verifyStagedArea(dir);
    assert.equal(bad.ok, false);
    assert.ok(bad.problems.includes("register-sample.csv is not the first rows of register.csv"), bad.problems.join("; "));
    assert.ok(bad.problems.includes("missing paid/data-dictionary.md"), bad.problems.join("; "));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("v1.1 renderer: a '|' inside one list item becomes '/', and repeats are removed after normalization", () => {
  const record = {
    nctId: "NCT00000020", title: "Trial E", status: "TERMINATED", phase: "NA", whyStopped: "Low accrual",
    registry: registry({
      conditions: ["Condition|Subtype", "Condition  C", "condition c"],
      interventions: [{ type: "DEVICE", name: "Brand|Thermal System" }, { type: "DRUG", name: "Drug  X" }, { type: "DRUG", name: "drug x" }],
    }),
  };
  const out = v11.buildTrialGraveyardFeed([record], OPTS);
  const line = rowsOf(out.paid["register.csv"])[1];
  assert.ok(line.includes(",Condition/Subtype | Condition C,DEVICE: Brand/Thermal System | DRUG: Drug X,"), line);
  assert.equal(out.summary.list_pipes_replaced, 2);
  assert.match(out.paid["data-dictionary.md"], /A "\|" inside one name\n {2}becomes "\/", so " \| " only ever separates items\./);
});

test("v1.1 listing copy: the disclosure verbatim, no price, no schedule, no DrugBank reference or ChEMBL id", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graveyard-copy-"));
  const good = `# Example\n\nFrom ClinicalTrials.gov.\n\n${v11.ENTITY_DISCLOSURE}\n`;
  const write = (name, text) => fs.writeFileSync(path.join(dir, name), text);
  try {
    for (const name of ["README.md", "NOTICE.md", "product-description.md"]) write(name, good);
    assert.deepEqual(verifyListingCopy(dir).problems, []);
    write("README.md", good.replace("From", "Priced at $4,000, from"));
    write("NOTICE.md", good.replace("From", "Refreshed monthly from"));
    write("product-description.md", `${good}\nNo DrugBank fields.\nSee CHEMBL25.\n`.replace(v11.ENTITY_DISCLOSURE, "Trevor Robey, INC. is a California company."));
    const problems = verifyListingCopy(dir).problems;
    assert.ok(problems.includes('README.md: states a price ("$4")'), problems.join("; "));
    assert.ok(problems.includes('NOTICE.md: names a refresh schedule ("monthly")'), problems.join("; "));
    assert.ok(problems.some((p) => p.startsWith("product-description.md: ") && /drugbank/i.test(p)), problems.join("; "));
    assert.ok(problems.includes("product-description.md: ChEMBL id found"), problems.join("; "));
    assert.ok(problems.includes("product-description.md: the entity disclosure is missing or reworded"), problems.join("; "));
    fs.rmSync(path.join(dir, "NOTICE.md"));
    assert.ok(verifyListingCopy(dir).problems.includes("missing NOTICE.md"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("v1.1 listing copy: the repo's own README, NOTICE and listing text pass the check", () => {
  const listing = path.join(__dirname, "..", "workspace", "aws-marketplace-listing", "trial-graveyard-feed");
  assert.deepEqual(verifyListingCopy(listing).problems, []);
});

function writeArea(dir, out) {
  for (const [tier, files] of [["paid", out.paid], ["free", out.free]]) {
    fs.mkdirSync(path.join(dir, tier), { recursive: true });
    for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, tier, name), content);
  }
  fs.writeFileSync(path.join(dir, "summary.json"), JSON.stringify(out.summary));
}

test("v1.1 build: the staging check reads the register's own cells, not the summary's word for them", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graveyard-feed-"));
  try {
    writeArea(dir, v11.buildTrialGraveyardFeed(RECORDS, OPTS));
    const register = path.join(dir, "paid", "register.csv");
    const text = fs.readFileSync(register, "utf8");
    assert.deepEqual(verifyStagedArea(dir).problems, []);

    const lines = text.replace(/\n$/, "").split("\n");
    lines[3] = lines[3].replace(",enrollment,enrollment | funding,", ",enrollment,funding | enrollment,");
    lines[4] = lines[4].replace(",unclassified,unclassified,", ",unclassified,weather,");
    fs.writeFileSync(register, `${lines.join("\n")}\n`);
    assert.ok(verifyStagedArea(dir).problems.includes("2 row(s) have stop-reason codes the rules cannot produce"));

    lines[3] = lines[3].replace(",Condition A,DRUG: Placebo,", ",Condition|A,DRUG: Placebo | drug: placebo,");
    fs.writeFileSync(register, `${lines.join("\n")}\n`);
    const problems = verifyStagedArea(dir).problems;
    assert.ok(problems.includes('1 list value(s) hold an empty item or a "|" inside an item'), problems.join("; "));
    assert.ok(problems.includes("1 list value(s) repeat an item"), problems.join("; "));

    fs.writeFileSync(register, text.replace("nct_id,title,", "nct_id,name,"));
    assert.ok(verifyStagedArea(dir).problems.includes("register.csv's header is not the documented schema"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
