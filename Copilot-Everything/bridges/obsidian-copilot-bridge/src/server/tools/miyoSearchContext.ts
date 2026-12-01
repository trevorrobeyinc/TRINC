import * as os from "node:os";
import type * as http from "node:http";
import { z } from "zod";
import type { RuntimeContext } from "../context";
import type { BackendId, ToolResult } from "../../types";
import { requestOverSocket, socketPathFor, UdsListenerError } from "../udsListener";

// miyo_search_context: semantic vault search for the bridge's callers (the engine's read-back fallback,
// the Copilot fork's catalog). The tool keeps its name, input and the { results } it returns, but since
// 2026-12-01 it asks vault-search (launchd com.trevorrobey.vault-search, Claude/trinc-vault-search), not
// Miyo: one POST /v0/search over vault-search's Unix socket, through the shared helper's
// requestOverSocket (path checked, connection pinned to the socket, never TCP). No token, no TLS, no URL
// and no environment override. Miyo and its :8743 proxy were removed because Miyo could not leave TCP
// (ops/security/vault-search-2026-12-01.md).

export const VAULT_SEARCH_SOCKET = "vault-search.sock";
const TIMEOUT_MS = 10_000;

const schema = z.object({
  query: z.string().min(1),
  vault: z.string().min(1).optional(),
  limit: z.coerce.number().int().positive().max(20).default(5),
});

interface VaultSearchResult {
  path?: string;
  score?: number;
  chunk_text?: string;
}

interface VaultSearchResponse {
  results?: VaultSearchResult[];
}

/**
 * One POST /v0/search to vault-search over its socket. `home` is the directory holding
 * .local/state/trinc/run (tests pass a short temporary one); it defaults to os.homedir() at call time.
 * Resolves { status, text }; rejects with the helper's UdsListenerError (ENOENT when vault-search is not
 * running, SOCKET_UNTRUSTED when the socket or its directory chain is wrong) or a connect, timeout or
 * truncated-response error.
 */
export function vaultSearchPost(body: unknown, opts: { home?: string; timeoutMs?: number } = {}): Promise<{ status: number; text: string }> {
  const home = opts.home ?? os.homedir();
  const timeoutMs = opts.timeoutMs ?? TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const payload = Buffer.from(JSON.stringify(body), "utf8");
    let req: http.ClientRequest;
    try {
      req = requestOverSocket(
        socketPathFor(VAULT_SEARCH_SOCKET, home),
        VAULT_SEARCH_SOCKET,
        {
          method: "POST",
          path: "/v0/search",
          timeout: timeoutMs,
          headers: { Accept: "application/json", "Content-Type": "application/json", "Content-Length": String(payload.length) },
        },
        home
      );
    } catch (err) {
      reject(err);
      return;
    }
    req.on("timeout", () => req.destroy(new Error(`vault-search did not answer within ${timeoutMs} ms`)));
    req.on("error", reject);
    req.on("response", (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("error", reject);
      res.on("close", () => {
        if (!res.complete) reject(new Error("vault-search response ended before it was complete"));
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }));
    });
    req.end(payload);
  });
}

export async function miyoSearchContextTool(
  runtime: RuntimeContext,
  requestId: string,
  _epochId: number | undefined,
  _backendHint: BackendId | undefined,
  input: unknown,
  opts: { home?: string } = {}
): Promise<ToolResult<VaultSearchResponse>> {
  const startedAt = Date.now();
  const meta = () => ({ requestId, durationMs: Date.now() - startedAt });

  try {
    const payload = schema.parse(input);
    // vault-search matches a vault by its absolute root or its name.
    const vault = payload.vault || runtime.config.allowedVaultRoots[0]?.trim();
    if (!vault) {
      throw new Error("Vault search requires a vault value. Provide input.vault or configure allowedVaultRoots.");
    }

    let reply: { status: number; text: string };
    try {
      reply = await vaultSearchPost({ query: payload.query, vault, limit: payload.limit }, { home: opts.home });
    } catch (err) {
      const code = err instanceof UdsListenerError ? err.code : "";
      return {
        ok: false,
        error: {
          code: code === "ENOENT" ? "VAULT_SEARCH_UNAVAILABLE" : code === "SOCKET_UNTRUSTED" ? "VAULT_SEARCH_UNTRUSTED" : "VAULT_SEARCH_REQUEST_FAILED",
          message: code === "ENOENT" ? "vault-search is not running (no socket)" : err instanceof Error ? err.message : String(err),
          retryable: code !== "SOCKET_UNTRUSTED",
        },
        meta: meta(),
      };
    }

    if (reply.status < 200 || reply.status >= 300) {
      return {
        ok: false,
        error: {
          code: "VAULT_SEARCH_REQUEST_FAILED",
          message: `vault-search answered ${reply.status}: ${reply.text.slice(0, 500)}`,
          retryable: reply.status >= 500,
        },
        meta: meta(),
      };
    }

    let data: VaultSearchResponse = {};
    try {
      data = JSON.parse(reply.text) as VaultSearchResponse;
    } catch {
      data = { results: [] };
    }
    return { ok: true, data, meta: meta() };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "VAULT_SEARCH_TOOL_FAILED",
        message: error instanceof Error ? error.message : String(error),
        retryable: false,
      },
      meta: meta(),
    };
  }
}
