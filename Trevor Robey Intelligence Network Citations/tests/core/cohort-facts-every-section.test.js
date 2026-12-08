"use strict";

// Phase 1b (2026-12-08): the computed counts reach the prompt of every section of the run that fetched
// the design-benchmark cohort. Run #7 (ALS, workflow-e5947dccdce0e06fde1884b5) shipped "14 of 20 trials"
// use ALSFRS-R where its records show 9: the analyst, which received the records, tabulated them
// correctly; the literature reviewer, which received only the analyst's section, miscounted it; the
// synthesizer repeated the miscount. Driven through the real agent engine and the real tool prefetch, so
// these pin that the document reaches the assembled prompt, after the section's own sources, and that the
// mission id the engine passes keeps it to that run. The fixture is run #7's own cohort.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createMutableTimeProvider, makeTmpDir } = require("./_phase14-helpers.js");
const { createTaskDefinition } = require("../../openclaw-bridge/core/task-definition-schema.js");
const { createAgentEngine } = require("../../openclaw-bridge/core/agent-engine.js");
const { createResearchOutputManager } = require("../../openclaw-bridge/core/research-output-manager.js");
const { createToolPrefetch } = require("../../openclaw-bridge/core/tool-prefetch.js");
const FC = require("../../openclaw-bridge/core/fact-compiler.js");

const FIXTURE_CSV = path.join(__dirname, "..", "fixtures", "run7-als-benchmark", "design-benchmark.csv");
const INPUTS = { indication: "amyotrophic lateral sclerosis" };
const ALSFRS = "- Primary outcome names ALSFRS-R (ALS Functional Rating Scale Revised): 9 of 20: NCT07322003,";
const SHARED_DOC = /--- DOC \d+: computed-counts\/ctgov_design_benchmark ---\n## Computed Counts: ctgov_design_benchmark\n\n_Computed counts for this run's design-benchmark cohort/;
const END_OF_EVIDENCE = "===== END OF EVIDENCE =====";

function run7Cohort() {
  const records = FC.recordsFromBenchmarkCsv(fs.readFileSync(FIXTURE_CSV, "utf8"));
  Object.defineProperty(records, "eligibleTotal", { value: 64, enumerable: false, configurable: true });
  return records;
}

// Run #7's three roles, one source each; the literature source answers empty.
function run7Prefetch() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cohort-facts-sections-"));
  fs.mkdirSync(path.join(tmpRoot, "config"));
  fs.writeFileSync(path.join(tmpRoot, "config", "tool-prefetch-map.json"), JSON.stringify({
    role_mappings: {
      competitive_intel_analyst: [
        { action: "executeTool", tool_name: "ctgov_design_benchmark", arguments: { condition: "{{indication}}" } }
      ],
      literature_reviewer: [
        { action: "executeTool", tool_name: "fixture_literature", arguments: { query: "{{indication}}" } }
      ],
      synthesizer: [
        { action: "executeTool", tool_name: "fixture_literature", arguments: { query: "{{indication}} readouts" } }
      ]
    }
  }));
  const prefetch = createToolPrefetch({
    toolUniverseMcp: { execute: async () => [] },
    rootDir: tmpRoot,
    localFetchers: { ctgov_design_benchmark: async () => run7Cohort() }
  });
  return { prefetch, cleanup: () => fs.rmSync(tmpRoot, { recursive: true, force: true }) };
}

async function makeEngine() {
  const timeProvider = createMutableTimeProvider();
  const outputDir = await makeTmpDir("openclaw-cohort-facts-");
  const prompts = [];
  const engine = createAgentEngine({
    timeProvider,
    config: { maxTokensPerRequest: 2048 },
    governanceBridge: {
      requestTaskApproval: async () => ({ approved: true }),
      recordTaskExecution: async () => ({ ok: true }),
      generateRLHFEntry: async () => ({ ok: true, local_mirror_path: "" })
    },
    llmAdapter: {
      complete: async (prompt) => {
        prompts.push(prompt);
        return { text: "ok", provider: "mock", model: "mock-v1", tokenCount: 1, durationMs: 1 };
      },
      getProviderInfo: () => ({ provider: "mock", model: "mock-v1" })
    },
    outputManager: createResearchOutputManager({ timeProvider, outputDir })
  });
  return { engine, prompts };
}

// One section of a mission, as the orchestrator runs it: the mission id rides in the task's constraints.
async function runSection(engine, prefetch, role, missionId) {
  const task = createTaskDefinition({
    type: "freeform",
    description: `${role} section of ${missionId}`,
    inputs: [],
    outputFormat: "markdown",
    constraints: { mission_id: missionId },
    createdAt: "2026-12-08T00:00:00.000Z"
  });
  const result = await engine.executeTask(task, {
    supervisorDecision: { approved: true, decision_id: "sup-ok" },
    agentRole: role,
    toolPrefetch: prefetch,
    workflowInputs: INPUTS
  });
  assert.equal(result.ok, true, `${role} section should complete`);
}

const occurrences = (text, needle) => text.split(needle).length - 1;

test("every later section of the run reads the cohort's computed counts as its last document", async () => {
  const { prefetch, cleanup } = run7Prefetch();
  try {
    const { engine, prompts } = await makeEngine();
    await runSection(engine, prefetch, "competitive_intel_analyst", "mission-run7");
    await runSection(engine, prefetch, "literature_reviewer", "mission-run7");
    await runSection(engine, prefetch, "synthesizer", "mission-run7");
    const [analyst, reviewer, synthesizer] = prompts;

    assert.equal(occurrences(analyst, "_Computed counts"), 1, "the cohort role reads its counts once, ahead of its records");
    assert.ok(!SHARED_DOC.test(analyst), "and no shared copy");
    for (const [role, prompt] of [["literature_reviewer", reviewer], ["synthesizer", synthesizer]]) {
      const match = prompt.match(SHARED_DOC);
      assert.ok(match, `${role}: the computed counts must reach the prompt; got:\n${prompt}`);
      assert.equal(match.index, prompt.lastIndexOf("--- DOC "), `${role}: they are the last document before it writes`);
      const counts = prompt.indexOf(ALSFRS);
      assert.ok(counts > match.index && counts < prompt.indexOf(END_OF_EVIDENCE), `${role}: run #7's endpoint count reads 9 of 20`);
      assert.equal(occurrences(prompt, "_Computed counts"), 1, `${role}: one copy`);
    }
  } finally {
    cleanup();
  }
});

test("a section of another run never reads these counts", async () => {
  const { prefetch, cleanup } = run7Prefetch();
  try {
    const { engine, prompts } = await makeEngine();
    await runSection(engine, prefetch, "competitive_intel_analyst", "mission-run7");
    await runSection(engine, prefetch, "literature_reviewer", "mission-other");
    const reviewer = prompts[1];
    assert.ok(!SHARED_DOC.test(reviewer), `another run's section must not get these counts; got:\n${reviewer}`);
    assert.ok(!reviewer.includes(ALSFRS));
  } finally {
    cleanup();
  }
});
