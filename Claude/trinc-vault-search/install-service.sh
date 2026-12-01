#!/usr/bin/env bash
#
# install-service.sh — stage vault-search and (re)load its launchd unit. DRY RUN unless --apply.
#
#   bash install-service.sh                      # dry run: show what would happen
#   bash install-service.sh --apply              # build, stage, load com.trevorrobey.vault-search
#   bash install-service.sh --models-from DIR    # (with --apply) verify DIR's GGUF files against
#                                                #   models.lock.json, then copy them into the data dir
#   bash install-service.sh --uninstall --apply  # boot out the unit and move its plist to the Trash
#
# The repo is the only source: launchd runs the staged copy in ~/.local/share/trinc-vault-search/app,
# never the repo. Staging prunes dev dependencies offline and makes node-llama-cpp's llama/ folder
# read-only, so qmd can never build or download llama.cpp at runtime. Re-run after editing src/.
set -euo pipefail

PKG="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LABEL="com.trevorrobey.vault-search"
BASE="$HOME/.local/share/trinc-vault-search"
APP="$BASE/app"
DATA="$BASE/data"
MODELS="$DATA/models"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOGDIR="$HOME/Library/Logs/trinc"
LOG="$LOGDIR/vault-search.log"
PB=/usr/libexec/PlistBuddy
# better-sqlite3 13 (pinned by qmd) is built for N-API 10, which Node 22.13 lacks (it crashes on load
# with SIGSEGV in napi_module_register_by_symbol). Homebrew's node is newer; nvm's 22.13.1 stays for
# the TLS proxies.
NODE="${VAULT_SEARCH_NODE:-/opt/homebrew/bin/node}"
UIDN="$(id -u)"

APPLY=0; UNINSTALL=0; MODELS_FROM=""
while [ $# -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1 ;;
    --uninstall) UNINSTALL=1 ;;
    --models-from) MODELS_FROM="${2:?--models-from needs a folder}"; shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done
run() { if [ "$APPLY" -eq 1 ]; then "$@"; else printf 'DRY  %q' "$1"; shift; printf ' %q' "$@"; printf '\n'; fi; }
die() { echo "FAIL $*" >&2; exit 1; }

if [ "$UNINSTALL" -eq 1 ]; then
  run launchctl bootout "gui/$UIDN/$LABEL" || true
  [ -f "$PLIST" ] && run mv "$PLIST" "$HOME/.Trash/$LABEL.plist.removed-$(date +%Y%m%d%H%M%S)"
  echo "uninstall done (data kept in $DATA)"; exit 0
fi

# 1. Preconditions.
[ -x "$NODE" ] || die "node not found (set VAULT_SEARCH_NODE)"
napi="$("$NODE" -p 'process.versions.napi')"
[ "$napi" -ge 10 ] || die "$NODE has N-API $napi; better-sqlite3 13 needs N-API >= 10 (Node >= 22.14)"
[ -d "$PKG/node_modules/@tobilu/qmd" ] || die "run: npm --prefix $PKG install --ignore-scripts"
mkdir -p "$BASE" "$DATA" "$MODELS" "$LOGDIR"; chmod 700 "$BASE" "$DATA" "$MODELS" "$LOGDIR"

# 2. Models: verify against the lock, then place (only with --models-from).
verify_model() {  # verify_model <file> <size> <sha256>
  [ -f "$1" ] || return 1
  [ "$(stat -f %z "$1")" = "$2" ] || return 1
  [ "$(shasum -a 256 "$1" | cut -d' ' -f1)" = "$3" ]
}
while IFS=$'\t' read -r file size sha; do
  if [ -n "$MODELS_FROM" ]; then
    verify_model "$MODELS_FROM/$file" "$size" "$sha" || die "$MODELS_FROM/$file does not match models.lock.json"
    run cp "$MODELS_FROM/$file" "$MODELS/$file"
    run chmod 600 "$MODELS/$file"
    echo "model verified and placed: $file"
  elif verify_model "$MODELS/$file" "$size" "$sha"; then
    echo "model OK: $file"
  else
    echo "model MISSING or wrong: $MODELS/$file (run with --models-from <verified folder>)"
  fi
done < <("$NODE" -e 'for (const m of require(process.argv[1]).models) console.log([m.file, m.size, m.sha256].join("\t"))' "$PKG/models.lock.json")

# 3. Build and stage a production-only copy.
run npm --prefix "$PKG" run build
NEW="$APP.new"
run rm -rf "$NEW"
run mkdir -p "$NEW"
for item in dist config package.json package-lock.json node_modules; do run cp -R "$PKG/$item" "$NEW/"; done
run npm --prefix "$NEW" prune --omit=dev --ignore-scripts --offline --no-audit --no-fund
run chmod -R a-w "$NEW/node_modules/node-llama-cpp/llama"
if [ -d "$APP" ]; then run mv "$APP" "$HOME/.Trash/trinc-vault-search-app.removed-$(date +%Y%m%d%H%M%S)"; fi
run mv "$NEW" "$APP"

# 4. The launchd unit, from the repo template.
run cp "$PKG/launchd/$LABEL.plist" "$PLIST"
run "$PB" -c "Set :ProgramArguments:0 $NODE" "$PLIST"
run "$PB" -c "Set :ProgramArguments:1 $APP/dist/server.mjs" "$PLIST"
run "$PB" -c "Set :WorkingDirectory $APP" "$PLIST"
run "$PB" -c "Set :StandardOutPath $LOG" "$PLIST"
run "$PB" -c "Set :StandardErrorPath $LOG" "$PLIST"
run plutil -lint "$PLIST"

# 5. (Re)load and wait for the socket.
run launchctl bootout "gui/$UIDN/$LABEL" 2>/dev/null || true
# bootout returns before the old instance has exited (it drains an in-flight embedding batch, up to its
# 15 s hard stop); bootstrapping a label that still exists fails with "5: Input/output error".
if [ "$APPLY" -eq 1 ]; then
  for _ in $(seq 1 40); do launchctl print "gui/$UIDN/$LABEL" >/dev/null 2>&1 || break; sleep 1; done
fi
run launchctl bootstrap "gui/$UIDN" "$PLIST"
if [ "$APPLY" -eq 1 ]; then
  for _ in $(seq 1 60); do
    [ -S "$HOME/.local/state/trinc/run/vault-search.sock" ] && break
    sleep 1
  done
  "$NODE" "$APP/dist/cli.mjs" health >/dev/null && echo "vault-search is answering on its socket" || echo "WARN no answer yet; see $LOG"
fi
echo "done (apply=$APPLY)"
