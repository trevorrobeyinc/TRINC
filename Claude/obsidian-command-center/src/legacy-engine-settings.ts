/**
 * One-time migration of settings saved before the OpenClaw → TRINC relabel (decided 2026-12-02, landed 2026-12-10).
 *
 * Two stored values carry the old name:
 *   - `openclawPath`: the engine folder. The key became `trincPath` (same meaning, same value).
 *   - `vaultOutputFolder`: the vault folder runs are written to. The default was "OpenClaw"; it is
 *     "TRINC" now, and the eight existing runs move to TRINC/ in the same cutover (the engine's
 *     config/vault-publish.json says "TRINC" too, and both must agree, or the publisher's
 *     already-published check looks in the wrong folder and republishes every run).
 *
 * Contract, the same shape as semantic-search/settings-migration.ts: mutate `stored` in place
 * (it is the raw object from data.json, before DEFAULT_SETTINGS are merged in) and return true
 * when anything changed, so loadSettings saves the migrated settings once. Return false when
 * there was nothing to do; running it twice must be a no-op the second time.
 */
export function migrateLegacyEngineSettings(stored: Record<string, unknown>): boolean {
  let changed = false;

  if (Object.prototype.hasOwnProperty.call(stored, "openclawPath")) {
    // A non-empty trincPath is the operator's newer choice and wins; an empty one is no choice at all.
    const hasTrincPath = typeof stored.trincPath === "string" && stored.trincPath.trim() !== "";
    if (!hasTrincPath) stored.trincPath = stored.openclawPath;
    delete stored.openclawPath;
    changed = true;
  }

  // Only the old default moves. A folder the operator typed themselves stays where they put it.
  if (stored.vaultOutputFolder === "OpenClaw") {
    stored.vaultOutputFolder = "TRINC";
    changed = true;
  }

  return changed;
}
