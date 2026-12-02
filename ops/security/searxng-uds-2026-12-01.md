# SearXNG leaves TCP for a Unix socket (2026-12-01)

**Status: APPLIED 2026-12-01.** Decided by **the operator** in the approval dialog of the Claude Code side session that
built it: the cutover "Yes, after tests pass", the TCP proxy and its installer "Delete both", the user-level MCP
registration "You update it", the stale auto-mode text in `~/.claude/settings.json` "Yes, fix the stale lines", and the
connector's socket-error policy "You write it". Nothing is committed yet: commits are YubiKey-signed and pushes are
the operator's.

## The decision

SearXNG, the private metasearch behind the searxng-search MCP and the engine's business lane, answers **only** on
`<home>/.local/state/trinc/run/searxng.sock` (socket 0600, run directory 0700). Nothing listens on TCP 8890 (the
plaintext upstream) or 8891 (the HTTPS proxy in front of it) any more. A listener on either is a finding.

- **Server.** launchd `com.trevorrobey.searxng` runs `Claude/searxng-search-mcp/searxng/searxng-uds.py` (staged to
  `~/.local/share/searxng/searxng-uds.py` by `searxng/install-service.sh`) under the SearXNG venv's Python as
  `python -I -u`, with `Umask` 63. The launcher loads `searx.webapp` first, then claims the socket by the bridges' rules,
  ported to Python from `uds-listener.ts`:
  - every level from home down is a real directory owned by this uid that group and others cannot write;
  - the run directory grants them nothing, and no level carries an ACL allow entry (`/bin/ls -lde`);
  - it binds a hidden name `.searxng.sock.<pid>.<8 hex>.tmp`, makes it 0600, and publishes it with an exclusive
    `link()`; a stale socket is replaced only after three refused probes, and only if the inode moved is the one probed.

  It hands the bound, listening socket to Werkzeug (`make_server(..., fd=...)`), SearXNG's own server, which never
  binds anything itself. Every request passes the bridges' browser guard first (any Origin, any Referer, or a
  `Sec-Fetch-Site` other than `none` gets 403). If the published name is removed or replaced, it exits 1 so launchd
  restarts it and it publishes again. On SIGTERM it removes the name if it is still its own. There is no TCP code
  path and no fallback.
- **Client.** The connector's only way to SearXNG is `Claude/searxng-search-mcp/src/searxng-socket.js`. It carries the
  repo's `bridges-uds client v1` block verbatim (the fifth copy; `verify.sh` compares all five), checks the
  directory chain, owner and mode before every request, and pins the request to the socket. `SEARXNG_BASE_URL` is
  gone: a leftover value is ignored with one warning on stderr. The engine's business lane and section gate load the
  repo copy of `src/searxng.js`, so they reach SearXNG through the same checks.
- **Errors (`socketFailure`).**
  - Never retried: a trust refusal (a security signal, and nothing is sent to an untrusted socket) and a path macOS
    cannot address.
  - Not retried, but with a message that names the `launchctl kickstart` command: no socket. A start takes up to a
    minute to load the engines, far longer than the retry window.
  - Retried: `ECONNREFUSED` (on macOS a live server with a full accept queue also refuses) and other connection errors.

## Why

The vault-search analysis of the same day (`vault-search-2026-12-01.md`) set the test: **a socket narrows who can
reach a service only if the upstream itself leaves TCP.** Moving the proxy alone to a socket while `:8890` stayed open
would have gained nothing, and that is why Miyo, a closed app that could bind only TCP, had to be replaced rather than
moved. SearXNG passes the test without new software: its server is Werkzeug 3.1.8, whose `make_server` serves a
socket it is handed (`fd=`), and `server.bind_address` accepts `unix://`. Nothing had to be installed or downloaded.

