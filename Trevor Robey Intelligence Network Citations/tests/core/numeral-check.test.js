"use strict";

// The number check (Phase 1 "Computed numbers", 2026-12-08): does a count a report states about its trial
// cohort match the count computed from the registry records? The fixture is run #7's own cohort and eight
// verbatim lines of its sealed report (offer-6e024a207af1d5e62c6a15ef, ALS, 2026-11-04): three state that
// "14 of 20" trials use ALSFRS-R, where the records show 9, and the rest are true or not countable. The
// same check found no false alarm across all five benchmark runs on disk; the conservative rules each
// pinned below are what keep it that way.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const FC = require("../../openclaw-bridge/core/fact-compiler.js");
const NC = require("../../openclaw-bridge/core/numeral-check.js");

const FIXTURE_DIR = path.join(__dirname, "..", "fixtures", "run7-als-benchmark");
const EXCERPT = fs.readFileSync(path.join(FIXTURE_DIR, "report-excerpt.md"), "utf8");
const TABLE = FC.compileCohortFacts(
  FC.recordsFromBenchmarkCsv(fs.readFileSync(path.join(FIXTURE_DIR, "design-benchmark.csv"), "utf8")),
  { eligibleTotal: 64, indication: "amyotrophic lateral sclerosis" }
);

function verdicts(text) {
  return NC.checkNumeralsInText(text, TABLE).map((r) =>
    `L${r.line} ${r.stated} ${r.status}${r.reason ? ` ${r.reason}` : ""}${r.fact ? ` | ${r.fact.label} ${r.fact.n} of ${r.fact.m}` : ""}`);
}

function one(text) {
  const results = NC.checkNumeralsInText(text, TABLE);
  assert.equal(results.length, 1, JSON.stringify(results));
  return results[0];
}

describe("numeral-check: run #7's sealed report", () => {
  it("flags the three '14 of 20' lines against the registry's 9 and passes every true count", () => {
    assert.deepEqual(verdicts(EXCERPT), [
      "L2 20 of 64 consistent | programs retrieved, of those eligible 20 of 64",
      "L4 14 of 20 mismatch | primary outcome names ALSFRS-R 9 of 20",
      "L8 14/20 mismatch | primary outcome names ALSFRS-R 9 of 20",
      "L8 4/20 unmatched no_counted_field_named",
      "L8 1/20 consistent | primary outcome names CAFS 1 of 20",
      "L8 1/20 unmatched no_counted_field_named",
      "L8 4/20 unmatched qualified_count",
      "L10 20 of 64 consistent | programs retrieved, of those eligible 20 of 64",
      "L14 12 of 20 consistent | allocation RANDOMIZED, intervention model PARALLEL, masking QUADRUPLE 12 of 20",
      "L16 14 of 20 mismatch | primary outcome names ALSFRS-R 9 of 20"
    ]);
  });

  it("names the fact and the trials behind a mismatch", () => {
    const r = NC.checkNumeralsInText(EXCERPT, TABLE).find((x) => x.status === "mismatch");
    assert.equal(r.fact.id, TABLE.facts.find((f) => f.dimension === "endpoint" && f.value === "ALSFRS-R").id);
    assert.equal(r.fact.frame, "all");
    assert.equal(r.fact.nct_ids.length, 9);
    assert.match(r.excerpt, /14 of 20 trials use it as a primary or joint-primary endpoint/);
  });

  it("marks each mismatch right after its trial noun, and a second pass writes nothing", () => {
    const marked = NC.annotateNumeralText(EXCERPT, TABLE);
    assert.equal(marked.split(NC.NUMBER_MARK).length - 1, 3);
    assert.match(marked, /14 of 20 trials \[NUMBER MISMATCH: registry records show 9 of 20 — primary outcome names ALSFRS-R\] use it/);
    assert.match(marked, /ALSFRS-R \(14\/20 trials \[NUMBER MISMATCH: registry records show 9 of 20 — primary outcome names ALSFRS-R\]\)/);
    assert.equal(NC.annotateNumeralText(marked, TABLE), marked);
    // The marked text reads exactly as the model wrote it.
    assert.deepEqual(verdicts(marked), verdicts(EXCERPT));
  });
});

describe("numeral-check: what counts as a cohort statement", () => {
  it("never reads a unit, a patient count or a phase as a count of trials", () => {
    assert.deepEqual(verdicts("ALSFRS-R windows of 39/78 weeks were common."), []);
    assert.deepEqual(verdicts("5 of 20 patients reported a primary endpoint event."), []);
    assert.deepEqual(verdicts("11 of 20 trials are Phase 2/3."), ["L1 11 of 20 consistent | phase PHASE2/PHASE3 11 of 20"]);
  });

  it("ignores a denominator the cohort never has", () => {
    assert.deepEqual(verdicts("12 of 15 trials are quadruple-masked."), []);
  });

  it("reads a percentage against every frame, within one point", () => {
    assert.equal(one("60% of the trials are quadruple-masked.").status, "consistent");
    const r = one("70% of the trials are quadruple-masked.");
    assert.equal(r.status, "mismatch");
    assert.equal(`${r.fact.n} of ${r.fact.m}`, "12 of 20");
    assert.match(NC.annotateNumeralText("70% of the trials are quadruple-masked.", TABLE), /\(60%\)/);
  });

  it("accepts either common reading of a two-reading phrase", () => {
    // "double-blind": masked at least double (15 of 20), or exactly DOUBLE (2 of 20).
    assert.equal(one("15 of 20 trials are double-blind.").status, "consistent");
    assert.equal(one("2 of 20 trials are double-blind.").status, "consistent");
    const r = one("9 of 20 trials are double-blind.");
    assert.equal(r.status, "mismatch");
    assert.equal(r.fact.label, "masking DOUBLE or TRIPLE or QUADRUPLE");
    // "Phase 3": PHASE3 alone (9), or with Phase 2/3 (20).
    assert.equal(one("9 of 20 trials are Phase 3.").status, "consistent");
    assert.equal(one("20 of 20 trials are Phase 3 or later.").status, "consistent");
  });
});

