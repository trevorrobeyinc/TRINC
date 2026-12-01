"""Tests for searxng/searxng-uds.py, the launcher that serves SearXNG on its Unix socket only (2026-12-01).

Run with the SearXNG venv's Python (the end-to-end test needs its Werkzeug):
    npm run test:launcher
which is
    ~/.local/share/searxng/venv/bin/python -I -B test/searxng_uds_test.py

Every test claims a socket under a short temporary home in /tmp (macOS caps a socket path at 103 bytes, and the
per-user temp folder is too deep). Nothing here touches the real run directory, a launchd unit or a TCP port.
"""

import http.client
import importlib.util
import json
import os
import shutil
import socket
import stat
import sys
import tempfile
import threading
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
LAUNCHER = os.path.join(HERE, "..", "searxng", "searxng-uds.py")

_spec = importlib.util.spec_from_file_location("searxng_uds", LAUNCHER)
uds = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(uds)


class UnixHTTPConnection(http.client.HTTPConnection):
    """http.client over an AF_UNIX path (the way Python reaches the socket; Node clients pin net.connect instead)."""

    def __init__(self, path, timeout=5):
        super().__init__("localhost", timeout=timeout)
        self._path = path

    def connect(self):
        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        sock.settimeout(self.timeout)
        sock.connect(self._path)
        self.sock = sock


def echo_app(environ, start_response):
    body = json.dumps(
        {"path": environ.get("PATH_INFO"), "query": environ.get("QUERY_STRING"), "remote_addr": environ.get("REMOTE_ADDR"),
         "server_name": environ.get("SERVER_NAME"), "server_port": environ.get("SERVER_PORT")}
    ).encode()
    start_response("200 OK", [("Content-Type", "application/json"), ("Content-Length", str(len(body)))])
    return [body]


