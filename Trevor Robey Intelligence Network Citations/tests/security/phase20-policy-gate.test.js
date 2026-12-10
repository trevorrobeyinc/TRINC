"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "../..");
const scriptPath = path.join(root, "scripts", "verify-phase20-policy.sh");
const { copyRepoFiles } = require(path.join(root, "tests", "helpers", "phase20-fixtures.js"));

const REQUIRED_FIXTURE_FILES = [
  ".npmrc",
  ".nvmrc",
  ".node-version",
  ".github/workflows/ci-enforcement.yml",
  "config/dataset-schemas.json",
  "config/dataset-quality-rules.json",
  "config/dataset-license-rules.json",
  "README.md",
  "docs/attack-surface.md",
  "docs/supervisor-architecture.md",
  "trinc-bridge/dataset/dataset-builder.js",
  "trinc-bridge/dataset/dataset-output-manager.js",
  "trinc-bridge/dataset/dataset-validator.js",
  "trinc-bridge/dataset/dataset-deduper.js",
  "trinc-bridge/dataset/dataset-scorer.js",
  "trinc-bridge/dataset/license-review.js",
  "trinc-bridge/dataset/provenance-tracker.js",
  "trinc-bridge/monetization/offer-builder.js",
  "trinc-bridge/monetization/deliverable-packager.js",
  "trinc-bridge/monetization/release-approval-manager.js",
  "scripts/build-verify.sh",
  "scripts/generate-offer.js",
  "scripts/approve-release.js",
  "scripts/export-release.js",
  "scripts/verify-node-runtime.js",
  "scripts/verify-phase20-policy.sh",
  "package.json"
];

async function createFixture() {
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "trinc-phase20-policy-"));
  await copyRepoFiles(tmp, REQUIRED_FIXTURE_FILES);
  return tmp;
}

function runPolicy(rootDir, env = {}) {
  return spawnSync("bash", [scriptPath, "--root", rootDir], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      ...env
    }
  });
}

test("phase20 policy gate passes for valid repository layout", async () => {
  const fixture = await createFixture();
  const run = runPolicy(fixture);
  assert.equal(run.status, 0, run.stderr || run.stdout);
  assert.match(run.stdout, /Phase 20 dataset commercialization policy verification passed/);
});

test("phase20 policy gate fails when unknown license state is no longer fail-closed", async () => {
  const fixture = await createFixture();
  const file = path.join(fixture, "config", "dataset-license-rules.json");
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  config.default_unknown_state = "allowed";
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, "utf8");

  const run = runPolicy(fixture, { PHASE20_POLICY_FORCE_NO_RG: "1" });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /default_unknown_state=blocked|default_unknown_state/);
});

test("phase20 policy gate fails when Node runtime enforcement is removed", async () => {
  const fixture = await createFixture();
  const file = path.join(fixture, ".npmrc");
  const next = fs.readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "engine-strict=true")
    .join("\n");
  fs.writeFileSync(file, next ? `${next}\n` : "", "utf8");

  const run = runPolicy(fixture, { PHASE20_POLICY_FORCE_NO_RG: "1" });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /engine-strict=true/);
});

test("phase20 policy gate fails when unsafe network logic is introduced into dataset commercialization modules", async () => {
  const fixture = await createFixture();
  const file = path.join(fixture, "trinc-bridge", "dataset", "license-review.js");
  fs.appendFileSync(file, "\nfetch('https://example.com/should-not-exist');\n", "utf8");

  const run = runPolicy(fixture, { PHASE20_POLICY_FORCE_NO_RG: "1" });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /direct network or browser automation paths/);
});
