---
name: vault-search
description: Keyword and meaning-based search over the user's Obsidian vaults through vault-search, the local qmd service that replaced Miyo. Use it for any vault-search intent when builtin grep search is too slow or doesn't surface enough relevant notes, or when the user asks for vault search. Searches the vault you are working in by default; it can search TRINC or My Digital Garden by name.
metadata:
  copilot-enabled-agents: claude
---

# Vault search (vault-search, qmd)

Search the user's indexed Obsidian vaults through vault-search, the user's own local search service. It
finds notes by meaning as well as by keywords (qmd with a local embedding model). Searches never leave
this Mac: the service answers only on a private Unix socket, makes no outbound connections and needs no
API key.

Indexed vaults:
- **TRINC**: the business folder's documents (canon, docs, platforms, legal, outbound, ops records, the
  continuity board). The engine's generated `workspace`, vendored code and Copilot's own folder are not
  indexed.
- **My Digital Garden**: the user's garden, including the engine's published run notes under `OpenClaw/`
  and the text of its PDFs.

When to use it: for any vault-search intent, reach for this when your builtin `grep` search is too slow or
doesn't surface enough relevant notes, or when the user asks for vault search.

## How to run

Find the absolute path to this SKILL.md file on disk, then run the script next to it, passing the user's
full question as the query:

```bash
sh "/absolute/path/to/this/skill/directory/vault-search.sh" "<the user's question>"
```

It searches the vault you are working in. To search the other one, add its name as a second argument,
`"TRINC"` or `"My Digital Garden"`. Run from a folder that is not a vault root, it searches every indexed
vault.

Run the script as your single search step; do not fall back to other search tools unless it reports that
vault-search is unavailable. Read the JSON straight from stdout; do not pipe it through other tools (no
`jq`, no `|`).

## Reading the results

The script prints `{ "results": [ ... ], "count": N, ... }`. Each result has `vault`, `path` (relative to
that vault), `title`, `chunk_text` (the passage that matched) and `score`, which ranks the results (higher
is closer) and is not a probability. Cite the `vault` and `path` of any note you use so the user can open
it.

## If it reports a problem

The script exits with a clear message when vault-search can't be used:

- **Not installed**: vault-search isn't set up on this Mac. Tell the user, then continue without vault
  search.
- **Not running**: the service is stopped or still starting. Tell the user, then continue without vault
  search. Do not retry in a loop.
- **Unknown vault**: the name you passed is not an indexed vault. Use `"TRINC"` or `"My Digital Garden"`,
  or leave the name out.
