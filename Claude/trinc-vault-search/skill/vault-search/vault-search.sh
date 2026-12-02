#!/bin/sh
# Keyword and meaning-based search over the user's vaults through vault-search (qmd), the local
# service on a private Unix socket that replaced Miyo. Prints vault-search's JSON to stdout.
die() {
  printf '%s\n' "$1" >&2
  exit "${2:-2}"
}

QUERY="$1"
[ -n "$QUERY" ] || die 'Usage: sh vault-search.sh "<query>" ["TRINC" | "My Digital Garden"]' 1

NODE=/opt/homebrew/bin/node
CLI="$HOME/.local/share/trinc-vault-search/app/dist/cli.mjs"
{ [ -x "$NODE" ] && [ -f "$CLI" ]; } || die "vault-search is not installed on this Mac. Tell the user, then continue without vault search."

# Copilot's agent runs at the vault root, so the working folder names the vault. vault-search
# answers "Unknown vault or folder" for any other folder, and then every indexed vault is searched.
VAULT="${2:-$PWD}"
if OUT=$("$NODE" "$CLI" search "$QUERY" --limit 10 --vault "$VAULT" 2>&1); then
  printf '%s\n' "$OUT"
  exit 0
fi
case "$OUT" in
  *"Unknown vault or folder"*)
    [ -z "$2" ] || die "No indexed vault is called \"$2\". Use \"TRINC\" or \"My Digital Garden\", or leave the name out." 1
    if OUT=$("$NODE" "$CLI" search "$QUERY" --limit 10 2>&1); then
      printf '%s\n' "$OUT"
      exit 0
    fi
    ;;
esac
die "vault-search did not answer (it may be stopped or still starting). Tell the user, then continue without vault search."
