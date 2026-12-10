#!/usr/bin/env bash
# verify-operator-gate-policy.sh — asserts how the operator's approval reaches the engine.
#
# Since 2026-12-04 the operator's approval for a run is the --confirm on the command line. The
# YubiKey operator-approve ceremony that used to sit in front of it (scripts/_operator-gate-cli.js +
# openclaw-bridge/core/operator-approve-gate.js, with its CLI in ~/Security Everything) was retired
# with Security Everything, by operator decision. role-router's Phase-15 human-approval gate
# (PHASE15_HUMAN_APPROVAL_REQUIRED, covered by verify-phase15-policy.sh) is unchanged; this script
# covers its CLI side:
#   1. the retired ceremony stays gone (its modules, its CLI, its state directory);
#   2. run-workflow.js, the one place repo-wide that supplies `operatorApproved`, still requires
#      --confirm and supplies the approval from it, never a constant;
#   3. the lanes that cannot thread that approval keep refusing up front with the real reason.
#
# Fail-closed by construction: a missing required file is a FAILURE, never a skip.
set -euo pipefail

SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "${SELF_DIR}/.." && pwd)"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --root)
      [[ $# -ge 2 ]] || { echo "ERROR: --root requires a path argument" >&2; exit 1; }
      ROOT="$(cd "$2" && pwd)"
      shift 2
      ;;
    *)
      echo "ERROR: unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

fail() {
  echo "$1" >&2
  exit 1
}

require_file() {
  [[ -f "$1" ]] || fail "operator-gate policy: required file missing: ${1#"$ROOT"/}"
}

require_pattern() {
  local pattern="$1" file_path="$2" message="$3"
  require_file "$file_path"
  grep -Eq -- "$pattern" "$file_path" || fail "operator-gate policy: $message"
}

# 1. The retired YubiKey ceremony stays retired (operator decision, 2026-12-04).
for retired in scripts/_operator-gate-cli.js trinc-bridge/core/operator-approve-gate.js; do
  [[ ! -e "$ROOT/$retired" ]] \
    || fail "operator-gate policy: $retired was retired on 2026-12-04 with the YubiKey gate and must not come back"
done
# The gate's state directory was ~/.local/state/openclaw-approve/; the 2026-12-02 relabel planned trinc-approve/,
# which was never created. Either name in code means the gate is back.
RETIRED_PATTERN='verifyAndConsumeOperatorApproval|enforceOperatorGate|_operator-gate-cli|operator-approved?-gate|(openclaw|trinc)-approve|yk-aqua-preflight'
RETIRED_HITS="$(grep -rlE --include='*.js' --include='*.cjs' --include='*.mjs' --include='*.sh' -- "$RETIRED_PATTERN" \
  "$ROOT/scripts" "$ROOT/trinc-bridge" 2>/dev/null | grep -vF "$ROOT/scripts/verify-operator-gate-policy.sh" || true)"
if [[ -n "$RETIRED_HITS" ]]; then
  echo "$RETIRED_HITS" >&2
  fail "operator-gate policy: code still calls the retired YubiKey gate (its CLI, its state directory or its helpers)"
fi

# 2. run-workflow.js requires --confirm and threads the approval from it.
require_pattern 'confirm is required' "$ROOT/scripts/run-workflow.js" \
  "run-workflow.js must refuse to start without --confirm"
require_pattern 'operatorApproved:[[:space:]]*args\.confirm[[:space:]]*===[[:space:]]*true' "$ROOT/scripts/run-workflow.js" \
  "run-workflow.js must supply operatorApproved from the operator's --confirm (never a constant)"

# 3. The lanes that cannot thread operator approval refuse BEFORE any work starts.
require_pattern 'LANE_IS_AUTHORIZATION_CAPABLE' "$ROOT/scripts/run-dataset-mission.js" \
  "run-dataset-mission.js must keep its explicit authorization-capability guard"
require_pattern 'lane_cannot_thread_operator_approval' "$ROOT/scripts/run-research-task.js" \
  "run-research-task.js must refuse mission/resume up front"

# 4. A refusal must never be masked by a broken audit sink.
require_pattern 'function denyAndExit' "$ROOT/scripts/run-research-task.js" \
  "run-research-task.js must route rejections through denyAndExit (reason to stderr first, then the ledger append)"

echo "Operator gate policy verification passed"
