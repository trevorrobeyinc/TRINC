# Self-hosted Supabase under Podman, HTTPS on loopback only (2026-12-17)

**Status: APPLIED 2026-12-17.** The operator asked for it on 2026-12-17: "setup supabase in another session so it can
run using podman so that way it's entirely 100% open source and free and will work with TRINC in the ways that need
it". The operator decided the rest in the dialogs of the Claude Code side session that built it:

- what it is for: "whatever makes sense for my bioinformatics company TRINC. you decide" (decided below);
- the transport: "HTTPS on 127.0.0.1 (Recommended)";
- the infra freeze: "Yes, record it and go";
- an MCP server: "No MCP for now (Recommended)";
- macOS's hypervisor, which a boot file switched off: "Turn it back on (Recommended)". The operator ran both root
  commands;
- krunkit's control API on TCP loopback: "Accept, loopback only (Recommended)".

Committed, YubiKey-signed, on the branch `claude/supabase-podman-744afe`; the push is the operator's.

## The decision

Supabase's open-source self-hosting stack runs in a Podman VM on this Mac as **TRINC's local research Postgres**:
release `self-hosted/v0.8.6`, commit `d65dacdb74d173f73839c98c09d74ddcc88a6502`, 2026-11-30. It is the infra freeze's
second exception (`STATUS.md`, "Not doing now"). Runbook: [`ops/supabase/README.md`](../supabase/README.md);
provenance and images: [`ops/supabase/vendor/supabase-docker/UPSTREAM.md`](../supabase/vendor/supabase-docker/UPSTREAM.md).

- **What it is for** (the operator left it to Claude): TRINC's research data. Each use lands in a change of its own, and
  nothing in TRINC reads or writes Supabase yet. The first two:
  - the Trial Graveyard Feed's build history, each monthly build in a schema of its own, so the month-on-month delta of
    newly stopped trials (`STATUS.md`, step 8) becomes a query;
  - AACT monthly snapshots for module 7's backtests (the engine blueprint's open decision 4), each restored into a
    database of its own.
- **What it never holds:**
  - a `--customer-run`'s inputs or outputs;
  - PHI;
  - secrets;
  - CRM, sales or other business records, whose plugin categories stay unbound;
  - citation evidence. A row read back is context only, like vault read-back, until its identifier is re-resolved at
    its registry.
- **Transport.**
  - Only HTTPS reaches the Mac, on `127.0.0.1:8443`. Behind it is Caddy, in the VM, with a dedicated mkcert leaf.
  - Caddy sends the API paths to the Envoy gateway, which checks the API key on every request. Everything else goes to
    Studio, behind basic auth.
  - Postgres has no host port: SQL goes through `podman exec`.
  - Upstream's ports are reset: Caddy's `80`, `443` and `443/udp` on every interface, and Supavisor's.
  - Studio's `/mcp` stays blocked by upstream's own Envoy rule.
- **Podman's own listeners** (operator decision). gvproxy forwards `127.0.0.1:52310` to the VM's SSH. krunkit serves its
  control API, plain HTTP with no login, on `127.0.0.1:52316`. Podman picks both ports at `machine init`.
  `trinc-supabase.py health` fails if either program listens anywhere else.
- **Runtime.**
  - Podman 6.2.1 with its default provider on Apple silicon, libkrun (krunkit).
  - One machine, `trinc-supabase`: rootless, 4 CPUs, 4 GiB, a 100 GB sparse disk. It mounts only
    `~/.local/share/trinc/supabase` (virtiofs).
  - Compose runs as `podman compose` with docker-compose 5.8.1 as its provider, never podman-compose.
  - The data sits in named volumes on the VM's disk.
  - The VM starts only when `up` or `machine` runs, never at login.
- **No MCP server**, so nothing is added to the connector registry, and `~~data warehouse` stays unbound. A binding
  for this instance needs an operator decision (`PLUGIN-BINDINGS.md`). The claude.ai Supabase connector reaches
  Supabase's hosted cloud, not this stack. It was declined the same day and is tombstoned as `supabase-hosted` in
  `config/connector-registry.json` (`17afd208`).
