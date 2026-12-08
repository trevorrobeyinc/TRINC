"use strict";

// End-to-end (Phase 1 "Computed numbers", 2026-12-08): the number check runs inside the real workflow
// engine and reaches the SEALED bundle a buyer receives. Only the model call is faked; the citation gate,
// re-resolution, manifest, packager and approval run for real (tests/helpers/workflow-bundle-harness.js).
// The cohort is run #7's own (ALS, 20 of 64 eligible), read back from its sealed design-benchmark.csv.
// The section repeats the sentence run #7 shipped three times ("14 of 20 trials" use ALSFRS-R as the
// primary endpoint, where the records show 9) beside a count it got right (12 of 20 quadruple-masked).

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const FC = require("../../openclaw-bridge/core/fact-compiler.js");
const { FULL_PIPELINE, GROUNDED_NCT, listFiles, makeEngine, workflowDef } = require("../helpers/workflow-bundle-harness.js");
const { writeJson, writeTaskText } = require("../helpers/phase20-fixtures.js");

const INDICATION = "amyotrophic lateral sclerosis";
const FIXTURE_CSV = path.join(__dirname, "..", "fixtures", "run7-als-benchmark", "design-benchmark.csv");

// Shaped like the real fetcher's output: the eligible total rides on the array, non-enumerable.
function run7Cohort() {
  const records = FC.recordsFromBenchmarkCsv(fs.readFileSync(FIXTURE_CSV, "utf8"));
  Object.defineProperty(records, "eligibleTotal", { value: 64, enumerable: false, configurable: true });
  return records;
}

// The search-coverage record a section's metadata carries when the cohort reached its prompt.
const COHORT_REACHED_A_PROMPT = [{
  role: "competitive_intel_analyst",
  source: "ctgov_design_benchmark",
  action: "executeTool",
  query: "",
  status: "returned",
  records: 20
}];

const WRONG_AND_RIGHT = [
  `Comparable programs include trial ${GROUNDED_NCT}.`,
  "",
  "ALSFRS-R is the primary endpoint in 14 of 20 trials.",
  "",
  "12 of 20 trials are quadruple-masked."
].join("\n");

const MARKED = "14 of 20 trials [NUMBER MISMATCH: registry records show 9 of 20 — primary outcome names ALSFRS-R]";

function spawnerWriting(rootDir, text, metadataExtras) {
  return {
    spawnMission: async (envelope) => {
      const outputPath = writeTaskText(rootDir, "task-numeral-1", text, {
        fetched_citation_ids: [GROUNDED_NCT],
        rights: { commercial_use_allowed: true, redistribution_allowed: true },
        source_domain: "approved.example",
        ...metadataExtras
      });
      const missionRoot = path.join(rootDir, "workspace", "missions", envelope.mission_id);
      const subtask = {
        subtask_id: "sub-1",
        output_path: outputPath,
        status: "completed",
        agent_id: `${envelope.mission_id}:literature_reviewer:2`
      };
      writeJson(path.join(missionRoot, "mission.json"), envelope);
      writeJson(path.join(missionRoot, "status.json"), { status: "completed" });
      writeJson(path.join(missionRoot, "artifacts", "mission-summary.json"), { subtask_results: [subtask] });
      return { ok: true, subtask_results: [{ ...subtask, metadata_path: path.join(path.dirname(outputPath), "metadata.json") }] };
    }
  };
}

async function runWith(text, metadataExtras) {
  // makeEngine builds the root first; the spawner needs it, so wire it through a late-bound holder.
  const holder = {};
  const { engine, rootDir } = await makeEngine({}, {
    researchExtras: {
      ctgovDesignBenchmark: { searchDesignCohort: async () => run7Cohort() },
      agentSpawner: { spawnMission: (envelope) => holder.spawner.spawnMission(envelope) }
    }
  });
  holder.spawner = spawnerWriting(rootDir, text, metadataExtras);
  const result = await engine.executeWorkflow(workflowDef(FULL_PIPELINE), { inputs: { indication: INDICATION } });
  assert.equal(result.ok, true, `workflow failed: ${JSON.stringify(result.error)}`);
  const bundleDir = path.join(rootDir, "workspace", "releases", result.artifacts.offer_id);
  const read = (name) => fs.readFileSync(path.join(bundleDir, "deliverables", name), "utf8");
  return { bundleDir, read, manifest: JSON.parse(read("reproducibility-manifest.json")) };
}

