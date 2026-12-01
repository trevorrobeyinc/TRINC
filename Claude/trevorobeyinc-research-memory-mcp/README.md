# trevorobeyinc-research-memory-mcp

Long-term vector memory of Trevorobeyinc research packs. Stdio MCP server and CLI backed by a node:sqlite
file (`src/store.ts`) and in-process `nomic-embed-text-v1` ONNX embeddings (via `@huggingface/transformers`,
`dtype: "q8"`; it was `@xenova/transformers` 2.x until 2026-11-01).

**Store (since 2026-12-01):** `~/.local/share/trinc/research-memory/packs.sqlite`, file 0600 in a 0700 folder,
WAL mode so the engine, Command Center and the MCP server can share it. No listener and no port; node:sqlite
ships with Node 22.13+, so there is no native module to build. Until 2026-12-01 the packs lived in the Qdrant
collection `trevorobeyinc-packs` behind the `:6433` TLS proxy. That Qdrant was Miyo's child process and was
removed with Miyo (`ops/security/vault-search-2026-12-01.md`). The packs were re-ingested from their source runs
and pass parity; the old Qdrant data was then deleted permanently at the operator's request. To rebuild the store, run
`scripts/research-memory.js ingest --workflow-id <id> --force` from the engine folder for each run.

## Architecture

Full design spec: [/Users/myhome/.claude/plans/trevorobeyinc-research-memory-mcp.md](/Users/myhome/.claude/plans/trevorobeyinc-research-memory-mcp.md)
(it predates the store move: read "Qdrant collection" there as the node:sqlite store).

## Tools exposed

| Tool | Direction | Purpose |
|---|---|---|
| `pack_ingest` | write | Embed + store a completed research pack (idempotent on content hash) |
| `pack_search` | read | Hybrid semantic + metadata search across all packs |
| `pack_related` | read | Find conceptually adjacent prior packs to a given `pack_id` |
| `pack_list` | read | Metadata-only listing with filters / sort / pagination |
| `pack_diff` | read | Section-keyed comparison of two packs (returns skeleton, not full bodies) |
| `pack_get_section` | read | Lazy-fetch the body of a single section (companion to `pack_diff`) |

## Quick start

```
npm install
npm run build
npm test
npm run mcp     # start stdio MCP server
npm run parity  # read-only: re-embed each pack's source, compare with its stored vector
```

## Model cache and the parity check

The embedder is offline by default: it reads the model from `EMBED_CACHE_DIR` (default
`~/.cache/trevorobeyinc-research-memory/transformers/`, outside `node_modules`, so `npm ci` cannot delete
it) and fails with `EMBED_MODEL_NOT_CACHED` rather than downloading. Only an operator run with
`EMBED_ALLOW_REMOTE=1` may fetch it. The layout is the one `@xenova/transformers` used inside
`node_modules/@xenova/transformers/.cache/`, so copying that folder fills the new cache.

`npm run parity` reads every stored pack. For each pack whose source file is still readable and still
hashes to its stored `content_sha256`, it re-embeds the text and compares it with the stored vector
(`--min`, default 0.999; `--json` for machine output). It exits 0 on PASS, 1 on drift or when nothing was
comparable, and 2 when the store or the model is unavailable. After the 2026-12-01 re-ingest it compared
8 of 8 packs at min cosine 0.999999.

When an embedder change moves vectors slightly, `npm run parity -- --reembed` makes the store
consistent again. It first saves the comparable packs' old vectors to
`~/.local/share/trinc-rollback/research-memory-vectors-<time>.json` (`--backup-dir` overrides), then
replaces only those vectors (payloads untouched) and re-checks. `npm run parity -- --restore <file>` puts
a backup back. The first real case was the 2026-11-01 port: the six packs re-embedded at cosine
0.993–0.998, which is the same int8 model file under onnxruntime 1.14 versus 1.30.

## Environment

| Var | Default | Purpose |
|---|---|---|
| `RESEARCH_MEMORY_DB` | `~/.local/share/trinc/research-memory/packs.sqlite` | The pack store file (absolute path; the engine passes `researchMemory.dbPath`) |
| `EMBED_MODEL` | `Xenova/nomic-embed-text-v1` | HuggingFace model id (Xenova-quantized ONNX) |
| `EMBED_CACHE_DIR` | `~/.cache/trevorobeyinc-research-memory/transformers` | Model cache (outside `node_modules`) |
| `EMBED_ALLOW_REMOTE` | unset | `1` only for the operator's one-time model fetch |
| `LOG_FILE` | `~/Claude/.logs/research-memory.log` | JSON line log |
| `SECTION_HEADING_LEVEL` | `2` | H-level used by `pack_diff` section parser |

## Registering with Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` → `mcpServers`:

```json
"trevorobeyinc-research-memory": {
  "command": "/Users/myhome/.nvm/versions/node/v22.13.1/bin/node",
  "args": ["/Users/myhome/TRINC/Claude/trevorobeyinc-research-memory-mcp/dist/index.js"],
  "env": {
    "EMBED_MODEL": "Xenova/nomic-embed-text-v1",
    "LOG_FILE": "/Users/myhome/TRINC/Claude/.logs/research-memory.log"
  }
}
```

## Status

Wired: the engine ingests every shippable run and reads priors through `dist/cli.js`
(`openclaw-bridge/mcp/research-memory-mcp/`); 8 packs as of 2026-12-01.
