/**
 * lib/mcp/tools.js
 *
 * Tool definitions and handlers for the ursamu-dev MCP server.
 */

import { resolveSafePath } from "./path-policy.js";
import { auditScan, auditFix, auditExplain } from "../audit/service.js";
import { scaffoldPlugin, scaffoldAddCommand } from "../scaffold/service.js";
import { lookupApi, listOfficialPackagesStructured } from "../api-index.js";
import { scan } from "../scanner.js";
import {
  stageInit,
  stageShow,
  stageConfirmDesign,
  stageSet,
  stageReset,
  stageClear,
} from "../stage.js";
import { projectInfo } from "../project-info.js";
import { relative } from "path";

/**
 * @typedef {{ name: string, description: string, inputSchema: object }} ToolDef
 */

/** @type {ToolDef[]} */
export const TOOL_DEFINITIONS = [
  {
    name: "audit_scan",
    description:
      "Run UrsaMU static audit (Stage 2 invariants) on a directory. Returns violations JSON. Default path ./src.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Directory to scan (inside project cwd)", default: "./src" },
        no_hints: { type: "boolean", description: "Omit hint-level findings", default: false },
      },
    },
  },
  {
    name: "audit_fix",
    description:
      "Auto-fix fixable audit violations (check-09 jsr: imports, check-15 init returns true), then re-scan.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", default: "./src" },
        no_hints: { type: "boolean", default: false },
      },
    },
  },
  {
    name: "audit_explain",
    description: "Explain an audit check ID (e.g. check-12), or pass \"all\" for a summary list.",
    inputSchema: {
      type: "object",
      properties: {
        check_id: { type: "string", description: "check-01 .. check-15, or all" },
      },
      required: ["check_id"],
    },
  },
  {
    name: "scaffold_plugin",
    description:
      "Create UrsaMU plugin boilerplate (index.ts, commands.ts, help, README). Prefer dry_run first. Refuses official package names unless force.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "Plugin name: ^[a-z][a-z0-9-]*$" },
        with_routes: { type: "boolean", default: false },
        with_tests: { type: "boolean", default: false },
        out: { type: "string", description: "Output directory override" },
        force: { type: "boolean", default: false },
        dry_run: { type: "boolean", default: false },
      },
      required: ["name"],
    },
  },
  {
    name: "scaffold_add_command",
    description: "Append an addCmd() skeleton to an existing plugin's commands.ts.",
    inputSchema: {
      type: "object",
      properties: {
        plugin_name: { type: "string" },
        command_name: { type: "string", description: 'e.g. "+notes" or "notes-list"' },
        out: { type: "string" },
        force: { type: "boolean", default: false },
        dry_run: { type: "boolean", default: false },
      },
      required: ["plugin_name", "command_name"],
    },
  },
  {
    name: "list_official_packages",
    description:
      "List first-party @ursamu/* packages. Check this before scaffolding a new plugin.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "lookup_api",
    description:
      "Search the offline UrsaMU API reference (api-reference.md) for a symbol or topic. No network.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        max_chars: { type: "number", description: "Max total excerpt size", default: 4000 },
      },
      required: ["query"],
    },
  },
  {
    name: "project_scan",
    description:
      "Discover commands and plugins under a src root. Metadata only by default (no file contents).",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", default: "./src" },
        include_content: {
          type: "boolean",
          default: false,
          description: "If true, include file contents (token-heavy; avoid unless needed)",
        },
      },
    },
  },
  {
    name: "project_info",
    description:
      "Read-only project snapshot for Stage 0: isUrsamuProject, deno/package ursamu refs, plugin/command names, stage marker. No file contents.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "stage_show",
    description: "Read the .ursamu-stage pipeline marker (if present).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "stage_init",
    description: "Create .ursamu-stage at stage 0 with design_confirmed=false.",
    inputSchema: {
      type: "object",
      properties: {
        feature: { type: "string", description: "Optional feature label e.g. +gold" },
      },
    },
  },
  {
    name: "stage_confirm_design",
    description: "Set design_confirmed=true (unblocks Stage 0 PreToolUse gate when installed).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "stage_set",
    description: "Set pipeline stage to 0..5 (design..docs).",
    inputSchema: {
      type: "object",
      properties: {
        stage: { type: "number", description: "0..5" },
      },
      required: ["stage"],
    },
  },
  {
    name: "stage_reset",
    description: "Reset marker to stage 0, design_confirmed=false.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "stage_clear",
    description: "Delete the .ursamu-stage marker.",
    inputSchema: { type: "object", properties: {} },
  },
];

/**
 * @param {string} name
 * @param {Record<string, unknown>} args
 * @returns {Promise<object>}
 */
export async function callTool(name, args = {}) {
  switch (name) {
    case "audit_scan": {
      const path = typeof args.path === "string" && args.path ? args.path : "./src";
      resolveSafePath(path);
      return auditScan(path, { noHints: args.no_hints === true });
    }
    case "audit_fix": {
      const path = typeof args.path === "string" && args.path ? args.path : "./src";
      resolveSafePath(path);
      return auditFix(path, { noHints: args.no_hints === true });
    }
    case "audit_explain": {
      if (typeof args.check_id !== "string") throw new Error("check_id is required");
      return auditExplain(args.check_id);
    }
    case "scaffold_plugin": {
      if (typeof args.name !== "string") throw new Error("name is required");
      if (args.out) resolveSafePath(args.out);
      return scaffoldPlugin(args.name, {
        withRoutes: args.with_routes === true,
        withTests: args.with_tests === true,
        out: typeof args.out === "string" ? args.out : undefined,
        force: args.force === true,
        dryRun: args.dry_run === true,
      });
    }
    case "scaffold_add_command": {
      if (typeof args.plugin_name !== "string") throw new Error("plugin_name is required");
      if (typeof args.command_name !== "string") throw new Error("command_name is required");
      if (args.out) resolveSafePath(args.out);
      return scaffoldAddCommand(args.plugin_name, args.command_name, {
        out: typeof args.out === "string" ? args.out : undefined,
        force: args.force === true,
        dryRun: args.dry_run === true,
      });
    }
    case "list_official_packages":
      return listOfficialPackagesStructured();
    case "lookup_api": {
      if (typeof args.query !== "string") throw new Error("query is required");
      const maxChars =
        typeof args.max_chars === "number" && args.max_chars > 0
          ? Math.min(args.max_chars, 20000)
          : 4000;
      return lookupApi(args.query, { maxChars });
    }
    case "project_scan": {
      const path = typeof args.path === "string" && args.path ? args.path : "./src";
      resolveSafePath(path);
      const units = scan(path);
      const includeContent = args.include_content === true;
      return {
        ok: true,
        path,
        units: units.map((u) => ({
          type: u.type,
          name: u.name,
          rootPath: safeRel(u.rootPath),
          files: u.files.map((f) => ({
            rel: f.rel,
            path: safeRel(f.path),
            ...(includeContent ? { content: f.content } : { bytes: Buffer.byteLength(f.content, "utf8") }),
          })),
        })),
      };
    }
    case "project_info":
      return projectInfo();
    case "stage_show":
      return stageShow();
    case "stage_init":
      return stageInit({
        feature: typeof args.feature === "string" ? args.feature : "",
      });
    case "stage_confirm_design":
      return stageConfirmDesign();
    case "stage_set":
      return stageSet(args.stage);
    case "stage_reset":
      return stageReset();
    case "stage_clear":
      return stageClear();
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function safeRel(p) {
  try {
    return relative(process.cwd(), p) || p;
  } catch {
    return p;
  }
}
