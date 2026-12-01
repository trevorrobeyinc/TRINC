#!/bin/zsh
# Install (or reload) the boot-persistent launchd unit for the private SearXNG
# instance. Idempotent: safe to re-run after editing the plist template or the launcher.
#
# Unix socket only since 2026-12-01 (record: ops/security/searxng-uds-2026-12-01.md): the unit
# runs searxng-uds.py, which this script stages next to the venv, and SearXNG answers on
# ~/.local/state/trinc/run/searxng.sock (0600) and on no TCP port. 8890 and 8891 are retired.
#
# Paths all resolve to the INTERNAL volume so the launchd user-agent can read
# them (the /Volumes/ExtraCurricular TCC gotcha). Run WITHOUT sudo — this is a
# user LaunchAgent, not a system daemon.
set -e -u
set -o pipefail

LABEL="com.trevorrobey.searxng"
HERE="${0:A:h}"                       # dir containing this script (repo copy)
REPO="${HERE:h:h:h}"                  # the monorepo root
TEMPLATE="$HERE/com.trevorrobey.searxng.plist.template"
LAUNCHER_SRC="$HERE/searxng-uds.py"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
SXNG_DIR="$HOME/.local/share/searxng"
VENV_PY="$SXNG_DIR/venv/bin/python"
LAUNCHER="$SXNG_DIR/searxng-uds.py"
SETTINGS="$HOME/.config/searxng/settings.yml"
SOCKET="$HOME/.local/state/trinc/run/searxng.sock"

echo "== preflight =="
[ -x "$VENV_PY" ]      || { echo "ERROR: venv python not found at $VENV_PY — run the install first." >&2; exit 1; }
[ -f "$SETTINGS" ]     || { echo "ERROR: settings not found at $SETTINGS." >&2; exit 1; }
[ -f "$TEMPLATE" ]     || { echo "ERROR: plist template missing at $TEMPLATE." >&2; exit 1; }
[ -f "$LAUNCHER_SRC" ] || { echo "ERROR: launcher missing at $LAUNCHER_SRC." >&2; exit 1; }
"$VENV_PY" -I -B -c 'import ast, sys; ast.parse(open(sys.argv[1]).read())' "$LAUNCHER_SRC" \
  || { echo "ERROR: $LAUNCHER_SRC does not parse." >&2; exit 1; }
echo "venv python: OK   settings: OK   template: OK   launcher: OK"

echo "== stage launcher -> $LAUNCHER =="
install -m 0644 "$LAUNCHER_SRC" "$LAUNCHER"
cmp -s "$LAUNCHER_SRC" "$LAUNCHER" || { echo "ERROR: the staged launcher differs from $LAUNCHER_SRC." >&2; exit 1; }

echo "== render plist -> $PLIST =="
mkdir -p "$HOME/Library/LaunchAgents"
sed "s|__HOME__|$HOME|g" "$TEMPLATE" > "$PLIST"
plutil -lint "$PLIST"

echo "== (re)load service =="
DOMAIN="gui/$(id -u)"
launchctl bootout   "$DOMAIN/$LABEL" 2>/dev/null || true
# bootout returns before launchd has finished removing the job. A bootstrap in that window fails
# with "Bootstrap failed: 5: Input/output error" and leaves the unit UNLOADED, so SearXNG stays
# down (seen 2026-11-15). Wait until launchd no longer knows the label: at most 10 s, which covers
# the job's 5 s exit timeout. Fail loudly rather than load the new plist over a job still there.
for attempt in {1..50}; do
  launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1 || break
  sleep 0.2
done
if launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; then
  echo "ERROR: launchd still holds $LABEL 10 s after bootout; not loading the new plist over it." >&2
  echo "       Inspect it with: launchctl print $DOMAIN/$LABEL" >&2
  exit 1
fi
echo "old job gone (check $attempt of 50)"
if ! launchctl bootstrap "$DOMAIN" "$PLIST"; then
  echo "ERROR: bootstrap failed, so $LABEL is NOT loaded and SearXNG is down." >&2
  echo "       Re-run this script, or run: launchctl bootstrap $DOMAIN $PLIST" >&2
  exit 1
fi
launchctl enable "$DOMAIN/$LABEL" 2>/dev/null || true

echo "== wait for the socket (SearXNG loads its engines before it publishes it) =="
# The stopped instance removed its name on SIGTERM; the new one publishes only once it can answer.
# Wait for a socket that ACCEPTS, so a stale file a crash left behind cannot pass for the new one.
accepts() { "$VENV_PY" -I -B -c 'import socket, sys
s = socket.socket(socket.AF_UNIX); s.settimeout(1); s.connect(sys.argv[1]); s.close()' "$SOCKET" 2>/dev/null; }
up=0
for attempt in {1..180}; do
  if [ -S "$SOCKET" ] && accepts; then up=1; break; fi
  sleep 1
done
if [ "$up" -ne 1 ]; then
  echo "ERROR: nothing accepted on $SOCKET within 180 s. Read the end of $SXNG_DIR/searxng.log." >&2
  exit 1
fi
echo "socket up after about $attempt s:"
ls -l "$SOCKET"
launchctl print "$DOMAIN/$LABEL" 2>/dev/null | grep -E 'state|pid' | head -3 || true
echo "Done. Health check:  node $REPO/ops/tr-suite/uds-health.mjs searxng"
