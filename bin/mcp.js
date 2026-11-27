#!/usr/bin/env node

/**
 * bin/mcp.js — UrsaMU dev MCP server (stdio)
 *
 * Exposes audit, scaffold, API lookup, official packages, project scan, and
 * stage-marker tools for Agent Plugins / MCP-capable clients.
 *
 * Usage:
 *   ursamu-mcp
 *   node bin/mcp.js
 *   node bin/mcp.js --list-tools   # print tool names and exit
 */

import { realpathSync } from "fs";
import { fileURLToPath } from "url";
import { dirname } from "path";
import { runStdioServer } from "../lib/mcp/server.js";
import { TOOL_DEFINITIONS } from "../lib/mcp/tools.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isMain = (() => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(__filename);
  } catch {
    return false;
  }
})();

if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(`ursamu-mcp — UrsaMU development MCP server (stdio)

Usage:
  ursamu-mcp
  ursamu-mcp --list-tools

Tools: ${TOOL_DEFINITIONS.map((t) => t.name).join(", ")}

Configure via Agent Plugins mcp.json or your client's MCP settings:
  command: node
  args: ["${__filename.replace(/\\/g, "/")}"]
  (or the ursamu-mcp bin after npm install -g @lhi/ursamu-dev)

No network tools. All paths must stay inside the client process cwd.
`);
    process.exit(0);
  }

  if (args.includes("--list-tools")) {
    for (const t of TOOL_DEFINITIONS) {
      process.stdout.write(`${t.name}\t${t.description}\n`);
    }
    process.exit(0);
  }

  // MCP over stdio — must not write non-protocol data to stdout
  runStdioServer().catch((e) => {
    process.stderr.write(`ursamu-mcp fatal: ${e.message}\n`);
    process.exit(1);
  });
}
