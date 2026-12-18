# Upstream: Supabase's self-hosting files

| | |
|---|---|
| Upstream | https://github.com/supabase/supabase, folder `docker/` |
| Release | `self-hosted/v0.8.6` (annotated tag, 2026-11-30) |
| Commit | `d65dacdb74d173f73839c98c09d74ddcc88a6502` |
| Licence | Apache-2.0 (`LICENSE`, copied from the repository root) |
| Vendored | 2026-12-17, for TRINC's self-hosted Supabase under Podman |
| Record | [`ops/security/supabase-podman-2026-12-17.md`](../../../security/supabase-podman-2026-12-17.md) |
| Runbook | [`ops/supabase/README.md`](../../README.md) |

## What is here

These are 22 files copied byte for byte from upstream's `docker/` folder at that commit, plus `LICENSE` from the
repository root, 23 files in all. On 2026-12-17 each file's git blob hash was compared with the commit's tree. There
were no differences. **No upstream file is edited here.** TRINC's changes live in two files beside this folder:
`../../docker-compose.trinc.yml` and `../../Caddyfile`. `trinc-supabase.py` copies both into the staged project when it
starts the stack. This `UPSTREAM.md` is not copied.

- `docker-compose.yml` (the stack) and `docker-compose.caddy.yml` (upstream's opt-in Caddy override, which TRINC loads)
- `volumes/api/envoy/`: `envoy.yaml`, `cds.yaml`, `lds.template.yaml`, `docker-entrypoint.sh` (the API gateway)
- `volumes/db/`: `realtime.sql`, `webhooks.sql`, `roles.sql`, `jwt.sql`, `_supabase.sql`, `logs.sql`, `pooler.sql`
  (first-boot SQL)
- `volumes/realtime/docker-entrypoint.sh`, `volumes/pooler/pooler.exs`
- `volumes/functions/`: `deno.jsonc`, `hello/index.ts`, `main/index.ts`, `main/memory-pressure.ts`,
  `main/logging.ts`, `main/events/index.ts` (the edge runtime's entry point and upstream's example function)
- `volumes/proxy/caddy/Caddyfile`, which `../../Caddyfile` replaces in the staged copy

## Left out on purpose

- `.env.example`. It carries upstream's public demo JWT secret and the keys signed with it, which a secret scanner
  rightly flags. `trinc-supabase.py env` writes the real settings file outside the repo instead.
- The opt-in overrides TRINC does not load:
  - logs (Logflare + Vector, which would need the Podman API socket mounted into a container);
  - S3 (MinIO, AGPL-3.0);
  - Kong (deprecated upstream; Envoy is the default gateway at this release);
  - nginx (Caddy is the TLS proxy).
  The `utils/` and `tests/` folders are left out too.
- The data folders `volumes/db/data/`, `volumes/storage/` and `volumes/snippets/`. TRINC keeps Postgres data, Storage
  objects and Studio snippets in named volumes on the VM's own disk (`docker-compose.trinc.yml` says why).

## Images

Upstream's compose files pin these images at this release. Compose pulls them; none is copied into the repo. Each
licence was read from the project's GitHub licence record on 2026-12-17.

| Service | Container | Image | Project licence |
|---|---|---|---|
| studio | `supabase-studio` | `supabase/studio:2026.11.30-sha-2135b29` | Apache-2.0 |
| api-gw | `supabase-envoy` | `envoyproxy/envoy:v1.39.6` | Apache-2.0 |
| auth | `supabase-auth` | `supabase/gotrue:v2.199.0` | MIT |
| rest | `supabase-rest` | `postgrest/postgrest:v14.18` | MIT |
| realtime | `realtime-dev.supabase-realtime` | `supabase/realtime:v2.177.1` | Apache-2.0 |
| storage | `supabase-storage` | `supabase/storage-api:v1.98.7` | Apache-2.0 |
| imgproxy | `supabase-imgproxy` | `ghcr.io/imgproxy/imgproxy:v4.0.25` | Apache-2.0 |
| meta | `supabase-meta` | `supabase/postgres-meta:v0.100.1` | Apache-2.0 |
| functions | `supabase-edge-functions` | `supabase/edge-runtime:v1.79.2` | MIT |
| db | `supabase-db` | `supabase/postgres:17.6.1.136` | PostgreSQL License |
| supavisor | `supabase-pooler` | `supabase/supavisor:2.10.2` | Apache-2.0 |
| caddy | `supabase-caddy` | `caddy:2` (from `docker-compose.caddy.yml`) | Apache-2.0 |

`caddy:2` is the only floating tag. It follows Caddy's major version 2, so a later pull can bring a newer 2.x release.

## Upgrading to a later release

1. Read upstream's `docker/CHANGELOG.md` for every release after the pinned one. Note anything that adds a port, a
   secret, a service or a bind mount, or that changes the gateway.
2. Clone the new tag's `docker/` folder outside the repo (a sparse, blob-less clone into
   `~/.local/share/trinc-rollback/` keeps it small), and copy the files listed above over this folder, plus any new
   file the compose files mount. Never copy `.env.example`.
3. Compare every copied file's blob hash with the new tag's tree, then update the table at the top and the image table.
4. Compare the new `docker-compose.yml` with `../../docker-compose.trinc.yml`:
   - A new host port needs a `!reset` or `!override` in the TRINC file. `trinc-supabase.py up` refuses to start
     anything but `127.0.0.1:8443 -> caddy:443` anyway.
   - A new data folder bind-mounted from the project becomes a named volume.
   - A new required variable goes into the settings file. `env` writes new files only and never rewrites one, so add a
     variable to the existing file by hand, with the editor, never on a command line.
5. Run `down`, `up`, `health` and `smoke` (runbook).
6. A Postgres major version change (17 to 18, say) needs a dump and a restore. Never point a new major image at the old
   data volume.
