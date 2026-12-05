"use strict";

// The YubiKey operator-approve gate was retired on 2026-12-04. These tests run the real
// scripts/run-workflow.js as a subprocess and prove, without spending anything, that:
//   - a workflow starts with --confirm alone, and the engine receives operatorApproved: true
//     (the human approval role-router's PHASE15_HUMAN_APPROVAL_REQUIRED asks for);
//   - the retired --operator-approve flag is still accepted, and ignored;
//   - without --confirm nothing starts.
// A --require preload replaces only buildWorkflowRuntime with a stub engine that records the
// context it was handed and returns a failed result, so no runtime is built, no model is called
// and the post-run vault publish and memory ingest never run.

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ENGINE_ROOT = path.resolve(__dirname, "..", "..");

const PRELOAD = `"use strict";
const fs = require("node:fs");
const path = require("node:path");
const runtimeModule = require(path.join(process.cwd(), "scripts", "_workflow-runtime.js"));
runtimeModule.buildWorkflowRuntime = async () => ({
  loadWorkflowTemplate: (id) => runtimeModule.loadWorkflowTemplate(process.cwd(), id),
  workflowEngine: {
    async executeWorkflow(def, context) {
      fs.writeFileSync(process.env.RUN_WORKFLOW_STUB_OUT, JSON.stringify({
        template: def.workflow_template_id,
        operatorApproved: context.operatorApproved,
        customerRun: context.customerRun
      }));
      return { ok: false, error: "stubbed engine: nothing executed" };
    }
  },
  shutdown() {}
});
`;

function runWorkflowCli(args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-workflow-approval-"));
  try {
    const preload = path.join(dir, "stub-runtime.js");
    const out = path.join(dir, "captured.json");
    fs.writeFileSync(preload, PRELOAD);
    const env = { ...process.env, __OPENCLAW_CA_REEXEC: "1", RUN_WORKFLOW_STUB_OUT: out };
    const proc = spawnSync(process.execPath, ["--require", preload, "scripts/run-workflow.js", ...args], {
      cwd: ENGINE_ROOT, env, encoding: "utf8", timeout: 60000
    });
    const captured = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : null;
    return { status: proc.status, stderr: proc.stderr, captured };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const INPUTS = JSON.stringify({ drug_class: "NSAID" });

describe("run-workflow.js — operator approval after the YubiKey gate's retirement", () => {
  it("starts a workflow with --confirm alone and hands the engine operatorApproved: true", () => {
    const run = runWorkflowCli(["--template", "pharmacovigilance-report", "--inputs", INPUTS, "--confirm"]);
    assert.ok(run.captured, `the engine was reached; stderr:\n${run.stderr}`);
    assert.equal(run.captured.template, "pharmacovigilance-report");
    assert.equal(run.captured.operatorApproved, true);
    assert.doesNotMatch(run.stderr, /denied/i);
    assert.doesNotMatch(run.stderr, /operator_approve_flag_ignored/);
    assert.equal(run.status, 1, "the stub engine's failed result is the exit code");
  });

  it("still accepts the retired --operator-approve flag, and ignores it", () => {
    const run = runWorkflowCli(["--template", "pharmacovigilance-report", "--inputs", INPUTS, "--operator-approve", "--confirm"]);
    assert.ok(run.captured, `the engine was reached; stderr:\n${run.stderr}`);
    assert.equal(run.captured.operatorApproved, true);
    assert.match(run.stderr, /operator_approve_flag_ignored/);
    assert.doesNotMatch(run.stderr, /^Usage:/m);
  });

  it("starts nothing without --confirm", () => {
    const run = runWorkflowCli(["--template", "pharmacovigilance-report", "--inputs", INPUTS]);
    assert.equal(run.status, 1);
    assert.equal(run.captured, null, "the engine was never reached");
    assert.match(run.stderr, /--confirm is required/);
  });
});
