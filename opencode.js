/**
 * opencode.js — OpenCode V2 plugin entry for @lhi/ursamu-dev
 *
 * Add to opencode.json(c):
 *   { "plugins": ["@lhi/ursamu-dev"] }
 *
 * Registers:
 *  - skills/ as an agent skill source (ursamu-dev SKILL.md + references)
 *  - the ursamu-dev MCP server (bin/mcp.js) as a local stdio server
 *  - the UrsaMU engine repo as a live reference when it is present as a
 *    sibling (../ursamu) or the project itself is the engine repo
 *
 * OpenCode V2 plugins default-export a definition object with an `id` and a
 * `setup(ctx)` function. Registrations happen through domain transforms on the
 * context (ctx.skill / ctx.mcp / ctx.reference) rather than a mutable `config`
 * hook.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pkgDir = dirname(fileURLToPath(import.meta.url));
const skillsRoot = join(pkgDir, "skills");

const ENGINE_MARKERS = ["packages", "system", "games", "deno.json"];

/**
 * Resolve the UrsaMU engine root from a base directory.
 * Returns an absolute path if the directory looks like an UrsaMU repo
 * (has packages/core/mod.ts), otherwise null.
 */
function findEngineRoot(baseDir) {
  const abs = resolve(baseDir);
  if (abs === dirname(abs)) return null;
  const pkgStatic = join(abs, "packages", "core", "mod.ts");
  if (existsSync(abs) && existsSync(pkgStatic)) return abs;
  return findEngineRoot(dirname(abs));
}

/**
 * Parse a SKILL.md document: strip the leading YAML frontmatter and return the
 * `name`, `description`, and the body (frontmatter removed). Values are
 * unquoted and trimmed. Returns the full file as the body when there is no
 * frontmatter.
 */
function parseSkillFrontmatter(content) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(content);
  if (!match) return { name: undefined, description: undefined, body: content };

  const front = match[1];
  const body = content.slice(match[0].length);

  const read = (key) => {
    const line = front.split(/\r?\n/).find((l) => l.trim().startsWith(key + ":"));
    if (!line) return undefined;
    let value = line.slice(line.indexOf(":") + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  };

  return { name: read("name"), description: read("description"), body };
}

const UrsamuDevPlugin = {
  id: "ursamu-dev",

  async setup(ctx) {
    const projectDir =
      ctx.location?.project?.directory ?? ctx.location?.directory;

    const engineDirs = [];
    if (projectDir) {
      for (const candidate of [
        join(projectDir, "..", "ursamu"), // sibling checkout (standard layout)
        projectDir, // project itself is the engine repo
      ]) {
        const root = findEngineRoot(candidate);
        if (root && !engineDirs.includes(root)) engineDirs.push(root);
      }
    }

    // ── Skills ─────────────────────────────────────────────────────────────
    await ctx.skill.transform((editor) => {
      const existing = new Set(editor.list().map((s) => s.id));
      if (!existsSync(skillsRoot)) return;

      for (const entry of readdirSync(skillsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const id = entry.name;
        if (existing.has(id)) continue;

        const skillPath = join(skillsRoot, id, "SKILL.md");
        if (!existsSync(skillPath)) continue;

        const raw = readFileSync(skillPath, "utf8");
        const { name, description, body } = parseSkillFrontmatter(raw);

        const skill = {
          id,
          name: name || id,
          path: skillPath,
          content: body,
        };
        if (description) skill.description = description;

        editor.add(skill);
      }
    });

    // ── MCP server ─────────────────────────────────────────────────────────
    // NOTE: do not use process.execPath here. Plugins run inside the OpenCode
    // server process (a Bun-compiled binary), so execPath is the opencode
    // binary itself — spawning it with the script path makes OpenCode treat
    // bin/mcp.js as a project directory (ENOTDIR chdir failure). The MCP
    // server is plain Node ESM (verified with `node bin/mcp.js --list-tools`).
    await ctx.mcp.transform((editor) => {
      if (editor.get("ursamu-dev")) return;
      editor.set("ursamu-dev", {
        type: "local",
        command: ["node", join(pkgDir, "bin", "mcp.js")],
        environment: {},
      });
    });

    // ── Engine references ──────────────────────────────────────────────────
    if (engineDirs.length) {
      await ctx.reference.transform((editor) => {
        for (const root of engineDirs) {
          const already = editor
            .list()
            .some(
              ([, source]) =>
                source && source.type === "local" && source.path === root,
            );
          if (already) continue;

          const key = root === projectDir ? "ursamu" : "ursamu-sibling";
          if (editor.get(key) !== undefined) continue;

          editor.add(key, { type: "local", path: root });
        }
      });
    }
  },
};

export { UrsamuDevPlugin };
export default UrsamuDevPlugin;