#!/usr/bin/env node

import { cpSync, mkdirSync, existsSync, readdirSync, writeFileSync, readFileSync, realpathSync } from "fs";
import { join, dirname, resolve } from "path";
import { homedir } from "os";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { installHook } from "../lib/hooks.js";
import { installClaudeStageGate, uninstallClaudeStageGate } from "../lib/claude-hooks.js";
import { formatMcpConfigHelp } from "../lib/mcp-config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const SKILL_DIR      = join(__dirname, "..", "skills", "ursamu-dev");
const SKILLS_ROOT    = join(__dirname, "..", "skills");
const HOME           = homedir();

/** Companion skill directory names (everything under skills/ except ursamu-dev). */
export function listCompanionNames() {
  if (!existsSync(SKILLS_ROOT)) return [];
  return readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "ursamu-dev")
    .map((d) => d.name)
    .sort();
}

// ── CODEX_HOME validation ──────────────────────────────────────────────────
// Exported for testing. Resolves CODEX_HOME to an absolute path and verifies
// it is contained within $HOME. Falls back to the default ~/.codex/skills if
// the value is absent, empty, or escapes $HOME (path traversal guard).

export function resolveCodexHome(envValue, home) {
  const fallback = join(home, ".codex", "skills");
  if (!envValue || typeof envValue !== "string" || envValue.trim() === "") {
    return fallback;
  }
  // resolve() expands relative paths and collapses all traversal sequences
  const resolved = resolve(envValue);
  // Ensure the resolved path is strictly inside HOME
  const safeHome = home.replace(/\/+$/, "");
  if (!resolved.startsWith(safeHome + "/") && resolved !== safeHome) {
    return fallback;
  }
  return join(resolved, "skills");
}

// ── Platform definitions ───────────────────────────────────────────────────

export const PLATFORMS = {
  claude:      { type: "skills-dir", dir: join(HOME, ".claude",  "skills") },
  gemini:      { type: "skills-dir", dir: join(HOME, ".gemini",  "skills") },
  cursor:      { type: "skills-dir", dir: join(HOME, ".cursor",  "skills") },
  codex:       { type: "skills-dir", dir: resolveCodexHome(process.env.CODEX_HOME, HOME) },
  antigravity: { type: "skills-dir", dir: join(HOME, ".antigravity", "skills") },
  opencode:    { type: "opencode-agent", dir: join(HOME, ".config", "opencode", "agents") },
  pi:          { type: "skills-dir", dir: join(HOME, ".pi", "agent", "skills") },
};

// ── Installers ─────────────────────────────────────────────────────────────

export function installSkillsDir(name, destBase, dryRun) {
  const dest = join(destBase, "ursamu-dev");
  console.log(`  → ${dest}`);
  if (dryRun) { console.log("    dry-run — skipped"); return true; }
  try {
    mkdirSync(dest, { recursive: true });
    cpSync(SKILL_DIR, dest, { recursive: true });
    console.log(`  ✓ ursamu-dev installed`);
    return true;
  } catch (e) {
    if (e.code === "EACCES") {
      console.error(`  ✗ Permission denied: ${destBase}`);
      console.error(`    Fix with: sudo chown -R $(whoami) ${destBase}`);
    } else {
      console.error(`  ✗ ${name} install failed: ${e.message}`);
    }
    return false;
  }
}

export function installCompanions(destBase, dryRun) {
  if (!existsSync(SKILLS_ROOT)) return;
  // All Agent Plugins skills except the primary ursamu-dev orchestrator
  const skills = readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name !== "ursamu-dev")
    .map(d => d.name);

  for (const skill of skills) {
    const src  = join(SKILLS_ROOT, skill);
    const dest = join(destBase, skill);
    console.log(`  → ${dest}`);
    if (dryRun) { console.log("    dry-run — skipped"); continue; }
    try {
      mkdirSync(dest, { recursive: true });
      cpSync(src, dest, { recursive: true });
      console.log(`  ✓ ${skill} installed`);
    } catch (e) {
      if (e.code === "EACCES") {
        console.error(`  ✗ Permission denied: ${destBase}`);
      } else {
        console.error(`  ✗ ${skill} install failed: ${e.message}`);
      }
    }
  }
}

