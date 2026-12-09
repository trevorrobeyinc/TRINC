#!/usr/bin/env node
"use strict";

// The engine reached LLM Guard over HTTPS on :8000, a mkcert-signed loopback service, so it needed the mkcert root
// CA trusted via NODE_EXTRA_CA_CERTS. LLM Guard went with Security Everything on 2026-12-04 and `promptGuard` stays
// `enabled: false` in config/llm-providers.json, so nothing dials it now. (No in-monorepo TLS proxy is left: SearXNG's :8891 went on 2026-12-01 when
// SearXNG moved to its Unix socket, the Qdrant :6433 and Miyo :8743 proxies went with Miyo the same day, and
// vault-search, SearXNG and the vault bridge are Unix sockets that need no CA.) Node
// reads that env var only at process startup, so it can't be set after the fact. If it's not
// already set (e.g. a direct `node scripts/run-workflow.js` rather than via run-workflow.sh or
// the Command Center plugin, which both set it), re-exec ourselves ONCE with it set. Guarded by
// a sentinel so it never loops, and a no-op when the CA file is absent.
if (!process.env.NODE_EXTRA_CA_CERTS && !process.env.__OPENCLAW_CA_REEXEC) {
  const _caPath = require("path").join(
    require("os").homedir(),
    "Library/Application Support/mkcert/rootCA.pem"
  );
  if (require("fs").existsSync(_caPath)) {
    const _r = require("child_process").spawnSync(process.execPath, process.argv.slice(1), {
      stdio: "inherit",
      env: { ...process.env, NODE_EXTRA_CA_CERTS: _caPath, __OPENCLAW_CA_REEXEC: "1" },
    });
    process.exit(_r.status === null ? 1 : _r.status);
  }
}

const { buildWorkflowRuntime, loadWorkflowTemplate } = require("./_workflow-runtime.js");
const {
  findMissingRequiredInputs,
  formatMissingRequiredInputs
} = require("../openclaw-bridge/core/workflow-schema.js");
const { customerRunSkip } = require("../openclaw-bridge/core/customer-run.js");

function parseArgs(argv) {
  const out = {
    template: "",
    inputs: "",
    operatorId: process.env.OPERATOR_ID || "operator-cli",
    confirm: false,
    legacyOperatorApprove: false,
    customerRun: false,
    unknown: []
  };

  for (let index = 0; index < argv.length; index += 1) {
    const token = String(argv[index] || "");
    if (token === "--template") { out.template = String(argv[index + 1] || "").trim(); index += 1; continue; }
    if (token === "--inputs") { out.inputs = String(argv[index + 1] || "").trim(); index += 1; continue; }
    if (token === "--operator-id") { out.operatorId = String(argv[index + 1] || "").trim() || out.operatorId; index += 1; continue; }
    // --confirm is the operator's approval for THIS run: role-router's Phase-15 gate
    // (PHASE15_HUMAN_APPROVAL_REQUIRED) gets it as context.operatorApproved below.
    if (token === "--confirm") { out.confirm = true; continue; }
    // Retired 2026-12-04 with the YubiKey operator-approve gate (Security Everything was retired).
    // Still accepted, and ignored, so commands copied from older notes keep working.
    if (token === "--operator-approve") { out.legacyOperatorApprove = true; continue; }
    // A paying client's run (2026-11-06, openclaw-bridge/core/customer-run.js): reads nothing from
    // earlier runs and leaves nothing for later ones. Customer runs start here, never through the door.
    if (token === "--customer-run") { out.customerRun = true; continue; }
    out.unknown.push(token);
  }

  return out;
}

