#!/usr/bin/env bash
# refresh-graveyard-feeds.sh — rebuild every Trial Graveyard Feed therapeutic area into a dated
# STAGING folder (never over the shipped data/), print one summary line per area, then run the
# feed-refresh check on every area (build-graveyard-feed.js verifyStagedArea) and on the listing
# folder's hand-written copy (verifyListingCopy). Exits 1 when an area failed to build or either check
# failed. The staging folder's refresh.log is the build's own record: it is not a file for buyers.
#
# Usage (from anywhere):
#   bash "/Users/myhome/TRINC/Trevor Robey Intelligence Network Citations/scripts/refresh-graveyard-feeds.sh" [YYYY-MM-DD]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AS_OF="${1:-$(date -u +%Y-%m-%d)}"
STAGE="$ROOT/workspace/aws-marketplace-listing/trial-graveyard-feed/refresh-$AS_OF"
LOG="$STAGE/refresh.log"

CONDITIONS=(
  "glioblastoma"
  "pancreatic cancer"
  "Alzheimer disease"
  "amyotrophic lateral sclerosis"
  "sickle cell disease"
  "idiopathic pulmonary fibrosis"
  "non-small cell lung cancer"
  "breast cancer"
  "prostate cancer"
  "Parkinson disease"
  "multiple sclerosis"
  "nonalcoholic steatohepatitis"
)

slug() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+|-+$//g' | cut -c1-60; }

mkdir -p "$STAGE"
cd "$ROOT"
echo "Refreshing ${#CONDITIONS[@]} areas as of $AS_OF into $STAGE" | tee "$LOG"
SLUGS=()
for c in "${CONDITIONS[@]}"; do
  s="$(slug "$c")"
  SLUGS+=("$s")
  echo "--- $c" | tee -a "$LOG"
  if ! node scripts/build-graveyard-feed.js --condition "$c" --asOf "$AS_OF" --teaserRows 5 \
       --out "$STAGE/$s" >>"$LOG" 2>&1; then
    echo "FAILED: $c (see $LOG)" | tee -a "$LOG"
  fi
  sleep 2
done

echo | tee -a "$LOG"
set +e
node -e '
  const path = require("path");
  const { verifyStagedArea, verifyListingCopy } = require(process.argv[1]);
  const listing = process.argv[2];
  const stage = process.argv[3];
  const slugs = process.argv.slice(4);
  let failed = 0, rows = 0, stated = 0, coded = 0;
  console.log("area | rows | registry count | complete | no stated reason | coded | unclassified | check");
  for (const slug of slugs) {
    const result = verifyStagedArea(path.join(stage, slug));
    const s = result.summary;
    if (!result.ok) failed += 1;
    if (!s) { console.log(`${slug} | - | - | - | - | - | - | FAIL: ${result.problems.join("; ")}`); continue; }
    const r = s.stop_reason;
    rows += s.paid.total; stated += r.stated; coded += r.coded;
    console.log(`${s.condition} | ${s.paid.total} | ${s.census.eligible_total} | ${s.census.complete ? "yes" : "NO"} | ` +
      `${r.not_stated} | ${r.coded} of ${r.stated} (${r.coverage_pct}%) | ${r.unclassified} | ` +
      (result.ok ? "PASS" : `FAIL: ${result.problems.join("; ")}`));
  }
  const pct = stated ? Math.round((coded / stated) * 1000) / 10 : 0;
  console.log(`TOTAL | ${rows} rows | stop reasons coded ${coded} of ${stated} stated (${pct}%) | ${slugs.length - failed} of ${slugs.length} areas pass`);
  // README.md and NOTICE.md go to buyers with the build; product-description.md goes onto the listing.
  const copy = verifyListingCopy(listing);
  console.log(`listing copy (README.md, NOTICE.md, product-description.md) | ${copy.ok ? "PASS" : `FAIL: ${copy.problems.join("; ")}`}`);
  process.exit(failed || !copy.ok ? 1 : 0);
' "$ROOT/scripts/build-graveyard-feed.js" "$ROOT/workspace/aws-marketplace-listing/trial-graveyard-feed" "$STAGE" "${SLUGS[@]}" 2>&1 | tee -a "$LOG"
STATUS=${PIPESTATUS[0]}
set -e
echo "Done. Staging folder: $STAGE"
exit "$STATUS"