class LauncherTest(unittest.TestCase):
    def setUp(self):
        old = os.umask(0o077)
        self.addCleanup(os.umask, old)
        self.home = tempfile.mkdtemp(prefix="sx-", dir="/tmp")
        self.addCleanup(shutil.rmtree, self.home, True)
        self.uid = os.getuid()
        self.run = uds.run_dir(self.home)
        self.sock_path = uds.socket_path_for(self.home)

    def make_run_dir(self, run_mode=0o700):
        os.makedirs(self.run, mode=0o700)
        os.chmod(self.run, run_mode)

    def assert_refused(self, code):
        with self.assertRaises(uds.UdsError) as ctx:
            uds.claim_socket(self.home, self.uid)
        self.assertEqual(ctx.exception.code, code, str(ctx.exception))

    def test_claim_creates_the_chain_and_publishes_a_private_socket(self):
        listener = uds.claim_socket(self.home, self.uid)
        try:
            for level in (".local", ".local/state", ".local/state/trinc", ".local/state/trinc/run"):
                st = os.lstat(os.path.join(self.home, level))
                self.assertTrue(stat.S_ISDIR(st.st_mode))
                self.assertEqual(st.st_mode & 0o777, 0o700, level)
            st = os.lstat(self.sock_path)
            self.assertTrue(stat.S_ISSOCK(st.st_mode))
            self.assertEqual(st.st_mode & 0o777, 0o600)
            self.assertEqual(st.st_uid, self.uid)
            self.assertEqual(os.listdir(self.run), ["searxng.sock"], "the hidden bind name is gone after publishing")
            self.assertTrue(listener.owned())
        finally:
            listener.sock.close()
            listener.unpublish_if_owned()
        self.assertFalse(os.path.exists(self.sock_path))
        self.assertEqual(os.listdir(self.run), [])

    def test_refuses_a_loosened_run_directory_without_repairing_it(self):
        self.make_run_dir(0o755)
        self.assert_refused("RUN_DIR_MODE")
        self.assertEqual(os.lstat(self.run).st_mode & 0o777, 0o755)

    def test_refuses_a_group_writable_level_above_the_run_directory(self):
        self.make_run_dir()
        os.chmod(os.path.join(self.home, ".local"), 0o770)
        self.assert_refused("RUN_DIR_UNSAFE")

    def test_refuses_a_symlinked_level(self):
        real = tempfile.mkdtemp(prefix="sx-real-", dir="/tmp")
        self.addCleanup(shutil.rmtree, real, True)
        os.symlink(real, os.path.join(self.home, ".local"))
        self.assert_refused("RUN_DIR_UNSAFE")

    def test_refuses_to_replace_something_that_is_not_a_socket(self):
        self.make_run_dir()
        with open(self.sock_path, "w") as fh:
            fh.write("not a socket")
        self.assert_refused("NOT_A_SOCKET")
        self.assertTrue(os.path.isfile(self.sock_path))

    def test_refuses_a_socket_another_process_serves(self):
        self.make_run_dir()
        other = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.addCleanup(other.close)
        other.bind(self.sock_path)
        other.listen(1)
        inode = os.lstat(self.sock_path).st_ino
        self.assert_refused("ALREADY_SERVED")
        self.assertEqual(os.lstat(self.sock_path).st_ino, inode, "a live socket is never replaced")

    def test_replaces_a_stale_socket_left_by_a_crash(self):
        self.make_run_dir()
        dead = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        dead.bind(self.sock_path)
        dead.close()  # the file stays, nobody accepts: what a SIGKILL leaves behind
        stale_inode = os.lstat(self.sock_path).st_ino
        listener = uds.claim_socket(self.home, self.uid)
        try:
            self.assertNotEqual(os.lstat(self.sock_path).st_ino, stale_inode)
            self.assertTrue(listener.owned())
        finally:
            listener.sock.close()
            listener.unpublish_if_owned()

    def test_sweeps_hidden_names_of_dead_owners_only(self):
        self.make_run_dir()
        dead_name = os.path.join(self.run, ".searxng.sock.9999999.deadbeef.tmp")
        live_name = os.path.join(self.run, f".searxng.sock.{os.getppid()}.cafef00d.tmp")
        for name in (dead_name, live_name):
            s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            s.bind(name)
            s.close()
        listener = uds.claim_socket(self.home, self.uid)
        try:
            self.assertFalse(os.path.exists(dead_name), "a dead owner's leftover is removed")
            self.assertTrue(os.path.exists(live_name), "a living process's name is left alone")
        finally:
            listener.sock.close()
            listener.unpublish_if_owned()

    def test_unpublish_leaves_a_successors_socket_alone(self):
        listener = uds.claim_socket(self.home, self.uid)
        listener.sock.close()
        os.unlink(self.sock_path)
        successor = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.addCleanup(successor.close)
        successor.bind(self.sock_path)
        successor_inode = os.lstat(self.sock_path).st_ino
        self.assertEqual(listener.lost_reason(), f"{self.sock_path} now points at another socket")
        listener.unpublish_if_owned()
        self.assertEqual(os.lstat(self.sock_path).st_ino, successor_inode)

    def test_refuses_a_path_macos_cannot_bind(self):
        deep = os.path.join(self.home, "h" * 60)
        os.mkdir(deep, 0o700)
        with self.assertRaises(uds.UdsError) as ctx:
            uds.claim_socket(deep, self.uid)
        self.assertEqual(ctx.exception.code, "SOCKET_PATH_TOO_LONG")
        self.assertFalse(os.path.exists(os.path.join(deep, ".local")), "checked before any side effect")

    def test_browser_guard_matches_the_bridges(self):
        self.assertIsNone(uds.browser_refusal({}))
        self.assertIsNone(uds.browser_refusal({"HTTP_SEC_FETCH_SITE": "none", "HTTP_SEC_FETCH_MODE": "cors"}))
        self.assertEqual(uds.browser_refusal({"HTTP_ORIGIN": "https://evil.example"}), "origin=https://evil.example")
        self.assertEqual(uds.browser_refusal({"HTTP_REFERER": "https://x.example/page"}), "referer")
        self.assertEqual(uds.browser_refusal({"HTTP_SEC_FETCH_SITE": "cross-site"}), "sec-fetch-site=cross-site")

    def test_serves_http_over_the_socket_and_stops_when_its_name_is_taken(self):
        ready = threading.Event()
        box = {}

        def on_ready(server, listener):
            box["server"], box["listener"] = server, listener
            ready.set()

        def run():
            box["code"] = uds.serve(echo_app, home=self.home, watch_interval=0.1, on_ready=on_ready)

        worker = threading.Thread(target=run, daemon=True)
        worker.start()
        self.assertTrue(ready.wait(10), "the server came up")

        conn = UnixHTTPConnection(self.sock_path)
        conn.request("GET", "/search?q=test&format=json")
        res = conn.getresponse()
        body = json.loads(res.read())
        conn.close()
        self.assertEqual(res.status, 200)
        self.assertEqual(body["path"], "/search")
        self.assertEqual(body["query"], "q=test&format=json")
        self.assertEqual(body["remote_addr"], "127.0.0.1")
        self.assertEqual((body["server_name"], body["server_port"]), ("localhost", "80"))

        conn = UnixHTTPConnection(self.sock_path)
        conn.request("GET", "/search?q=x", headers={"Origin": "https://evil.example"})
        res = conn.getresponse()
        refusal = json.loads(res.read())
        conn.close()
        self.assertEqual(res.status, 403)
        self.assertEqual(refusal["error"], "browser_origin")

        os.unlink(self.sock_path)  # someone removes the published name while it runs
        worker.join(10)
        self.assertFalse(worker.is_alive(), "the server stopped on its own")
        self.assertEqual(box["code"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
