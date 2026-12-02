#!/Users/myhome/.nvm/versions/node/v22.13.1/bin/node
// ^ ABSOLUTE interpreter on purpose (2026-09-01). `#!/usr/bin/env node` resolved through the
// ACP-provided PATH to /opt/homebrew/bin/node, which a Homebrew upgrade left dyld-broken
// (merve 1.2.2_1 wants libsimdutf.34, simdutf 9.1.0 ships .35) — the proxy then died at
// spawn and opencode marked command-center/viz-studio "failed", silently stripping every
// agent-chat MCP tool. This nvm path is the stack's canonical node (same literal path as
// the sudo-gate/phone-gate/searxng servers in ~/.config/opencode/opencode.jsonc); if that
// node version is ever removed, update all of them together.
// openclaw-stdio-proxy
//
// Transparent stdio<->HTTP JSON-RPC proxy for the Command Center and Viz Studio bridges, over
// their Unix sockets (bridges-uds, 2026-11-24).
//
// WHY THIS EXISTS: the bridge implements MCP JSON-RPC over HTTP and answers with
// `application/json`. opencode's remote-MCP client speaks the HTTP+SSE transport and rejects
// that with `Invalid content type, expected "text/event-stream"`. Rather than add an SSE
// surface to the bridge (or downgrade transport), this proxy exposes the bridge over stdio —
// the baseline MCP transport every client supports — and forwards frames verbatim.
//
// It is deliberately dumb: no tool catalog, no schema knowledge. Whatever tools the bridge
// serves (the OpenClaw pipeline tools plus the obsidian_* vault tools) pass straight through,
// so the proxy never drifts out of sync with the bridge, unless OPENCLAW_BRIDGE_TOOLS narrows them.
//
// Config via env:
//   OPENCLAW_BRIDGE_SOCKET      required: exactly <home>/.local/state/trinc/run/command-center.sock
//                               or .../viz-studio.sock (home = os.homedir()); nothing else is accepted.
//   OPENCLAW_BRIDGE_TOKEN       the bridge's bearer token; or, instead,
//   OPENCLAW_BRIDGE_TOKEN_FILE  the bridge's own 0600 token file, read at every call (2026-11-29).
//                               Exactly one of the two. The file form exists because the Claude Agent
//                               SDK puts an MCP server's env on the `claude` command line (--mcp-config),
//                               where a token would be readable by ps, Falcon and amoswatch; a path is
//                               not a secret. Only the token file of the chosen socket's plugin is accepted.
//   OPENCLAW_BRIDGE_TOOLS       optional (2026-11-29): the tool names this proxy may expose. When set,
//                               tools/list answers only those tools and tools/call refuses any other
//                               here, never forwarding it. Unset keeps the pass-through. Copilot's Claude
//                               backend sets it to the two video tools, or to the seven zk_* analyses.
//   OPENCLAW_BRIDGE_CALL_TIMEOUT_MS  optional (2026-12-01): how long a tools/call may stay silent, in whole
//                               milliseconds from 1000 to 1800000 (30 min, Claude Code's own idle cut for a
//                               stdio server); anything else stops the proxy at spawn. The bridge answers a
//                               call only when the tool has finished, and a Zettelkasten analysis waits on a
//                               hosted model for longer than 8 s. tools/list keeps REQUEST_TIMEOUT_MS, so its
//                               "bridge not up yet" retries are unchanged. Unset keeps 8 s for every call.
// The bridges serve plain HTTP/1.1 on those sockets inside a private 0700 run directory, so
// there is no TCP, TLS or CA here and no code path that can dial TCP: every request goes through
// bridgesUdsRequest (the bridges-uds client block below), which checks the exact path it then
// connects to and pins the connection to that socket. Keep this ONE file with Node built-ins
// only: every deploy path copies just this file into the copilot plugin folder.

import { Buffer } from "node:buffer";
import * as childProcess from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { createInterface } from "node:readline";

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

const deps = { fs, path, os, http, net, childProcess, Buffer };

/** The only sockets this proxy carries a token to; the file name is the name the trust check expects. */
const BRIDGE_SOCKET_NAMES = ["command-center.sock", "viz-studio.sock"];
const BRIDGE_SOCKET = process.env.OPENCLAW_BRIDGE_SOCKET || "";
const BRIDGE_SOCKET_NAME = path.basename(BRIDGE_SOCKET);
const BRIDGE_TOKEN = process.env.OPENCLAW_BRIDGE_TOKEN || "";
const BRIDGE_TOKEN_FILE = process.env.OPENCLAW_BRIDGE_TOKEN_FILE || "";
/** The one token file each bridge's plugin writes (0600), keyed by the socket that bridge serves. */
const BRIDGE_TOKEN_FILES = {
  "command-center.sock": path.join(os.homedir(), ".config", "openclaw-command-center", "bridge-token"),
  "viz-studio.sock": path.join(os.homedir(), ".config", "trinc-viz-studio", "bridge-token"),
};
const REQUEST_TIMEOUT_MS = 8_000;
/** Error code of a request the bridge left silent for its timeout. */
const REQUEST_TIMEOUT_CODE = "BRIDGE_TIMEOUT";
/** The bounds of OPENCLAW_BRIDGE_CALL_TIMEOUT_MS; the upper one is Claude Code's idle cut for a stdio server. */
const CALL_TIMEOUT_MIN_MS = 1_000;
const CALL_TIMEOUT_MAX_MS = 1_800_000;

