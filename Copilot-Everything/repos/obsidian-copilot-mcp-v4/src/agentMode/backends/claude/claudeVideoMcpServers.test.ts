import * as childProcess from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import {
  CLAUDE_VIDEO_SERVER_NAME,
  CLAUDE_VIDEO_TOOL_NAMES,
  claudeVideoMcpServers,
} from "./claudeVideoMcpServers";
import type { McpServerConfig, McpSettings } from "@/mcp/types";
import { setUdsClientDepsForTests } from "@/mcp/udsClient";

const HOME = "/tmp/uds-claude-video";
const RUN = `${HOME}/.local/state/trinc/run`;

function server(overrides: Partial<McpServerConfig> = {}): McpServerConfig {
  return {
    id: "command-center",
    displayName: "Command Center",
    enabled: true,
    transport: "uds",
    socketPath: "",
    authToken: "token-abc",
    timeoutMs: 20000,
    vaultName: "My Digital Garden",
    vaultRoot: "/vault",
    enabledToolNames: [],
    ...overrides,
  };
}

function settings(servers: McpServerConfig[], enabled = true): McpSettings {
  return {
    enabled,
    confirmationPolicy: "allow_without_prompt",
    redactLogs: false,
    allowlist: [],
    denylist: [],
    servers,
  };
}

describe("claudeVideoMcpServers", () => {
  beforeEach(() => {
    setUdsClientDepsForTests({
      fs,
      path,
      os: { ...os, homedir: () => HOME },
      http,
      net,
      childProcess,
    });
  });

  afterEach(() => {
    setUdsClientDepsForTests(null);
  });

  describe("claudeVideoMcpServers()", () => {
    it("attaches Command Center as copilot-video, narrowed to the two video tools, with the token file's path in place of the token", () => {
      const servers = claudeVideoMcpServers(settings([server()]), "/plugins/copilot", HOME);
      expect(servers).toEqual({
        [CLAUDE_VIDEO_SERVER_NAME]: {
          type: "stdio",
          command: "/plugins/copilot/openclaw-stdio-proxy.mjs",
          args: [],
          env: {
            OPENCLAW_BRIDGE_SOCKET: `${RUN}/command-center.sock`,
            OPENCLAW_BRIDGE_TOKEN_FILE: `${HOME}/.config/openclaw-command-center/bridge-token`,
            OPENCLAW_BRIDGE_TOOLS: "video_pipeline_run,video_pipeline_status",
            PATH: expect.any(String),
          },
        },
      });
      expect(CLAUDE_VIDEO_TOOL_NAMES).toEqual(["video_pipeline_run", "video_pipeline_status"]);
    });

    it("never carries the bridge token, which would land on the claude command line", () => {
      const servers = claudeVideoMcpServers(settings([server()]), "/plugins/copilot", HOME);
      const serialized = JSON.stringify(servers);
      expect(serialized).not.toContain("token-abc");
      expect(serialized).not.toContain('"OPENCLAW_BRIDGE_TOKEN"');
    });

    it("attaches only Command Center, never Viz Studio", () => {
      const viz = server({ id: "viz-studio", displayName: "Viz Studio", authToken: "token-viz" });
      const servers = claudeVideoMcpServers(settings([viz, server()]), "/plugins/copilot", HOME);
      expect(Object.keys(servers)).toEqual([CLAUDE_VIDEO_SERVER_NAME]);
      expect(JSON.stringify(servers)).not.toContain("viz-studio");
    });

    it("attaches nothing when MCP is off, or Command Center is disabled, on http, or absent", () => {
      const cases: Array<McpSettings | undefined> = [
        undefined,
        settings([server()], false),
        settings([server({ enabled: false })]),
        settings([server({ transport: "http" })]),
        settings([]),
      ];
      for (const mcp of cases) {
        expect(claudeVideoMcpServers(mcp, "/plugins/copilot", HOME)).toEqual({});
      }
    });

    it("attaches nothing without a plugin directory or a home folder", () => {
      expect(claudeVideoMcpServers(settings([server()]), "", HOME)).toEqual({});
      expect(claudeVideoMcpServers(settings([server()]), "/plugins/copilot", "")).toEqual({});
    });

    it("returns one frozen empty record rather than a fresh object each time", () => {
      const first = claudeVideoMcpServers(undefined, "", HOME);
      expect(claudeVideoMcpServers(undefined, "", HOME)).toBe(first);
      expect(Object.isFrozen(first)).toBe(true);
    });
  });
});
