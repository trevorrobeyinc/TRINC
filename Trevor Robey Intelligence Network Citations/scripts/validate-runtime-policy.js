#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = process.cwd();
const trincPath = path.join(root, "trinc-bridge", "trinc.json");
const npmrcPath = path.join(root, ".npmrc");
const runtimeStatePath = path.join(root, "workspace", "runtime", "state.json");
const {
  RUNTIME_POLICY,
  validateRuntimePolicy,
  calculatePolicyChecksum,
} = require(path.join(root, "security", "runtime-policy.js"));

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

const policyValidation = validateRuntimePolicy(RUNTIME_POLICY);
if (!policyValidation.valid) {
  fail(`Runtime policy invalid: ${policyValidation.errors.join("; ")}`);
}

if (!fs.existsSync(trincPath)) {
  fail("trinc.json not found");
}

const trincConfig = JSON.parse(fs.readFileSync(trincPath, "utf8"));
if (Object.prototype.hasOwnProperty.call(trincConfig, "gateway")) {
  fail("trinc.json must not carry a gateway section (the bridge gateway was removed 2026-12-10)");
}

if (!trincConfig.execution || trincConfig.execution.allowLegacyExternalTools !== false) {
  fail("trinc.json must disable legacy external tools");
}

if (!fs.existsSync(npmrcPath)) {
  fail(".npmrc not found");
}

const npmrc = fs.readFileSync(npmrcPath, "utf8");
if (!/^registry=https:\/\/registry\.npmjs\.org\/$/m.test(npmrc)) {
  fail(".npmrc must pin registry to https://registry.npmjs.org/");
}
if (!/^ignore-scripts=true$/m.test(npmrc)) {
  fail(".npmrc must enforce ignore-scripts=true");
}

if (!fs.existsSync(runtimeStatePath)) {
  fail("workspace/runtime/state.json not found");
}
const runtimeState = JSON.parse(fs.readFileSync(runtimeStatePath, "utf8"));
if (Number(runtimeState.schemaVersion) !== 8) {
  fail("workspace/runtime/state.json schemaVersion must be 8");
}

if (!runtimeState.complianceGovernance || typeof runtimeState.complianceGovernance !== "object") {
  fail("workspace/runtime/state.json complianceGovernance block is required in schemaVersion 8");
}

const policy = runtimeState.complianceGovernance.activeReleasePolicy;
if (!policy || typeof policy !== "object") {
  fail("workspace/runtime/state.json complianceGovernance.activeReleasePolicy is required");
}

const checks = Array.isArray(policy.requiredChecks) ? policy.requiredChecks.slice().sort() : [];
const expectedChecks = ["mcp-policy", "phase2-gates", "phase6-policy", "phase7-policy"].sort();
if (JSON.stringify(checks) !== JSON.stringify(expectedChecks)) {
  fail("workspace/runtime/state.json complianceGovernance.activeReleasePolicy.requiredChecks mismatch");
}

if (Number(policy.minEvidenceFreshnessHours) !== 24) {
  fail("workspace/runtime/state.json complianceGovernance.activeReleasePolicy.minEvidenceFreshnessHours must be 24");
}

process.stdout.write(`Runtime policy validation passed (sha256=${calculatePolicyChecksum()})\n`);