/**
 * Parse OPENCLAW_BRIDGE_CALL_TIMEOUT_MS into the silence a tools/call may last.
 *
 * Fail-closed like the other env checks: a value that is not a whole number of milliseconds inside
 * the bounds stops the proxy at spawn, so a garbled launcher fails loudly instead of quietly cutting
 * every analysis at 8 s or letting a hung bridge hold a call for hours.
 *
 * @param {string | undefined} raw - The variable as the environment holds it; undefined when unset.
 * @returns {number} The tools/call timeout in milliseconds; REQUEST_TIMEOUT_MS when unset.
 */
function parseCallTimeout(raw) {
  if (raw === undefined) return REQUEST_TIMEOUT_MS;
  const ms = /^[0-9]{1,7}$/.test(raw) ? Number(raw) : NaN;
  if (!(ms >= CALL_TIMEOUT_MIN_MS && ms <= CALL_TIMEOUT_MAX_MS)) {
    process.stderr.write(
      `openclaw-stdio-proxy: OPENCLAW_BRIDGE_CALL_TIMEOUT_MS must be whole milliseconds from ${CALL_TIMEOUT_MIN_MS} to ${CALL_TIMEOUT_MAX_MS} (got ${JSON.stringify(raw)})\n`
    );
    process.exit(1);
  }
  return ms;
}

const CALL_TIMEOUT_MS = parseCallTimeout(process.env.OPENCLAW_BRIDGE_CALL_TIMEOUT_MS);

if (!BRIDGE_TOKEN && !BRIDGE_TOKEN_FILE) {
  process.stderr.write(
    "openclaw-stdio-proxy: OPENCLAW_BRIDGE_TOKEN or OPENCLAW_BRIDGE_TOKEN_FILE is required\n"
  );
  process.exit(1);
}
if (BRIDGE_TOKEN && BRIDGE_TOKEN_FILE) {
  process.stderr.write(
    "openclaw-stdio-proxy: set only one of OPENCLAW_BRIDGE_TOKEN and OPENCLAW_BRIDGE_TOKEN_FILE\n"
  );
  process.exit(1);
}

// A wrong socket env fails here, at spawn, rather than on every frame. bridgesUdsRequest checks
// the same path again before each request, together with the directory chain and the socket.
if (
  !BRIDGE_SOCKET_NAMES.includes(BRIDGE_SOCKET_NAME) ||
  BRIDGE_SOCKET !== bridgesUdsSocketPath(deps, BRIDGE_SOCKET_NAME)
) {
  const expected = BRIDGE_SOCKET_NAMES.map((name) => bridgesUdsSocketPath(deps, name)).join(" or ");
  process.stderr.write(
    `openclaw-stdio-proxy: OPENCLAW_BRIDGE_SOCKET must be ${expected} (got ${JSON.stringify(BRIDGE_SOCKET)})\n`
  );
  process.exit(1);
}

// A token file is accepted only at the path the chosen socket's own plugin writes, so a wrong env
// fails here, at spawn, and the proxy can never be pointed at some other file.
if (BRIDGE_TOKEN_FILE && BRIDGE_TOKEN_FILE !== BRIDGE_TOKEN_FILES[BRIDGE_SOCKET_NAME]) {
  process.stderr.write(
    `openclaw-stdio-proxy: OPENCLAW_BRIDGE_TOKEN_FILE must be ${BRIDGE_TOKEN_FILES[BRIDGE_SOCKET_NAME]} (got ${JSON.stringify(BRIDGE_TOKEN_FILE)})\n`
  );
  process.exit(1);
}

/**
 * The bearer token for one call: the env value, or the token file read now, so a rotation needs no
 * restart (the stdio adapter reads Command Center's token the same way). The file must be a regular
 * file of this user that group and others cannot read; a missing file is ENOENT, which tools/list
 * rides out like a bridge that is not up yet.
 */
