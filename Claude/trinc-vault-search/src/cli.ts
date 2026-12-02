/**
 * vault-search client for the operator's terminal and for Claude's shell: talks to vault-search.sock
 * through the shared socket helper's requestOverSocket (path validated, connection pinned, never TCP).
 *
 *   node dist/cli.mjs health
 *   node dist/cli.mjs search "<query>" [--limit N] [--vault NAME] [--no-rerank]
 *   node dist/cli.mjs related "<vault-relative path>" [--limit N] [--vault NAME]
 *   node dist/cli.mjs stats | files [--limit N] | scan | parse "<absolute .pdf path>"
 */
import { requestOverSocket, socketPathFor } from "../../../Copilot-Everything/bridges/obsidian-copilot-bridge/src/server/udsListener.ts";

const SOCKET_NAME = "vault-search.sock";

function call(method: string, urlPath: string, body?: unknown, timeoutMs = 120_000): Promise<{ status: number; json: unknown }> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = requestOverSocket(socketPathFor(SOCKET_NAME), SOCKET_NAME, {
      method,
      path: urlPath,
      timeout: timeoutMs,
      headers: payload === undefined ? {} : { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) },
    });
    req.on("timeout", () => req.destroy(new Error(`timed out after ${timeoutMs} ms`)));
    req.on("error", reject);
    req.on("response", (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        try {
          resolve({ status: res.statusCode ?? 0, json: JSON.parse(text) });
        } catch {
          resolve({ status: res.statusCode ?? 0, json: { raw: text } });
        }
      });
    });
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

async function main(): Promise<void> {
  const [cmd, ...rest] = process.argv.slice(2);
  const positional = rest.filter((a, i) => !a.startsWith("--") && !(i > 0 && rest[i - 1].startsWith("--") && rest[i - 1] !== "--no-rerank"));
  const limit = flag(rest, "--limit");
  const vault = flag(rest, "--vault");
  const scope = { ...(limit ? { limit: Number(limit) } : {}), ...(vault ? { vault } : {}) };
  let r: { status: number; json: unknown };
  switch (cmd) {
    case "health":
      r = await call("GET", "/v0/health");
      break;
    case "stats":
      r = await call("GET", "/v0/index/stats");
      break;
    case "files":
      r = await call("GET", `/v0/folder/files?limit=${encodeURIComponent(limit ?? "20")}`);
      break;
    case "scan":
      r = await call("POST", "/v0/scan", {});
      break;
    case "search":
      r = await call("POST", "/v0/search", { query: positional.join(" "), ...scope, ...(rest.includes("--no-rerank") ? { rerank: false } : {}) });
      break;
    case "related":
      r = await call("POST", "/v0/search/related", { file_path: positional.join(" "), ...scope });
      break;
    case "parse":
      r = await call("POST", "/v0/parse-doc", { path: positional.join(" ") });
      break;
    default:
      process.stderr.write("usage: cli.mjs health | stats | files | scan | search <q> | related <path> | parse <abs.pdf>  [--limit N] [--vault NAME] [--no-rerank]\n");
      process.exit(2);
  }
  // Exit only once the write has drained: a pipe takes 64 KB at a time, and exiting earlier cuts the
  // JSON short for whoever reads it (a skill reads search results through one).
  const status = r.status;
  process.stdout.write(`${JSON.stringify(r.json, null, 2)}\n`, () => process.exit(status >= 400 ? 1 : 0));
}

main().catch((err) => {
  const code = (err as { code?: string }).code;
  process.stderr.write(`vault-search: ${code === "ENOENT" ? "not running (no socket)" : String((err as Error).message)}\n`, () =>
    process.exit(code === "ENOENT" ? 3 : 1)
  );
});
