/**
 * FORK ADDITION (2026-11-29): the video lane for Copilot's Claude agent.
 *
 * The Claude backend speaks the Claude Agent SDK instead of ACP, so it got no Copilot MCP server at all, and
 * the video skills had no `video_pipeline_run` to call. The operator chose (2026-11-29) to give it exactly the
 * two video tools through the stdio proxy, and nothing else from Command Center or Viz Studio. The lane's shape
 * (and why the proxy gets a token file, never the token) is in `commandCenterLane.ts`.
 */

import os from "node:os";
import type { McpSettings } from "@/mcp/types";
import { commandCenterLaneServers, type ClaudeMcpServers } from "./commandCenterLane";

/**
 * Name of the video server Copilot attaches to a Claude session. Its tools surface as
 * `mcp__copilot-video__<tool>` (the exact names Security Everything's gate hook knew until it was
 * retired on 2026-12-04).
 */
export const CLAUDE_VIDEO_SERVER_NAME = "copilot-video";

/** The only Command Center tools the video lane may list or call. */
export const CLAUDE_VIDEO_TOOL_NAMES: readonly string[] = Object.freeze([
  "video_pipeline_run",
  "video_pipeline_status",
]);

/**
 * Build the video lane Copilot attaches to every Claude session: Command Center through the stdio proxy,
 * narrowed to {@link CLAUDE_VIDEO_TOOL_NAMES}, or nothing when it is not routable. Its calls answer at once,
 * so it keeps the proxy's default 8 s timeout.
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
  return commandCenterLaneServers(mcp, pluginDir, homeDir, {
    name: CLAUDE_VIDEO_SERVER_NAME,
    tools: CLAUDE_VIDEO_TOOL_NAMES,
  });
}
