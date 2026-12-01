#!/usr/bin/env python3
"""searxng-uds.py: serve the private SearXNG instance on a Unix socket, never on TCP (2026-12-01).

launchd (com.trevorrobey.searxng) runs the staged copy under the SearXNG venv's Python in isolated mode:

    <home>/.local/share/searxng/venv/bin/python -I -u <home>/.local/share/searxng/searxng-uds.py

`searxng/install-service.sh` stages it there from this folder; the repo copy is the source of truth. Isolated mode
keeps the script's own folder and the PYTHON* variables off the import path, so nothing dropped next to the staged
copy can shadow a module; `searx` itself comes from the venv's editable install.

Why a launcher. SearXNG used to run as `python -m searx.webapp`, Werkzeug's threaded server on 127.0.0.1:8890, with
an HTTPS proxy in front on :8891. A socket narrows who can reach a service only when the upstream itself leaves TCP
(the lesson of ops/security/vault-search-2026-12-01.md), so SearXNG now listens on exactly one 0600 socket,
<home>/.local/state/trinc/run/searxng.sock, and on no port. Record: ops/security/searxng-uds-2026-12-01.md.

What it does, in order:
  1. Loads searx.webapp first (settings and engines take up to a minute on a loaded Mac), so the socket appears only
     once SearXNG can answer. Until then a client gets ENOENT ("not running"), never a connection that hangs.
  2. Claims the socket by the bridges' rules, ported from the shared helper
     (Claude/obsidian-command-center/src/bridge/uds-listener.ts and its two byte-identical copies):
       - every level from home down is a real directory owned by this uid that group and others cannot write, the
         run directory grants them nothing, and no level carries an ACL allow entry (os.stat cannot see ACLs, so
         /bin/ls is asked); missing levels are created 0700, a loosened run directory is refused, never repaired;
       - it binds a hidden name ".searxng.sock.<pid>.<8 hex>.tmp" under umask 077, makes it 0600, then hard-links it
         onto searxng.sock. link() is exclusive, so two starters can never both publish; a stale socket (three refused
         probes 100 ms apart) is moved aside and removed only if the moved inode is exactly the one probed.
  3. Hands the bound, listening socket to Werkzeug (make_server with fd=...). Werkzeug never binds anything itself,
     so nothing in this process can listen on TCP. There is no TCP code path and no fallback: any problem with the
     directory chain, the path or a file already there is a refusal with a stable code, and launchd tries again.
  4. Every request passes the bridges' browser guard first: any Origin, any Referer, or a Sec-Fetch-Site other than
     "none" gets 403 (no browser can reach a socket; this is defence in depth against a TCP forwarder put in front).
  5. Watches its published name. If the name is removed or replaced while it runs, it stops with exit code 1 so
     launchd restarts it and it publishes again. On SIGTERM or SIGINT it removes the name if it is still its own.

Never run `python -m searx.webapp` by hand while the unit runs: Werkzeug removes whatever sits at a unix:// bind
address before binding, which would take the live socket's name away from this process.
"""

import json
import os
import pwd
import re
import secrets
import signal
import socket
import stat
import subprocess
import sys
import threading
import time

SOCKET_NAME = "searxng.sock"
RUN_SEGMENTS = (".local", "state", "trinc", "run")
SOCKET_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]*\.sock$")
MAX_SOCKET_PATH_BYTES = 103  # macOS sun_path holds 104 bytes including the NUL
HIDDEN_NAME_EXTRA_BYTES = 22  # "." + name + "." + pid (up to 7 digits) + "." + 8 hex + ".tmp"
PROBE_TIMEOUT_S = 0.5
STALE_CONFIRM_PROBES = 2
STALE_CONFIRM_DELAY_S = 0.1
PUBLISH_ATTEMPTS = 4
WATCH_INTERVAL_S = 5.0
LISTEN_BACKLOG = 128  # Werkzeug's own LISTEN_QUEUE
MAX_REASON_FIELD = 100


