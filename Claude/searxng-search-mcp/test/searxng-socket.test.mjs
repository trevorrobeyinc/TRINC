/**
 * The connector's SearXNG transport (src/searxng-socket.js): HTTP over the Unix socket only, with the bridges'
 * client checks. Every test runs against fake servers on a real socket in a temporary home under /tmp (macOS caps
 * a socket path at 103 bytes); nothing here reaches the real run directory, SearXNG or the network.
 * Run: `node --test test/searxng-socket.test.mjs`
 */
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const HOME = fs.mkdtempSync("/tmp/sxs-");
const RUN = path.join(HOME, ".local", "state", "trinc", "run");
const SOCK = path.join(RUN, "searxng.sock");
fs.mkdirSync(RUN, { recursive: true, mode: 0o700 });
process.env.HOME = HOME; // os.homedir() reads HOME at every call

const { requestSearxng, searxngSocketPath, socketFailure, SEARXNG_SOCKET_NAME } = require("../src/searxng-socket.js");
const { retry } = require("../src/robust.js");

let server = null;

/** Serve `handler` on the socket the connector expects, 0600 like the real one. */
async function serve(handler) {
  server = http.createServer(handler);
  await new Promise((resolve) => server.listen(SOCK, resolve));
  fs.chmodSync(SOCK, 0o600);
  return server;
}

afterEach(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve)); // Node removes the socket file on close
    server = null;
  }
  fs.rmSync(SOCK, { force: true });
  fs.chmodSync(RUN, 0o700);
});
after(() => fs.rmSync(HOME, { recursive: true, force: true }));
before(() => assert.equal(searxngSocketPath(), SOCK));

test("the socket is <home>/.local/state/trinc/run/searxng.sock", () => {
  assert.equal(SEARXNG_SOCKET_NAME, "searxng.sock");
  assert.equal(searxngSocketPath(), path.join(HOME, ".local", "state", "trinc", "run", "searxng.sock"));
});

test("a GET goes over the socket and comes back as { status, body }", async () => {
  let seen = null;
  await serve((req, res) => {
    seen = { method: req.method, url: req.url, headers: req.headers };
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
  });
  const res = await requestSearxng("/search?q=a%20b&format=json", { timeoutMs: 2000, headers: { Accept: "application/json" } });
  assert.deepEqual(res, { status: 200, body: '{"ok":true}' });
  assert.equal(seen.method, "GET");
  assert.equal(seen.url, "/search?q=a%20b&format=json");
  assert.equal(seen.headers.accept, "application/json");
  for (const h of ["origin", "referer", "sec-fetch-site"]) assert.equal(seen.headers[h], undefined, `no ${h}: SearXNG's browser guard would refuse it`);
});

test("an HTTP error status is passed through for the caller to judge", async () => {
  await serve((req, res) => {
    res.writeHead(503, { "content-type": "text/plain" });
    res.end("busy");
  });
  assert.deepEqual(await requestSearxng("/config", { timeoutMs: 2000 }), { status: 503, body: "busy" });
});

test("only a path is accepted: a URL or a scheme-relative target is refused before any connection", async () => {
  for (const target of ["https://127.0.0.1:8891/search", "http://localhost/config", "//evil.example/x", "search", ""]) {
    await assert.rejects(requestSearxng(target, { timeoutMs: 500 }), TypeError, target);
  }
});

test("no socket: refused before connecting, with code ENOENT, a message that says what to run, and no retry", async () => {
  let attempts = 0;
  await assert.rejects(
    retry(
      () => {
        attempts++;
        return requestSearxng("/config", { timeoutMs: 500 });
      },
      { attempts: 3, baseMs: 1, capMs: 1 }
    ),
    (err) =>
      err.code === "ENOENT" &&
      err.retryable === false &&
      /SearXNG is not running/.test(err.message) &&
      err.message.includes(SOCK) &&
      err.message.includes("launchctl kickstart -k gui/$(id -u)/com.trevorrobey.searxng") &&
      !/bridge/.test(err.message)
  );
  assert.equal(attempts, 1, "a minute-long engine load outlasts the retry window: fail fast");
});

test("a loosened run directory: SOCKET_UNTRUSTED, and the retry layer never retries it", async () => {
  await serve((req, res) => res.end("{}"));
  fs.chmodSync(RUN, 0o755);
  let attempts = 0;
  await assert.rejects(
    retry(
      () => {
        attempts++;
        return requestSearxng("/config", { timeoutMs: 500 });
      },
      { attempts: 3, baseMs: 1, capMs: 1 }
    ),
    (err) => err.code === "SOCKET_UNTRUSTED" && err.retryable === false
  );
  assert.equal(attempts, 1, "a trust refusal is a security signal, not a transient fault");
});

test("a stale socket (no listener) answers ECONNREFUSED", async () => {
  const tmp = path.join(RUN, ".bound.tmp");
  const s = http.createServer();
  await new Promise((resolve) => s.listen(tmp, resolve));
  fs.linkSync(tmp, SOCK); // a second name for the same socket...
  fs.chmodSync(SOCK, 0o600);
  await new Promise((resolve) => s.close(resolve)); // ...outlives the listener: what a crash leaves behind
  await assert.rejects(
    requestSearxng("/config", { timeoutMs: 1000 }),
    (err) => err.code === "ECONNREFUSED" && err.retryable === true, // a full accept queue refuses too: retry
  );
});

test("a SearXNG that never answers times out as an AbortError", async () => {
  await serve(() => {}); // accepts, never responds
  const started = Date.now();
  await assert.rejects(requestSearxng("/search?q=x", { timeoutMs: 200 }), (err) => err.name === "AbortError");
  assert.ok(Date.now() - started < 2000, "the deadline holds");
});

test("socketFailure keeps the code and the cause, and says whether to retry", () => {
  const want = { ENOENT: false, ECONNREFUSED: true, SOCKET_UNTRUSTED: false, SOCKET_PATH_TOO_LONG: false, ECONNRESET: true, EPIPE: true };
  for (const [code, retryable] of Object.entries(want)) {
    const raw = Object.assign(new Error(`raw ${code}`), { code });
    const out = socketFailure(raw, SOCK);
    assert.ok(out instanceof Error);
    assert.equal(out.code, code);
    assert.equal(out.retryable, retryable, code);
    assert.equal(out.cause, raw);
  }
});

test("a trust refusal's message drops the shared block's 'bridge not running' wording", () => {
  const raw = Object.assign(new Error(`${SOCK} is not a private socket owned by uid 501 (bridge not running)`), { code: "SOCKET_UNTRUSTED" });
  const out = socketFailure(raw, SOCK);
  assert.match(out.message, /^Refusing to use SearXNG's socket, nothing was sent: /);
  assert.doesNotMatch(out.message, /bridge/);
});
