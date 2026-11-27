/**
 * Unit tests for lib/stage.js
 */

import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, existsSync, readFileSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import {
  stageInit,
  stageShow,
  stageConfirmDesign,
  stageSet,
  stageReset,
  stageClear,
  resolveMarkerPath,
  STAGES,
} from "../../lib/stage.js";

const TMP = resolve("__tests__/stage/__tmp__");
const ORIG_CWD = process.cwd();

before(() => mkdirSync(TMP, { recursive: true }));
after(() => {
  process.chdir(ORIG_CWD);
  rmSync(TMP, { recursive: true, force: true });
});

beforeEach(() => {
  const dir = join(TMP, "work-" + Math.random().toString(36).slice(2));
  mkdirSync(dir, { recursive: true });
  process.chdir(dir);
  delete process.env.URSAMU_STAGE_FILE;
});

afterEach(() => {
  process.chdir(ORIG_CWD);
  delete process.env.URSAMU_STAGE_FILE;
});

describe("stageInit / stageShow", () => {
  it("creates marker at stage 0 unconfirmed", () => {
    const r = stageInit({ feature: "+gold" });
    assert.equal(r.ok, true);
    assert.equal(r.marker.stage, 0);
    assert.equal(r.marker.design_confirmed, false);
    assert.equal(r.marker.feature, "+gold");
    assert.deepEqual(r.marker.stages, [...STAGES]);
    assert.ok(existsSync(r.markerPath));

    const show = stageShow();
    assert.equal(show.marker.feature, "+gold");
  });

  it("stageShow throws when missing", () => {
    assert.throws(() => stageShow(), /no marker/);
  });
});

describe("stageConfirmDesign / stageSet / stageReset / stageClear", () => {
  it("confirm design", () => {
    stageInit();
    const r = stageConfirmDesign();
    assert.equal(r.marker.design_confirmed, true);
  });

  it("set stage 0..5", () => {
    stageInit();
    stageSet(3);
    assert.equal(stageShow().marker.stage, 3);
  });

  it("rejects invalid stage", () => {
    stageInit();
    assert.throws(() => stageSet(9), /0\.\.5/);
    assert.throws(() => stageSet(-1), /0\.\.5/);
    assert.throws(() => stageSet(1.5), /0\.\.5/);
  });

  it("reset clears confirm and stage", () => {
    stageInit();
    stageConfirmDesign();
    stageSet(4);
    const r = stageReset();
    assert.equal(r.marker.stage, 0);
    assert.equal(r.marker.design_confirmed, false);
  });

  it("clear removes file", () => {
    stageInit();
    const path = resolveMarkerPath();
    assert.ok(existsSync(path));
    const r = stageClear();
    assert.equal(r.cleared, true);
    assert.equal(existsSync(path), false);
    const r2 = stageClear();
    assert.equal(r2.cleared, false);
  });
});

describe("path containment", () => {
  it("rejects marker path outside cwd", () => {
    assert.throws(
      () => resolveMarkerPath({ markerPath: "/tmp/evil-ursamu-stage" }),
      /outside the project root/
    );
  });

  it("rejects traversal marker path", () => {
    assert.throws(
      () => resolveMarkerPath({ markerPath: "../.ursamu-stage" }),
      /outside the project root/
    );
  });
});

describe("corrupted marker", () => {
  it("throws on invalid JSON", () => {
    writeFileSync(join(process.cwd(), ".ursamu-stage"), "not-json", "utf8");
    assert.throws(() => stageShow(), /Corrupted/);
  });
});
