# AGENTS — scout

- **role:** scout
- **recommended backend:** `claude-code` (Claude **Sonnet 4.6**, `claude-sonnet-4-6`) — source discovery and a structured summary of the prefetched evidence, 1M context for large evidence sets
- **active backend:** governed by `config/role-provider-map.json` — **`claude-code` (Claude Sonnet 4.6)** since 2026-12-01 (Opus 4.8 from 2026-07-16). The engine is **100% Claude**; scout's `fallback` is empty (`""`) and no helper pre-pass runs.
- **collaborates with:** hands its source set to `analyst`; `synthesizer` writes the final report.
- **session log:** `config/agents/scout/sessions/` (per-run records + `summary-latest.json`).
- **notes:** keep every search grounded in the workflow `topic`; maximize unique resolvable identifiers per query.
