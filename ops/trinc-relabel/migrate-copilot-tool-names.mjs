#!/usr/bin/env node
// Cutover step for the OpenClaw -> TRINC relabel (decided 2026-12-02, landed 2026-12-10): Command Center's MCP tools were renamed
// obsidian_openclaw_* -> obsidian_trinc_*, and Copilot keeps its allowlists by tool name. Without this, the
// Copilot agent silently loses every engine tool after the deploy. Dry run unless --apply.
//
//   node ops/trinc-relabel/migrate-copilot-tool-names.mjs [--apply] [--vault DIR]
//
// Rewrites, in <vault>/.obsidian/plugins/copilot/data.json:
//   autonomousAgentEnabledToolIds   mcp_command-center_obsidian_openclaw_X -> mcp_command-center_obsidian_trinc_X
//   mcp.servers[id=command-center]  enabledToolNames obsidian_openclaw_X -> obsidian_trinc_X;
//                                   displayName "OpenClaw Command Center" -> "TRINC Command Center"
// Nothing else. data.json also holds API keys: this prints counts only, never a value, and its backup is 0600.
// defaultSystemPromptTitle ("openclaw") is the vault work order's, not this script's.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const DEFAULT_VAULT = path.join(os.homedir(), "My Digital Garden");
const vi = args.indexOf("--vault");
const VAULT = vi >= 0 && args[vi + 1] ? path.resolve(args[vi + 1]) : DEFAULT_VAULT;
const FILE = path.join(VAULT, ".obsidian", "plugins", "copilot", "data.json");
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*$/, "").replace("T", "-");
const BACKUP_DIR = path.join(os.homedir(), ".local", "share", "trinc-rollback", `copilot-tool-names-${STAMP}`);

function die(message) {
  console.error(`STOP: ${message}`);
  process.exit(1);
}

function obsidianRunning() {
  try {
    execFileSync("/usr/bin/pgrep", ["-x", "Obsidian"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** Rename and de-duplicate, keeping first-seen order. Returns [list, renamedCount]. */
function renameAll(list, from, to) {
  if (!Array.isArray(list)) return [list, 0];
  let n = 0;
  const seen = new Set();
  const out = [];
  for (const item of list) {
    let next = item;
    if (typeof item === "string" && item.includes(from)) {
      next = item.replace(from, to);
      n += 1;
    }
    if (!seen.has(next)) {
      seen.add(next);
      out.push(next);
    }
  }
  return [out, n];
}

if (!fs.existsSync(FILE)) die(`${FILE} does not exist`);
if (APPLY && VAULT === DEFAULT_VAULT && obsidianRunning()) die("Obsidian is running; quit it first");
const text = fs.readFileSync(FILE, "utf8");
const data = JSON.parse(text);
const indent = JSON.stringify(data, null, 2) === text ? 2 : JSON.stringify(data, null, 2) + "\n" === text ? "2nl" : null;
if (indent === null) die(`${FILE} does not re-serialize byte for byte; edit it in Copilot's settings instead`);

const [ids, idCount] = renameAll(data.autonomousAgentEnabledToolIds, "_obsidian_openclaw_", "_obsidian_trinc_");
data.autonomousAgentEnabledToolIds = ids;
let nameCount = 0;
let displayRenamed = 0;
for (const server of data?.mcp?.servers ?? []) {
  if (!server || server.id !== "command-center") continue;
  const [names, n] = renameAll(server.enabledToolNames, "obsidian_openclaw_", "obsidian_trinc_");
  server.enabledToolNames = names;
  nameCount += n;
  if (server.displayName === "OpenClaw Command Center") {
    server.displayName = "TRINC Command Center";
    displayRenamed += 1;
  }
}

console.log(`${APPLY ? "APPLY" : "DRY RUN"}: ${FILE}`);
console.log(`  agent tool ids renamed: ${idCount}; command-center enabledToolNames renamed: ${nameCount}; display name: ${displayRenamed}`);
if (idCount + nameCount + displayRenamed === 0) {
  console.log("Nothing to do.");
  process.exit(0);
}
if (!APPLY) {
  console.log("Nothing written. Re-run with --apply (Obsidian closed).");
  process.exit(0);
}
const out = JSON.stringify(data, null, 2) + (indent === "2nl" ? "\n" : "");
if (/obsidian_openclaw_/.test(out)) die("an obsidian_openclaw_ name is left outside the fields this script owns; nothing written");
fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
fs.copyFileSync(FILE, path.join(BACKUP_DIR, "data.json"));
fs.chmodSync(path.join(BACKUP_DIR, "data.json"), 0o600);
const mode = fs.statSync(FILE).mode & 0o777;
const tmp = `${FILE}.trinc-migrate.tmp`;
fs.writeFileSync(tmp, out, { mode });
fs.renameSync(tmp, FILE);
console.log(`Done. Backup (0600): ${path.join(BACKUP_DIR, "data.json")}`);
