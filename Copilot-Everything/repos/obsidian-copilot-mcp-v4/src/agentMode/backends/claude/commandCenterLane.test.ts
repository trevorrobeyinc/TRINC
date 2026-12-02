import * as childProcess from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { commandCenterLaneServers } from "./commandCenterLane";
import type { McpServerConfig, McpSettings } from "@/mcp/types";
import { setUdsClientDepsForTests } from "@/mcp/udsClient";

const HOME = "/tmp/uds-claude-lane";
const RUN = `${HOME}/.local/state/trinc/run`;
const LANE = { name: "copilot-lane", tools: ["tool_a", "tool_b"] };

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

describe("commandCenterLane", () => {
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

  describe("commandCenterLaneServers()", () => {
    it("builds one proxy entry under the lane's name, narrowed to its tools, with the token file's path", () => {
      expect(
        commandCenterLaneServers(settings([server()]), "/plugins/copilot", HOME, LANE)
      ).toEqual({
        "copilot-lane": {
          type: "stdio",
          command: "/plugins/copilot/openclaw-stdio-proxy.mjs",
          args: [],
          env: {
            OPENCLAW_BRIDGE_SOCKET: `${RUN}/command-center.sock`,
            OPENCLAW_BRIDGE_TOKEN_FILE: `${HOME}/.config/openclaw-command-center/bridge-token`,
            OPENCLAW_BRIDGE_TOOLS: "tool_a,tool_b",
            PATH: expect.any(String),
          },
        },
      });
    });

    it("passes a lane's tools/call timeout to the proxy as whole milliseconds, and none when the lane sets none", () => {
      const timed = commandCenterLaneServers(settings([server()]), "/plugins/copilot", HOME, {
        ...LANE,
        callTimeoutMs: 180000,
      });
      expect(timed["copilot-lane"]).toMatchObject({
        env: { OPENCLAW_BRIDGE_CALL_TIMEOUT_MS: "180000" },
      });
      const untimed = commandCenterLaneServers(
        settings([server()]),
        "/plugins/copilot",
        HOME,
        LANE
      );
      expect(JSON.stringify(untimed)).not.toContain("OPENCLAW_BRIDGE_CALL_TIMEOUT_MS");
    });

    it("never carries the bridge token, which would land on the claude command line", () => {
      const serialized = JSON.stringify(
        commandCenterLaneServers(settings([server()]), "/plugins/copilot", HOME, LANE)
      );
      expect(serialized).not.toContain("token-abc");
      expect(serialized).not.toContain('"OPENCLAW_BRIDGE_TOKEN"');
    });

    it("returns the one frozen empty record when Command Center is not routable or a path is missing", () => {
      const empty = commandCenterLaneServers(undefined, "/plugins/copilot", HOME, LANE);
      expect(empty).toEqual({});
      expect(Object.isFrozen(empty)).toBe(true);
      for (const [mcp, dir, home] of [
        [settings([server()], false), "/plugins/copilot", HOME],
        [settings([server({ transport: "http" })]), "/plugins/copilot", HOME],
        [settings([server({ id: "viz-studio" })]), "/plugins/copilot", HOME],
        [settings([server()]), "", HOME],
        [settings([server()]), "/plugins/copilot", ""],
      ] as Array<[McpSettings, string, string]>) {
        expect(commandCenterLaneServers(mcp, dir, home, LANE)).toBe(empty);
      }
    });
  });
});