Before, any process of any account on this Mac could query SearXNG over loopback, and the plaintext hop from the
proxy to `:8890` was the last plaintext upstream in this repo (watched only by the Monitor-only Falcon group, since
pf cannot restrict loopback by uid). Now only this account's processes and root can reach it, the plaintext hop is
gone, and with it the last TCP listener owned by code in this repo.

## Changed on this Mac (2026-12-01)

- `~/.config/searxng/settings.yml`, three lines of `server:` only, by a script that refused unless they matched
  exactly and never printed the secret: `base_url: false`,
  `bind_address: "unix:///Users/myhome/.local/state/trinc/run/searxng.sock"`, and no `port`. The launcher ignores
  `bind_address`; it is set so that even a hand-run `python -m searx.webapp` opens no TCP port. Backup:
  `~/.config/searxng/settings.yml.bak-2026-12-01` (0600).
- `~/Library/LaunchAgents/com.trevorrobey.searxng.plist`: re-rendered from the template (launcher, `-I -u`, `Umask`
  63; `PYTHONUNBUFFERED` dropped because `-I` ignores it). `WorkingDirectory` stays `searxng-src`: SearXNG derives its
  version from the git checkout it runs in.
- `com.trevorrobey.searxng-tls-proxy` booted out. Its plist went to
  `~/.Trash/com.trevorrobey.searxng-tls-proxy.plist.retired-2026-12-01`, and its staged script to
  `~/.Trash/searxng-tls-proxy.mjs.staged.retired-2026-12-01`. `~/.local/share/trevclaw-tls-proxies/` stays, because
  Security Everything stages `wazuh-indexer-tls-proxy.mjs` there. The old log `~/.searxng-tls-proxy.log` was left in
  place.
- `~/.claude/mcp-servers/searxng-search/`: `src/`, `package.json` and `package-lock.json` restaged with the installer's
  own `rsync` lines. `npm ci` was skipped on purpose: the lockfile is unchanged, so it would only have deleted
  `node_modules` and downloaded the same packages, and a failed download would have broken search for every new
  session.
- Registrations: TRINC's `.mcp.json` and the user-level entry in `~/.claude.json` (rewritten with
  `claude mcp remove` + `claude mcp add-json -s user`) lost `SEARXNG_BASE_URL` and `NODE_EXTRA_CA_CERTS`. They keep
  only Security Everything's loopback preload (`NODE_OPTIONS`).
- `~/.claude/settings.json`: four auto-mode description strings no longer name the SearXNG, Miyo, Qdrant and Ollama
  proxies or curl checks against them. They name the sockets and their health checks instead. No rule, hook or
  permission changed; a script refused any structural change. Backup:
  `~/.claude/settings.json.bak-2026-12-01-searxng-uds` (0600).

## Changed in the repo

- New: `searxng/searxng-uds.py`, `src/searxng-socket.js`, `test/searxng-socket.test.mjs`, `test/searxng_uds_test.py`
  (all in `Claude/searxng-search-mcp/`).
- Connector: `searxng.js` and `health.js` take a path (`/search?...`, `/config`), never a URL; `health.js` reports the
  socket path instead of `base_url`; `robust.js` obeys an error's `retryable` flag first; `config.js` dropped
  `searxngBaseUrl`.
- Deploy: the plist template, `install-service.sh` (stages the launcher, waits for a socket that accepts) and
  `settings.example.yml`; `package.json` gains `test:launcher`.
- Deleted (working tree, unstaged; both are in `057ad85`): `Copilot-Everything/scripts/searxng-tls-proxy.mjs` and
  `Copilot-Everything/scripts/install-tls-proxies.sh`, whose `UNITS=(searxng)` was its last unit. The TCP-listener
  pattern of record is now `git show 057ad85:Copilot-Everything/scripts/searxng-tls-proxy.mjs`.
