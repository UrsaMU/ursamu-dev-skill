/**
 * lib/mcp/path-policy.js
 *
 * Shared path containment for MCP tool arguments.
 * Re-exports assertSafePath and helpers that never escape process.cwd().
 */

import { resolve, relative, isAbsolute } from "path";
import { assertSafePath } from "../scanner.js";

export { assertSafePath };

/**
 * Resolve and assert a user-supplied path is inside cwd.
 * @param {string} rawPath
 * @returns {string} absolute path
 */
export function resolveSafePath(rawPath) {
  if (typeof rawPath !== "string" || rawPath.trim() === "") {
    throw new Error("Path is required");
  }
  assertSafePath(rawPath);
  return resolve(rawPath);
}

/**
 * @param {string} rawPath
 * @returns {boolean}
 */
export function isInsideCwd(rawPath) {
  try {
    const cwd = process.cwd();
    const abs = resolve(rawPath);
    const rel = relative(cwd, abs);
    return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
  } catch {
    return false;
  }
}
