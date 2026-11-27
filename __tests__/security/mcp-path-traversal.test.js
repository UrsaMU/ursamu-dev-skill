/**
 * Security: MCP tools must not accept paths outside cwd.
 */

import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync } from "fs";
import { join, resolve } from "path";
import { callTool } from "../../lib/mcp/tools.js";
import { resolveSafePath } from "../../lib/mcp/path-policy.js";

const ORIG = process.cwd();
const TMP = resolve("__tests__/security/__mcp_tmp__");

afterEach(() => {
  process.chdir(ORIG);
  rmSync(TMP, { recursive: true, force: true });
});

function sandbox() {
  mkdirSync(TMP, { recursive: true });
  process.chdir(TMP);
}

describe("MCP path traversal", () => {
  it("resolveSafePath rejects absolute escape", () => {
    sandbox();
    assert.throws(() => resolveSafePath("/etc/passwd"), /outside|traversal/i);
  });

  it("resolveSafePath rejects .. escape", () => {
    sandbox();
    assert.throws(() => resolveSafePath("../secret"), /outside|traversal/i);
  });

  it("audit_scan rejects escape", async () => {
    sandbox();
    await assert.rejects(() => callTool("audit_scan", { path: "/tmp" }), /outside|traversal/i);
  });

  it("scaffold_plugin rejects out escape", async () => {
    sandbox();
    await assert.rejects(
      () => callTool("scaffold_plugin", { name: "x", out: join("..", "x"), dry_run: true }),
      /outside|traversal/i
    );
  });

  it("project_scan rejects escape", async () => {
    sandbox();
    await assert.rejects(() => callTool("project_scan", { path: "../../" }), /outside|traversal/i);
  });
});
