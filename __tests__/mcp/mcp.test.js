/**
 * MCP server + tools tests
 */

import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from "fs";
import { join, resolve } from "path";
import { handleRequest } from "../../lib/mcp/server.js";
import { callTool, TOOL_DEFINITIONS } from "../../lib/mcp/tools.js";
import { auditScan } from "../../lib/audit/service.js";

const TMP = resolve("__tests__/mcp/__tmp__");
const ORIG_CWD = process.cwd();
const FIXTURES = resolve("__tests__/audit/__fixtures__");

before(() => mkdirSync(TMP, { recursive: true }));
after(() => {
  process.chdir(ORIG_CWD);
  rmSync(TMP, { recursive: true, force: true });
});

function chdirWork() {
  const dir = join(TMP, "w-" + Math.random().toString(36).slice(2));
  mkdirSync(dir, { recursive: true });
  process.chdir(dir);
  return dir;
}

beforeEach(() => {
  // most tests manage cwd themselves
});

afterEach(() => {
  process.chdir(ORIG_CWD);
  delete process.env.URSAMU_STAGE_FILE;
});

describe("TOOL_DEFINITIONS", () => {
  it("includes core tools", () => {
    const names = TOOL_DEFINITIONS.map((t) => t.name);
    for (const n of [
      "audit_scan",
      "audit_fix",
      "audit_explain",
      "scaffold_plugin",
      "list_official_packages",
      "lookup_api",
      "project_scan",
      "project_info",
      "stage_init",
      "stage_confirm_design",
    ]) {
      assert.ok(names.includes(n), `missing ${n}`);
    }
  });
});

describe("handleRequest protocol", () => {
  it("initialize", async () => {
    const res = await handleRequest({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {},
    });
    assert.equal(res.result.serverInfo.name, "ursamu-dev");
    assert.ok(res.result.capabilities.tools);
  });

  it("tools/list", async () => {
    const res = await handleRequest({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
    });
    assert.ok(res.result.tools.length >= 10);
  });

  it("tools/call unknown → isError", async () => {
    const res = await handleRequest({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "nope", arguments: {} },
    });
    assert.equal(res.result.isError, true);
  });

  it("tools/call list_official_packages", async () => {
    const res = await handleRequest({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "list_official_packages", arguments: {} },
    });
    assert.equal(res.result.isError, false);
    const body = JSON.parse(res.result.content[0].text);
    assert.ok(body.count > 0);
  });
});

describe("callTool path safety", () => {
  it("rejects audit path outside cwd", async () => {
    chdirWork();
    await assert.rejects(
      () => callTool("audit_scan", { path: "/etc" }),
      /outside the project root|Directory traversal/
    );
  });

  it("rejects traversal", async () => {
    chdirWork();
    await assert.rejects(
      () => callTool("audit_scan", { path: "../../.." }),
      /outside|traversal/i
    );
  });

  it("rejects scaffold out traversal", async () => {
    chdirWork();
    await assert.rejects(
      () => callTool("scaffold_plugin", { name: "x", out: "../escape", dry_run: true }),
      /outside|traversal/i
    );
  });
});

describe("callTool scaffold + stage", () => {
  it("scaffold dry_run", async () => {
    chdirWork();
    // mark as ursamu project
    mkdirSync("src/plugins", { recursive: true });
    const r = await callTool("scaffold_plugin", {
      name: "notes",
      dry_run: true,
      with_tests: true,
    });
    assert.equal(r.dryRun, true);
    assert.ok(r.files.some((f) => f.includes("notes")));
  });

  it("scaffold write + audit_explain", async () => {
    chdirWork();
    mkdirSync("src/plugins", { recursive: true });
    const r = await callTool("scaffold_plugin", { name: "notes" });
    assert.equal(r.ok, true);
    assert.ok(existsSync("src/plugins/notes/index.ts"));

    const ex = await callTool("audit_explain", { check_id: "check-12" });
    assert.ok(ex.explanation.includes("gameHooks") || ex.explanation.length > 20);
  });

  it("stage lifecycle", async () => {
    chdirWork();
    await callTool("stage_init", { feature: "+t" });
    let show = await callTool("stage_show", {});
    assert.equal(show.marker.design_confirmed, false);
    await callTool("stage_confirm_design", {});
    show = await callTool("stage_show", {});
    assert.equal(show.marker.design_confirmed, true);
    await callTool("stage_set", { stage: 2 });
    show = await callTool("stage_show", {});
    assert.equal(show.marker.stage, 2);
    await callTool("stage_clear", {});
    await assert.rejects(() => callTool("stage_show", {}), /no marker/);
  });
});

describe("auditScan service", () => {
  it("scans fixtures without throwing when path valid", () => {
    // fixtures live under package; run from package root
    process.chdir(ORIG_CWD);
    // Use a tiny local dir under mcp tmp with a clean file
    const dir = chdirWork();
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(
      join(dir, "src", "ok.ts"),
      `export const x = 1;\n`,
      "utf8"
    );
    const r = auditScan("./src");
    assert.equal(r.ok, true);
    assert.equal(r.fileCount, 1);
  });
});

describe("lookup_api + project_scan", () => {
  it("lookup_api returns results", async () => {
    process.chdir(ORIG_CWD);
    const r = await callTool("lookup_api", { query: "IPlugin", max_chars: 1500 });
    assert.ok(r.results.length >= 1);
  });

  it("project_scan metadata only by default", async () => {
    process.chdir(ORIG_CWD);
    // Use audit fixtures if they look like src layout; else create
    const dir = chdirWork();
    mkdirSync(join(dir, "src", "plugins", "p"), { recursive: true });
    writeFileSync(join(dir, "src", "plugins", "p", "index.ts"), "export {}\n");
    const r = await callTool("project_scan", { path: "./src" });
    assert.ok(r.units.length >= 1);
    assert.equal(r.units[0].files[0].content, undefined);
    assert.ok(typeof r.units[0].files[0].bytes === "number");
  });

  it("project_info returns snapshot", async () => {
    const dir = chdirWork();
    mkdirSync(join(dir, "src", "plugins"), { recursive: true });
    const r = await callTool("project_info", {});
    assert.equal(r.ok, true);
    assert.ok("isUrsamuProject" in r);
    assert.ok("plugins" in r);
  });
});
