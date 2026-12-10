"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

const root = path.resolve(__dirname, "../..");

// The bridge gateway's contract tests (types.ts, state-store.ts, server.ts, worker.ts) went with
// the gateway on 2026-12-10.

// ── execution-router.ts contract tests ──

test("execution-router.ts uses Phase 26 node ID", () => {
  const routerPath = path.join(root, "trinc-bridge", "src", "core", "execution-router.ts");
  const content = fs.readFileSync(routerPath, "utf8");
  assert.ok(content.includes("phase26-bridge-node"), "must use phase26-bridge-node ID");
  assert.ok(!content.includes('"phase1-node"'), "must not reference phase1-node");
});

test("execution-router.ts tracks Phase 26 counters", () => {
  const routerPath = path.join(root, "trinc-bridge", "src", "core", "execution-router.ts");
  const content = fs.readFileSync(routerPath, "utf8");
  assert.ok(content.includes("phase26_jobs_routed"), "must track phase26_jobs_routed counter");
  assert.ok(content.includes("phase26_jobs_denied"), "must track phase26_jobs_denied counter");
  assert.ok(content.includes("phase26_jobs_stub"), "must track phase26_jobs_stub counter");
});

test("execution-router.ts preserves supervisor execution denial boundary", () => {
  const routerPath = path.join(root, "trinc-bridge", "src", "core", "execution-router.ts");
  const content = fs.readFileSync(routerPath, "utf8");
  assert.ok(content.includes("SUPERVISOR_EXECUTION_DENIED"), "must deny supervisor tool execution");
  assert.ok(content.includes("Supervisor cannot execute tools directly"), "must explain supervisor denial");
});

test("execution-router.ts uses Phase 26 attestation stub codes", () => {
  const routerPath = path.join(root, "trinc-bridge", "src", "core", "execution-router.ts");
  const content = fs.readFileSync(routerPath, "utf8");
  assert.ok(content.includes("PHASE26_ATTESTATION_STUB"), "must use Phase 26 attestation stub code");
  assert.ok(content.includes("PHASE26_VERIFICATION_STUB"), "must use Phase 26 verification stub code");
  assert.ok(content.includes("PHASE26_TOOL_STUB"), "must use Phase 26 tool stub code");
});

// ── Phase 26 doc contract tests ──

test("phase26 doc covers full consolidation scope", () => {
  const docPath = path.join(root, "docs", "phase26-bridge-runtime-and-execution-routing.md");
  const content = fs.readFileSync(docPath, "utf8");
  assert.ok(content.includes("Phase 26: Bridge Runtime and Execution Router Consolidation"), "must have full Phase 26 title");
  assert.ok(content.includes("Phase 26A"), "must reference Phase 26A prerequisite");
  assert.ok(content.includes("JobExecutionContext"), "must document JobExecutionContext");
  assert.ok(content.includes("JobExecutionResult"), "must document JobExecutionResult");
  assert.ok(content.includes("fail-closed"), "must document fail-closed behavior");
  assert.ok(content.includes("manual-only"), "must preserve manual-only boundary language");
  assert.ok(content.includes("Direct external tool execution remains blocked"), "must reference tool execution block");
});
