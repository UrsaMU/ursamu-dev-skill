/**
 * lib/project-info.js
 *
 * Read-only project snapshot for Stage 0 context (MCP project_info tool).
 */

import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";
import { isUrsamuProject } from "./scaffold/writer.js";
import { resolveMarkerPath } from "./stage.js";
import { assertSafePath } from "./scanner.js";

/**
 * @param {string} cwd
 * @returns {object|null}
 */
function readJsonIfPresent(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return { _error: "invalid JSON" };
  }
}

/**
 * Collect @ursamu/* mentions from deno.json imports / package.json deps.
 * @param {object|null} deno
 * @param {object|null} pkg
 * @returns {Array<{ name: string, source: string, value?: string }>}
 */
function collectUrsamuRefs(deno, pkg) {
  /** @type {Array<{ name: string, source: string, value?: string }>} */
  const out = [];
  const seen = new Set();

  const add = (name, source, value) => {
    const key = `${source}:${name}:${value ?? ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name, source, ...(value !== undefined ? { value } : {}) });
  };

  if (deno && typeof deno === "object") {
    const imports = deno.imports ?? deno.importMap?.imports ?? {};
    if (imports && typeof imports === "object") {
      for (const [k, v] of Object.entries(imports)) {
        if (String(k).includes("ursamu") || String(v).includes("ursamu")) {
          add(String(k), "deno.json.imports", String(v));
        }
      }
    }
  }

  if (pkg && typeof pkg === "object") {
    for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
      const block = pkg[field];
      if (!block || typeof block !== "object") continue;
      for (const [k, v] of Object.entries(block)) {
        if (String(k).includes("ursamu")) add(k, `package.json.${field}`, String(v));
      }
    }
  }

  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * @param {string} dir
 * @returns {string[]}
 */
function listSubdirs(dir) {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name)
    .sort();
}

/**
 * @param {string} dir
 * @returns {string[]}
 */
function listTsStems(dir) {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".ts"))
    .map((d) => d.name.replace(/\.ts$/, ""))
    .sort();
}

/**
 * Snapshot of the current UrsaMU-ish project.
 *
 * @param {{ cwd?: string }} [opts]
 * @returns {object}
 */
export function projectInfo(opts = {}) {
  const cwd = opts.cwd ?? process.cwd();
  // Containment: only inspect cwd
  assertSafePath(".");

  const denoPath = join(cwd, "deno.json");
  const denoJsoncPath = join(cwd, "deno.jsonc");
  const pkgPath = join(cwd, "package.json");
  const deno = readJsonIfPresent(existsSync(denoPath) ? denoPath : denoJsoncPath);
  const pkg = readJsonIfPresent(pkgPath);

  let stage = null;
  try {
    const markerPath = resolveMarkerPath({ cwd });
    if (existsSync(markerPath)) {
      stage = {
        present: true,
        path: relative(cwd, markerPath) || ".ursamu-stage",
        marker: JSON.parse(readFileSync(markerPath, "utf8")),
      };
    } else {
      stage = { present: false, path: ".ursamu-stage" };
    }
  } catch (e) {
    stage = { present: false, error: e instanceof Error ? e.message : String(e) };
  }

  const pluginsDir = join(cwd, "src", "plugins");
  const commandsDir = join(cwd, "src", "commands");
  const packagesDir = join(cwd, "packages");
  const scriptsDir = join(cwd, "system", "scripts");

  return {
    ok: true,
    cwd,
    isUrsamuProject: isUrsamuProject(cwd),
    hasDenoJson: existsSync(denoPath) || existsSync(denoJsoncPath),
    hasPackageJson: existsSync(pkgPath),
    ursamuRefs: collectUrsamuRefs(deno, pkg),
    plugins: listSubdirs(pluginsDir),
    commands: listTsStems(commandsDir),
    monorepoPackages: listSubdirs(packagesDir),
    systemScripts: listTsStems(scriptsDir),
    stage,
  };
}
