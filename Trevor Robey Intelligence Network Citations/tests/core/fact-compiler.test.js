"use strict";

// The fact compiler (Phase 1 "Computed numbers", 2026-12-08): the counts a Trial Design Benchmark report
// states about its cohort, computed by code from the records design-benchmark.md is built from. The
// fixture is run #7's own cohort (workflow-e5947dccdce0e06fde1884b5, ALS, 2026-11-04), byte for byte:
// its sealed report says "14 of 20 trials" use ALSFRS-R as a primary endpoint, and these records show 9.
// The learned-endpoint guards are pinned with the wording that tripped them in the other benchmark runs
// on disk (NSCLC: "by BICR per RECIST"; an AUD run: "World Health Organization (WHO)", a ketone ester).

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const FC = require("../../openclaw-bridge/core/fact-compiler.js");

const FIXTURE_DIR = path.join(__dirname, "..", "fixtures", "run7-als-benchmark");
const RUN7_CSV = fs.readFileSync(path.join(FIXTURE_DIR, "design-benchmark.csv"), "utf8");
const ALS = "amyotrophic lateral sclerosis";

function run7Table() {
  return FC.compileCohortFacts(FC.recordsFromBenchmarkCsv(RUN7_CSV), { eligibleTotal: 64, indication: ALS });
}

// A fact's count in its "all" frame (the cohort fact's only frame is "eligible").
function count(table, dimension, value) {
  const fact = table.facts.find((f) => f.dimension === dimension && f.value === value);
  assert.ok(fact, `no fact for ${dimension} ${value}`);
  const frame = fact.frames.find((fr) => fr.frame === "all" || fr.frame === "eligible");
  return `${frame.n} of ${frame.m}`;
}

function record(nctId, fields = {}) {
  return {
    nctId,
    phase: "PHASE3",
    status: "COMPLETED",
    sponsorClass: "INDUSTRY",
    allocation: "RANDOMIZED",
    interventionModel: "PARALLEL",
    masking: "QUADRUPLE",
    enrollmentType: "ACTUAL",
    primaryOutcomes: [],
    ...fields
  };
}

function familyLabels(table) {
  return table.endpoint_families.map((f) => f.label);
}

describe("fact-compiler: run #7's cohort (ALS, 20 of 64)", () => {
  it("reads all 20 records back from the sealed CSV", () => {
    const records = FC.recordsFromBenchmarkCsv(RUN7_CSV);
    assert.equal(records.length, 20);
    assert.ok(records.every((r) => /^NCT\d{8}$/.test(r.nctId)));
    // " | " joins a trial's primary outcomes in the CSV; they come back as separate measures.
    assert.ok(records.some((r) => r.primaryOutcomes.length > 1));
  });

  it("counts the trials whose primary outcome names ALSFRS-R: 9 of 20, not the report's 14", () => {
    const table = run7Table();
    assert.equal(table.schema, FC.FACT_TABLE_SCHEMA);
    assert.equal(count(table, "endpoint", "ALSFRS-R"), "9 of 20");
    const fam = table.endpoint_families.find((f) => f.label === "ALSFRS-R");
    assert.equal(fam.members.length, 9);
    // The spelled-out name counts as much as the acronym.
    assert.ok(fam.matched_terms.some((t) => /Functional Rating Scale/i.test(t)));
  });

  it("states the cohort as its first fact, against the eligible total", () => {
    const table = run7Table();
    assert.deepEqual(table.cohort, { rows: 20, eligible_total: 64, executed_rows: 20, selection_rule: null, sort: null });
    assert.equal(table.facts[0].id, "F1");
    assert.equal(table.facts[0].dimension, "cohort");
    assert.equal(count(table, "cohort", "retrieved_of_eligible"), "20 of 64");
  });

  it("counts phase, status, sponsor class, design and enrollment type", () => {
    const table = run7Table();
    assert.equal(count(table, "phase", "PHASE2/PHASE3"), "11 of 20");
    assert.equal(count(table, "phase", "PHASE3"), "9 of 20");
    assert.equal(count(table, "status", "COMPLETED"), "10 of 20");
    assert.equal(count(table, "status", "RECRUITING"), "6 of 20");
    assert.equal(count(table, "status", "ACTIVE_NOT_RECRUITING"), "4 of 20");
    assert.equal(count(table, "sponsor_class", "INDUSTRY"), "13 of 20");
    assert.equal(count(table, "sponsor_class", "OTHER"), "7 of 20");
    assert.equal(count(table, "allocation", "RANDOMIZED"), "15 of 20");
    assert.equal(count(table, "masking", "QUADRUPLE"), "12 of 20");
    assert.equal(count(table, "design", "RANDOMIZED / PARALLEL / QUADRUPLE"), "12 of 20");
    assert.equal(count(table, "enrollment_type", "ACTUAL"), "12 of 20");
    assert.equal(count(table, "enrollment_type", "ESTIMATED"), "8 of 20");
  });

  it("learns the endpoints the records define, and merges a definition into a built-in family", () => {
    const table = run7Table();
    assert.deepEqual(familyLabels(table), ["ALSFRS-R", "AE", "TEAE", "ADR", "CAFS"]);
    const adr = table.endpoint_families.find((f) => f.label === "ADR");
    assert.equal(adr.members.length, 2);
    assert.ok(adr.names.some((n) => /adverse drug reaction/i.test(n)));
    // "Treatment Emergency Adverse Events (TEAEs)": the record's own spelling joins the built-in TEAE.
    const teae = table.endpoint_families.find((f) => f.label === "TEAE");
    assert.ok(teae.names.some((n) => /Treatment Emergency Adverse Event/i.test(n)));
  });

  it("never makes the indication itself an endpoint family", () => {
    const records = [record("NCT00000001", { primaryOutcomes: [{ measure: "Survival in amyotrophic lateral sclerosis (ALS) participants" }] })];
    assert.ok(!familyLabels(FC.compileCohortFacts(records, { indication: ALS })).includes("ALS"));
    assert.ok(!familyLabels(FC.compileCohortFacts(records, { indication: "ALS" })).includes("ALS"));
  });

  it("is a pure function of the records, and a table read back from JSON counts the same", () => {
    const a = run7Table();
    const b = run7Table();
    assert.deepEqual(a, b);
    const parsed = JSON.parse(JSON.stringify(a));
    const criteria = { endpoint: ["ALSFRS-R"] };
    assert.deepEqual(FC.countCriterion(parsed, criteria), FC.countCriterion(a, criteria));
    assert.equal(FC.countCriterion(parsed, criteria)[0].n, 9);
  });
});

