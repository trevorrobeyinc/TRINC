/**
 * FORK ADDITION (2026-12-01): one narrowed Command Center lane for Copilot's Claude agent, the shape both
 * `copilot-video` (2026-11-29) and `copilot-zettelkasten` (2026-12-01) are built from.
 *
 * Under opencode, Agent Mode reached Command Center through the stdio proxy that
 * `acpMcpServersFromSettings` describes. The Claude backend speaks the Claude Agent SDK instead of ACP, so
 * Copilot attaches each lane itself: the same proxy on Command Center's socket, narrowed by its
 * `OPENCLAW_BRIDGE_TOOLS` allowlist to the lane's tools and nothing else.
 *
 * The SDK hands `mcpServers` to the `claude` CLI as a `--mcp-config` argument, so every value built here ends
 * up on a command line that `ps`, Falcon and amoswatch can read. The proxy therefore gets the path of Command
 * Center's 0600 token file, never the token, and reads the file at each call.
 */

import path from "node:path";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { acpMcpServersFromSettings } from "@/agentMode/acp/acpMcpServers";
import type { McpSettings } from "@/mcp/types";

/** The SDK's own `mcpServers` record type. */
export type ClaudeMcpServers = NonNullable<Options["mcpServers"]>;

/** One lane: the server name the SDK (and Security Everything's gate hook) sees, and what the proxy may do. */
export interface CommandCenterLane {
  /** Its tools surface as `mcp__<name>__<tool>`, the exact names the gate hook pins. */
  name: string;
  /** The only Command Center tools the proxy lists or calls for this lane. */
  tools: readonly string[];
  /** How long a tools/call may stay silent, in ms; omitted keeps the proxy's 8 s. */
  callTimeoutMs?: number;
}

const COMMAND_CENTER_SERVER_ID = "command-center";

/** Command Center's bearer-token file under the home folder, written 0600 by its plugin. */
const COMMAND_CENTER_TOKEN_FILE = path.join(".config", "openclaw-command-center", "bridge-token");

/** See AGENTS.md → "Referential stability". */
const EMPTY_CLAUDE_MCP_SERVERS: Readonly<ClaudeMcpServers> = Object.freeze({});

/**
 * Build one lane's stdio entry: Command Center through the proxy, narrowed to `lane.tools`, or nothing when
 * Command Center is not routable.
 *
 * @param mcp - Persisted MCP settings; when MCP is off or Command Center is not an enabled, routable socket
 *   entry, the result is empty.
 * @param pluginDir - Absolute path of this plugin's directory, where the stdio proxy is deployed.
 * @param homeDir - The home folder Command Center writes its token file under.
 * @param lane - The lane's server name, tools and optional tools/call timeout.
 * @returns One stdio entry named `lane.name`, or the frozen empty record.
 */
export function commandCenterLaneServers(
  mcp: McpSettings | undefined,
  pluginDir: string,
  homeDir: string,
  lane: CommandCenterLane
): Readonly<ClaudeMcpServers> {
  if (!homeDir) return EMPTY_CLAUDE_MCP_SERVERS;
  const entry = acpMcpServersFromSettings(mcp, pluginDir).find(
    (server) => server.name === COMMAND_CENTER_SERVER_ID
  );
  if (!entry || !("command" in entry)) return EMPTY_CLAUDE_MCP_SERVERS;

  // Copy what the proxy needs by name. The ACP entry also carries the token itself, which must
  // never be copied onto the CLI's command line.
  const acpEnv = new Map(entry.env.map(({ name, value }) => [name, value]));
  const socketPath = acpEnv.get("OPENCLAW_BRIDGE_SOCKET");
  if (!socketPath) return EMPTY_CLAUDE_MCP_SERVERS;

  return {
    [lane.name]: {
      type: "stdio",
      command: entry.command,
      args: [],
      env: {
        OPENCLAW_BRIDGE_SOCKET: socketPath,
        OPENCLAW_BRIDGE_TOKEN_FILE: path.join(homeDir, COMMAND_CENTER_TOKEN_FILE),
        OPENCLAW_BRIDGE_TOOLS: lane.tools.join(","),
        ...(lane.callTimeoutMs === undefined
          ? {}
          : { OPENCLAW_BRIDGE_CALL_TIMEOUT_MS: String(lane.callTimeoutMs) }),
        PATH: acpEnv.get("PATH") ?? "",
      },
    },
  };
}