export function installOpenCode(destDir, dryRun) {
  const dest = join(destDir, "ursamu-dev.md");
  console.log(`  → ${dest}`);
  if (dryRun) { console.log("    dry-run — skipped"); return true; }

  // Strip Claude YAML frontmatter, prepend OpenCode frontmatter
  const raw = readFileSync(join(SKILL_DIR, "SKILL.md"), "utf8");
  const body = raw.replace(/^---[\s\S]*?---\n/, "");
  const content =
`---
name: ursamu-dev
description: Generates idiomatic TypeScript/Deno code for UrsaMU MU* server using the u SDK — commands, plugins, scripts, REST routes, and game hooks — with integrated security and style validation.
---

` + body;

  try {
    mkdirSync(destDir, { recursive: true });
    writeFileSync(dest, content, "utf8");
    console.log("  ✓ ursamu-dev OpenCode agent installed");
    return true;
  } catch (e) {
    if (e.code === "EACCES") {
      console.error(`  ✗ Permission denied: ${destDir}`);
      console.error(`    Fix with: sudo chown -R $(whoami) ${destDir}`);
    } else {
      console.error(`  ✗ OpenCode install failed: ${e.message}`);
    }
    return false;
  }
}

// ── Main (guarded — safe to import for testing) ────────────────────────────

const isMain = (() => {
  try { return realpathSync(process.argv[1]) === realpathSync(__filename); }
  catch { return false; }
})();

