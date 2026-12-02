"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const { createLLMAdapter } = require("../../openclaw-bridge/core/llm-adapter.js");
const { createInteractionLog } = require("../../openclaw-bridge/core/interaction-log.js");
const { makeTmpDir, createMutableTimeProvider } = require("./_phase14-helpers.js");

test("phase14 mock provider returns deterministic response", async () => {
  const dir = await makeTmpDir();
  const timeProvider = createMutableTimeProvider();
  const interactionLog = createInteractionLog({
    timeProvider,
    storePath: path.join(dir, "interaction.json")
  });

  const adapter = createLLMAdapter({
    provider: "mock",
    config: { model: "mock-v1" },
    interactionLog,
    timeProvider
  });

  const prompt = "Summarize the following deterministic input.";
  const a = await adapter.complete(prompt, { taskId: "task-a" });
  const b = await adapter.complete(prompt, { taskId: "task-a" });

  assert.equal(a.text, b.text);
  assert.equal(a.provider, "mock");
  assert.equal(interactionLog.getInteractionCount(), 2);
});

test("phase14 provider switching info reflects selected provider", () => {
  const adapter = createLLMAdapter({ provider: "mock", config: { model: "mock-v1" } });
  const info = adapter.getProviderInfo();
  assert.equal(info.provider, "mock");
  assert.equal(info.model, "mock-v1");
});

// 2026-12-01: the local Ollama / LM Studio lane was deleted. A config that still names a removed or
// unknown provider is a configuration error, so it fails loudly and is NEVER retried on the route's
// fallback (operator choice: fail-closed), while a real backend error still falls back as before.
test("phase14 a removed provider fails with its own code and skips the role fallback", async () => {
  const adapter = createLLMAdapter({ provider: "mock", config: { model: "mock-v1" } });
  await assert.rejects(
    adapter.complete("probe", { provider: "local", fallbackProvider: "mock", taskId: "t-removed" }),
    (err) => {
      assert.equal(err.code, "PHASE14_LLM_PROVIDER_REMOVED");
      assert.match(err.message, /Ollama \/ LM Studio/);
      assert.equal(err.details.skipRoleFallback, true);
      return true;
    }
  );
});

test("phase14 an unknown provider fails as unsupported and skips the role fallback", async () => {
  const adapter = createLLMAdapter({ provider: "mock", config: { model: "mock-v1" } });
  await assert.rejects(
    adapter.complete("probe", { provider: "ollama-typo", fallbackProvider: "mock", taskId: "t-unknown" }),
    (err) => {
      assert.equal(err.code, "PHASE14_LLM_PROVIDER_UNSUPPORTED");
      assert.equal(err.details.skipRoleFallback, true);
      return true;
    }
  );
});

test("phase14 a real backend error still falls back to the route's fallbackProvider", async () => {
  const saved = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  try {
    const adapter = createLLMAdapter({ provider: "mock", config: { model: "mock-v1" } });
    // openrouter with no key throws PHASE14_LLM_MISSING_API_KEY before any network call.
    const res = await adapter.complete("probe", { provider: "openrouter", fallbackProvider: "mock", taskId: "t-fb" });
    assert.equal(res.provider, "mock");
  } finally {
    if (saved !== undefined) process.env.OPENROUTER_API_KEY = saved;
  }
});