function currentToken() {
  if (BRIDGE_TOKEN) return BRIDGE_TOKEN;
  const st = fs.lstatSync(BRIDGE_TOKEN_FILE);
  if (!st.isFile() || (st.mode & 0o077) !== 0 || st.uid !== process.getuid()) {
    throw Object.assign(
      new Error(`token file ${BRIDGE_TOKEN_FILE} must be a regular file of this user that nobody else can read`),
      { code: "TOKEN_FILE_UNTRUSTED" }
    );
  }
  const token = fs.readFileSync(BRIDGE_TOKEN_FILE, "utf8").trim();
  if (!token) {
    throw Object.assign(new Error(`token file ${BRIDGE_TOKEN_FILE} is empty`), {
      code: "TOKEN_FILE_EMPTY",
    });
  }
  return token;
}

/**
 * Parse OPENCLAW_BRIDGE_TOOLS into the tool names this proxy may list and call.
 *
 * Unset keeps the pass-through. Set is fail-closed: an empty value allows no tool at all, and a
 * name outside MCP's own tool-name rule stops the proxy at spawn, like the other env checks, so a
 * garbled launcher fails loudly instead of quietly hiding or exposing tools.
 *
 * @param {string | undefined} raw - The variable as the environment holds it; undefined when unset.
 * @returns {Set<string> | null} The allowed tool names, or null to keep the pass-through.
 */
function parseToolAllowlist(raw) {
  if (raw === undefined) return null;
  const names = raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  const invalid = names.find((name) => !/^[A-Za-z0-9_-]{1,64}$/.test(name));
  if (invalid !== undefined) {
    process.stderr.write(
      `openclaw-stdio-proxy: OPENCLAW_BRIDGE_TOOLS has an invalid tool name ${JSON.stringify(invalid)}\n`
    );
    process.exit(1);
  }
  return new Set(names);
}

const TOOL_ALLOWLIST = parseToolAllowlist(process.env.OPENCLAW_BRIDGE_TOOLS);

/** Whether a tool may be listed or called through this proxy. */
function toolAllowed(name) {
  return TOOL_ALLOWLIST === null || (typeof name === "string" && TOOL_ALLOWLIST.has(name));
}

/** A tools/list response with every tool the allowlist does not name removed. */
function narrowToolsList(response) {
  const tools = response?.result?.tools;
  if (TOOL_ALLOWLIST === null || !Array.isArray(tools)) return response;
  return {
    ...response,
    result: { ...response.result, tools: tools.filter((tool) => toolAllowed(tool?.name)) },
  };
}

/** POST one JSON-RPC frame to the bridge socket and resolve its parsed response. */
function forward(frame) {
  const body = JSON.stringify(frame);
  // Only a tools/call waits on the tool itself; everything else answers at once or means the bridge is down.
  const timeout = frame.method === "tools/call" ? CALL_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
  return new Promise((resolvePromise, rejectPromise) => {
    // Read per call, so a rotated token file needs no restart; a throw here rejects this promise.
    const token = currentToken();
    // bridgesUdsRequest throws before any connection (rejecting this promise) when the path, the
    // directory chain or the socket is not exactly what it must be (SOCKET_UNTRUSTED,
    // SOCKET_PATH_TOO_LONG), and with code ENOENT when the run directory or the socket is missing.
    const req = bridgesUdsRequest(deps, BRIDGE_SOCKET, BRIDGE_SOCKET_NAME, {
      method: "POST",
      path: "/",
      timeout,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "Content-Length": Buffer.byteLength(body),
      },
    });
    // The block passes the `timeout` option to the socket it connects, which arms the timer;
    // this req.setTimeout re-arms the same socket timer, belt and braces. It is a socket-inactivity
    // timer, not a deadline.
    req.setTimeout(timeout);
    req.on("response", (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        if (res.statusCode !== 200) {
          // The bridge answered and said no: a real answer, never retried.
          rejectPromise(new Error(`bridge HTTP ${res.statusCode}: ${text.slice(0, 200)}`));
          return;
        }
        try {
          resolvePromise(JSON.parse(text));
        } catch {
          rejectPromise(new Error(`bridge non-JSON response: ${text.slice(0, 200)}`));
        }
      });
    });
    req.on("error", rejectPromise);
    req.on("timeout", () => {
      const timeoutError = new Error("bridge request timed out");
      timeoutError.code = REQUEST_TIMEOUT_CODE;
      req.destroy(timeoutError);
    });
    req.write(body);
    req.end();
  });
}

const out = (obj) => process.stdout.write(`${JSON.stringify(obj)}\n`);

/**
 * Methods safe to retry: read-only and idempotent. `tools/call` is deliberately EXCLUDED — a
 * retried dispatch tool (e.g. video_pipeline_run) would fire its side effect twice.
 */
