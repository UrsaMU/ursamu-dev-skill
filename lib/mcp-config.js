/**
 * lib/mcp-config.js
 *
 * Paste-ready MCP client config snippets for ursamu-mcp.
 */

import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = join(__dirname, "..");
const MCP_BIN = join(PKG_ROOT, "bin", "mcp.js");

/**
 * @param {{ mode?: "npx" | "global" | "path" }} [opts]
 * @returns {object}
 */
export function buildMcpServerEntry(opts = {}) {
  const mode = opts.mode ?? "npx";
  if (mode === "global") {
    return { command: "ursamu-mcp", args: [] };
  }
  if (mode === "path") {
    return { command: "node", args: [MCP_BIN] };
  }
  // npx — works without global install when published
  return {
    command: "npx",
    args: ["-y", "@lhi/ursamu-dev", "mcp"],
  };
}

/**
 * Claude Code / Cursor-style mcpServers map.
 * @param {{ mode?: "npx" | "global" | "path" }} [opts]
 * @returns {object}
 */
export function buildClaudeMcpConfig(opts = {}) {
  return {
    mcpServers: {
      "ursamu-dev": buildMcpServerEntry(opts),
    },
  };
}

/**
 * Agent Plugins root mcp.json shape (stdio + plugin-relative command).
 * @returns {object}
 */
export function buildAgentPluginsMcpJson() {
  return {
    $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    mcpServers: {
      "ursamu-dev": {
        type: "stdio",
        command: "./bin/mcp.js",
      },
    },
  };
}

/**
 * Human-readable multi-format dump.
 * @returns {string}
 */
export function formatMcpConfigHelp() {
  const npx = buildClaudeMcpConfig({ mode: "npx" });
  const global = buildClaudeMcpConfig({ mode: "global" });
  const pathCfg = buildClaudeMcpConfig({ mode: "path" });
  const ap = buildAgentPluginsMcpJson();

  return `@lhi/ursamu-dev — MCP client config snippets

## Claude Code / Cursor (mcpServers)

### Via npx (no global install)
${JSON.stringify(npx, null, 2)}

### Via global bin (npm i -g @lhi/ursamu-dev)
${JSON.stringify(global, null, 2)}

### Via absolute path to this checkout
${JSON.stringify(pathCfg, null, 2)}

## Agent Plugins mcp.json (package root)
${JSON.stringify(ap, null, 2)}

## CLI
  ursamu-mcp --list-tools
  ursamu-dev mcp
  ursamu-dev --print-mcp-config
`;
}