function usage() {
  return [
    "Usage:",
    "  node scripts/run-workflow.js --template <template_id> --inputs '{\"key\":\"val\"}' [--operator-id <id>] [--customer-run] --confirm",
    "",
    "  --confirm            Required. The operator's approval for THIS run; research missions cannot",
    "                       execute without it (role-router's Phase-15 human-approval gate).",
    "  --operator-approve   Retired 2026-12-04 with the YubiKey gate; accepted and ignored.",
    "  --customer-run       A paying client's run: no prior-research read-back, no research-memory",
    "                       priors or ingest, no \"Recent sessions\" digest or session record, no vault",
    "                       publish, now or by any later backfill. Run customer orders this way, from",
    "                       the CLI, never through the Obsidian door.",
    "",
    "Examples:",
    "  node scripts/run-workflow.js --template drug-discovery-full --inputs '{\"compound_name\":\"aspirin\",\"indication\":\"pain\"}' --confirm",
    "  node scripts/run-workflow.js --template pharmacovigilance-report --inputs '{\"drug_class\":\"NSAID\"}' --confirm",
    "  node scripts/run-workflow.js --template general-research-pack --inputs '{\"topic\":\"AI governance\",\"input_dir\":\"workspace/research-input/sample/\"}' --confirm"
  ].join("\n");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.unknown.length > 0 || !args.template) {
    process.stderr.write(`${usage()}\n`);
    process.exit(1);
  }
  if (!args.confirm) {
    process.stderr.write("Workflow execution rejected: --confirm is required\n");
    process.exit(1);
  }

  let inputs = {};
  if (args.inputs) {
    try {
      inputs = JSON.parse(args.inputs);
    } catch (parseError) {
      process.stderr.write(`Invalid --inputs JSON: ${parseError.message}\n`);
      process.exit(1);
    }
    if (!inputs || typeof inputs !== "object" || Array.isArray(inputs)) {
      process.stderr.write("--inputs must be a JSON object\n");
      process.exit(1);
    }
  }

  const logger = {
    info(data) { process.stderr.write(`[INFO] ${JSON.stringify(data)}\n`); },
    warn(data) { process.stderr.write(`[WARN] ${JSON.stringify(data)}\n`); },
    error(data) { process.stderr.write(`[ERROR] ${JSON.stringify(data)}\n`); }
  };

  if (args.legacyOperatorApprove) {
    logger.info({
      event: "operator_approve_flag_ignored",
      reason: "--operator-approve was retired on 2026-12-04 with the YubiKey gate; --confirm is the approval"
    });
  }

  // Input preflight — before the runtime build, so a bad template id or a missing required input
  // fails in a second, with nothing spawned. loadWorkflowTemplate is filesystem-only (no runtime
  // build, no spawn). The engine repeats this check authoritatively for every other caller.
  let preflightTemplate;
  try {
    preflightTemplate = loadWorkflowTemplate(process.cwd(), args.template);
  } catch (templateError) {
    process.stderr.write(`${String(templateError.message || templateError)}\n`);
    process.exit(1);
  }
  const missingRequiredInputs = findMissingRequiredInputs(preflightTemplate, inputs);
  if (missingRequiredInputs.length > 0) {
    process.stderr.write(`${formatMissingRequiredInputs(preflightTemplate, missingRequiredInputs)}\n`);
    process.exit(1);
  }

  const result = await (async () => {
    const runtime = await buildWorkflowRuntime({ logger, customerRun: args.customerRun });
    const workflowDef = runtime.loadWorkflowTemplate(args.template);

    logger.info({
      event: "phase30_workflow_starting",
      template: args.template,
      inputs: Object.keys(inputs),
      auto_approve: workflowDef.auto_approve || false,
      customer_run: args.customerRun,
      pipeline_steps: (workflowDef.pipeline || []).length
    });

    try {
      return await runtime.workflowEngine.executeWorkflow(workflowDef, {
        inputs,
        operatorId: args.operatorId,
        // The operator's --confirm on this command line is the human approval role-router's
        // PHASE15_HUMAN_APPROVAL_REQUIRED asks for (the YubiKey ceremony that used to sit in front
        // of it was retired on 2026-12-04). This CLI is the only place repo-wide that supplies it.
        operatorApproved: args.confirm === true,
        customerRun: args.customerRun
      });
    } finally {
      // Tear down the ToolUniverse SMCP server (+ its health-check interval) so the
      // process can exit cleanly instead of hanging with an orphaned subprocess.
      if (typeof runtime.shutdown === "function") {
        runtime.shutdown();
      }
    }
  })();

  // Post-run vault write (2026-09-22, Obsidian re-integration plan D1-A). Until now a headless run
  // wrote NOTHING to the Obsidian vault — the only writer was the Command Center plugin, which fires
  // only for runs it dispatched itself while Obsidian is open. The engine now writes the same
  // `OpenClaw/<template>/<date> <label>/` note set itself, after the citation gate passed, and
  // records `artifacts.vault_notes` in workflow.json so the plugin rehydrates instead of writing
  // twice. Fail-soft and gated inside the publisher (completed + PASS + not mock + vault present):
  // its assessShippability reads each agent's provider from the run itself, so a mock run is a
  // recorded skip, and no vault problem can fail a research run.
  // Config: config/vault-publish.json (or OPENCLAW_VAULT_PUBLISH=0 to switch it off).
  // A customer run skips both post-run steps here; workflow.json's customer_run marker makes the
  // publisher refuse it later too (any backfill, any plugin load).
  if (result && result.ok && args.customerRun) {
    result.vault_publish = customerRunSkip("vault publish");
    result.research_memory_ingest = customerRunSkip("research-memory ingest");
  } else if (result && result.ok) {
    try {
      const { createWorkflowVaultPublisher } = require("../openclaw-bridge/vault/workflow-vault-publisher.js");
      const publisher = createWorkflowVaultPublisher({ rootDir: process.cwd(), logger });
      result.vault_publish = await publisher.publishWorkflow(result.workflow_id);
    } catch (publishError) {
      logger.warn({ event: "vault_publish_failed", workflow_id: result.workflow_id, error: String(publishError && publishError.message || publishError) });
      result.vault_publish = { ok: false, action: "failed", error: String(publishError && publishError.message || publishError) };
    }
  }

  // Post-run research-memory ingest (2026-09-22, plan D5): a shippable run's synthesizer pack
  // becomes a cross-run prior. Same gates as the vault write (one assessShippability), idempotent on the pack's content
  // hash, fail-soft, and a recorded skip while config/vault-publish.json researchMemory.enabled
  // is false. The spawn runs the store offline (EMBED_ALLOW_REMOTE=0): a run can never download the
  // embedding model — that is the operator's one-time `scripts/research-memory.js ingest
  // --allow-remote-model`.
  if (result && result.ok && !args.customerRun) {
    try {
      const { createResearchMemory } = require("../openclaw-bridge/mcp/research-memory-mcp/index.js");
      result.research_memory_ingest = await createResearchMemory({ rootDir: process.cwd(), logger }).ingestWorkflow(result.workflow_id);
    } catch (ingestError) {
      logger.warn({ event: "research_memory_ingest_failed", workflow_id: result.workflow_id, error: String(ingestError && ingestError.message || ingestError) });
      result.research_memory_ingest = { ok: false, action: "failed", error: String(ingestError && ingestError.message || ingestError) };
    }
  }

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);

  return result.ok ? 0 : 1;
}

main()
  .then((code) => {
    const exitCode = typeof code === "number" ? code : 0;
    const exit = () => process.exit(exitCode);
    // The final result JSON (written above) may still be buffered; a synchronous
    // process.exit() can truncate it. Wait for stdout to drain, with a 2s backstop so a
    // closed pipe can never re-hang the CLI (runtime.shutdown() already removed the known
    // long-lived handles — the forced exit stays as the backstop).
    if (process.stdout.writableLength > 0) {
      process.stdout.once("drain", exit);
      setTimeout(exit, 2000).unref();
    } else {
      exit();
    }
  })
  .catch((error) => {
    process.stderr.write(`${error && error.stack ? error.stack : String(error)}\n`, () => process.exit(1));
    setTimeout(() => process.exit(1), 2000).unref();
  });
