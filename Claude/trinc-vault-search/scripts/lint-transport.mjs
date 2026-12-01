// Package transport lint: vault-search's own source must never create a server, listen, or make a
// network request. The only listener is the shared socket helper (bundled from the vault bridge, on
// the repo lint's LEGITIMATE_NON_TCP list), and the only client path is its requestOverSocket.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../src/", import.meta.url).pathname;
const FORBIDDEN = [
  [/\bcreateServer\s*\(/, "creates a server"],
  [/\.listen\s*\(/, "calls .listen("],
  [/\b(http|https)\.(request|get)\s*\(/, "makes an http(s) request"],
  [/\bnet\.(connect|createConnection)\s*\(/, "opens a socket directly"],
  [/(?<![.\w])fetch\s*\(/, "calls fetch("],
  [/from\s+["']node:(dgram|tls)["']/, "imports dgram or tls"],
];

let failures = 0;
for (const name of readdirSync(SRC).filter((f) => f.endsWith(".ts"))) {
  const lines = readFileSync(join(SRC, name), "utf8").split("\n");
  lines.forEach((line, i) => {
    if (/^\s*(\*|\/\/)/.test(line)) return; // comments
    for (const [re, what] of FORBIDDEN) {
      if (re.test(line)) {
        failures += 1;
        console.error(`FAIL src/${name}:${i + 1} ${what}: ${line.trim().slice(0, 120)}`);
      }
    }
  });
}
if (failures > 0) process.exit(1);
console.log("lint:transport PASS (no listener, no outbound request in src/)");
