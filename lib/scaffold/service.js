/**
 * lib/scaffold/service.js
 *
 * Structured scaffold operations for CLI and MCP (no process.exit).
 */

import { relative } from "path";
import {
  validateName,
  describeFiles,
  writeScaffold,
  addCommandToPlugin,
  isUrsamuProject,
} from "./writer.js";

/**
 * @param {string} name
 * @param {{ withRoutes?: boolean, withTests?: boolean, out?: string, force?: boolean, dryRun?: boolean }} [opts]
 * @returns {object}
 */
export function scaffoldPlugin(name, opts = {}) {
  validateName(name, { force: opts.force === true });

  if (opts.dryRun) {
    const files = describeFiles(name, opts).map((f) => safeRel(f));
    return {
      ok: true,
      dryRun: true,
      name,
      files,
      message: `Would create ${files.length} file(s)`,
    };
  }

  const written = writeScaffold(name, {
    withRoutes: opts.withRoutes === true,
    withTests: opts.withTests === true,
    out: opts.out,
    force: opts.force === true,
  });

  return {
    ok: true,
    dryRun: false,
    name,
    files: written.map((f) => safeRel(f)),
    message: `Created ${written.length} file(s)`,
  };
}

/**
 * @param {string} pluginName
 * @param {string} commandName
 * @param {{ out?: string, force?: boolean, dryRun?: boolean }} [opts]
 * @returns {object}
 */
export function scaffoldAddCommand(pluginName, commandName, opts = {}) {
  validateName(pluginName, { force: opts.force === true });
  if (typeof commandName !== "string" || commandName.trim() === "") {
    throw new Error("command name is required");
  }

  const pluginOut =
    opts.out ??
    (isUrsamuProject() ? `./src/plugins/${pluginName}` : `./${pluginName}`);

  if (opts.dryRun) {
    return {
      ok: true,
      dryRun: true,
      pluginName,
      commandName,
      file: safeRel(`${pluginOut}/commands.ts`),
      message: `Would append addCmd("${commandName}") skeleton to ${pluginOut}/commands.ts`,
    };
  }

  const written = addCommandToPlugin(pluginName, commandName, pluginOut);
  return {
    ok: true,
    dryRun: false,
    pluginName,
    commandName,
    file: safeRel(written),
    message: `Command "${commandName}" skeleton appended`,
  };
}

function safeRel(filePath) {
  try {
    return relative(process.cwd(), filePath) || filePath;
  } catch {
    return filePath;
  }
}
