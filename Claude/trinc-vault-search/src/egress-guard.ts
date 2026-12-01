/**
 * Egress guard: this process never opens a network connection. Imported first by server.ts, so it is
 * in place before qmd or node-llama-cpp load. Unix-socket connects (a `path`) stay allowed: the socket
 * helper probes its own socket that way. Every TCP connect, and every global fetch, fails with
 * EGRESS_BLOCKED instead, so a model download, an update check or a remote embedder can never happen
 * silently: it surfaces as a loud error in the log.
 *
 * Covers net/http/https/tls (all connect through net.Socket.prototype.connect) and undici's fetch.
 * It does not cover worker threads or child processes (pdftotext is the only child, and needs no network).
 */
import * as net from "node:net";

export const EGRESS_BLOCKED = "EGRESS_BLOCKED";
const MESSAGE = "vault-search: outbound network is disabled in this process";
const INSTALLED = Symbol.for("trinc.vault-search.egress-guard.v1");

let blockedAttempts = 0;

function egressError(target: string): NodeJS.ErrnoException {
  const err = new Error(`${MESSAGE} (attempted: ${target.slice(0, 200)})`) as NodeJS.ErrnoException;
  err.code = EGRESS_BLOCKED;
  return err;
}

/** The connect target as Node normalizes it: an options object, a pipe path or a port. */
function describeTarget(first: unknown): { ipc: boolean; label: string } {
  const opts = Array.isArray(first) ? first[0] : first;
  if (typeof opts === "string") {
    const isPort = opts.trim() !== "" && !Number.isNaN(Number(opts));
    return isPort ? { ipc: false, label: `port ${opts}` } : { ipc: true, label: opts };
  }
  if (opts !== null && typeof opts === "object") {
    const o = opts as { path?: unknown; host?: unknown; port?: unknown };
    if (typeof o.path === "string" && o.path.length > 0) return { ipc: true, label: o.path };
    return { ipc: false, label: `${String(o.host ?? "localhost")}:${String(o.port ?? "")}` };
  }
  return { ipc: false, label: `port ${String(opts)}` };
}

export function installEgressGuard(): void {
  const g = globalThis as unknown as Record<symbol, boolean | undefined>;
  if (g[INSTALLED]) return;
  g[INSTALLED] = true;

  const originalConnect = net.Socket.prototype.connect;
  const guardedConnect = function (this: net.Socket, ...args: unknown[]): net.Socket {
    const target = describeTarget(args[0]);
    if (target.ipc) return (originalConnect as (...a: unknown[]) => net.Socket).apply(this, args);
    blockedAttempts += 1;
    const err = egressError(target.label);
    process.stderr.write(`${new Date().toISOString()} egress_blocked target=${target.label.slice(0, 120)}\n`);
    process.nextTick(() => this.destroy(err));
    return this;
  };
  net.Socket.prototype.connect = guardedConnect as typeof net.Socket.prototype.connect;

  const blockedFetch = async (input: unknown): Promise<Response> => {
    blockedAttempts += 1;
    const label = typeof input === "string" ? input : input instanceof URL ? input.href : "request";
    process.stderr.write(`${new Date().toISOString()} egress_blocked fetch=${label.slice(0, 120)}\n`);
    throw egressError(label);
  };
  globalThis.fetch = blockedFetch as typeof fetch;
}

export function egressBlockedCount(): number {
  return blockedAttempts;
}

installEgressGuard();
