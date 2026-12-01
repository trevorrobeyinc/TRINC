// Tests for src/zettelkasten/settings-import.ts: the one-time import of the retired vault-zettelkasten plugin's
// data.json into Command Center's zk* settings (2026-12-01). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { importVaultZkSettings } from "../src/zettelkasten/settings-import.ts";

// The live data.json on 2026-12-01 (every value a default; the licence key field empty).
const LIVE = {
  llmProvider: "openai",
  llmBaseUrl: "https://models.brevilabs.com/v1",
  llmModelName: "copilot-plus-flash",
  llmApiKey: "",
  llmTemperature: 0.7,
  llmMaxTokens: 2048,
  miyoBaseUrl: "https://127.0.0.1:8743",
  qdrantBaseUrl: "https://127.0.0.1:6433",
  qdrantCollection: "miyo",
  enableOrphanScan: true,
  enableHealthDigest: true,
  enableSerendipityDigest: true,
  reportsFolder: "Zettelkasten/Reports",
};

test("the live settings map one to one onto the zk* keys", () => {
  assert.deepEqual(importVaultZkSettings(LIVE), {
    zkLlmBaseUrl: "https://models.brevilabs.com/v1",
    zkLlmModelName: "copilot-plus-flash",
    zkLlmTemperature: 0.7,
    zkLlmMaxTokens: 2048,
    zkEnableOrphanScan: true,
    zkEnableHealthDigest: true,
    zkEnableSerendipityDigest: true,
    zkReportsFolder: "Zettelkasten/Reports",
  });
});

test("the licence key, the provider and the retired Miyo/Qdrant settings never carry over", () => {
  const out = importVaultZkSettings({ ...LIVE, llmApiKey: "sk-not-a-real-key" }) as Record<string, unknown>;
  for (const value of Object.values(out)) assert.notEqual(value, "sk-not-a-real-key");
  for (const key of Object.keys(out)) assert.ok(key.startsWith("zk"), `unexpected key ${key}`);
  assert.equal(JSON.stringify(out).includes("8743"), false);
  assert.equal(JSON.stringify(out).includes("6433"), false);
});

test("an http or host-less model URL is refused: it would receive the note text and the key", () => {
  assert.equal(importVaultZkSettings({ llmBaseUrl: "http://models.example/v1" }).zkLlmBaseUrl, undefined);
  assert.equal(importVaultZkSettings({ llmBaseUrl: "https://" }).zkLlmBaseUrl, undefined);
  assert.equal(importVaultZkSettings({ llmBaseUrl: "  https://models.brevilabs.com/v1  " }).zkLlmBaseUrl, "https://models.brevilabs.com/v1");
});

test("a reports folder must stay a plain vault-relative folder", () => {
  const folder = (f: unknown) => importVaultZkSettings({ reportsFolder: f }).zkReportsFolder;
  assert.equal(folder("Reports/Weekly/"), "Reports/Weekly");
  assert.equal(folder("/etc"), undefined);
  assert.equal(folder("../outside"), undefined);
  assert.equal(folder("a/../../b"), undefined);
  assert.equal(folder(".obsidian/plugins"), undefined);
  assert.equal(folder("a//b"), undefined);
  assert.equal(folder("   "), undefined);
});

test("wrong types and out-of-range numbers are skipped, leaving Command Center's defaults", () => {
  assert.deepEqual(
    importVaultZkSettings({
      llmModelName: "",
      llmTemperature: 9,
      llmMaxTokens: 12.5,
      enableOrphanScan: "yes",
      enableHealthDigest: 1,
      reportsFolder: 42,
    }),
    {}
  );
  assert.deepEqual(importVaultZkSettings({ llmTemperature: 0, llmMaxTokens: 1 }), { zkLlmTemperature: 0, zkLlmMaxTokens: 1 });
});

test("anything that is not a JSON object imports nothing", () => {
  for (const raw of [null, undefined, 42, "text", [], [LIVE]]) assert.deepEqual(importVaultZkSettings(raw), {});
});
