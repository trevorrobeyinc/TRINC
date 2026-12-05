/**
 * FORK ADDITION (2026-12-01): the Zettelkasten lane for Copilot's Claude agent.
 *
 * Copilot chat calls Command Center's seven `zk_*` analyses on the socket itself, but the Claude agent gets no
 * Copilot MCP server unless Copilot attaches one, and Claude's door (`openclaw-obsidian`) forbids every zk tool
 * by design. The operator asked (2026-12-01) for the zk tools "to be used as a skill within copilot agent", so
 * this lane gives the agent exactly those seven through the stdio proxy, the copilot-video way, and the vault's
 * `zettelkasten-analysis` skill tells it when to call them. The lane's shape is in `commandCenterLane.ts`.
 *
 * An analysis waits on a hosted model, and the bridge answers only when it has finished: the operator's 07:00
 * serendipity run took 7.8 s, against the proxy's default 8 s, and the pipeline can take minutes. So this lane
 * passes a tools/call timeout taken from Copilot's own command-center setting (operator: "follow chat's
 * setting"), one knob for chat and agent.
 */

import os from "node:os";
import type { McpSettings } from "@/mcp/types";
import { commandCenterLaneServers, type ClaudeMcpServers } from "./commandCenterLane";

/**
 * Name of the Zettelkasten server Copilot attaches to a Claude session. Its tools surface as
 * `mcp__copilot-zettelkasten__<tool>` (the exact names Security Everything's gate hook pinned until it was
 * retired on 2026-12-04).
 */
export const CLAUDE_ZETTELKASTEN_SERVER_NAME = "copilot-zettelkasten";

/** The only Command Center tools the Zettelkasten lane may list or call (the gate's `_COPILOT_ZK_TOOLS`). */
export const CLAUDE_ZETTELKASTEN_TOOL_NAMES: readonly string[] = Object.freeze([
  "zk_serendipity",
  "zk_cross_domain",
  "zk_echo_chamber",
  "zk_semantic_linker",
  "zk_orphan_rescue",
  "zk_vault_health",
  "zk_full_pipeline",
]);

/** Chat's own fallback for an unset timeout (`server.timeoutMs || 20_000` in `McpToolProvider`). */
const CHAT_DEFAULT_TIMEOUT_MS = 20_000;

/** The proxy's limit for any call without this setting: the zk lane is never held to less. */
const MIN_CALL_TIMEOUT_MS = 8_000;

/** The proxy's ceiling, which is Claude Code's own idle cut for a stdio MCP server. */
const MAX_CALL_TIMEOUT_MS = 1_800_000;

/**
 * The tools/call timeout this lane hands the proxy (`OPENCLAW_BRIDGE_CALL_TIMEOUT_MS`), derived from the
 * command-center server's `timeoutMs`, the setting chat already uses for the same tools.
 *
 * The proxy accepts only whole milliseconds from 1000 to 1800000 and refuses to start on anything else, which
 * would take all seven tools away from the agent for the whole session; so whatever is configured, the result
 * lands inside the bounds. An unset or unusable value takes chat's own fallback, so chat and agent still share
 * one knob, and the floor keeps the lane at least as patient as the proxy's default (a 07:00 serendipity run
 * took 7.8 s of that 8 s).
 *
 * @param configuredMs - The command-center server's `timeoutMs` from Copilot's MCP settings; undefined when
 *   that server is missing, and possibly 0, negative, fractional or larger than the proxy allows.
 * @returns A whole number of milliseconds from 8000 to 1800000.
 */
export function zettelkastenCallTimeoutMs(configuredMs: number | undefined): number {
  const usable =
    typeof configuredMs === "number" && Number.isFinite(configuredMs) && configuredMs > 0;
  const ms = usable ? Math.round(configuredMs) : CHAT_DEFAULT_TIMEOUT_MS;
  return Math.min(Math.max(ms, MIN_CALL_TIMEOUT_MS), MAX_CALL_TIMEOUT_MS);
}

/**
 * Build the Zettelkasten lane Copilot attaches to every Claude session: Command Center through the stdio proxy,
 * narrowed to {@link CLAUDE_ZETTELKASTEN_TOOL_NAMES}, with chat's timeout, or nothing when it is not routable.
 *
 * @param mcp - Persisted MCP settings; when MCP is off or Command Center is not an enabled,
 *   routable socket entry, the result is empty.
 * @param pluginDir - Absolute path of this plugin's directory, where the stdio proxy is deployed.
 * @param homeDir - The home folder Command Center writes its token file under.
 * @returns One stdio entry named {@link CLAUDE_ZETTELKASTEN_SERVER_NAME}, or an empty record.
 */
export function claudeZettelkastenMcpServers(
  mcp: McpSettings | undefined,
  pluginDir: string,
  homeDir: string = os.homedir()
): Readonly<ClaudeMcpServers> {
  const commandCenter = mcp?.servers?.find((server) => server.id === "command-center");
  return commandCenterLaneServers(mcp, pluginDir, homeDir, {
    name: CLAUDE_ZETTELKASTEN_SERVER_NAME,
    tools: CLAUDE_ZETTELKASTEN_TOOL_NAMES,
    callTimeoutMs: zettelkastenCallTimeoutMs(commandCenter?.timeoutMs),
  });
}