describe("numeral-check: conservative refusals (listed, never flagged)", () => {
  it("leaves stopped trials to the graveyard memo", () => {
    const r = one("4 of 20 trials were terminated early, all INDUSTRY-sponsored.");
    assert.equal(r.status, "unmatched");
    assert.equal(r.reason, "about_stopped_trials");
  });

  it("refuses a count whose trial noun narrows the denominator", () => {
    const r = one("12 of 20 randomized trials are quadruple-masked.");
    assert.equal(r.reason, "narrowed_denominator");
  });

  it("counts an endpoint only as a primary one", () => {
    assert.equal(one("ALSFRS-R is a secondary endpoint in 3 of 20 trials.").reason, "no_counted_field_named");
    assert.equal(one("ALSFRS-R appears in 3 of 20 trials.").reason, "no_counted_field_named");
    assert.equal(one("ALSFRS-R is the primary endpoint in 9 of 20 trials.").status, "consistent");
  });

  it("refuses two fields named about as near as each other", () => {
    assert.equal(one("13 of 20 trials are INDUSTRY-sponsored and COMPLETED.").status, "unmatched");
  });
});

describe("numeral-check: the engine's own text", () => {
  it("reads past the engine's marks, and never reads a mark's own numbers", () => {
    const line = "ALSFRS-R is the primary endpoint in 14 of 20 trials [NUMBER MISMATCH: registry records show 9 of 20 — primary outcome names ALSFRS-R].";
    assert.deepEqual(verdicts(line), ["L1 14 of 20 mismatch | primary outcome names ALSFRS-R 9 of 20"]);
    assert.equal(NC.annotateNumeralText(line, TABLE), line);
  });

  it("places its mark correctly on a line another check already marked", () => {
    const line = "Smith et al. [ATTRIBUTION MISMATCH: registry lists Jones] found that 14 of 20 trials use ALSFRS-R as the primary endpoint.";
    const marked = NC.annotateNumeralText(line, TABLE);
    assert.match(marked, /^Smith et al\. \[ATTRIBUTION MISMATCH: registry lists Jones\] found that 14 of 20 trials \[NUMBER MISMATCH: /);
  });

  it("skips fenced code", () => {
    assert.deepEqual(verdicts("```\n14 of 20 trials use ALSFRS-R as the primary endpoint\n```"), []);
  });

  it("returns nothing without a fact table", () => {
    assert.deepEqual(NC.checkNumeralsInText("14 of 20 trials use ALSFRS-R as the primary endpoint.", null), []);
    assert.equal(NC.annotateNumeralText("text", null), "text");
    assert.equal(NC.checkSubtaskNumerals([], null), null);
    assert.equal(NC.annotateSubtaskNumerals([], null), 0);
  });
});

describe("numeral-check: over a mission's sections", () => {
  const files = new Map([
    ["/runs/task-a/output.md", "ALSFRS-R is the primary endpoint in 14 of 20 trials."],
    ["/runs/task-a/metadata.json", JSON.stringify({ authored_by: "model" })],
    ["/runs/task-b/output.md", "ALSFRS-R is the primary endpoint in 14 of 20 trials."],
    ["/runs/task-b/metadata.json", JSON.stringify({ authored_by: "evidence-desk" })],
    ["/runs/task-c/output.md", "15 of 20 trials are double-blind."]
  ]);
  const readFile = (p) => {
    if (!files.has(p)) throw new Error(`ENOENT ${p}`);
    return files.get(p);
  };
  const subtasks = [
    { output_path: "/runs/task-a/output.md", metadata_path: "/runs/task-a/metadata.json", agent_id: "mission-x:literature_reviewer:2" },
    { output_path: "/runs/task-b/output.md", metadata_path: "/runs/task-b/metadata.json", agent_id: "mission-x:scout:1" },
    { output_path: "/runs/task-c/output.md" },
    { output_path: "/runs/task-gone/output.md", agent_id: "mission-x:synthesizer:3" }
  ];

  it("checks every model-written section, skips code-written ones and counts the unreadable", () => {
    const check = NC.checkSubtaskNumerals(subtasks, TABLE, { readFile });
    assert.equal(check.checked, true);
    assert.deepEqual(check.counts, { statements: 2, consistent: 1, mismatched: 1, unmatched: 0 });
    assert.equal(check.unreadable_sections, 1);
    // A section is named by its role, else its task folder: never a filesystem path (the manifest ships).
    assert.deepEqual(check.results.map((r) => r.section), ["literature_reviewer", "task-c"]);
    assert.ok(check.results.every((r) => !String(r.section).includes("/")));
  });

  it("writes marks only into model-written sections and counts them", () => {
    const written = new Map();
    const marks = NC.annotateSubtaskNumerals(subtasks, TABLE, { readFile, writeFile: (p, t) => written.set(p, t) });
    assert.equal(marks, 1);
    assert.deepEqual([...written.keys()], ["/runs/task-a/output.md"]);
    assert.match(written.get("/runs/task-a/output.md"), /14 of 20 trials \[NUMBER MISMATCH: registry records show 9 of 20/);
  });
});