- **One entry point:** `ops/supabase/trinc-supabase.py`. Its commands: `env`, `cert`, `machine`, `up`, `down`, `status`,
  `health`, `smoke`, `psql` and `logs`.

## Why

- **Open source and free, as asked.** Every part has an open-source licence (below) and costs nothing; the data stays
  on this Mac. Docker Desktop was not considered, because it is not open source.
- **docker-compose as Podman's compose provider.** podman-compose (GPL-2.0, also open source) turns every setting,
  passwords included, into a `podman run -e KEY=VALUE` argument, which the Mac's process list shows. docker-compose
  sends them to Podman's API in the request body. `trinc-supabase.py` sets `PODMAN_COMPOSE_PROVIDER` itself and strips
  `DOCKER_*` and `COMPOSE_*` from the environment.
- **HTTPS on TCP loopback, not a Unix socket.** Studio runs in a browser and Supabase's clients speak HTTP(S) over TCP;
  a browser cannot reach a socket. What crosses loopback is TLS end to end to Caddy, and no plaintext port of the stack
  leaves the VM.
- **A dedicated certificate**, so this service's key is not the shared `~/.local/share/mkcert/localhost.pem` pair. It
  can be replaced on its own. Issued 2026-12-17 by the mkcert root, it is valid until 2029-03-18, for `localhost`,
  `127.0.0.1` and `::1`.
- **Named volumes, not a Mac folder.** Postgres checks its data folder's owner and mode, which a virtiofs share cannot
  keep. Upstream's macOS workaround for this is not needed.
- **The VM sees one folder.** That folder holds the certificate and the staged project. The settings file, the home
  folder and the repo stay outside its view.
- **Caddy's dashboard login is hashed from stdin.** Upstream's command ran
  `caddy hash-password --plaintext "$PROXY_AUTH_PASSWORD"`, which put the password on a command line inside the VM. The
  override pipes it in through the shell's builtin `printf`. Everything else in the command is upstream's.
