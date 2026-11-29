/**
 * FORK ADDITION (2026-11-29): the video lane for Copilot's Claude agent.
 *
 * Under opencode, Agent Mode reached Command Center through the stdio proxy that
 * `acpMcpServersFromSettings` describes. The Claude backend speaks the Claude Agent SDK instead
 * of ACP, so it got no Copilot MCP server at all, and the video skills had no
 * `video_pipeline_run` to call. The operator chose (2026-11-29) to give it exactly the two video
 * tools through that same proxy, and nothing else from Command Center or Viz Studio.
 *
 * The SDK hands `mcpServers` to the `claude` CLI as a `--mcp-config` argument, so every value
 * built here ends up on a command line that `ps`, Falcon and amoswatch can read. The proxy
 * therefore gets the path of Command Center's 0600 token file, never the token, and reads the
 * file at each call.
 */

import os from "node:os";
import path from "node:path";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { acpMcpServersFromSettings } from "@/agentMode/acp/acpMcpServers";
import type { McpSettings } from "@/mcp/types";

/** The SDK's own `mcpServers` record type. */
export type ClaudeMcpServers = NonNullable<Options["mcpServers"]>;

/**
 * Name of the one server Copilot attaches to a Claude session. Its tools surface as
 * `mcp__copilot-video__<tool>`, the exact names Security Everything's gate hook knows.
 */
export const CLAUDE_VIDEO_SERVER_NAME = "copilot-video";

/** The only Command Center tools Copilot's Claude agent may list or call. */
export const CLAUDE_VIDEO_TOOL_NAMES: readonly string[] = Object.freeze([
  "video_pipeline_run",
  "video_pipeline_status",
]);

const COMMAND_CENTER_SERVER_ID = "command-center";

/** Command Center's bearer-token file under the home folder, written 0600 by its plugin. */
const COMMAND_CENTER_TOKEN_FILE = path.join(".config", "openclaw-command-center", "bridge-token");

/** See AGENTS.md → "Referential stability". */
const EMPTY_CLAUDE_MCP_SERVERS: Readonly<ClaudeMcpServers> = Object.freeze({});

/**
 * Build the MCP servers Copilot attaches to every Claude session: Command Center through the
 * stdio proxy, narrowed to {@link CLAUDE_VIDEO_TOOL_NAMES}, or nothing when it is not routable.
 *
 * @param mcp - Persisted MCP settings; when MCP is off or Command Center is not an enabled,
 *   routable socket entry, the result is empty.
 * @param pluginDir - Absolute path of this plugin's directory, where the stdio proxy is deployed.
 * @param homeDir - The home folder Command Center writes its token file under.
 * @returns One stdio entry named {@link CLAUDE_VIDEO_SERVER_NAME}, or an empty record.
 */
export function claudeVideoMcpServers(
  mcp: McpSettings | undefined,
  pluginDir: string,
  homeDir: string = os.homedir()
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
    [CLAUDE_VIDEO_SERVER_NAME]: {
      type: "stdio",
      command: entry.command,
      args: [],
      env: {
        OPENCLAW_BRIDGE_SOCKET: socketPath,
        OPENCLAW_BRIDGE_TOKEN_FILE: path.join(homeDir, COMMAND_CENTER_TOKEN_FILE),
        OPENCLAW_BRIDGE_TOOLS: CLAUDE_VIDEO_TOOL_NAMES.join(","),
        PATH: acpEnv.get("PATH") ?? "",
      },
    },
  };
}
