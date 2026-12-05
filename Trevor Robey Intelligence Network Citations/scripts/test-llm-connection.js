#!/usr/bin/env node
"use strict";

const { buildPhase14Runtime } = require("./_phase14-agent-utils.js");

// A connectivity probe the operator runs by hand: it spawns a REAL `claude -p` on the default
// provider. `--provider mock` proves the adapter contract without a model call. (--operator-approve
// was retired on 2026-12-04 with the YubiKey gate; it is ignored like any other unknown token.)
function parseArgs(argv) {
  const out = { provider: "", model: "" };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--provider") { out.provider = String(argv[i + 1] || "").trim(); i += 1; continue; }
    if (argv[i] === "--model") { out.model = String(argv[i + 1] || "").trim(); i += 1; continue; }
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  const runtime = await buildPhase14Runtime({
    config: {
      provider: args.provider,
      model: args.model
    }
  });

  const response = await runtime.llmAdapter.complete("Phase14 connectivity test prompt", {
    taskId: "phase14-connection-test",
    model: args.model
  });

  process.stdout.write(`${JSON.stringify({
    ok: true,
    provider: response.provider,
    model: response.model,
    tokenCount: response.tokenCount,
    textPreview: String(response.text || "").slice(0, 200)
  }, null, 2)}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error && error.stack ? error.stack : String(error)}\n`);
  process.exit(1);
});