- Guards:
  - `ops/tr-suite/verify.sh` gains a SearXNG section: the launcher binds only `AF_UNIX`, the unit template runs it,
    the settings example is socket-only, the proxy is gone, the connector names no TCP address, and on the Mac the
    staged launcher and the live unit match the repo and no proxy is left behind. The client block gains its fifth
    file, and the path rule gains the connector.
  - `scripts/lint-transport-monorepo.sh` drops the proxy from `LEGITIMATE_OUTBOUND_PLAINTEXT`, keeps `:8890`
    forbidden, and its advice no longer sends anyone to a proxy port.
  - `ops/tr-suite/uds-health.mjs` checks `searxng.sock` too.
- Records: root `CLAUDE.md` (socket table, a SearXNG paragraph, the ports, the HTTPS-only and TLS sections, health
  checks), `ARCHITECTURE.md` (topology and a Retired row), `Claude/CLAUDE.md`, `Copilot-Everything/CLAUDE.md`,
  `.specify/memory/constitution.md` (v2.1.1, a clarification: no rule changed), the connector's `README.md`, and the
  engine's `connector-registry.json`, `plugin-bindings.json` and `PLUGIN-BINDINGS.md` descriptions. There are also
  comment fixes in `run-workflow.js` and Command Center's `engine-spawn.ts` (comment only: nothing to rebuild or
  deploy).

## Verification (2026-12-01)

- Connector unit tests: 117 of 117 (`npm run test:unit`). `search-guard` now runs against a fake SearXNG on a real
  socket, and the new transport tests cover ENOENT, a loosened run directory (refused once, never retried), a stale
  socket, a deadline, an HTTP error, and URL targets refused before any connection.
- Launcher tests: 12 of 12 (`npm run test:launcher`): chain creation, the five refusals, stale replacement, sweeping
  dead owners' names, a successor's socket left alone, an HTTP round trip over the socket with `REMOTE_ADDR`
  127.0.0.1, the 403, and a self-stop when the name is removed.
- Scratch run before the cutover: a complete SearXNG, launched through the launcher under a temporary home, answered
  the real MCP server's `search` (general and science) and `search_health` over its socket. `lsof` showed only the
  hidden bound name with the process's own pid; `netstat -anv` showed no TCP listener for it. SIGTERM removed the
  name and exited 0.
- Live, after the cutover:
  - The socket is `srw------- myhome` in a `drwx------` run directory.
  - `uds-health.mjs searxng` reports UP, HTTP 200 OK (12 ms).
  - `netstat -anv` shows nothing listening on 8890 or 8891, and no TCP listener for SearXNG's pid.
  - The staged MCP server, launched with exactly the registration's environment, answered `search` (3 rows each,
    quality ok) and `search_health` (reachable, version `2026.7.3+747cec4`, the socket path).
  - The engine's `searchFn` (general topic) returned 2 rows through the repo copy of the connector.
- `bash scripts/lint-transport-monorepo.sh --strict`: OK, 0 violations (UDS/pipe outbound, structural exempt: 9).
- `bash ops/tr-suite/verify.sh`: every SearXNG check PASS; the client block is byte-identical in its 5 files. It still
  exits 1 on the 3 FAILs it had before this change: Command Center's deployed build and manifest, and Copilot's
  deployed build, drifted from source after the day's merges. Those need deploys that are not part of this change.

## Known gaps

1. **Same-uid reach.** Any process of this account (and root) can query SearXNG; it has no token. This is the
   bridges' model for a service that holds no secret: same-uid code is already trusted.
2. **Werkzeug is a development server**, as it already was under `python -m searx.webapp`. A production WSGI server
   (granian supports `--uds`) would be a separate change with a download.
3. **Running sessions.** Every Claude session started before the cutover holds the old searxng-search code in memory
   (7 server processes at the time) and fails until it restarts or reconnects MCP.
4. **A hand-run `python -m searx.webapp`** would take the socket's name: Werkzeug removes whatever sits at its
   `unix://` bind address first. The launcher notices within 5 s and exits, and launchd keeps retrying, refused with
   `ALREADY_SERVED`, until the hand run ends. The settings, the README and the launcher's docstring all say never do it.