/* node:coverage disable */
if (isMain) {
  const args = process.argv.slice(2);

  // Subcommands — always exit immediately after spawn
  if (args[0] === "scaffold") {
    const scaffoldBin = join(__dirname, "scaffold.js");
    const result = spawnSync(process.execPath, [scaffoldBin, ...args.slice(1)], { stdio: "inherit" });
    process.exit(result.status ?? 0);
  }
  if (args[0] === "mcp") {
    const mcpBin = join(__dirname, "mcp.js");
    const result = spawnSync(process.execPath, [mcpBin, ...args.slice(1)], { stdio: "inherit" });
    process.exit(result.status ?? 0);
  }
  if (args[0] === "stage") {
    const stageBin = join(__dirname, "stage.js");
    const result = spawnSync(process.execPath, [stageBin, ...args.slice(1)], { stdio: "inherit" });
    process.exit(result.status ?? 0);
  }

  if (args.includes("--print-mcp-config")) {
    process.stdout.write(formatMcpConfigHelp());
    process.exit(0);
  }

  if (args.includes("--help") || args.includes("-h")) {
    const companions = listCompanionNames().join(", ") || "(none)";
    console.log(`
@lhi/ursamu-dev — UrsaMU dev skill installer + toolkit

Usage:
  npx @lhi/ursamu-dev [options]              Install the skill into your AI agent
  npx @lhi/ursamu-dev scaffold <name> [...]  Generate a new plugin scaffold
  npx @lhi/ursamu-dev mcp [--list-tools]     Run MCP stdio server (or list tools)
  npx @lhi/ursamu-dev stage <cmd>            Manage .ursamu-stage marker

Scaffold:
  npx @lhi/ursamu-dev scaffold <name>
  npx @lhi/ursamu-dev scaffold <name> --with-routes --with-tests
  npx @lhi/ursamu-dev scaffold <name> --add-command "+cmd-name"

Stage marker:
  npx @lhi/ursamu-dev stage init --feature +gold
  npx @lhi/ursamu-dev stage confirm
  npx @lhi/ursamu-dev stage show | to 2 | reset | clear

Skill installer options:
  --claude        Install to ~/.claude/skills        (Claude Code)
  --gemini        Install to ~/.gemini/skills        (Gemini CLI)
  --cursor        Install to ~/.cursor/skills        (Cursor)
  --codex         Install to ~/.codex/skills         (Codex CLI)
  --antigravity   Install to ~/.antigravity/skills   (Antigravity)
  --opencode      Install to ~/.config/opencode/agents (OpenCode)
  --pi            Install to ~/.pi/agent/skills      (Pi)
  --all           Install to all platforms above
  --no-companions Skip companion skills installation
  --install-hooks Add ursamu-audit to your git pre-commit hook
  --install-claude-hooks   Install Claude Code PreToolUse stage-gate hook
  --uninstall-claude-hooks Remove the stage-gate entry from settings
  --print-mcp-config       Print paste-ready MCP client config snippets
  --dry-run       Show what would be installed without writing files
  --help          Show this help

Default: --claude

Companion skills installed alongside ursamu-dev:
  ${companions}

Also: ursamu-audit · ursamu-scaffold · ursamu-mcp · ursamu-stage · ursamu-docs

Examples:
  npx @lhi/ursamu-dev                                 Install skill for Claude Code
  npx @lhi/ursamu-dev scaffold greeter
  npx @lhi/ursamu-dev mcp --list-tools
  npx @lhi/ursamu-dev --print-mcp-config
  npx @lhi/ursamu-dev --install-hooks
`);
    process.exit(0);
  }

  // ── --install-claude-hooks / --uninstall-claude-hooks (standalone) ────────
  if (args.includes("--install-claude-hooks")) {
    console.log("\n@lhi/ursamu-dev — installing Claude Code stage-gate hook\n");
    const dryRun = args.includes("--dry-run");
    try {
      const { status, path } = installClaudeStageGate({ dryRun });
      switch (status) {
        case "installed":
          console.log(`  ✓ Hook installed in: ${path}`);
          console.log("    Write/Edit/NotebookEdit will pass through pretool-stage-gate.sh.");
          break;
        case "already-present":
          console.log(`  ✓ Already present in: ${path}`);
          break;
        case "dry-run":
          console.log(`  (dry-run) Would update: ${path}`);
          break;
      }
    } catch (e) {
      console.error(`  ✗ ${e.message}`);
      process.exit(1);
    }
    process.exit(0);
  }

  if (args.includes("--uninstall-claude-hooks")) {
    console.log("\n@lhi/ursamu-dev — removing Claude Code stage-gate hook\n");
    const dryRun = args.includes("--dry-run");
    try {
      const { status, path } = uninstallClaudeStageGate({ dryRun });
      switch (status) {
        case "uninstalled":
          console.log(`  ✓ Hook removed from: ${path}`);
          break;
        case "not-present":
          console.log(`  ✓ Nothing to do — not present in: ${path}`);
          break;
        case "dry-run":
          console.log(`  (dry-run) Would update: ${path}`);
          break;
      }
    } catch (e) {
      console.error(`  ✗ ${e.message}`);
      process.exit(1);
    }
    process.exit(0);
  }

  // ── --install-hooks (standalone — does not require platform flags) ────────
  if (args.includes("--install-hooks")) {
    console.log("\n@lhi/ursamu-dev — installing pre-commit hook\n");
    const dryRun = args.includes("--dry-run");
    const { action, hookPath } = installHook({ dryRun });
    switch (action) {
      case "created":
        console.log(`  ✓ Hook created: ${hookPath}`);
        console.log("    ursamu-audit --no-hints will run before every commit.");
        break;
      case "patched":
        console.log(`  ✓ Hook patched: ${hookPath}`);
        console.log("    ursamu-audit --no-hints appended to existing pre-commit hook.");
        break;
      case "already-installed":
        console.log(`  ✓ Already installed: ${hookPath}`);
        break;
      case "no-git":
        console.error("  ✗ No git repository found. Run from inside a git project.");
        process.exit(1);
        break;
    }
    if (dryRun) console.log("  (dry-run — nothing written)");
    process.exit(0);
  }

  const DRY_RUN       = args.includes("--dry-run");
  const NO_COMPANIONS = args.includes("--no-companions");

  const targets = new Set();
  if (args.includes("--all")) {
    Object.keys(PLATFORMS).forEach(p => targets.add(p));
  } else {
    for (const p of Object.keys(PLATFORMS)) {
      if (args.includes(`--${p}`)) targets.add(p);
    }
    if (targets.size === 0) targets.add("claude"); // default
  }

  console.log("\n@lhi/ursamu-dev — UrsaMU dev skill installer\n");

  let passed = 0;
  for (const name of targets) {
    const platform = PLATFORMS[name];
    console.log(`Installing for ${name}...`);

    let ok;
    if (platform.type === "opencode-agent") {
      ok = installOpenCode(platform.dir, DRY_RUN);
    } else {
      ok = installSkillsDir(name, platform.dir, DRY_RUN);
    }

    if (ok && !NO_COMPANIONS && platform.type === "skills-dir") {
      console.log(`  Installing companion skills...`);
      installCompanions(platform.dir, DRY_RUN);
    }

    if (ok) passed++;
    console.log();
  }

  const exitCode = passed === targets.size ? 0 : 1;
  const finalMsg = exitCode === 0
    ? `Done. Run /ursamu-dev in your agent to activate.\n` +
      `MCP: ursamu-dev --print-mcp-config   Stage: ursamu-stage --help\n`
    : `Completed with errors (${passed}/${targets.size} installed).\n`;

  console.log(finalMsg);
  process.exit(exitCode);
}
/* node:coverage enable */