describe("fact-compiler: which learned terms are endpoints", () => {
  it("never counts a single-word name: 'adjusted for mortality' names no mortality endpoint", () => {
    const records = [record("NCT00000001", { primaryOutcomes: [{ measure: "Change in ALSFRS-R total score adjusted for mortality" }] })];
    const table = FC.compileCohortFacts(records, { indication: ALS });
    assert.deepEqual(familyLabels(table), ["ALSFRS-R"]);
  });

  it("leaves out who reviews a response and by which criteria (BICR, RECIST)", () => {
    const records = [record("NCT00000001", {
      primaryOutcomes: [{ measure: "Progression-free survival (PFS) assessed by blinded independent central review (BICR) per Response Evaluation Criteria in Solid Tumors (RECIST)" }]
    })];
    const table = FC.compileCohortFacts(records, { indication: "non-small cell lung cancer" });
    assert.deepEqual(familyLabels(table), ["PFS"]);
  });

  it("leaves out the body that names a scale (WHO)", () => {
    const records = [record("NCT00000001", {
      primaryOutcomes: [{ measure: "Two-level reduction in the World Health Organization (WHO) risk drinking level" }]
    })];
    assert.deepEqual(familyLabels(FC.compileCohortFacts(records, { indication: "alcohol use disorder" })), []);
  });

  it("refuses a long form that ran past the name into a bracket or a quotation mark", () => {
    const records = [record("NCT00000001", {
      primaryOutcomes: [{ measure: "Determine the effects of ketone ester \"R)-3-hydroxybutyl (R)-3-hydroxybutyrate\" (KE) on alcohol consumption" }]
    })];
    assert.deepEqual(familyLabels(FC.compileCohortFacts(records, { indication: "alcohol use disorder" })), []);
  });

  it("learns an '(ACR, Expansion)' definition", () => {
    const records = [record("NCT00000001", {
      primaryOutcomes: [{ measure: "Rate of decline on the scale (TRS, Total Rating Score) at week 24" }]
    })];
    const table = FC.compileCohortFacts(records, { indication: ALS });
    const trs = table.endpoint_families.find((f) => f.label === "TRS");
    assert.ok(trs, "TRS learned");
    assert.ok(trs.names.includes("Total Rating Score"));
  });
});

