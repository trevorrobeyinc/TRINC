// Tests for src/legacy-engine-settings.ts (settings saved before the OpenClaw -> TRINC relabel of 2026-12-10).
// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { migrateLegacyEngineSettings } from "../src/legacy-engine-settings.ts";

const ENGINE = "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations";

test("an install saved before the relabel gets trincPath and the TRINC run folder", () => {
  // The shape My Digital Garden's data.json had on 2026-12-02, and still had on 2026-12-10.
  const stored: Record<string, unknown> = { openclawPath: ENGINE, vaultOutputFolder: "OpenClaw", autoRunZettelkasten: true };
  assert.equal(migrateLegacyEngineSettings(stored), true);
  assert.deepEqual(stored, { trincPath: ENGINE, vaultOutputFolder: "TRINC", autoRunZettelkasten: true });
});

test("the migration is a no-op the second time and on empty settings", () => {
  const stored: Record<string, unknown> = { openclawPath: ENGINE, vaultOutputFolder: "OpenClaw" };
  migrateLegacyEngineSettings(stored);
  assert.equal(migrateLegacyEngineSettings(stored), false);
  assert.equal(migrateLegacyEngineSettings({}), false);
  assert.equal(migrateLegacyEngineSettings({ trincPath: ENGINE, vaultOutputFolder: "TRINC" }), false);
});

test("an existing trincPath wins over a leftover openclawPath, which is dropped", () => {
  const stored: Record<string, unknown> = { openclawPath: "/old/place", trincPath: ENGINE };
  assert.equal(migrateLegacyEngineSettings(stored), true);
  assert.deepEqual(stored, { trincPath: ENGINE });
});

test("a run folder the operator chose themselves is left alone", () => {
  const stored: Record<string, unknown> = { vaultOutputFolder: "Research/Runs" };
  assert.equal(migrateLegacyEngineSettings(stored), false);
  assert.deepEqual(stored, { vaultOutputFolder: "Research/Runs" });
});