class UdsError(Exception):
    """A refusal to claim the socket, with a stable code (the same codes as the bridges' helper)."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def log(message):
    stamp = time.strftime("%Y-%m-%dT%H:%M:%S%z")
    print(f"[searxng-uds] {stamp} {message}", file=sys.stderr, flush=True)


def home_dir():
    """The home directory as Node's os.homedir() sees it (HOME first), so server and clients derive one path."""
    home = os.environ.get("HOME") or pwd.getpwuid(os.getuid()).pw_dir
    if not home or not os.path.isabs(home):
        raise UdsError("RUN_DIR_UNSAFE", f"the home directory is not an absolute path: {home!r}")
    return os.path.normpath(home)


def run_dir(home):
    return os.path.join(home, *RUN_SEGMENTS)


def socket_path_for(home):
    return os.path.join(run_dir(home), SOCKET_NAME)


def octal(mode):
    return format(mode & 0o7777, "04o")


def lstat_or_none(path):
    try:
        return os.lstat(path)
    except FileNotFoundError:
        return None


def unlink_quietly(path):
    try:
        os.unlink(path)
    except FileNotFoundError:
        pass


def same_inode(st, identity):
    return st is not None and (st.st_dev, st.st_ino) == identity


def hidden_path(directory, base, kind):
    return os.path.join(directory, f".{base}.{os.getpid()}.{secrets.token_hex(4)}.{kind}")


def assert_socket_path(socket_path, home):
    """The socket sits directly in the run directory with a plain name, and its hidden bind name fits macOS's limit."""
    if not os.path.isabs(socket_path) or os.path.normpath(socket_path) != socket_path:
        raise UdsError("BAD_SOCKET_PATH", f"socket path must be absolute and normalized: {socket_path}")
    directory = run_dir(home)
    if os.path.dirname(socket_path) != directory:
        raise UdsError("BAD_SOCKET_PATH", f"socket must live directly in {directory}: {socket_path}")
    base = os.path.basename(socket_path)
    if not SOCKET_NAME_RE.match(base):
        raise UdsError("BAD_SOCKET_NAME", f"invalid socket name: {base}")
    hidden_bytes = len(os.fsencode(directory)) + 1 + len(os.fsencode(base)) + HIDDEN_NAME_EXTRA_BYTES
    needed = max(len(os.fsencode(socket_path)), hidden_bytes)
    if needed > MAX_SOCKET_PATH_BYTES:
        raise UdsError(
            "SOCKET_PATH_TOO_LONG",
            f"socket path needs {needed} bytes (with its hidden bind name); macOS allows {MAX_SOCKET_PATH_BYTES}: {socket_path}",
        )


def assert_no_allow_acl(path):
    """An ACL allow entry can hand other accounts access to a 0700 directory or a 0600 socket. Deny entries only restrict."""
    if sys.platform != "darwin":
        return
    try:
        out = subprocess.run(["/bin/ls", "-lde", path], capture_output=True, text=True, timeout=2, check=True).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise UdsError("RUN_DIR_ACL", f"could not read the ACL of {path} ({type(exc).__name__}); refusing") from None
    for line in out.split("\n")[1:]:
        if " allow " in line:
            raise UdsError(
                "RUN_DIR_ACL",
                f"{path} carries an ACL entry that grants access ({line.strip()[:120]}); "
                "check who added it, then remove it with chmod -N",
            )


