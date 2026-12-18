#!/usr/bin/env python3
"""Run TRINC's self-hosted Supabase under Podman on this Mac.

Record: ops/security/supabase-podman-2026-12-17.md. Runbook: ops/supabase/README.md.

Run it with Apple's Python in isolated mode, from any folder:
    /usr/bin/python3 -I /Users/myhome/TRINC/ops/supabase/trinc-supabase.py <command>

Commands:
    env      create the settings and secrets file (0600) once; it never prints a secret
    cert     mint the dedicated mkcert leaf for localhost once
    machine  create (once) and start the Podman VM "trinc-supabase"
    up       stage the repo's files, check the published ports, start, wait for health
    down     stop and remove the containers; the data volumes stay
    status   the containers and their health
    health   checks over HTTPS on 127.0.0.1:8443, and the Mac's TCP listeners
    smoke    create a test table, read it back over HTTPS, then drop it
    psql     psql inside the database container (no network involved)
    logs     the last 100 log lines of every service, or of the services named

Rules this file keeps (root CLAUDE.md, "Ports and sockets" and the HTTPS-only invariant):
    - the merged compose configuration may publish exactly one port, 127.0.0.1:8443 -> caddy:443;
    - no secret is printed or put on a command line: the compose provider is docker-compose, which
      sends container settings to Podman's API in a request body (podman-compose would pass each
      one as a `podman run -e KEY=VALUE` argument), and this file reads keys from the env file.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import http.client
import json
import os
import re
import secrets
import shutil
import socket
import ssl
import stat
import subprocess
import sys
import time
from pathlib import Path

HOME = Path.home()
HERE = Path(__file__).resolve().parent
VENDOR = HERE / "vendor" / "supabase-docker"
RUNTIME = HOME / ".local" / "share" / "trinc" / "supabase"
PROJECT = RUNTIME / "project"
CERTS = RUNTIME / "certs"
CERT = CERTS / "supabase-localhost.pem"
KEY = CERTS / "supabase-localhost-key.pem"
ENV_DIR = HOME / ".config" / "trinc" / "supabase"
ENV_FILE = ENV_DIR / "supabase.env"
MKCERT_ROOT = HOME / "Library" / "Application Support" / "mkcert" / "rootCA.pem"

PODMAN = "/opt/homebrew/bin/podman"
COMPOSE_PROVIDER = "/opt/homebrew/bin/docker-compose"
MKCERT = "/opt/homebrew/bin/mkcert"
MACHINE = "trinc-supabase"
MACHINE_CPUS = "4"
MACHINE_MEMORY_MIB = "4096"
PROJECT_NAME = "supabase"
COMPOSE_FILES = ("docker-compose.yml", "docker-compose.caddy.yml", "docker-compose.trinc.yml")

HOST = "127.0.0.1"
PORT = 8443
SERVER_NAME = "localhost"
PUBLIC_URL = f"https://{SERVER_NAME}:{PORT}"
EXPECTED_PORTS = [{"service": "caddy", "host_ip": HOST, "published": str(PORT), "target": 443, "protocol": "tcp"}]
# Podman's two programs on the Mac and the only TCP listeners each may have (operator decisions, 2026-12-17):
# gvproxy, the forwarder: 127.0.0.1:8443 (Supabase) and 127.0.0.1:<the machine's SSH port>;
# krunkit, the VM: its control API on loopback, at the port Podman chose for this machine.
FORWARDER = "gvproxy"
VM_MONITOR = "krunkit"

SMOKE_TABLE = "trinc_smoke_test"


def die(message: str) -> None:
    print(f"trinc-supabase: {message}", file=sys.stderr)
    sys.exit(1)


def clean_env() -> dict:
    """The caller's environment without anything that could point compose at another engine or
    project (DOCKER_HOST, DOCKER_CONTEXT, COMPOSE_FILE, ...)."""
    env = {k: v for k, v in os.environ.items() if not k.startswith(("DOCKER_", "COMPOSE_"))}
    env["PODMAN_COMPOSE_PROVIDER"] = COMPOSE_PROVIDER
    env["PODMAN_COMPOSE_WARNING_LOGS"] = "false"
    return env


def run(cmd: list, capture: bool = False, check: bool = True, stdin_text: str | None = None):
    return subprocess.run(cmd, env=clean_env(), check=check, text=True, input=stdin_text,
                          capture_output=capture)


def podman(*args: str, capture: bool = False, check: bool = True, stdin_text: str | None = None):
    return run([PODMAN, "--connection", MACHINE, *args], capture=capture, check=check, stdin_text=stdin_text)


def compose(*args: str, capture: bool = False, check: bool = True):
    cmd = [PODMAN, "--connection", MACHINE, "compose", "--project-directory", str(PROJECT),
           "--project-name", PROJECT_NAME, "--env-file", str(ENV_FILE)]
    for name in COMPOSE_FILES:
        cmd += ["-f", str(PROJECT / name)]
    return run(cmd + list(args), capture=capture, check=check)


def require_tools() -> None:
    missing = [p for p in (PODMAN, COMPOSE_PROVIDER) if not Path(p).exists()]
    if missing:
        die("missing " + ", ".join(missing) + ". Install them in Terminal with: "
            "HOMEBREW_NO_AUTOREMOVE=1 /opt/homebrew/bin/brew install podman docker-compose")


def require_hypervisor() -> None:
    """The VM needs macOS's hypervisor. With kern.hv_disable=1 (which /etc/sysctl.conf can set at every boot)
    the system refuses every VM with HV_DENIED, and Podman reports only "krunkit exited unexpectedly"."""
    value = run(["/usr/sbin/sysctl", "-n", "kern.hv_disable"], capture=True, check=False).stdout.strip()
    if value == "1":
        die("macOS's hypervisor is switched off (kern.hv_disable=1; /etc/sysctl.conf sets it at boot), so no VM "
            "can start. Turning it back on needs root and is the operator's call: README, 'When something fails'.")


# ---------------------------------------------------------------- env

def b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def hs256_jwt(payload: dict, secret: str) -> str:
    header = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    body = b64url(json.dumps(payload, separators=(",", ":")).encode())
    signature = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
    return f"{header}.{body}.{b64url(signature)}"


def build_env() -> tuple[dict, dict]:
    now = int(time.time())
    jwt_secret = secrets.token_hex(32)

    def api_key(role: str) -> str:
        return hs256_jwt({"role": role, "iss": "supabase", "iat": now, "exp": now + 5 * 365 * 86400}, jwt_secret)

    generated = {
        # Hex only: these land inside postgres:// URLs, sed expressions and HMAC keys unquoted.
        "POSTGRES_PASSWORD": secrets.token_hex(16),
        "JWT_SECRET": jwt_secret,
        "ANON_KEY": api_key("anon"),
        "SERVICE_ROLE_KEY": api_key("service_role"),
        "DASHBOARD_PASSWORD": secrets.token_hex(16),
        "SECRET_KEY_BASE": secrets.token_hex(48),
        "REALTIME_DB_ENC_KEY": secrets.token_hex(8),   # exactly 16 characters (AES-128)
        "VAULT_ENC_KEY": secrets.token_hex(16),        # exactly 32 characters
        "PG_META_CRYPTO_KEY": secrets.token_hex(16),
        "LOGFLARE_PUBLIC_ACCESS_TOKEN": secrets.token_hex(24),
        "LOGFLARE_PRIVATE_ACCESS_TOKEN": secrets.token_hex(24),
        "S3_PROTOCOL_ACCESS_KEY_ID": secrets.token_hex(16),
        "S3_PROTOCOL_ACCESS_KEY_SECRET": secrets.token_hex(32),
    }
    settings = {
        "POSTGRES_HOST": "db",
        "POSTGRES_DB": "postgres",
        "POSTGRES_PORT": "5432",
        "POOLER_PROXY_PORT_TRANSACTION": "6543",
        "POOLER_DEFAULT_POOL_SIZE": "20",
        "POOLER_MAX_CLIENT_CONN": "100",
        "POOLER_TENANT_ID": "trinc",
        "POOLER_DB_POOL_SIZE": "5",
        "SUPABASE_PUBLIC_URL": PUBLIC_URL,
        "API_EXTERNAL_URL": PUBLIC_URL,
        "SITE_URL": PUBLIC_URL,
        "ADDITIONAL_REDIRECT_URLS": "",
        "PROXY_DOMAIN": SERVER_NAME,
        "DASHBOARD_USERNAME": "trinc",
        "STUDIO_DEFAULT_ORGANIZATION": "TRINC",
        "STUDIO_DEFAULT_PROJECT": "TRINC local",
        "OPENAI_API_KEY": "",
        "JWT_EXPIRY": "3600",
        "DISABLE_SIGNUP": "true",
        "ENABLE_EMAIL_SIGNUP": "true",
        "ENABLE_EMAIL_AUTOCONFIRM": "false",
        "ENABLE_ANONYMOUS_USERS": "false",
        "ENABLE_PHONE_SIGNUP": "false",
        "ENABLE_PHONE_AUTOCONFIRM": "false",
        "MAILER_URLPATHS_CONFIRMATION": '"/auth/v1/verify"',
        "MAILER_URLPATHS_INVITE": '"/auth/v1/verify"',
        "MAILER_URLPATHS_RECOVERY": '"/auth/v1/verify"',
        "MAILER_URLPATHS_EMAIL_CHANGE": '"/auth/v1/verify"',
        "SMTP_ADMIN_EMAIL": "admin@example.com",
        "SMTP_HOST": "supabase-mail",
        "SMTP_PORT": "2500",
        "SMTP_USER": "fake_mail_user",
        "SMTP_PASS": "fake_mail_password",
        "SMTP_SENDER_NAME": "fake_sender",
        "GLOBAL_S3_BUCKET": "stub",
        "REGION": "stub",
        "STORAGE_TENANT_ID": "stub",
        "IMGPROXY_AUTO_WEBP": "true",
        "FUNCTIONS_VERIFY_JWT": "true",
        "FUNCTIONS_MEMORY_LIMIT": "1g",
        "PGRST_DB_SCHEMAS": "public,graphql_public",
        "PGRST_DB_MAX_ROWS": "1000",
        "PGRST_DB_EXTRA_SEARCH_PATH": "public",
        # Legacy HS256 keys only. The opaque sb_ keys and asymmetric JWTs stay off until wanted
        # (upstream's utils/add-new-auth-keys.sh); empty values make the gateway run in legacy mode.
        "SUPABASE_PUBLISHABLE_KEY": "",
        "SUPABASE_SECRET_KEY": "",
        "JWT_KEYS": "",
        "JWT_JWKS": "",
        "ANON_KEY_ASYMMETRIC": "",
        "SERVICE_ROLE_KEY_ASYMMETRIC": "",
    }
    return generated, settings


def cmd_env() -> None:
    if ENV_FILE.exists():
        die(f"{ENV_FILE} already exists and is never overwritten: the database holds these "
            "passwords. To start from scratch, remove the containers and volumes first (README).")
    ENV_DIR.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(ENV_DIR, 0o700)
    generated, settings = build_env()
    lines = [
        "# Self-hosted Supabase settings and secrets for TRINC. Written by trinc-supabase.py env.",
        "# 0600, outside the repo and outside the folder the Podman VM can see. Never commit or copy it.",
        "# Record: ops/security/supabase-podman-2026-12-17.md",
        "",
        "# --- generated secrets",
        *[f"{k}={v}" for k, v in generated.items()],
        "",
        "# --- settings",
        *[f"{k}={v}" for k, v in settings.items()],
        "",
    ]
    fd = os.open(ENV_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w") as handle:
        handle.write("\n".join(lines))
    print(f"wrote {ENV_FILE} (0600): {len(generated)} generated secrets, {len(settings)} settings.")
    print("generated: " + ", ".join(generated))


def read_env() -> dict:
    if not ENV_FILE.exists():
        die(f"no {ENV_FILE}; run the env command first")
    info = ENV_FILE.stat()
    if info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) & 0o077:
        die(f"{ENV_FILE} must be owned by you with mode 0600")
    values = {}
    for line in ENV_FILE.read_text().splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key] = value.strip().strip('"')
    return values


# ---------------------------------------------------------------- cert, machine, stage

def cmd_cert() -> None:
    for folder in (RUNTIME, CERTS):
        folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        os.chmod(folder, 0o700)
    if not (CERT.exists() and KEY.exists()):
        if not Path(MKCERT).exists():
            die(f"{MKCERT} is missing")
        run([MKCERT, "-cert-file", str(CERT), "-key-file", str(KEY), SERVER_NAME, HOST, "::1"])
    os.chmod(KEY, 0o600)
    os.chmod(CERT, 0o644)
    run(["/usr/bin/openssl", "x509", "-noout", "-subject", "-issuer", "-enddate", "-in", str(CERT)])


def machine_state() -> dict | None:
    out = run([PODMAN, "machine", "list", "--format", "json"], capture=True).stdout or "[]"
    return next((m for m in json.loads(out) if m.get("Name") == MACHINE), None)


def cmd_machine() -> None:
    require_tools()
    require_hypervisor()
    RUNTIME.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.chmod(RUNTIME, 0o700)
    if machine_state() is None:
        # The VM sees only this folder of the Mac: no home folder, no repo, no secrets file.
        run([PODMAN, "machine", "init", MACHINE, "--cpus", MACHINE_CPUS, "--memory", MACHINE_MEMORY_MIB,
             "--volume", f"{RUNTIME}:{RUNTIME}"])
    state = machine_state() or {}
    if not state.get("Running"):
        run([PODMAN, "machine", "start", MACHINE])
    state = machine_state() or {}
    print(f"machine {MACHINE}: running={bool(state.get('Running'))} cpus={state.get('CPUs')} "
          f"memory={state.get('Memory')} disk={state.get('DiskSize')}")


def require_running_machine() -> None:
    state = machine_state()
    if state is None:
        die(f"no Podman machine {MACHINE}; run the machine command first")
    if not state.get("Running"):
        require_hypervisor()
        run([PODMAN, "machine", "start", MACHINE])


def stage() -> None:
    for name in COMPOSE_FILES[:2]:
        if not (VENDOR / name).exists():
            die(f"{VENDOR / name} is missing")
    fresh = RUNTIME / "project.new"
    old = RUNTIME / "project.old"
    for folder in (fresh, old):
        if folder.exists():
            shutil.rmtree(folder)
    shutil.copytree(VENDOR, fresh, ignore=shutil.ignore_patterns("UPSTREAM.md"))
    shutil.copy2(HERE / "docker-compose.trinc.yml", fresh / "docker-compose.trinc.yml")
    shutil.copy2(HERE / "Caddyfile", fresh / "volumes" / "proxy" / "caddy" / "Caddyfile")
    if PROJECT.exists():
        PROJECT.rename(old)
    fresh.rename(PROJECT)
    if old.exists():
        shutil.rmtree(old)


def published_ports() -> list:
    out = compose("config", "--no-interpolate", "--format", "json", capture=True).stdout
    config = json.loads(out)
    found = []
    for name, service in sorted(config.get("services", {}).items()):
        if service.get("network_mode") == "host":
            die(f"refusing to start: service {name} uses the host network")
        for port in service.get("ports") or []:
            found.append({"service": name, "host_ip": port.get("host_ip"), "published": str(port.get("published")),
                          "target": port.get("target"), "protocol": port.get("protocol", "tcp")})
    return found


def project_containers(all_states: bool = False) -> list:
    args = ["ps", "--format", "json", "--filter", f"label=com.docker.compose.project={PROJECT_NAME}"]
    if all_states:
        args.insert(1, "-a")
    out = podman(*args, capture=True).stdout or "[]"
    return json.loads(out) or []


# ---------------------------------------------------------------- up, down, status

def cmd_up() -> None:
    require_tools()
    read_env()
    if not (CERT.exists() and KEY.exists()):
        die("no certificate; run the cert command first")
    require_running_machine()
    if project_containers():
        print("Supabase is already running; run down first to apply changed files.")
        cmd_status()
        return
    stage()
    ports = published_ports()
    if ports != EXPECTED_PORTS:
        die(f"refusing to start: the merged configuration publishes {ports}; only {EXPECTED_PORTS} is allowed")
    print(f"published ports: {ports}")
    compose("up", "--detach", "--wait", "--wait-timeout", "900")
    cmd_status()


def cmd_down() -> None:
    require_tools()
    compose("down")


def cmd_status() -> None:
    rows = project_containers(all_states=True)
    if not rows:
        print("no Supabase containers")
        return
    for row in sorted(rows, key=lambda r: (r.get("Names") or [""])[0]):
        print(f"{(row.get('Names') or ['?'])[0]:38} {row.get('State', '?'):9} {row.get('Status', '')}")


# ---------------------------------------------------------------- health and smoke

def tls_context() -> ssl.SSLContext:
    if not MKCERT_ROOT.exists():
        die(f"{MKCERT_ROOT} is missing")
    context = ssl.create_default_context(cafile=str(MKCERT_ROOT))
    context.check_hostname = True
    return context


def tls_socket() -> ssl.SSLSocket:
    """A TLS connection to 127.0.0.1:8443 whose certificate is verified for "localhost" against the
    mkcert root. It never resolves "localhost", so it cannot land on another address."""
    raw = socket.create_connection((HOST, PORT), timeout=15)
    return tls_context().wrap_socket(raw, server_hostname=SERVER_NAME)


def request(method: str, path: str, headers: dict | None = None, body: bytes | None = None,
            follow: int = 0) -> tuple[int, bytes]:
    """One HTTPS request through tls_socket(); follows up to `follow` redirects on the same origin."""
    conn = http.client.HTTPSConnection(SERVER_NAME, PORT, timeout=15)
    conn.sock = tls_socket()
    try:
        conn.request(method, path, body=body, headers={"Host": f"{SERVER_NAME}:{PORT}", **(headers or {})})
        response = conn.getresponse()
        data = response.read()
        location = response.getheader("Location")
    finally:
        conn.close()
    if follow and response.status in (301, 302, 303, 307, 308) and location:
        next_path = re.sub(r"^https?://[^/]+", "", location) or "/"
        return request(method, next_path, headers, body, follow - 1)
    return response.status, data


def machine_ssh_port() -> int | None:
    out = run([PODMAN, "machine", "inspect", MACHINE], capture=True, check=False).stdout or "[]"
    try:
        return int(json.loads(out)[0]["SSHConfig"]["Port"])
    except (ValueError, KeyError, IndexError, TypeError):
        return None


def machine_control_port() -> int | None:
    """The TCP port of krunkit's control API, from the machine's own config (Podman sets it at init)."""
    out = run([PODMAN, "machine", "info", "--format", "json"], capture=True, check=False).stdout or "{}"
    try:
        folder = Path(json.loads(out)["Host"]["MachineConfigDir"])
        config = json.loads((folder / f"{MACHINE}.json").read_text())
        endpoint = config["LibKrunHypervisor"]["KRun"]["Endpoint"]
        return int(re.fullmatch(r"https?://localhost:(\d+)", endpoint).group(1))
    except (ValueError, KeyError, TypeError, AttributeError, OSError):
        return None


def listener_report() -> tuple[list, list]:
    """Every TCP listener on the Mac that is on port 8443 or belongs to gvproxy or krunkit, and the ones among
    them that break the rule: gvproxy only on 127.0.0.1:8443 and 127.0.0.1:<SSH port>, krunkit only on loopback
    at its control port."""
    out = run(["/usr/sbin/netstat", "-anv", "-p", "tcp"], capture=True).stdout
    allowed = {FORWARDER: {f"{HOST}.{PORT}"}, VM_MONITOR: set()}
    ssh_port = machine_ssh_port()
    if ssh_port:
        allowed[FORWARDER].add(f"{HOST}.{ssh_port}")
    control_port = machine_control_port()
    if control_port:
        allowed[VM_MONITOR] |= {f"{HOST}.{control_port}", f"::1.{control_port}"}
    seen, bad = [], []
    for line in out.splitlines():
        fields = line.split()
        if len(fields) < 6 or "LISTEN" not in fields:
            continue
        address = fields[3]
        owner = next((f for f in fields[6:] if re.fullmatch(r"\S+:\d+", f)), "?")
        program = owner.rsplit(":", 1)[0]
        if not (address.endswith(f".{PORT}") or program in allowed):
            continue
        seen.append((address, owner))
        if address not in allowed.get(program, set()):
            bad.append((address, owner))
    return seen, bad


def cmd_health() -> None:
    env = read_env()
    anon, service = env["ANON_KEY"], env["SERVICE_ROLE_KEY"]
    login = base64.b64encode(f"{env['DASHBOARD_USERNAME']}:{env['DASHBOARD_PASSWORD']}".encode()).decode()
    checks = [
        ("Auth health (TLS verified for localhost)", "/auth/v1/health", {"apikey": anon}, 200),
        ("REST answers the service_role key", "/rest/v1/", {"apikey": service}, 200),
        ("REST refuses the anon key at its root", "/rest/v1/", {"apikey": anon}, 403),
        ("Storage status", "/storage/v1/status", {}, 200),
        ("Realtime ping", "/realtime/v1/api/ping", {"apikey": anon}, 200),
        ("Edge runtime answers (unknown function)", "/functions/v1/trinc-health-check-missing",
         {"Authorization": f"Bearer {anon}"}, 404),
        ("Studio refuses without its login", "/", {}, 401),
        ("Studio with its login", "/", {"Authorization": f"Basic {login}"}, 200),
        ("Studio's MCP endpoint stays blocked", "/mcp", {}, 403),
    ]
    failed = 0
    try:
        with tls_socket() as tls:
            cert = tls.getpeercert()
            print(f"PASS  TLS: {tls.version()}, certificate verified for {SERVER_NAME} by the mkcert root, "
                  f"expires {cert.get('notAfter')}")
    except (OSError, ssl.SSLError) as error:
        failed += 1
        print(f"FAIL  TLS: {error.__class__.__name__}: {error}")
    for label, path, headers, expected in checks:
        try:
            status, _ = request("GET", path, headers, follow=3)
        except (OSError, ssl.SSLError, http.client.HTTPException) as error:
            status = f"error: {error.__class__.__name__}: {error}"
        ok = status == expected
        failed += 0 if ok else 1
        print(f"{'PASS' if ok else 'FAIL'}  {label}: {status} (expected {expected})")
    seen, bad = listener_report()
    listening = any(address == f"{HOST}.{PORT}" for address, _ in seen)
    print(f"{'PASS' if listening and not bad else 'FAIL'}  Mac TCP listeners on {PORT} or of {FORWARDER} and "
          f"{VM_MONITOR}: {', '.join(f'{a} ({o})' for a, o in seen) or 'none'}")
    for address, owner in bad:
        print(f"FAIL  unexpected listener {address} ({owner})")
    failed += 0 if listening and not bad else 1
    rows = project_containers(all_states=True)
    unhealthy = [r for r in rows if r.get("State") != "running" or "unhealthy" in r.get("Status", "")
                 or "starting" in r.get("Status", "")]
    print(f"{'PASS' if rows and not unhealthy else 'FAIL'}  containers running and healthy: "
          f"{len(rows) - len(unhealthy)} of {len(rows)}")
    failed += 0 if rows and not unhealthy else 1
    if failed:
        die(f"{failed} health check(s) failed")
    print("all health checks passed")


def db_sql(sql: str) -> None:
    podman("exec", "-i", "supabase-db", "psql", "-v", "ON_ERROR_STOP=1", "-q", "-U", "postgres",
           "-d", "postgres", stdin_text=sql)


def cmd_smoke() -> None:
    env = read_env()
    anon, service = env["ANON_KEY"], env["SERVICE_ROLE_KEY"]
    table_path = f"/rest/v1/{SMOKE_TABLE}?select=id,note"
    db_sql(f"""
