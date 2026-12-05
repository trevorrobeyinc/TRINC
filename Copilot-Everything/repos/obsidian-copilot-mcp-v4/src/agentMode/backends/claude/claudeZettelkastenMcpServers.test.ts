import * as childProcess from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import {
  CLAUDE_ZETTELKASTEN_SERVER_NAME,
  CLAUDE_ZETTELKASTEN_TOOL_NAMES,
  claudeZettelkastenMcpServers,
  zettelkastenCallTimeoutMs,
} from "./claudeZettelkastenMcpServers";
import { claudeVideoMcpServers } from "./claudeVideoMcpServers";
import type { McpServerConfig, McpSettings } from "@/mcp/types";
import { setUdsClientDepsForTests } from "@/mcp/udsClient";

const HOME = "/tmp/uds-claude-zk";
const RUN = `${HOME}/.local/state/trinc/run`;

function server(overrides: Partial<McpServerConfig> = {}): McpServerConfig {
  return {
    id: "command-center",
    displayName: "Command Center",
    enabled: true,
    transport: "uds",
    socketPath: "",
    authToken: "token-abc",
    timeoutMs: 180000,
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

describe("claudeZettelkastenMcpServers", () => {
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

  describe("zettelkastenCallTimeoutMs()", () => {
    it("passes a configured timeout through unchanged when the proxy accepts it", () => {
      expect(zettelkastenCallTimeoutMs(180000)).toBe(180000);
      expect(zettelkastenCallTimeoutMs(8000)).toBe(8000);
      expect(zettelkastenCallTimeoutMs(1800000)).toBe(1800000);
    });

    it("takes chat's own 20 s fallback for a missing or unusable value", () => {
      for (const value of [undefined, 0, -5000, Number.NaN, Number.POSITIVE_INFINITY]) {
        expect(zettelkastenCallTimeoutMs(value)).toBe(20000);
      }
    });

    it("never goes below the proxy's 8 s default or above its 30-minute ceiling, and rounds to whole ms", () => {
      expect(zettelkastenCallTimeoutMs(5000)).toBe(8000);
      expect(zettelkastenCallTimeoutMs(0.4)).toBe(8000);
      expect(zettelkastenCallTimeoutMs(3600000)).toBe(1800000);
      expect(zettelkastenCallTimeoutMs(12345.6)).toBe(12346);
    });
  });

  describe("claudeZettelkastenMcpServers()", () => {
    it("attaches Command Center as copilot-zettelkasten, narrowed to the seven zk tools, with chat's timeout and the token file's path", () => {
      expect(claudeZettelkastenMcpServers(settings([server()]), "/plugins/copilot", HOME)).toEqual({
        [CLAUDE_ZETTELKASTEN_SERVER_NAME]: {
          type: "stdio",
          command: "/plugins/copilot/openclaw-stdio-proxy.mjs",
          args: [],
          env: {
            OPENCLAW_BRIDGE_SOCKET: `${RUN}/command-center.sock`,
            OPENCLAW_BRIDGE_TOKEN_FILE: `${HOME}/.config/openclaw-command-center/bridge-token`,
            OPENCLAW_BRIDGE_TOOLS:
              "zk_serendipity,zk_cross_domain,zk_echo_chamber,zk_semantic_linker,zk_orphan_rescue,zk_vault_health,zk_full_pipeline",
            OPENCLAW_BRIDGE_CALL_TIMEOUT_MS: "180000",
            PATH: expect.any(String),
          },
        },
      });
    });

    it("holds exactly the seven zk_* analyses (the names Security Everything's gate pinned as _COPILOT_ZK_TOOLS)", () => {
      expect(CLAUDE_ZETTELKASTEN_SERVER_NAME).toBe("copilot-zettelkasten");
      expect([...CLAUDE_ZETTELKASTEN_TOOL_NAMES].sort()).toEqual([
        "zk_cross_domain",
        "zk_echo_chamber",
        "zk_full_pipeline",
        "zk_orphan_rescue",
        "zk_semantic_linker",
        "zk_serendipity",
        "zk_vault_health",
      ]);
      expect(Object.isFrozen(CLAUDE_ZETTELKASTEN_TOOL_NAMES)).toBe(true);
    });

    it("follows a changed chat timeout, and falls back to 20 s when the setting is unusable", () => {
      const env = (timeoutMs: number) =>
        claudeZettelkastenMcpServers(settings([server({ timeoutMs })]), "/plugins/copilot", HOME)[
          CLAUDE_ZETTELKASTEN_SERVER_NAME
        ];
      expect(env(300000)).toMatchObject({ env: { OPENCLAW_BRIDGE_CALL_TIMEOUT_MS: "300000" } });
      expect(env(0)).toMatchObject({ env: { OPENCLAW_BRIDGE_CALL_TIMEOUT_MS: "20000" } });
    });

    it("never carries the bridge token, which would land on the claude command line", () => {
      const serialized = JSON.stringify(
        claudeZettelkastenMcpServers(settings([server()]), "/plugins/copilot", HOME)
      );
      expect(serialized).not.toContain("token-abc");
      expect(serialized).not.toContain('"OPENCLAW_BRIDGE_TOKEN"');
    });

    it("attaches nothing when Command Center is not routable, sharing the video lane's frozen empty record", () => {
      const empty = claudeZettelkastenMcpServers(undefined, "/plugins/copilot", HOME);
      expect(empty).toEqual({});
      expect(empty).toBe(claudeVideoMcpServers(undefined, "/plugins/copilot", HOME));
      expect(
        claudeZettelkastenMcpServers(
          settings([server({ enabled: false })]),
          "/plugins/copilot",
          HOME
        )
      ).toBe(empty);
    });
  });
});