const RETRYABLE_METHODS = new Set(["tools/list"]);
const RETRY_DELAYS_MS = [250, 500, 1000, 2000, 4000];
/**
 * The failures that mean "the bridge is not up yet": no run directory or socket (ENOENT, from the
 * trust check or the connect), a socket file with no server behind it (ECONNREFUSED, left by a
 * crash), or no answer within the timeout.
 */
const RETRYABLE_ERROR_CODES = new Set(["ENOENT", "ECONNREFUSED", REQUEST_TIMEOUT_CODE]);

/**
 * Forward a frame, retrying "bridge not up yet" failures for idempotent methods only.
 *
 * Every bridge here is owned by an Obsidian plugin, so an agent chat opened while Obsidian is
 * still loading can reach this proxy before the plugin has published its socket. `initialize` is
 * answered locally for exactly that reason, but `tools/list` used to fail on the first
 * ECONNREFUSED — and because the client caches the tool list for the session's lifetime, the
 * server's tools then stayed missing for the WHOLE chat even though the bridge came up moments
 * later. Riding out the bind window here is what makes the tools reliably present.
 *
 * Anything else is a real answer and is surfaced at once, because waiting would not change it: an
 * HTTP status (401, 500, …), a non-JSON reply, or a refusal of the socket itself
 * (SOCKET_UNTRUSTED, SOCKET_PATH_TOO_LONG, EACCES, ENOTSOCK).
 */
async function forwardWithRetry(frame) {
  if (!RETRYABLE_METHODS.has(frame.method)) {
    return forward(frame);
  }
  let lastError;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await forward(frame);
    } catch (err) {
      if (!RETRYABLE_ERROR_CODES.has(err.code)) throw err;
      lastError = err;
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay === undefined) throw lastError;
      process.stderr.write(
        `openclaw-stdio-proxy: ${frame.method} failed (${err.message}); retrying in ${delay}ms\n`
      );
      await new Promise((resolveDelay) => setTimeout(resolveDelay, delay));
    }
  }
}

/**
 * Answer `initialize` locally instead of forwarding it.
 *
 * The bridge lives inside the Obsidian plugin, so during agent preload it is often not listening
 * yet. Forwarding the handshake made the client block on a connect timeout, which stalled ACP
 * session creation and left the agent UI stuck on "Loading agent models...". The handshake carries
 * no bridge-specific data, so answering it here makes spawn instant and decouples MCP readiness
 * from bridge readiness; tools are fetched later by `tools/list`, once the bridge is up.
 */
function localInitializeResult(frame) {
  const requested = frame?.params?.protocolVersion;
  return {
    jsonrpc: "2.0",
    id: frame.id,
    result: {
      protocolVersion: typeof requested === "string" ? requested : "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "openclaw-stdio-proxy", version: "1.0.0" },
    },
  };
}

createInterface({ input: process.stdin }).on("line", async (line) => {
  const text = line.trim();
  if (!text) return;

  let frame;
  try {
    frame = JSON.parse(text);
  } catch {
    out({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    return;
  }

  // A bare JSON null parses but is no request. Answer it and keep running: reading frame.method
  // on it used to crash the proxy, and the agent then lost this server for the whole session.
  if (frame === null) {
    out({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } });
    return;
  }

  if (frame.method === "initialize") {
    out(localInitializeResult(frame));
    return;
  }

  // A tool the allowlist does not name is refused here and never reaches the bridge.
  if (frame.method === "tools/call" && !toolAllowed(frame?.params?.name)) {
    if (frame.id !== undefined && frame.id !== null) {
      out({
        jsonrpc: "2.0",
        id: frame.id,
        error: { code: -32602, message: `proxy: tool not available here: ${String(frame?.params?.name)}` },
      });
    }
    return;
  }

  try {
    const response = await forwardWithRetry(frame);
    // Notifications carry no id and expect no reply; the bridge may still answer, so drop it.
    if (frame.id !== undefined && frame.id !== null) {
      out(frame.method === "tools/list" ? narrowToolsList(response) : response);
    }
  } catch (err) {
    if (frame.id !== undefined && frame.id !== null) {
      out({
        jsonrpc: "2.0",
        id: frame.id,
        error: { code: -32603, message: `proxy: ${err.message}` },
      });
    } else {
      process.stderr.write(`openclaw-stdio-proxy: ${err.message}\n`);
    }
  }
});

process.stderr.write(
  `openclaw-stdio-proxy: forwarding to unix:${BRIDGE_SOCKET}` +
    (TOOL_ALLOWLIST === null ? "" : ` (tools: ${[...TOOL_ALLOWLIST].join(",") || "none"})`) +
    (process.env.OPENCLAW_BRIDGE_CALL_TIMEOUT_MS === undefined ? "" : ` (tools/call timeout: ${CALL_TIMEOUT_MS} ms)`) +
    "\n"
);