describe("fact-compiler: frames (denominators)", () => {
  it("adds an 'executed' frame when a trial's status shows the protocol was not carried out", () => {
    const records = [
      record("NCT00000001"),
      record("NCT00000002"),
      record("NCT00000003", { status: "WITHDRAWN" })
    ];
    const table = FC.compileCohortFacts(records, {});
    const fact = table.facts.find((f) => f.dimension === "allocation" && f.value === "RANDOMIZED");
    assert.deepEqual(fact.frames.map((fr) => `${fr.frame} ${fr.n} of ${fr.m}`), ["all 3 of 3", "executed 2 of 2"]);
    assert.equal(table.cohort.executed_rows, 2);
  });

  it("adds a 'reporting' frame when a trial leaves the field blank", () => {
    const records = [
      record("NCT00000001"),
      record("NCT00000002"),
      record("NCT00000003", { masking: "" })
    ];
    const fact = FC.compileCohortFacts(records, {}).facts.find((f) => f.dimension === "masking" && f.value === "QUADRUPLE");
    assert.deepEqual(fact.frames.map((fr) => `${fr.frame} ${fr.n} of ${fr.m}`), ["all 2 of 3", "reporting 2 of 2"]);
  });

  it("never lets the eligible total fall below the rows retrieved", () => {
    const table = FC.compileCohortFacts([record("NCT00000001"), record("NCT00000002")], { eligibleTotal: 1 });
    assert.equal(table.cohort.eligible_total, 2);
  });

  it("returns null when there is no record to count", () => {
    assert.equal(FC.compileCohortFacts([], {}), null);
    assert.equal(FC.compileCohortFacts(null, {}), null);
    assert.equal(FC.compileCohortFacts([{ phase: "PHASE3" }], {}), null);
  });
});

describe("fact-compiler: renders", () => {
  it("gives the prompt the counts with their denominators, in positive wording", () => {
    const block = FC.renderFactsForPrompt(run7Table());
    assert.match(block, /Cohort: 20 of 64 eligible registered programs/);
    assert.match(block, /Primary outcome names ALSFRS-R[^:]*: 9 of 20/);
    assert.match(block, /write each count you use in your section exactly as given here/);
    assert.doesNotMatch(block, /\b(?:never|do not|don't)\b/i);
    assert.equal(FC.renderFactsForPrompt(null), "");
  });

  // Phase 1b (2026-12-08): a later section of the run gets the same counts without the records, so only
  // the opening line changes: it says where the counts came from instead of pointing at records below.
  it("gives a later section the same counts, with an opening line that points at no records", () => {
    const own = FC.renderFactsForPrompt(run7Table()).split("\n");
    const shared = FC.renderFactsForPrompt(run7Table(), { shared: true }).split("\n");
    assert.deepEqual(shared.slice(1), own.slice(1), "every line after the opening one is identical");
    assert.match(shared[0], /^_Computed counts for this run's design-benchmark cohort, counted by code from the same ClinicalTrials\.gov records an earlier section of this run received\./);
    assert.match(shared[0], /use these counts and their denominators, written exactly as given here, in place of a count of these trials taken from an earlier section:_$/);
    assert.doesNotMatch(shared[0], /below/);
    assert.doesNotMatch(shared[0], /\b(?:never|do not|don't)\b/i);
    assert.equal(FC.renderFactsForPrompt(null, { shared: true }), "");
  });

  it("describes the comparison in fact-table.md only when the engine ran it", () => {
    const table = run7Table();
    const checked = FC.renderFactTableMarkdown(table, { numberCheck: true });
    const unchecked = FC.renderFactTableMarkdown(table);
    assert.match(checked, /\[NUMBER MISMATCH\]/);
    assert.match(checked, /"Number check"/);
    assert.doesNotMatch(unchecked, /NUMBER MISMATCH|Number check/);
    assert.match(unchecked, /\*\*Cohort: 20 of 64 eligible registered program\(s\)\*\* for \*\*amyotrophic lateral sclerosis\*\*/);
  });

  it("keeps every table row to four cells, whatever the registry text holds", () => {
    const records = [record("NCT00000001", { primaryOutcomes: [{ measure: "Score | with a pipe [and a link](https://example.org) <b>tag</b>" }] })];
    const md = FC.renderFactTableMarkdown(FC.compileCohortFacts(records, {}), { numberCheck: true });
    for (const line of md.split("\n").filter((l) => l.startsWith("| F"))) {
      assert.equal(line.split("|").length, 6, line);
    }
    assert.doesNotMatch(md, /\]\(https:|<b>/);
  });
});
