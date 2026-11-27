/**
 * Tests for lib/project-info.js
 */

import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import { projectInfo } from "../../lib/project-info.js";
import { stageInit } from "../../lib/stage.js";

const TMP = resolve("__tests__/project-info/__tmp__");
const ORIG = process.cwd();

before(() => mkdirSync(TMP, { recursive: true }));
after(() => {
  process.chdir(ORIG);
  rmSync(TMP, { recursive: true, force: true });
});

beforeEach(() => {
  const dir = join(TMP, "p-" + Math.random().toString(36).slice(2));
  mkdirSync(dir, { recursive: true });
  process.chdir(dir);
});

afterEach(() => process.chdir(ORIG));

describe("projectInfo", () => {
  it("reports non-ursamu empty project", () => {
    const r = projectInfo();
    assert.equal(r.ok, true);
    assert.equal(r.isUrsamuProject, false);
    assert.deepEqual(r.plugins, []);
    assert.equal(r.stage.present, false);
  });

  it("detects plugins, deno ursamu import, and stage", () => {
    mkdirSync("src/plugins/notes", { recursive: true });
    writeFileSync(
      "deno.json",
      JSON.stringify({
        imports: { "@ursamu/mush": "jsr:@ursamu/mush@^0.1" },
      }),
      "utf8"
    );
    writeFileSync("src/plugins/notes/index.ts", "export {}\n");
    stageInit({ feature: "+n" });

    const r = projectInfo();
    assert.equal(r.isUrsamuProject, true);
    assert.equal(r.hasDenoJson, true);
    assert.ok(r.plugins.includes("notes"));
    assert.ok(r.ursamuRefs.some((x) => String(x.value).includes("ursamu")));
    assert.equal(r.stage.present, true);
    assert.equal(r.stage.marker.feature, "+n");
  });
});