def verify_chain(home, uid):
    """Walk home and every level down to the run directory, creating missing levels 0700 (the umask is 077)."""
    levels = [home]
    for part in RUN_SEGMENTS:
        levels.append(os.path.join(levels[-1], part))
    for i, path in enumerate(levels):
        st = lstat_or_none(path)
        if st is None:
            if i == 0:
                raise UdsError("RUN_DIR_UNSAFE", f"home directory {path} does not exist")
            try:
                os.mkdir(path, 0o700)
            except FileExistsError:
                pass
            st = os.lstat(path)
        if stat.S_ISLNK(st.st_mode) or not stat.S_ISDIR(st.st_mode):
            raise UdsError("RUN_DIR_UNSAFE", f"{path} is not a real directory")
        if st.st_uid != uid:
            raise UdsError("RUN_DIR_UNSAFE", f"{path} is owned by uid {st.st_uid}, not {uid}")
        if i == len(levels) - 1:
            if st.st_mode & 0o077:
                raise UdsError(
                    "RUN_DIR_MODE",
                    f"{path} has mode {octal(st.st_mode)}; it must be 0700. Check who changed it, then run: chmod 700 '{path}'",
                )
        elif st.st_mode & 0o022:
            raise UdsError("RUN_DIR_UNSAFE", f"{path} is writable by group or others ({octal(st.st_mode)})")
        assert_no_allow_acl(path)


def probe(path, timeout=PROBE_TIMEOUT_S):
    """Connect and hang up: "live", "stale" (a socket file nobody accepts on), "absent", or "unknown" with a code."""
    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    sock.settimeout(timeout)
    try:
        sock.connect(path)
        return "live", None
    except ConnectionRefusedError:
        return "stale", None
    except FileNotFoundError:
        return "absent", None
    except socket.timeout:
        return "unknown", "ETIMEDOUT"
    except OSError as exc:
        return "unknown", type(exc).__name__
    finally:
        sock.close()


def assert_path_available(socket_path, uid):
    """None when the name is free; the lstat of our own stale socket when it may be replaced; otherwise a refusal.

    "Stale" is a heuristic on macOS (a live server with a full accept queue also refuses), so it is confirmed twice more.
    """
    st = lstat_or_none(socket_path)
    if st is None:
        return None
    if not stat.S_ISSOCK(st.st_mode):
        raise UdsError("NOT_A_SOCKET", f"{socket_path} exists and is not a socket; refusing to replace it")
    if st.st_uid != uid:
        raise UdsError("FOREIGN_SOCKET", f"{socket_path} is owned by uid {st.st_uid}, not {uid}; refusing to replace it")
    state, code = probe(socket_path)
    confirmations = 0
    while state == "stale" and confirmations < STALE_CONFIRM_PROBES:
        time.sleep(STALE_CONFIRM_DELAY_S)
        state, code = probe(socket_path)
        confirmations += 1
    if state == "live":
        raise UdsError("ALREADY_SERVED", f"another process already holds {socket_path}")
    if state == "unknown":
        raise UdsError("PROBE_FAILED", f"could not tell whether {socket_path} is in use: {code}")
    return None if state == "absent" else st


def sweep_leftovers(directory, base, uid):
    """Remove hidden names a crash left behind for this socket name (sockets of dead owners only)."""
    pattern = re.compile(r"^\." + re.escape(base) + r"\.(\d+)\.[0-9a-f]{8}\.(tmp|old|bye)$")
    for name in os.listdir(directory):
        match = pattern.match(name)
        if match is None:
            continue
        pid = int(match.group(1))
        if pid == os.getpid() or pid_alive(pid):
            continue
        path = os.path.join(directory, name)
        st = lstat_or_none(path)
        if st is not None and stat.S_ISSOCK(st.st_mode) and st.st_uid == uid:
            unlink_quietly(path)


def pid_alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


