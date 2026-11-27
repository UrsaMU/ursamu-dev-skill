/**
 * lib/prompts.js
 *
 * Loads stage guidance for the docs generator.
 *
 * Prefer an embedded "## Stage N" section in SKILL.md when present (tests /
 * older layouts). Otherwise load progressive-disclosure files:
 *   references/stage-N-*.md next to SKILL.md
 */

import { readFileSync, existsSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SKILL_PATH_CANDIDATES = [
  join(__dirname, "..", "skills", "ursamu-dev", "SKILL.md"),
  join(__dirname, "..", "skill", "SKILL.md"), // legacy layout
];
const SKILL_PATH = SKILL_PATH_CANDIDATES.find((p) => existsSync(p)) ?? SKILL_PATH_CANDIDATES[0];

const STAGE_NAMES = {
  0: "design",
  1: "generate",
  2: "audit",
  3: "refine",
  4: "test",
  5: "docs",
};

/**
 * @param {number} stage
 * @param {string} skillPath
 * @returns {string|null}
 */
function extractFromSkillMd(stage, skillPath) {
  if (!existsSync(skillPath)) return null;
  const raw = readFileSync(skillPath, "utf8");
  const lines = raw.split("\n");

  const startRe = new RegExp(`^## Stage ${stage}\\b`);
  const nextStageRe = /^## Stage \d+/;

  let startIdx = -1;
  let endIdx = lines.length;

  for (let i = 0; i < lines.length; i++) {
    if (startIdx === -1) {
      if (startRe.test(lines[i])) startIdx = i;
    } else if (nextStageRe.test(lines[i])) {
      endIdx = i;
      break;
    }
  }

  if (startIdx === -1) return null;
  return lines.slice(startIdx, endIdx).join("\n").trim();
}

/**
 * @param {number} stage
 * @param {string} skillPath
 * @returns {string|null}
 */
function extractFromReferences(stage, skillPath) {
  const refsDir = join(dirname(skillPath), "references");
  if (!existsSync(refsDir)) return null;

  const stem = STAGE_NAMES[stage];
  const preferred = stem ? `stage-${stage}-${stem}.md` : null;
  if (preferred) {
    const p = join(refsDir, preferred);
    if (existsSync(p)) return readFileSync(p, "utf8").trim();
  }

  // Fallback: any stage-N-*.md
  const match = readdirSync(refsDir).find(
    (f) => f.startsWith(`stage-${stage}-`) && f.endsWith(".md")
  );
  if (match) return readFileSync(join(refsDir, match), "utf8").trim();
  return null;
}

/**
 * Extract the text of Stage N.
 *
 * @param {number} stage  - Stage number (0–5)
 * @param {string} [skillPath] - Override path to SKILL.md (for testing)
 * @returns {string}       Trimmed stage section text
 * @throws {Error}         If the requested stage is not found
 */
export function extract(stage, skillPath = SKILL_PATH) {
  const fromSkill = extractFromSkillMd(stage, skillPath);
  if (fromSkill) return fromSkill;

  const fromRefs = extractFromReferences(stage, skillPath);
  if (fromRefs) return fromRefs;

  throw new Error(`Stage ${stage} not found in SKILL.md or references/`);
}

/**
 * Build a system prompt for the docs generator (Stage 5).
 * Prepends a brief instruction framing the LLM's role before the raw stage text.
 *
 * @param {number} stage
 * @param {string} [skillPath]
 * @returns {string}
 */
export function systemPrompt(stage, skillPath = SKILL_PATH) {
  const stageText = extract(stage, skillPath);
  return [
    "You are an expert UrsaMU developer and technical writer.",
    "Follow the instructions below EXACTLY. Produce only the requested output",
    "sections — no additional commentary.",
    "",
    stageText,
  ].join("\n");
}
