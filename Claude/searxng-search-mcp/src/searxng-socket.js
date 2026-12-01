"use strict";

/**
 * The connector's only way to SearXNG: plain HTTP/1.1 over its Unix socket (2026-12-01).
 *
 * SearXNG answers on exactly one 0600 socket, <home>/.local/state/trinc/run/searxng.sock (home = os.homedir()), served
 * by searxng/searxng-uds.py under launchd `com.trevorrobey.searxng`. Nothing listens on TCP 8890 or 8891 any more: the
 * plaintext upstream and the HTTPS proxy in front of it were retired the same day
 * (record: ops/security/searxng-uds-2026-12-01.md). Node's global fetch cannot reach a socket, so every SearXNG call
 * goes through requestSearxng() below, which checks the socket the way the bridges' clients do and pins the request
 * to it. There is no TCP code path and no fallback, and SEARXNG_BASE_URL is ignored.
 *
 * The engine's business lane and section gate load this file from the repo (they require src/searxng.js), so the
 * engine reaches SearXNG through the same checks.
 *
 * @module searxng-socket
 */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const net = require("node:net");
const childProcess = require("node:child_process");

const SEARXNG_SOCKET_NAME = "searxng.sock";

/** A SearXNG answer is JSON of at most a few hundred KB; anything near this cap is not one. */
const MAX_BODY_BYTES = 16 * 1024 * 1024;

// The fifth copy of the block below. ops/tr-suite/verify.sh lists every file that carries it (block_files) and
// compares them; the block's own header names the first four, and changes only when the block itself changes, in
// every copy at once.
// BEGIN bridges-uds client v1
// Byte-identical in four files; ops/tr-suite/verify.sh compares the text between the BEGIN and END lines:
//   Copilot-Everything/bridges/openclaw-stdio-proxy/index.mjs
//   Copilot-Everything/bridges/obsidian-stdio-adapter/index.mjs
//   Trevor Robey Intelligence Network Citations/openclaw-bridge/mcp/base-mcp.js
//   Copilot-Everything/scripts/mcp-health-check.js
// Same rules as assertSocketTrust/requestOverSocket in the bridges' uds-listener.ts. The socket must be exactly
// <home>/.local/state/trinc/run/<expectedName>. Every level from home down is a real directory owned by this uid that
// group and others cannot write, the run directory and the socket grant them nothing, and no level carries an ACL
// allow entry (an ls that fails is a refusal too). A missing home, directory or socket is refused with code ENOENT,
// without connecting. Requests are pinned to the socket with createConnection and never use an agent: Node turns an
// empty socketPath into TCP to localhost:80, and agent:false ignores a createConnection pin. Node calls the pin with
// the request's options, timeout included, but the pin connects to the checked path on its own, so it passes the
// timeout on itself (a pin that dropped it left the timeout option unarmed; with no timeout set, the connect options
// are exactly { path }); the 'timeout' event only reports, and the caller destroys. No globals besides JavaScript
// built-ins: every Node module comes in through deps = { fs, path, os, http, net, childProcess, Buffer }.
const BRIDGES_UDS_MAX_PATH_BYTES = 103;
const BRIDGES_UDS_HIDDEN_NAME_EXTRA_BYTES = 22;
const BRIDGES_UDS_ACL_SEEN = new Set();

function bridgesUdsError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function bridgesUdsRunDir(deps) {
  return deps.path.join(deps.os.homedir(), ".local", "state", "trinc", "run");
}

function bridgesUdsSocketPath(deps, name) {
  return deps.path.join(bridgesUdsRunDir(deps), name);
}

function bridgesUdsAssertNoAllowAcl(deps, p, key) {
  if (deps.os.platform() !== "darwin" || BRIDGES_UDS_ACL_SEEN.has(key)) return;
  let out;
  try {
    out = deps.childProcess.execFileSync("/bin/ls", ["-lde", p], { encoding: "utf8", timeout: 2000 });
  } catch (err) {
    const why = err && err.code ? err.code : `ls exit ${String(err && err.status)}`;
    throw bridgesUdsError("SOCKET_UNTRUSTED", `could not read the ACL of ${p} (${why}); refusing`);
  }
  if (out.split("\n").slice(1).some((line) => / allow /.test(line))) {
    throw bridgesUdsError("SOCKET_UNTRUSTED", `${p} carries an ACL entry that grants access`);
  }
  BRIDGES_UDS_ACL_SEEN.add(key);
}