def publish_exclusive(tmp_path, socket_path, directory, base, uid):
    """Link the bound hidden socket onto its published name, exclusively, replacing only our own stale socket."""
    for _ in range(PUBLISH_ATTEMPTS):
        try:
            os.link(tmp_path, socket_path)
            unlink_quietly(tmp_path)  # the published name is now the only name
            return
        except FileExistsError:
            pass
        stale = assert_path_available(socket_path, uid)  # raises unless free or our stale socket
        if stale is None:
            continue
        aside = hidden_path(directory, base, "old")
        try:
            os.rename(socket_path, aside)
        except FileNotFoundError:
            continue  # another starter moved it first
        moved = lstat_or_none(aside)
        if same_inode(moved, (stale.st_dev, stale.st_ino)):
            unlink_quietly(aside)  # exactly the stale inode that was probed
            continue
        if moved is not None:
            try:
                os.link(aside, socket_path)  # a newer socket was moved by mistake: give it its name back
            except OSError:
                pass
            unlink_quietly(aside)
        raise UdsError("ALREADY_SERVED", f"another process published {socket_path} while this one was starting")
    raise UdsError("LOST_RACE", f"{socket_path} kept changing while this server was publishing it")


class Listener:
    """The claimed socket: a listening AF_UNIX socket published under socket_path, identified by its inode."""

    def __init__(self, sock, socket_path, identity):
        self.sock = sock
        self.socket_path = socket_path
        self.identity = identity
        self.directory = os.path.dirname(socket_path)
        self.base = os.path.basename(socket_path)

    def owned(self):
        st = lstat_or_none(self.socket_path)
        return st is not None and stat.S_ISSOCK(st.st_mode) and same_inode(st, self.identity)

    def lost_reason(self):
        st = lstat_or_none(self.socket_path)
        if st is None:
            return f"{self.socket_path} was removed"
        if not stat.S_ISSOCK(st.st_mode):
            return f"{self.socket_path} was replaced by something that is not a socket"
        if not same_inode(st, self.identity):
            return f"{self.socket_path} now points at another socket"
        return None

    def unpublish_if_owned(self):
        """Move the name aside, keep the removal only if the moved inode is ours (check-then-act across processes)."""
        if not self.owned():
            return
        aside = hidden_path(self.directory, self.base, "bye")
        try:
            os.rename(self.socket_path, aside)
        except FileNotFoundError:
            return
        moved = lstat_or_none(aside)
        if moved is not None and not same_inode(moved, self.identity):
            try:
                os.link(aside, self.socket_path)  # a successor's socket: give its name back
            except OSError:
                pass
        unlink_quietly(aside)


def claim_socket(home, uid):
    """Secure the run directory and publish a listening 0600 socket at <run>/searxng.sock, or raise UdsError."""
    socket_path = socket_path_for(home)
    assert_socket_path(socket_path, home)
    verify_chain(home, uid)
    directory, base = os.path.dirname(socket_path), os.path.basename(socket_path)
    sweep_leftovers(directory, base, uid)
    assert_path_available(socket_path, uid)

    tmp_path = hidden_path(directory, base, "tmp")  # its length was checked by assert_socket_path
    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    try:
        sock.bind(tmp_path)  # created 0700 at worst under umask 077, then narrowed to 0600 before anything listens
        os.chmod(tmp_path, 0o600)
        st = os.lstat(tmp_path)
        if not stat.S_ISSOCK(st.st_mode) or st.st_uid != uid or (st.st_mode & 0o777) != 0o600:
            raise UdsError("SOCKET_MODE", f"{tmp_path} is not a 0600 socket owned by uid {uid}")
        assert_no_allow_acl(tmp_path)
        sock.listen(LISTEN_BACKLOG)
        identity = (st.st_dev, st.st_ino)
        publish_exclusive(tmp_path, socket_path, directory, base, uid)
        # The exclusive link made the name ours; a different inode now means someone replaced it non-exclusively.
        published = lstat_or_none(socket_path)
        if published is not None and not same_inode(published, identity):
            raise UdsError("LOST_RACE", f"{socket_path} was replaced while this server was publishing it")
    except BaseException:
        sock.close()
        unlink_quietly(tmp_path)
        raise
    return Listener(sock, socket_path, identity)


def _clip(value):
    return str(value)[:MAX_REASON_FIELD]


