/**
 * lib/stage.js
 *
 * JS API for the .ursamu-stage marker (parity with skills/ursamu-dev/hooks/advance-stage.sh).
 * Path is contained to process.cwd() unless an absolute URSAMU_STAGE_FILE is set
 * and still resolves inside cwd.
 */

import {
  existsSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  mkdirSync,
} from "fs";
import { dirname, resolve, relative, isAbsolute, join } from "path";
import { assertSafePath } from "./scanner.js";

export const STAGES = Object.freeze([
  "design",
  "generate",
  "audit",
  "refine",
  "test",
  "docs",
]);

export const DEFAULT_SCOPE_GLOBS = Object.freeze([
  "src/plugins/**",
  "src/commands/**",
  "system/scripts/**",
  "tests/**",
]);

/**
 * @returns {string} ISO-8601 UTC timestamp
 */
export function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

/**
 * Resolve marker path: URSAMU_STAGE_FILE or ./.ursamu-stage, always cwd-contained.
 *
 * @param {{ cwd?: string, markerPath?: string }} [opts]
 * @returns {string} absolute path
 */
export function resolveMarkerPath(opts = {}) {
  const cwd = opts.cwd ?? process.cwd();
  const raw =
    opts.markerPath ??
    process.env.URSAMU_STAGE_FILE ??
    join(cwd, ".ursamu-stage");
  const abs = resolve(cwd, raw);
  // Containment relative to cwd (same rule as assertSafePath)
  const rel = relative(cwd, abs);
  if (rel !== "" && (rel.startsWith("..") || isAbsolute(rel))) {
    throw new Error(
      `Stage marker path "${raw}" resolves outside the project root "${cwd}".`
    );
  }
  return abs;
}

/**
 * @param {string} markerPath
 * @returns {object}
 */
export function readMarker(markerPath) {
  if (!existsSync(markerPath)) {
    throw new Error(`no marker at ${markerPath} (run stage_init first)`);
  }
  const raw = readFileSync(markerPath, "utf8");
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new Error(`Corrupted stage marker at ${markerPath}: ${e.message}`);
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(`Corrupted stage marker at ${markerPath}: root must be an object`);
  }
  return data;
}

/**
 * @param {string} markerPath
 * @param {object} data
 */
export function writeMarker(markerPath, data) {
  const cwd = process.cwd();
  const rel = relative(cwd, markerPath);
  if (rel !== "" && (rel.startsWith("..") || isAbsolute(rel))) {
    throw new Error(`Stage marker path escapes project root.`);
  }
  // assertSafePath wants a path string; use relative form when possible
  assertSafePath(rel === "" ? "." : rel);
  const parent = dirname(markerPath);
  if (!existsSync(parent)) {
    mkdirSync(parent, { recursive: true });
  }
  writeFileSync(markerPath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

/**
 * @param {{ cwd?: string, markerPath?: string, feature?: string }} [opts]
 * @returns {{ ok: true, markerPath: string, marker: object, message: string }}
 */
export function stageInit(opts = {}) {
  const markerPath = resolveMarkerPath(opts);
  const ts = nowIso();
  const marker = {
    version: 1,
    stage: 0,
    stages: [...STAGES],
    feature: typeof opts.feature === "string" ? opts.feature : "",
    design_confirmed: false,
    scope_globs: [...DEFAULT_SCOPE_GLOBS],
    created_ts: ts,
    updated_ts: ts,
  };
  writeMarker(markerPath, marker);
  return {
    ok: true,
    markerPath,
    marker,
    message: `initialized ${markerPath} (stage 0, design_confirmed=false)`,
  };
}

/**
 * @param {{ cwd?: string, markerPath?: string }} [opts]
 * @returns {{ ok: true, markerPath: string, marker: object }}
 */
export function stageShow(opts = {}) {
  const markerPath = resolveMarkerPath(opts);
  const marker = readMarker(markerPath);
  return { ok: true, markerPath, marker };
}

/**
 * @param {{ cwd?: string, markerPath?: string }} [opts]
 * @returns {{ ok: true, markerPath: string, marker: object, message: string }}
 */
export function stageConfirmDesign(opts = {}) {
  const markerPath = resolveMarkerPath(opts);
  const marker = readMarker(markerPath);
  marker.design_confirmed = true;
  marker.updated_ts = nowIso();
  writeMarker(markerPath, marker);
  return {
    ok: true,
    markerPath,
    marker,
    message: `design_confirmed=true at ${markerPath}`,
  };
}

/**
 * @param {number|string} stage
 * @param {{ cwd?: string, markerPath?: string }} [opts]
 * @returns {{ ok: true, markerPath: string, marker: object, message: string }}
 */
export function stageSet(stage, opts = {}) {
  const n = typeof stage === "string" ? Number(stage) : stage;
  if (!Number.isInteger(n) || n < 0 || n > 5) {
    throw new Error(`stage must be an integer 0..5, got ${JSON.stringify(stage)}`);
  }
  const markerPath = resolveMarkerPath(opts);
  const marker = readMarker(markerPath);
  marker.stage = n;
  marker.updated_ts = nowIso();
  writeMarker(markerPath, marker);
  return {
    ok: true,
    markerPath,
    marker,
    message: `stage=${n} at ${markerPath}`,
  };
}

/**
 * @param {{ cwd?: string, markerPath?: string }} [opts]
 * @returns {{ ok: true, markerPath: string, marker: object, message: string }}
 */
export function stageReset(opts = {}) {
  const markerPath = resolveMarkerPath(opts);
  const marker = readMarker(markerPath);
  marker.stage = 0;
  marker.design_confirmed = false;
  marker.updated_ts = nowIso();
  writeMarker(markerPath, marker);
  return {
    ok: true,
    markerPath,
    marker,
    message: `reset ${markerPath} (stage 0, design_confirmed=false)`,
  };
}

/**
 * @param {{ cwd?: string, markerPath?: string }} [opts]
 * @returns {{ ok: true, markerPath: string, cleared: boolean, message: string }}
 */
export function stageClear(opts = {}) {
  const markerPath = resolveMarkerPath(opts);
  if (existsSync(markerPath)) {
    unlinkSync(markerPath);
    return {
      ok: true,
      markerPath,
      cleared: true,
      message: `cleared ${markerPath}`,
    };
  }
  return {
    ok: true,
    markerPath,
    cleared: false,
    message: "no marker",
  };
}