function bridgesUdsAssertTrust(deps, socketPath, expectedName) {
  const { fs, path, os } = deps;
  const uid = os.userInfo().uid;
  const home = os.homedir();
  const dir = bridgesUdsRunDir(deps);
  if (typeof socketPath !== "string" || socketPath === "" || !path.isAbsolute(socketPath) || path.resolve(socketPath) !== socketPath) {
    throw bridgesUdsError("SOCKET_UNTRUSTED", `socket path must be absolute and normalized: ${String(socketPath)}`);
  }
  if (path.dirname(socketPath) !== dir || path.basename(socketPath) !== expectedName) {
    throw bridgesUdsError("SOCKET_UNTRUSTED", `socket must be ${path.join(dir, String(expectedName))}: ${socketPath}`);
  }
  const hiddenBytes = deps.Buffer.byteLength(dir) + 1 + deps.Buffer.byteLength(expectedName) + BRIDGES_UDS_HIDDEN_NAME_EXTRA_BYTES;
  if (Math.max(deps.Buffer.byteLength(socketPath), hiddenBytes) > BRIDGES_UDS_MAX_PATH_BYTES) {
    throw bridgesUdsError("SOCKET_PATH_TOO_LONG", `socket path is too long for macOS: ${socketPath}`);
  }
  const levels = [home];
  for (const part of [".local", "state", "trinc", "run"]) levels.push(path.join(levels[levels.length - 1], part));
  for (let i = 0; i < levels.length; i++) {
    const p = levels[i];
    let st;
    try {
      st = fs.lstatSync(p);
    } catch (err) {
      if (err && err.code === "ENOENT") throw bridgesUdsError("ENOENT", `${p} does not exist (bridge not running)`);
      throw err;
    }
    if (st.isSymbolicLink() || !st.isDirectory() || st.uid !== uid) {
      throw bridgesUdsError("SOCKET_UNTRUSTED", `${p} is not a real directory owned by uid ${uid}`);
    }
    const forbidden = i === levels.length - 1 ? 0o077 : 0o022;
    if ((st.mode & forbidden) !== 0) {
      throw bridgesUdsError("SOCKET_UNTRUSTED", `${p} has mode ${(st.mode & 0o7777).toString(8)}`);
    }
    bridgesUdsAssertNoAllowAcl(deps, p, `${st.dev}:${st.ino}`);
  }
  let sock;
  try {
    sock = fs.lstatSync(socketPath);
  } catch (err) {
    if (err && err.code === "ENOENT") throw bridgesUdsError("ENOENT", `${socketPath} does not exist (bridge not running)`);
    throw err;
  }
  if (!sock.isSocket() || sock.uid !== uid || (sock.mode & 0o077) !== 0) {
    throw bridgesUdsError("SOCKET_UNTRUSTED", `${socketPath} is not a private socket owned by uid ${uid}`);
  }
  bridgesUdsAssertNoAllowAcl(deps, socketPath, `${sock.dev}:${sock.ino}`);
}

function bridgesUdsRequest(deps, socketPath, expectedName, options) {
  bridgesUdsAssertTrust(deps, socketPath, expectedName);
  const opts = Object.assign({}, options);
  delete opts.agent;
  delete opts.host;
  delete opts.hostname;
  delete opts.port;
  delete opts.createConnection;
  delete opts.socketPath;
  const timeout = opts.timeout;
  const connectOptions = () => (timeout === undefined ? { path: socketPath } : { path: socketPath, timeout });
  return deps.http.request(Object.assign(opts, { socketPath, createConnection: () => deps.net.connect(connectOptions()) }));
}
// END bridges-uds client v1

const BRIDGES_UDS_DEPS = Object.freeze({ fs, path, os, http, net, childProcess, Buffer });

/** Absolute path of SearXNG's socket, derived from the home directory at every call (tests point HOME elsewhere). */
function searxngSocketPath() {
  return bridgesUdsSocketPath(BRIDGES_UDS_DEPS, SEARXNG_SOCKET_NAME);
}

/**
 * Turn a failure to reach SearXNG over its socket into the error the retry layer and the caller see.
 *
 * `err.code` says what went wrong:
 *   "ENOENT"               no socket (or no run directory): SearXNG is not running, or is still loading its engines
 *                          after a (re)start, which takes up to a minute on a loaded Mac. Refused before connecting.
 *   "ECONNREFUSED"         a socket file nobody accepts on: SearXNG died and launchd has not restarted it yet.
 *   "SOCKET_UNTRUSTED"     the run directory or the socket failed the bridges' trust check (wrong owner, a mode that
 *                          lets others in, an ACL allow entry, a symlinked level). Refused before connecting.
 *   "SOCKET_PATH_TOO_LONG" the home directory is so deep that macOS cannot address the socket.
 *   anything else          an errno from the connection itself (ECONNRESET, EPIPE, ...), e.g. SearXNG stopped mid-answer.
 *
 * Return the Error to throw. Its message is what the operator reads (search_health shows it, and the engine logs it).
 * Set `retryable` on it: src/robust.js retries an error whose `retryable` is true and never one whose `retryable` is
 * false (3 attempts by default, at most about 1.2 s of jittered backoff in total). Keep `code` on it, so callers and
 * tests can tell the cases apart.
 *
 * The policy (2026-12-01):
 *   - never retried: a trust refusal (a security signal, not a passing fault) and a path macOS cannot address (it
 *     cannot change by itself); nothing is sent to an untrusted socket;
 *   - not retried either: no socket. A (re)start takes up to a minute to load the engines, far longer than the retry
 *     window, so retrying would only delay the answer; the message says what to run instead;
 *   - retried: ECONNREFUSED (on macOS a live SearXNG whose accept queue is momentarily full also refuses, and a fresh
 *     connection a moment later succeeds) and any other connection errno (SearXNG stopped mid-answer).
 *
 * @param {Error & {code?: string}} err
 * @param {string} socketPath
 * @returns {Error & {code?: string, retryable?: boolean}}
 */
