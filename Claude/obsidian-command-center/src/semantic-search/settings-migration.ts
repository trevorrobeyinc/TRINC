/**
 * One-time move of Command Center's Miyo-era settings to the backend-neutral semantic-search keys (2026-12-01).
 *
 * A stored value carries over when the new key is not stored yet and the old value has the right type, so the
 * operator's choices survive (notably `miyoEnabled: false`, set on 2026-12-01 when Miyo was uninstalled, stays
 * off as `semanticSearchEnabled: false`). Then the old keys are removed, `miyoPort` included: the new backend is a
 * Unix socket and has no port, and a stored port would only suggest otherwise. Pure: mutates and reports.
 */

const RENAMES: ReadonlyArray<readonly [oldKey: string, newKey: string, type: "boolean" | "number"]> = [
  ["miyoEnabled", "semanticSearchEnabled", "boolean"],
  ["miyoSimilarityThreshold", "semanticSimilarityThreshold", "number"],
  ["miyoMaxResults", "semanticMaxResults", "number"],
  ["miyoIndexWaitMs", "semanticIndexWaitMs", "number"],
  ["miyoIndexPollIntervalMs", "semanticIndexPollIntervalMs", "number"],
  ["miyoSearchRetries", "semanticSearchRetries", "number"],
];

const DROPPED = ["miyoPort"];

/** Migrate `stored` (the raw data.json object) in place. Returns true when anything changed, so the caller saves. */
export function migrateMiyoSettings(stored: Record<string, unknown>): boolean {
  let changed = false;
  for (const [oldKey, newKey, type] of RENAMES) {
    if (!(oldKey in stored)) continue;
    const value = stored[oldKey];
    const valid = type === "number" ? typeof value === "number" && Number.isFinite(value) : typeof value === type;
    if (!(newKey in stored) && valid) stored[newKey] = value;
    delete stored[oldKey];
    changed = true;
  }
  for (const key of DROPPED) {
    if (key in stored) {
      delete stored[key];
      changed = true;
    }
  }
  return changed;
}
