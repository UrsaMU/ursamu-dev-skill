/**
 * lib/audit/service.js
 *
 * Structured audit operations for CLI and MCP (no process.exit).
 */

import { relative } from "path";
import { runAudit } from "./runner.js";
import { fixFile, classifyViolations, FIXABLE_CHECKS } from "./fixer.js";
import { explain, EXPLANATIONS } from "./explanations.js";
import { exitCode } from "./reporter.js";

/**
 * @param {string} [scanPath]
 * @param {{ noHints?: boolean }} [opts]
 * @returns {{ ok: true, path: string, fileCount: number, violations: object[], exitCode: number }}
 */
export function auditScan(scanPath = "./src", opts = {}) {
  const result = runAudit(scanPath);
  let violations = result.violations;
  if (opts.noHints) {
    violations = violations.filter((v) => v.level !== "hint");
  }
  // Relative paths for agent-friendly output
  const mapped = violations.map((v) => ({
    ...v,
    file: safeRel(v.file),
  }));
  return {
    ok: true,
    path: scanPath,
    fileCount: result.fileCount,
    violations: mapped,
    exitCode: exitCode(result.violations),
  };
}

/**
 * Auto-fix fixable violations under scanPath, then re-scan.
 *
 * @param {string} [scanPath]
 * @param {{ noHints?: boolean }} [opts]
 * @returns {object}
 */
export function auditFix(scanPath = "./src", opts = {}) {
  const before = runAudit(scanPath);
  const byFile = new Map();
  for (const v of before.violations) {
    if (!byFile.has(v.file)) byFile.set(v.file, []);
    byFile.get(v.file).push(v);
  }

  let totalFixed = 0;
  const fixedFiles = [];
  const skippedChecks = new Set();

  for (const [filePath, fileViolations] of byFile) {
    const summary = fixFile(filePath, fileViolations);
    if (summary.fixed > 0) {
      totalFixed += summary.fixed;
      fixedFiles.push({ file: safeRel(filePath), fixed: summary.fixed });
    }
    for (const c of summary.skippedChecks) skippedChecks.add(c);
  }

  const after = runAudit(scanPath);
  let violations = after.violations;
  if (opts.noHints) {
    violations = violations.filter((v) => v.level !== "hint");
  }

  return {
    ok: true,
    path: scanPath,
    totalFixed,
    fixedFiles,
    skippedChecks: [...skippedChecks],
    before: {
      fileCount: before.fileCount,
      violationCount: before.violations.length,
      fixableCount: before.violations.filter((v) => FIXABLE_CHECKS.has(v.check)).length,
    },
    after: {
      fileCount: after.fileCount,
      violations: violations.map((v) => ({ ...v, file: safeRel(v.file) })),
      exitCode: exitCode(after.violations),
    },
  };
}

/**
 * @param {string} checkId
 * @returns {{ ok: true, checkId: string, explanation: string } | { ok: true, checkId: "all", checks: object[] }}
 */
export function auditExplain(checkId) {
  if (checkId === "all") {
    const checks = Object.keys(EXPLANATIONS)
      .sort()
      .map((id) => ({
        id,
        level: EXPLANATIONS[id].level,
        title: EXPLANATIONS[id].title,
      }));
    return { ok: true, checkId: "all", checks };
  }
  const text = explain(checkId);
  if (!text) {
    throw new Error(`Unknown check ID: "${checkId}". Use checkId "all" to list checks.`);
  }
  return { ok: true, checkId, explanation: text };
}

function safeRel(filePath) {
  try {
    return relative(process.cwd(), filePath) || filePath;
  } catch {
    return filePath;
  }
}

export { classifyViolations, FIXABLE_CHECKS };
