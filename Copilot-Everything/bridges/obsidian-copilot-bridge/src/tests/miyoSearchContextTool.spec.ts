import fs from "node:fs";
import type http from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { listenHttpOnSocket, socketPathFor, type UdsListener } from "../server/udsListener";
import { miyoSearchContextTool, VAULT_SEARCH_SOCKET } from "../server/tools/miyoSearchContext";
import type { RuntimeContext } from "../server/context";
import { makeRunDirChain, makeShortHome } from "./udsSpecHelpers";

// miyo_search_context asks vault-search over its Unix socket since 2026-12-01 (Miyo and its :8743 proxy are
// gone). Each case serves a fake vault-search through the shared helper on a short temporary home, so
// nothing here reaches the real ~/.local/state/trinc/run or the real vault-search.

const homes: string[] = [];
const listeners: UdsListener[] = [];

afterEach(async () => {
  await Promise.allSettled(listeners.splice(0).map((listener) => listener.close()));
  for (const dir of homes.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function home(): string {
  const dir = makeShortHome();
  makeRunDirChain(dir);
  homes.push(dir);
  return dir;
}

const runtime = { config: { allowedVaultRoots: ["/Users/x/My Digital Garden"] } } as unknown as RuntimeContext;

interface Seen {
  method?: string;
  url?: string;
  headers: http.IncomingHttpHeaders;
  body: string;
  localPort?: number;
}

async function fakeVaultSearch(dir: string, status: number, reply: unknown, seen: Seen[]): Promise<void> {
  const listener = await listenHttpOnSocket(
    (req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => {
        seen.push({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString("utf8"), localPort: req.socket.localPort });
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(reply));
      });
    },
    { socketPath: socketPathFor(VAULT_SEARCH_SOCKET, dir), home: dir, watchIntervalMs: 0 }
  );
  listeners.push(listener);
}

describe("miyo_search_context asks vault-search over its socket", () => {
  it("POSTs the Miyo-compatible body to /v0/search with no token and returns the results", async () => {
    const dir = home();
    const seen: Seen[] = [];
    await fakeVaultSearch(dir, 200, { results: [{ path: "OpenClaw/x/Analyst.md", score: 0.7, chunk_text: "hit" }] }, seen);
    const r = await miyoSearchContextTool(runtime, "req-1", undefined, undefined, { query: "aspirin", vault: "My Digital Garden", limit: 3 }, { home: dir });
    expect(r.ok).toBe(true);
    expect(r.ok ? r.data.results?.[0]?.path : null).toBe("OpenClaw/x/Analyst.md");
    expect(seen).toHaveLength(1);
    expect(seen[0].method).toBe("POST");
    expect(seen[0].url).toBe("/v0/search");
    expect(JSON.parse(seen[0].body)).toEqual({ query: "aspirin", vault: "My Digital Garden", limit: 3 });
    expect(seen[0].headers.authorization).toBeUndefined();
    expect(seen[0].headers["x-api-key"]).toBeUndefined();
    expect(seen[0].localPort).toBeUndefined();
  });

  it("names the first allowed vault root when the input names no vault", async () => {
    const dir = home();
    const seen: Seen[] = [];
    await fakeVaultSearch(dir, 200, { results: [] }, seen);
    const r = await miyoSearchContextTool(runtime, "req-2", undefined, undefined, { query: "x" }, { home: dir });
    expect(r.ok).toBe(true);
    expect(JSON.parse(seen[0].body)).toEqual({ query: "x", vault: "/Users/x/My Digital Garden", limit: 5 });
  });

  it("a missing socket is VAULT_SEARCH_UNAVAILABLE and retryable", async () => {
    const dir = home();
    const r = await miyoSearchContextTool(runtime, "req-3", undefined, undefined, { query: "x" }, { home: dir });
    expect(r.ok).toBe(false);
    expect(r.ok ? null : r.error.code).toBe("VAULT_SEARCH_UNAVAILABLE");
    expect(r.ok ? null : r.error.retryable).toBe(true);
  });

  it("a non-2xx answer is VAULT_SEARCH_REQUEST_FAILED, retryable only for 5xx", async () => {
    const dir = home();
    await fakeVaultSearch(dir, 404, { detail: "Unknown vault or folder: nope" }, []);
    const r = await miyoSearchContextTool(runtime, "req-4", undefined, undefined, { query: "x", vault: "nope" }, { home: dir });
    expect(r.ok ? null : r.error.code).toBe("VAULT_SEARCH_REQUEST_FAILED");
    expect(r.ok ? null : r.error.message).toMatch(/404/);
    expect(r.ok ? null : r.error.retryable).toBe(false);
  });

  it("refuses an empty query before any request", async () => {
    const dir = home();
    const r = await miyoSearchContextTool(runtime, "req-5", undefined, undefined, { query: "" }, { home: dir });
    expect(r.ok ? null : r.error.code).toBe("VAULT_SEARCH_TOOL_FAILED");
  });
});