describe("number check — through the real engine into the sealed bundle", () => {
  it("flags the run, marks the wrong count inline, leaves the right one alone and ships the fact table", async () => {
    const { bundleDir, read, manifest } = await runWith(WRONG_AND_RIGHT, { search_coverage: COHORT_REACHED_A_PROMPT });

    assert.equal(manifest.summary.delivery_decision, "DELIVER_WITH_FLAGS");
    assert.deepEqual(manifest.summary.flag_reasons, ["numeral_mismatch"]);
    assert.equal(manifest.summary.counts.verified, manifest.summary.counts.total, "every identifier still resolved");
    const nc = manifest.summary.numeral_check;
    assert.deepEqual(nc.counts, { statements: 2, consistent: 1, mismatched: 1, unmatched: 0 });
    assert.equal(nc.marks_written, 1, "the manifest records the mark actually written");
    const wrong = nc.results.find((r) => r.status === "mismatch");
    assert.equal(wrong.section, "literature_reviewer", "a section is named by its role, never a filesystem path");
    assert.equal(`${wrong.fact.n} of ${wrong.fact.m}`, "9 of 20");
    assert.equal(wrong.fact.nct_ids.length, 9, "the nine trials behind the registry count are named");

    const report = read("report.md");
    assert.ok(report.includes(MARKED), "the buyer's report carries the mark beside the wrong count");
    assert.equal(report.split("[NUMBER MISMATCH:").length - 1, 1, "the right count is not marked");
    assert.ok(report.includes("12 of 20 trials are quadruple-masked."));
    assert.match(report, /Number check: 1 count this report states about the design-benchmark cohort does not match the count computed from the cohort's registry records and is marked \[NUMBER MISMATCH\] above \(see the Reproducibility Manifest\)\./,
      "the report's own Citation Summary states it");

    // The fact table ships beside the benchmark and says the comparison ran.
    assert.match(read("fact-table.md"), /"Number check"/);
    assert.equal(JSON.parse(read("fact-table.json")).schema, FC.FACT_TABLE_SCHEMA);

    assert.match(read("reproducibility-manifest.md"), /## Number check\n\nCounts the report states about the design-benchmark cohort .*: 2 found · 1 match · 1 mismatch · 0 not checkable\./);
    assert.match(read("citation-integrity.md"), /\| Number check \(cohort counts\) \| 2 found · 1 match · 1 mismatch · 0 not checkable, each listed in the reproducibility manifest \|/);

    // The bundle's re-resolution sentence keeps the identifiers at full strength and states the count apart.
    const claim = listFiles(bundleDir)
      .filter((f) => f.endsWith(".md"))
      .map((f) => fs.readFileSync(f, "utf8"))
      .find((t) => t.includes("Separately, the counts the report states"));
    assert.ok(claim, "the bundle's re-resolution sentence states the number check");
    assert.match(claim, /For this report all 1 resolved VERIFIED\./);
    assert.match(claim, /registry records: 1 does not match and is marked \[NUMBER MISMATCH\] in the report, and is listed beside the computed count in the accompanying Reproducibility Manifest\./);
    assert.doesNotMatch(claim, /delivery decision: DELIVER_WITH_FLAGS/, "a count flag is never described as an identifier problem");
  });

  it("checks nothing when the cohort never reached a section's prompt, and the bundle reads as before", async () => {
    const { read, manifest } = await runWith(WRONG_AND_RIGHT, {});
    assert.equal(manifest.summary.delivery_decision, "DELIVER");
    assert.deepEqual(manifest.summary.flag_reasons, []);
    assert.equal("numeral_check" in manifest.summary, false);
    assert.doesNotMatch(read("report.md"), /NUMBER MISMATCH|Number check/);
    // The fact table still ships; it just does not describe a comparison that did not run.
    assert.doesNotMatch(read("fact-table.md"), /NUMBER MISMATCH|Number check/);
    assert.doesNotMatch(read("reproducibility-manifest.md"), /Number check/);
  });

  it("keeps a run whose counts all match at full strength, with the check on record", async () => {
    const right = WRONG_AND_RIGHT.replace("14 of 20", "9 of 20");
    const { read, manifest } = await runWith(right, { search_coverage: COHORT_REACHED_A_PROMPT });
    assert.equal(manifest.summary.delivery_decision, "DELIVER");
    assert.deepEqual(manifest.summary.flag_reasons, []);
    assert.deepEqual(manifest.summary.numeral_check.counts, { statements: 2, consistent: 2, mismatched: 0, unmatched: 0 });
    assert.equal(manifest.summary.numeral_check.marks_written, 0);
    assert.doesNotMatch(read("report.md"), /NUMBER MISMATCH|Number check:/);
    assert.match(read("reproducibility-manifest.md"), /2 found · 2 match · 0 mismatch · 0 not checkable\./);
  });
});