def browser_refusal(environ):
    """The bridges' browser guard (browserGuard.ts), on the socket: the reason to refuse, or None to proceed."""
    hits = []
    if "HTTP_ORIGIN" in environ:
        hits.append(f"origin={_clip(environ['HTTP_ORIGIN'])}")
    if "HTTP_REFERER" in environ:
        hits.append("referer")
    site = environ.get("HTTP_SEC_FETCH_SITE")
    if site is not None and site != "none":
        hits.append(f"sec-fetch-site={_clip(site)}")
    return ",".join(hits) if hits else None


def guarded(app):
    """Wrap the WSGI app: refuse browser traffic first, then describe the socket peer the way SearXNG expects."""

    def wsgi(environ, start_response):
        reason = browser_refusal(environ)
        if reason is not None:
            body = json.dumps({"error": "browser_origin", "reason": reason}).encode("utf-8")
            start_response("403 Forbidden", [("Content-Type", "application/json"), ("Content-Length", str(len(body)))])
            return [body]
        # A Unix-socket peer has no address. Werkzeug reports "<local>", which SearXNG's ProxyFix logs as an error on
        # every request before it falls back to a black-hole address. The peer is a process of this uid on this Mac,
        # which is what SearXNG saw before (the TLS proxy dialled it from 127.0.0.1). Werkzeug also fills SERVER_NAME
        # and SERVER_PORT from the first two characters of the bound path; Host-less requests would build URLs from them.
        environ["REMOTE_ADDR"] = "127.0.0.1"
        environ["SERVER_NAME"] = "localhost"
        environ["SERVER_PORT"] = "80"
        return app(environ, start_response)

    return wsgi


def serve(app, home=None, watch_interval=WATCH_INTERVAL_S, on_ready=None):
    """Claim the socket and serve `app` on it until stopped. Returns 1 when the name was lost, else 0."""
    from werkzeug.serving import make_server  # the venv's Werkzeug; imported here so the claim code needs nothing

    uid = os.getuid()
    home = os.path.normpath(home) if home else home_dir()
    listener = claim_socket(home, uid)
    try:
        try:
            server = make_server(
                "unix://" + listener.socket_path, 0, guarded(app), threaded=True, fd=listener.sock.fileno()
            )
        finally:
            listener.sock.close()  # Werkzeug serves a duplicate of the descriptor
        lost = []
        stop = threading.Event()

        def watch():
            while not stop.wait(watch_interval):
                reason = listener.lost_reason()
                if reason is not None:
                    lost.append(reason)
                    log(f"lost the socket name: {reason}; stopping so launchd restarts and publishes again")
                    server.shutdown()  # serve_forever runs in the main thread
                    return

        threading.Thread(target=watch, name="searxng-uds-watch", daemon=True).start()
        log(f"serving on {listener.socket_path} (0600; no TCP listener)")
        if on_ready is not None:
            on_ready(server, listener)
        try:
            server.serve_forever()
        finally:
            stop.set()
        return 1 if lost else 0
    finally:
        listener.unpublish_if_owned()


def _stop(signum, _frame):
    log(f"received {signal.Signals(signum).name}; removing the socket name and stopping")
    raise SystemExit(0)


def main():
    os.umask(0o077)
    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)
    try:
        home = home_dir()
        assert_socket_path(socket_path_for(home), home)  # cheap checks before the slow import
    except UdsError as exc:
        log(f"refusing to start: {exc.code}: {exc}")
        return 1

    started = time.monotonic()
    from searx import get_setting  # noqa: E402  (deliberately late: loading SearXNG is the slow part)
    from searx.webapp import app  # noqa: E402

    log(f"SearXNG loaded in {time.monotonic() - started:.1f} s")
    want = "unix://" + socket_path_for(home)
    if get_setting("server.bind_address") != want:
        log(f"note: settings.yml server.bind_address is not {want}; this launcher ignores it, a hand-run webapp would not")
    try:
        return serve(app, home=home)
    except UdsError as exc:
        log(f"refusing to start: {exc.code}: {exc}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
