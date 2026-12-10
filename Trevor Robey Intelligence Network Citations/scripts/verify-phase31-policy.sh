#!/usr/bin/env bash
set -euo pipefail

# Phase 31: Research API & Scheduling — Policy Verification
# Validates that all Phase 31 governance requirements are met.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --root)
      [[ $# -ge 2 ]] || { echo "ERROR: --root requires a path argument" >&2; exit 1; }
      ROOT_DIR="$(cd "$2" && pwd)"
      shift 2
      ;;
    *)
      echo "ERROR: unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

FAILURES=0

check() {
  local desc="$1"
  shift
  if "$@" > /dev/null 2>&1; then
    echo "OK:   $desc"
  else
    echo "FAIL: $desc"
    FAILURES=$((FAILURES + 1))
  fi
}

echo "=== Phase 31 Policy Verification ==="
echo ""

# 1. Research API module
check "trinc-bridge/bridge/research-api.js exists" \
  test -f "$ROOT_DIR/trinc-bridge/bridge/research-api.js"

# 2. Workflow scheduler module
check "trinc-bridge/core/workflow-scheduler.js exists" \
  test -f "$ROOT_DIR/trinc-bridge/core/workflow-scheduler.js"

# 3. Usage meter module
check "trinc-bridge/core/usage-meter.js exists" \
  test -f "$ROOT_DIR/trinc-bridge/core/usage-meter.js"

# 4. Scheduled workflows config
check "config/scheduled-workflows.json exists" \
  test -f "$ROOT_DIR/config/scheduled-workflows.json"

# 5-7 (bridge-routing.js API_RESEARCH, bridge-auth.js API_CLIENT) went with the bridge gateway, 2026-12-10.

echo ""
if [ "$FAILURES" -gt 0 ]; then
  echo "=== Phase 31 Policy Verification: $FAILURES CHECK(S) FAILED ==="
  exit 1
fi

echo "=== Phase 31 Policy Verification: ALL CHECKS PASSED ==="
exit 0