5. **The transport lint does not read Python.** `verify.sh` checks the launcher instead (`AF_UNIX`, no `AF_INET`,
   `make_server(fd=)`).
6. **The client block's header names four files**, while five carry it. `verify.sh`'s list is the authority; the
   header changes only with the block itself, in every copy at once. Changing it now would have redeployed the
   Copilot plugin's stdio proxy for a comment.
7. **No Security Everything witness covers `searxng.sock` yet** (proposal b below).

## Proposed for Security Everything (not made: Security Everything's call; any Falcon change needs its typed, per-item authorization)

a. `obsidian-exposure-audit.py`: `EXPECTED` still lists `(8890, "searxng")` and `(8891, "searxng-tls-proxy")` as live
   loopback services. Mark both RETIRED 2026-12-01 and add them to `RETIRED_BRIDGE_PORTS`, so that any account's
   listener there is a finding, as for 8798-8801.
b. obsidianwatch:
   - The comment that says the searxng registration still uses the mkcert pair is no longer true.
   - Optionally, add a witness for `searxng.sock`. Its holder is a launchd Python process outside the Obsidian tree.
     The hidden bound name embeds its pid, as for the bridges.
c. Falcon "Mac - Loopback Upstream Watch": no TRINC plaintext upstream is left for it to watch (SearXNG's `:8890` was
   the last). Retarget or retire its entries.
d. pathwatch: consider watching the staged launcher `~/.local/share/searxng/searxng-uds.py`, which launchd executes,
   as it already watches the venv's `.pth` files.
e. The global Perseus vault entry `launchagents-inherit-session-secrets` still names "the Miyo, Qdrant or SearXNG
   proxies".

## Rollback (cold, and only to restore search while a fix is found: it reopens 8890 and 8891)

1. `git checkout 057ad85 -- Copilot-Everything/scripts/searxng-tls-proxy.mjs Copilot-Everything/scripts/install-tls-proxies.sh Claude/searxng-search-mcp`
2. Restore `~/.config/searxng/settings.yml` from `settings.yml.bak-2026-12-01`, and the proxy plist from the Trash to
   `~/Library/LaunchAgents/com.trevorrobey.searxng-tls-proxy.plist`.
3. Run `zsh Claude/searxng-search-mcp/searxng/install-service.sh` (the old one renders the TCP unit), then
   `bash Copilot-Everything/scripts/install-tls-proxies.sh`, and restage the connector.
4. Put `SEARXNG_BASE_URL=https://127.0.0.1:8891` and `NODE_EXTRA_CA_CERTS` back into both registrations.

Then come forward again: the old shape is the reason for this record.

## Follow-ups (not done here)

1. **trinc-engineering skills** (`~/.claude/local-plugins/`, outside the repo):
   - `invariant-check` still keeps 8891 as a live port and names `searxng-tls-proxy.mjs` as the TCP pattern;
   - `deploy-surface` still describes TLS proxies run from staged copies.

   Fixing them is a version bump, `claude plugin update` and the Drive refresh.
2. **Root `CLAUDE.md`'s 8801 row** still lists the Security Bridge as an HTTPS port, while Security Everything's
   exposure audit records it moving to a socket on 2026-11-26 (OBW-4). **Done 2026-12-01:** root `CLAUDE.md`,
   `ARCHITECTURE.md`, `STATUS.md`, the tr-suite registry and the learn-and-pitch parts name `security-bridge.sock`,
   and `:8801` is on the retired-port list.
3. **`Copilot-Everything/scripts/ollama-tls-proxy.mjs`** is still in the repo and on the lint's
   `LEGITIMATE_OUTBOUND_PLAINTEXT`, although Ollama is gone (nothing listens on 11434 or 11435, and no unit exists).
4. The operator's signed commit and push, then the usual bundle and Drive refresh.
5. Delete the two backups (`settings.yml.bak-2026-12-01`, `settings.json.bak-2026-12-01-searxng-uds`) once satisfied.