create table public.{SMOKE_TABLE} (
  id bigint generated always as identity primary key,
  note text not null,
  created_at timestamptz not null default now()
);
alter table public.{SMOKE_TABLE} enable row level security;
insert into public.{SMOKE_TABLE} (note) values ('trinc smoke test');
notify pgrst, 'reload schema';
""")
    print(f"created public.{SMOKE_TABLE} (row level security on, no policies) and inserted one row")
    failed = 0
    try:
        status, body = 0, b""
        for _ in range(20):  # PostgREST reloads its schema cache after the NOTIFY
            status, body = request("GET", table_path, {"apikey": service, "Authorization": f"Bearer {service}"})
            if status != 404:
                break
            time.sleep(1)
        rows = json.loads(body or b"null") if status == 200 else None
        ok = isinstance(rows, list) and len(rows) == 1 and rows[0].get("note") == "trinc smoke test"
        failed += 0 if ok else 1
        print(f"{'PASS' if ok else 'FAIL'}  service_role reads the row over HTTPS: {status} {rows}")

        status, body = request("GET", table_path, {"apikey": anon, "Authorization": f"Bearer {anon}"})
        ok = status == 200 and json.loads(body or b"null") == []
        failed += 0 if ok else 1
        print(f"{'PASS' if ok else 'FAIL'}  anon sees no rows (row level security): {status} {body[:80]!r}")

        status, body = request("POST", f"/rest/v1/{SMOKE_TABLE}",
                               {"apikey": anon, "Authorization": f"Bearer {anon}",
                                "Content-Type": "application/json"}, json.dumps({"note": "anon"}).encode())
        ok = status in (401, 403)
        failed += 0 if ok else 1
        print(f"{'PASS' if ok else 'FAIL'}  anon cannot insert: {status}")
    finally:
        db_sql(f"drop table if exists public.{SMOKE_TABLE}; notify pgrst, 'reload schema';")
        print(f"dropped public.{SMOKE_TABLE}")
    if failed:
        die(f"{failed} smoke check(s) failed")
    print("smoke test passed")


def cmd_psql() -> None:
    require_tools()
    os.execv(PODMAN, [PODMAN, "--connection", MACHINE, "exec", "-it", "supabase-db", "psql", "-U", "postgres",
                      "-d", "postgres"])


def cmd_logs(services: list) -> None:
    require_tools()
    compose("logs", "--no-color", "--tail", "100", *services)


COMMANDS = {"env": cmd_env, "cert": cmd_cert, "machine": cmd_machine, "up": cmd_up, "down": cmd_down,
            "status": cmd_status, "health": cmd_health, "smoke": cmd_smoke, "psql": cmd_psql}


def main(argv: list) -> None:
    if os.geteuid() == 0:
        die("run this as yourself, not as root")
    if not argv or argv[0] not in (*COMMANDS, "logs"):
        print(__doc__)
        sys.exit(2)
    if argv[0] == "logs":
        cmd_logs(argv[1:])
    else:
        COMMANDS[argv[0]]()


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except subprocess.CalledProcessError as error:
        die(f"{Path(error.cmd[0]).name} exited {error.returncode}")
