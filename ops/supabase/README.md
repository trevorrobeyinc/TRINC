# Self-hosted Supabase for TRINC, under Podman

Supabase's open-source self-hosting stack (release `self-hosted/v0.8.6`) runs in a Podman VM on this Mac. It is TRINC's
local research Postgres, with Studio and Supabase's REST, Auth, Storage, Realtime and edge-function services around it.
The operator decided this on 2026-12-17. It is the infra freeze's second exception (`STATUS.md`). The decisions, the
licences and the verification are in the record,
[`ops/security/supabase-podman-2026-12-17.md`](../security/supabase-podman-2026-12-17.md). Every part is open source and
free: the stack's licences are in [`vendor/supabase-docker/UPSTREAM.md`](vendor/supabase-docker/UPSTREAM.md), and
Podman's are in the record.

## What it is for, and what it never holds

It is for TRINC's research data (decided 2026-12-17). Each use is wired in a change of its own, and nothing in TRINC
reads or writes Supabase yet:

- **The Trial Graveyard Feed's build history.** Each monthly build is loaded into its own schema, so the month-on-month
  delta of newly stopped trials (`STATUS.md`, step 8) becomes a query.
- **AACT monthly snapshots** for module 7's backtests (the engine blueprint's open decision 4), each restored into a
  database of its own.

It never holds:

- a `--customer-run`'s inputs or outputs (such a run takes nothing in and puts nothing out);
- PHI;
- secrets or tokens;
- CRM, sales or other business records (those categories stay unbound in `PLUGIN-BINDINGS.md`);
- evidence for a citation. A row read back from here is context only, like vault read-back, until its identifier is
  re-resolved against its registry.

**Keep TRINC's tables out of the `public` schema.** At this release Supabase grants the API roles (`anon`,
`authenticated`, `service_role`) default privileges on every new table in `public`. A table there can be reached over
HTTPS as soon as its row-level security allows it. A schema that is not listed in `PGRST_DB_SCHEMAS` is not served over
HTTP at all.

## How it is put together

- **One Podman VM, `trinc-supabase`** (libkrun, 4 CPUs, 4 GiB of memory), sees one folder of the Mac:
  `~/.local/share/trinc/supabase/`. It does not see your home folder, the repo or the settings file.
- **Podman itself listens on two loopback ports** (accepted by the operator on 2026-12-17). Podman picks both at
  `machine init` (52310 and 52316 for this machine), and `health` fails if either program listens anywhere else.
  - `gvproxy` forwards `127.0.0.1:52310` to the VM's SSH, which Podman uses to drive the VM.
  - `krunkit`, the VM itself, serves its control API as plain HTTP on `127.0.0.1:52316`. It holds no data and has no
    login. A loopback port is open to programs of every account on this Mac, so any of them could stop or pause the VM
    through it. Podman fixes that address in its own code, so it cannot move to a Unix socket or behind TLS.
- **Podman's `podman-mac-helper` is not installed.** It needs root and creates a system-wide Docker socket; the CLI
  reaches the VM through its own connection, `trinc-supabase`, instead.
- **Twelve containers** (the table is in `UPSTREAM.md`).
  - Only Caddy publishes a port: HTTPS on `127.0.0.1:8443`, carried to the Mac by Podman's forwarder `gvproxy`.
  - The other containers talk on the VM's private container network.
  - No Postgres port leaves the VM. SQL goes through `podman exec`.
- **Caddy serves a certificate of its own** for `localhost`, `127.0.0.1` and `::1`, issued by the mkcert root on
  2026-12-17 and valid until 2029-03-18. It is not the shared `~/.local/share/mkcert/localhost.pem`.
  - Studio sits behind Caddy's basic auth.
  - The API paths go to the Envoy gateway, which checks the API key on each request.
- **Compose runs as `podman compose` with docker-compose as its provider**, never podman-compose. podman-compose would
  pass every setting, passwords included, as a `podman run -e KEY=VALUE` argument; docker-compose sends them to
  Podman's API in the request body.

| What | Where | Notes |
|---|---|---|
| The CLI | `ops/supabase/trinc-supabase.py` | the one entry point |
| TRINC's override | `ops/supabase/docker-compose.trinc.yml` | the one port, the named volumes |
| Caddy's config | `ops/supabase/Caddyfile` | replaces upstream's in the staged copy |
| Upstream's files | `ops/supabase/vendor/supabase-docker/` | unchanged; provenance in `UPSTREAM.md` |
| Settings and secrets | `~/.config/trinc/supabase/supabase.env` | 0600 in a 0700 folder, outside the repo and the VM's view |
| Certificate and key | `~/.local/share/trinc/supabase/certs/` | the key is 0600 |
| Staged project | `~/.local/share/trinc/supabase/project/` | rebuilt by every `up`: edit the repo's files, never this copy |
| Data | named volumes inside the VM | see "Data and backups" |

## Commands

Run every command as yourself, never with sudo, from any folder:

```bash
/usr/bin/python3 -I /Users/myhome/TRINC/ops/supabase/trinc-supabase.py status
```