function socketFailure(err, socketPath) {
  const code = (err && err.code) || "EUNKNOWN";
  const detail = String((err && err.message) || err);
  const start = "launchctl kickstart -k gui/$(id -u)/com.trevorrobey.searxng";
  let message;
  let retryable = true;
  if (code === "ENOENT") {
    message = `SearXNG is not running: ${socketPath} does not exist. After a start it appears once the engines have loaded (up to a minute); if it stays missing, start it with: ${start}`;
    retryable = false;
  } else if (code === "ECONNREFUSED") {
    message = `SearXNG is not accepting connections on ${socketPath} (busy, or a socket left by a crash that launchd has not replaced yet). If it persists, restart it with: ${start}`;
  } else if (code === "SOCKET_UNTRUSTED" || code === "SOCKET_PATH_TOO_LONG") {
    message = `Refusing to use SearXNG's socket, nothing was sent: ${detail.replace(/ \(bridge not running\)$/, "")}. Find out who changed the run directory or the socket before restarting SearXNG.`;
    retryable = false;
  } else {
    message = `SearXNG's socket connection failed (${code}): ${detail}`;
  }
  const out = new Error(message, { cause: err });
  out.code = code;
  out.retryable = retryable;
  return out;
}

/**
 * GET one SearXNG path (with its query string) over the socket. Resolves { status, body } for any HTTP answer; the
 * caller decides what a status means. Rejects with socketFailure(...) when the socket cannot be used, and with an
 * Error named "AbortError" when no complete answer arrives within timeoutMs (connect, headers and body together).
 *
 * @param {string} target           path and query, e.g. "/search?q=x&format=json"; never a URL
 * @param {object} opts
 * @param {number} opts.timeoutMs
 * @param {Record<string,string>} [opts.headers]
 * @returns {Promise<{status: number, body: string}>}
 */
function requestSearxng(target, { timeoutMs, headers = {} }) {
  if (typeof target !== "string" || !target.startsWith("/") || target.startsWith("//")) {
    return Promise.reject(new TypeError(`a SearXNG request takes a path such as /search?..., not ${JSON.stringify(target)}`));
  }
  const socketPath = searxngSocketPath();
  return new Promise((resolve, reject) => {
    let settled = false;
    let req = null;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value);
    };
    const abort = () => {
      const e = new Error(`SearXNG did not answer within ${timeoutMs} ms (${socketPath}).`);
      e.name = "AbortError"; // robust.js never retries a timeout: it would multiply the latency
      if (req) req.destroy(e);
      finish(e);
    };
    const timer = setTimeout(abort, timeoutMs);
    try {
      req = bridgesUdsRequest(BRIDGES_UDS_DEPS, socketPath, SEARXNG_SOCKET_NAME, {
        method: "GET",
        path: target,
        headers,
        timeout: timeoutMs,
      });
    } catch (err) {
      finish(socketFailure(err, socketPath)); // refused before connecting: missing, untrusted or unaddressable
      return;
    }
    req.on("timeout", abort);
    req.on("error", (err) => finish(err && err.name === "AbortError" ? err : socketFailure(err, socketPath)));
    req.on("response", (res) => {
      const chunks = [];
      let size = 0;
      res.on("data", (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          res.destroy();
          finish(new Error(`SearXNG sent more than ${MAX_BODY_BYTES} bytes for ${target.split("?")[0]}; refusing the answer.`));
          return;
        }
        chunks.push(chunk);
      });
      res.on("end", () => finish(null, { status: res.statusCode, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("aborted", () => finish(socketFailure(Object.assign(new Error("SearXNG closed the connection mid-answer"), { code: "ECONNRESET" }), socketPath)));
      res.on("error", (err) => finish(socketFailure(err, socketPath)));
    });
    req.end();
  });
}

module.exports = { SEARXNG_SOCKET_NAME, searxngSocketPath, requestSearxng, socketFailure };