- **The HS256 keys.** At this release, `ANON_KEY` and `SERVICE_ROLE_KEY` are signed with `JWT_SECRET`. The asymmetric
  keys (`SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `JWT_KEYS`, `JWT_JWKS`) are optional, and they stay unset.
  Upstream's "For Podman, use…" comments concern podman-compose, which cannot expand nested `${A:-${B}}` defaults;
  docker-compose expands them.
- **krunkit's port was accepted as it is.** Neither of the repo's two remedies for a plaintext third-party listener
  applies. Podman starts krunkit with `--restful-uri tcp://localhost:<port>` and calls that address itself, so krunkit
  cannot move to a socket. A TLS proxy in front would leave the plaintext listener where it is. The API controls the
  VM's power state and carries no data.

## Licences (all open source, no cost)

The twelve container images and their licences are in `UPSTREAM.md`. They are under Apache-2.0, MIT and the PostgreSQL
licence. On the Mac:

| Part | Version | Licence | Source of the licence |
|---|---|---|---|
| podman | 6.2.1 | Apache-2.0 AND GPL-3.0-or-later | Homebrew formula |
| docker-compose | 5.8.1 | Apache-2.0 | Homebrew formula |
| krunkit | 1.3.2 | Apache-2.0 | Homebrew formula |
| libkrun | 1.19.8 | Apache-2.0 | Homebrew formula |
| libkrunfw | 5.6.4 | LGPL-2.1-only AND GPL-2.0-only | Homebrew formula |
| libepoxy | 1.5.10 | MIT | Homebrew formula |
| molten-vk | 1.4.2 | Apache-2.0 | Homebrew formula |
| gvproxy, in Podman's `libexec` | 0.9.0 | Apache-2.0 | `containers/gvisor-tap-vsock` |
| vfkit, in Podman's `libexec` (unused with libkrun) | 0.6.4 | Apache-2.0 | `crc-org/vfkit` |
| Fedora CoreOS, the VM's OS | 45.20261030.3.1 | a Linux distribution's open-source licences | Fedora |

Not used: podman-compose (GPL-2.0; see above), Logflare and Vector (MPL-2.0; upstream's logging, opt-in and not
loaded), MinIO (AGPL; Storage keeps its objects on a volume).

## Changed on this Mac (2026-12-17)

- **Homebrew, run by the operator** as themself, without sudo (`_brew` is gone since 2026-12-04): `podman` and
  `docker-compose`, which pulled in krunkit, libkrun, libkrunfw, libepoxy and molten-vk.
- **macOS's hypervisor is back on**, by the operator, as root:
  - The cause. `/etc/sysctl.conf`, root-owned and dated 2026-11-22, held one line, `kern.hv_disable=1`, which switched
    the hypervisor off at every boot. While it was set, `hv_vm_create` failed with `HV_DENIED` (`0xfae94007`) for every
    VM, Apple's own Virtualization framework included. krunkit reported only "exited unexpectedly with exit code 1".
  - The fix. The operator deleted the file and set `kern.hv_disable=0`.
  - Nothing under `~/IT-Setup/` names that setting.
- **Settings:** `~/.config/trinc/supabase/supabase.env`, 0600 in a 0700 folder, holding 13 generated secrets and the
  settings. Written by `env`, which never overwrites the file.
- **Runtime folder:** `~/.local/share/trinc/supabase/`, 0700. It holds `certs/` (the leaf, its key 0600) and `project/`,
  the staged copy that `up` rebuilds.
- **Podman machine `trinc-supabase`:**
  - `~/.config/containers/podman/machine/libkrun/trinc-supabase.json` and `.ign`;
  - `~/.config/containers/podman-connections.json`, with the connections `trinc-supabase` (the default) and
    `trinc-supabase-root`;
  - the VM's SSH key pair, `~/.local/share/containers/podman/machine/machine` (0600) and `machine.pub`;
  - the disk, `~/.local/share/containers/podman/machine/libkrun/trinc-supabase-arm64.raw`: 100 GB sparse, with the
    downloaded OS image in `cache/` beside it. Together they used 17 GB of the Mac's disk after the first start, the
    images included.
- **Not installed:** `podman-mac-helper`. It needs root and makes a system-wide Docker socket, and nothing here uses
  one.

## Changed in the repo

- New `ops/supabase/`:
  - `README.md`, the runbook;
  - `trinc-supabase.py`, the CLI. It refuses to run as root. It refuses to start the VM while the hypervisor is off. It
    refuses `up` unless the only published port is `127.0.0.1:8443`. Its `health` checks the Mac's listeners;
  - `docker-compose.trinc.yml`, the override: the one port, the stdin hash, the named volumes;
  - `Caddyfile`, which replaces upstream's: the dedicated leaf, `auto_https off`, `admin off`, Studio behind basic auth;
  - `vendor/supabase-docker/`: 23 upstream files, unchanged, and `UPSTREAM.md`.
- New: this record.
- `STATUS.md`: the freeze line names both exceptions.
- Root `CLAUDE.md`, the "Ports and sockets" section only: a table of TCP listeners on loopback and a Supabase paragraph.

## Verification (2026-12-17)

- **Provenance.** The 23 vendored files match upstream's blobs at the pinned commit: 0 mismatches.
- **Merged configuration** (`docker-compose config --no-interpolate`). It has 12 services. It publishes exactly one
  port, `127.0.0.1:8443 → caddy:443/tcp`, and Caddy's command has no `--plaintext`.
- **The VM:**
  - one virtiofs mount, the runtime folder, labelled `nfs_t`;
  - SELinux enforcing;
  - Fedora CoreOS 45.20261030.3.1;
  - automatic OS updates (zincati) disabled and inactive.
- **Listeners on the Mac** (`netstat -anv`): `127.0.0.1:8443` and `127.0.0.1:52310` (gvproxy), `127.0.0.1:52316`
  (krunkit), and no other TCP listener of either program. gvproxy's UDP sockets were the VM's outbound NTP.
- **First `up`:** 12 of 12 containers healthy, with no warning in the log. The database's init scripts, which sit on
  the shared folder, ran.
- **`health`:** all checks passed.
  - TLS, verified for `localhost` by the mkcert root.
  - Auth 200.
  - REST: 200 with the service_role key, 403 for the anon key at its root.
  - Storage 200, Realtime 200.
  - The edge runtime: 404 for an unknown function.
  - Studio: 401 without its login and 200 with it. The 200 proves the stdin hash.
  - `/mcp` 403.
  - The listener check, and 12 of 12 containers healthy.
- **TLS** (`/usr/bin/curl`): TLS 1.3 with HTTP/2, and TLS 1.2 still accepted. The health check reports 1.2 because the
  Mac's `/usr/bin/python3` links LibreSSL 2.8, which has no 1.3.
- **`smoke`:** a table with row-level security and no policies. service_role read its row over HTTPS, anon saw `[]`
  and could not insert (401), and the table was dropped.
- **Database roles:** `postgres` is not a superuser at this release and `supabase_admin` is. Inside the container
  `supabase_admin` logs in without a password (`local … trust`), and everyone else by `peer`.
- **Restart, outbound traffic and the dump:** see "After a restart" below.
- **Gates** (`trinc-engineering:invariant-check`), on main `3884a37b` plus this change:
  - `bash scripts/lint-transport-monorepo.sh --strict`: OK, 0 violations (9 UDS/pipe outbound, structurally exempt).
    It reads no Python, no YAML and no vendored files.
  - The engine's secrets scan, `verify-secrets.sh`, run with `--root` on `ops/supabase` and `ops/security`. Its
    default root is the engine folder, so `npm run secrets:verify` never reads `ops/`. It found one hit, a false
    positive in the vendored Envoy config: line 1009 of `lds.template.yaml`, the Lua assignment
    `local apikey = extract_query_apikey(path)`. TRINC's own files had none.
  - `node scripts/audit-connector-coverage.js`: exit 0, every plugin line ✓.
  - `bash ops/tr-suite/verify.sh`: in this worktree, 61 PASS, 1 FAIL and 3 WARN. All four concern build output that a
    fresh worktree lacks: the Copilot bridge's `dist/` and three plugins' `main.js`. The main checkout's copy reports
    0 FAIL and 0 WARN. Its repo-hygiene checks cover these files and pass.
  - The vendored files keep upstream's modes: the two `docker-entrypoint.sh` files are 0755, as upstream.
  - Not run, because nothing they cover changed: the engine suite, `globals:lint` and the phase gates.

### After a restart

- **`down`, then `up`** (23:42 to 23:43): 12 of 12 containers were healthy again within 37 seconds. A marker table in
  a schema of its own, `trinc_check.persist`, still held its row: the named volumes keep the data.
- **Outbound traffic.** `netstat -anv` was sampled 90 times, 2 seconds apart, while the stack went down, came up and
  ran for two more minutes. gvproxy's only TCP connections were Podman's own SSH sessions on `127.0.0.1:52310`, and no
  container opened a connection to the internet.
  - A connection shorter than 2 seconds could fall between samples.
  - A browser that opens Studio makes its own requests, which do not pass through the VM.
- **The dump.**
  - `pg_dump -U supabase_admin -Fc postgres`, run through `podman exec`, wrote a 423 KB archive.
  - `pg_restore --list` read it back. Among its 19 schemas were the marker's schema, table, data and key.
  - The archive also holds `_realtime.tenants`, `_realtime.extensions` and `vault.secrets`.
  - Realtime runs with the generated `REALTIME_DB_ENC_KEY` (16 characters; compared, never printed), not upstream's
    public default `supabaserealtime`.
  - A restore was not tried.
- **Cleanup, on the operator's OK.** Auto mode blocked the cleanup as destructive, and the operator approved it. The
  marker schema `trinc_check` was dropped (0 left), and the test dump was deleted from the session's scratch folder.

## Known gaps

1. **Default grants on `public`.** At this release Supabase grants `anon`, `authenticated` and `service_role` default
   privileges on every new table in `public`, so row-level security is a table's only barrier there. TRINC's tables
   go in schemas of their own, which PostgREST does not serve (`PGRST_DB_SCHEMAS`). The README says so first.
2. **Loopback is open to every account.**
   - `127.0.0.1:8443` needs an API key or Studio's login.
   - `52310` needs the VM's SSH key.
   - `52316` needs nothing. Through it the VM can be stopped or paused, but it gives no access to data.
3. **This account's own processes are trusted.** They can read the settings file (every secret), `podman exec` into
   any container, and use the VM's SSH key. This is the bridges' model.
4. **CORS on the API routes.** Upstream's Envoy answers any `Origin` (`.*`, no credentials mode). A web page in a
   browser on this Mac could call the API across origins, but only with a key, and the keys are only in the settings
   file. The policy covers only the API paths: Caddy sends everything else to Studio, behind basic auth.
5. **Secrets in the containers' environments.** Inside the VM, `podman inspect` shows each container's settings to
   this account. Caddy's dashboard password is on no command line.
6. **Images are pinned by tag, not digest**, and `caddy:2` floats. A later pull can change Caddy.
7. **No backup runs by itself.** The README's dump command must be run by hand, and no restore has been tried. A dump
   is as private as the settings file: it holds Realtime's encrypted tenant secrets, Vault's table and, once Auth has
   users, their password hashes. It stays off cloud storage, like the monorepo bundle.
8. **No autostart.** After a restart of the Mac, `up` starts the VM.
9. **The VM's outbound traffic is not restricted.** Through gvproxy it reaches the internet for image pulls, DNS and
   NTP; see "After a restart" for what it opened at runtime.
10. **Logs are not loaded.** Studio's log views stay empty without Logflare and Vector.
11. **Two records are out of date, outside this change's scope.** This change edited only the "Ports and sockets"
    section of root `CLAUDE.md`. Its "HTTPS-only invariant" section still says no third-party loopback service is left
    on TCP, and `ARCHITECTURE.md` does not describe Supabase.
12. **The local skills are behind.** `trinc-engineering:invariant-check` still says no TCP listener remains and does
    not know these three loopback ports.

## Rollback

1. Take a dump first if anything in it matters (README, "Data and backups").
2. `/usr/bin/python3 -I /Users/myhome/TRINC/ops/supabase/trinc-supabase.py down`
3. `/opt/homebrew/bin/podman machine rm trinc-supabase`, which deletes the VM and all its data.
4. Delete `~/.local/share/trinc/supabase` and `~/.config/trinc/supabase`.
5. `HOMEBREW_NO_AUTOREMOVE=1 /opt/homebrew/bin/brew uninstall podman docker-compose`, then its dependencies if no
   other formula needs them.
6. Revert this change's files in the repo.

The hypervisor stays as the operator set it. Switching it off again (`kern.hv_disable=1`) is a separate decision of
theirs: it stops every VM on this Mac.

## Follow-ups (not done here)

1. **The first use:** load the feed's monthly builds into schemas of their own, with the delta query.
2. **The second use:** restore an AACT monthly snapshot into its own database for module 7's backtests.
3. **Root `CLAUDE.md`'s "HTTPS-only invariant" section and `ARCHITECTURE.md`** need this service (gap 11).
4. **`trinc-engineering` skills** (`~/.claude/local-plugins/`, outside the repo): teach `invariant-check` the three
   loopback ports. That is a version bump, `claude plugin update` and the Drive refresh.
5. The operator's push of the signed commit, then the usual bundle and Drive refresh. The branch sits on main
   `3884a37b`, which already carries the connector-integration commits (`17afd208`, `4e69ff2c`).