| Command | What it does |
|---|---|
| `env` | writes the settings file once, with 13 generated secrets; refuses to overwrite it |
| `cert` | mints the certificate once and prints its subject, issuer and expiry |
| `machine` | creates the VM once, then starts it |
| `up` | starts the VM if needed, stages the files, refuses unless the only published port is `127.0.0.1:8443`, starts the stack and waits until every container is healthy |
| `down` | stops and removes the containers; the data volumes stay |
| `status` | the containers and their health |
| `health` | HTTPS checks of every service, the Mac's TCP listeners, container health |
| `smoke` | creates a test table, reads it back over HTTPS as each key, then drops it |
| `psql` | psql inside the database container |
| `logs [service ...]` | the last 100 log lines, of every service or of those named |

The first start runs `env` and `cert` (both done on 2026-12-17), then `machine`, `up`, `health` and `smoke`. The VM does
not start by itself after the Mac restarts: `up` starts it.

## Using it

- **Studio:** open `https://localhost:8443` in a browser. The user is `trinc`; the password is `DASHBOARD_PASSWORD` in
  the settings file. Browsers trust the certificate because the mkcert root is in the System keychain.
- **The API:** `https://localhost:8443` followed by `/rest/v1/`, `/auth/v1/`, `/storage/v1/`, `/realtime/v1/`,
  `/functions/v1/` or `/graphql/v1`. Two keys are in the settings file:
  - `ANON_KEY` is limited by row-level security.
  - `SERVICE_ROLE_KEY` bypasses it: use it only for jobs on this Mac.

  A program reads a key from the file. Never put one on a command line, in a URL or in the repo.
- **Clients and the certificate:**
  - A Node client needs `NODE_EXTRA_CA_CERTS` pointing at `~/Library/Application Support/mkcert/rootCA.pem`.
  - A Python client passes that file as `cafile`, as `trinc-supabase.py` does.
- **SQL:** `psql`, above. Postgres has no host port, by design.

## Data and backups

The data lives in named volumes on the VM's own disk, not in a Mac folder. Postgres checks its data folder's owner and
mode, which a folder shared from macOS cannot keep. Compose prefixes each volume name with the project name:

| Volume | Holds |
|---|---|
| `supabase_db-data` | the Postgres data |
| `supabase_db-config` | Postgres's generated settings |
| `supabase_storage-data` | Storage's objects |
| `supabase_snippets` | Studio's saved SQL snippets |
| `supabase_deno-cache` | the edge runtime's module cache |
| `supabase_caddy_data` | Caddy's state |
| `supabase_caddy_config` | Caddy's config, holding the hashed dashboard login |

- `down` keeps every volume.
- Two commands delete data, and the CLI runs neither:
  - `podman compose down -v` deletes the volumes;
  - `podman machine rm trinc-supabase` deletes the VM and everything in it.
- No backup runs by itself. Before relying on this database, take a dump. This command writes a custom-format dump of
  the `postgres` database, readable only by you (tested 2026-12-17: `pg_restore --list` read the archive back):

  ```bash
  (umask 077 && /opt/homebrew/bin/podman --connection trinc-supabase exec supabase-db pg_dump -U supabase_admin -Fc postgres > "/Users/myhome/Documents/trinc-supabase-$(date +%Y%m%d-%H%M).dump")
  ```

  `supabase_admin` is the superuser at this release and logs in without a password only from inside the container;
  `postgres` is not a superuser.
- **A dump is as private as the settings file.** It holds Realtime's tenant record (its JWT secret and database
  password, encrypted with `REALTIME_DB_ENC_KEY` from the settings file), Supabase Vault's table and, once Auth has
  users, their password hashes. Keep it like the monorepo bundle: in `~/Documents/` and on the external volume, never in
  cloud storage. A restore has not been tried yet.

## Removing it

1. `/usr/bin/python3 -I /Users/myhome/TRINC/ops/supabase/trinc-supabase.py down`
2. `/opt/homebrew/bin/podman machine rm trinc-supabase` deletes the VM and all its data.
3. Delete `~/.local/share/trinc/supabase` and `~/.config/trinc/supabase`.
4. `HOMEBREW_NO_AUTOREMOVE=1 /opt/homebrew/bin/brew uninstall podman docker-compose`

Nothing in TRINC depends on Supabase yet, so nothing else stops working.

## When something fails

- **`machine` or `up` says macOS's hypervisor is switched off.** `kern.hv_disable` is 1, and macOS refuses every VM:
  Podman alone reports only "krunkit exited unexpectedly". Until 2026-12-17 a one-line `/etc/sysctl.conf`
  (`kern.hv_disable=1`) set it at every boot; the operator deleted the file and set the value back to 0 that night. If it
  comes back, find what wrote it first. Both steps need root, so they are the operator's.
- **Never start the VM with `--log-level=debug`.** Podman then writes a krunkit script, opens it in Terminal.app and
  waits until Terminal quits, so the start hangs and Terminal opens by itself.
- **`up` refuses because of the published ports.** A compose file publishes something besides `127.0.0.1:8443`, most
  likely after an upgrade. Reset it in `docker-compose.trinc.yml` (`UPSTREAM.md`, "Upgrading").
- **`health` fails the TLS check.** Caddy is not up yet, or the certificate expired: `logs caddy`. A new certificate:
  delete the two files in `certs/`, then run `cert` and `up`.
- **A container stays unhealthy.** `logs <service>` (service names are in `UPSTREAM.md`'s image table).
- **Port 8443 is taken.** `netstat -anv -p tcp | grep '\.8443 '` names the owner. Do not move Supabase to another
  port without updating the root `CLAUDE.md` ports tables in the same change.
- **A changed file has no effect.** `up` stages only when nothing is running: run `down`, then `up`.
