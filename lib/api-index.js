/**
 * lib/api-index.js
 *
 * Offline section index over skill API reference markdown.
 * No network — pure file read + heading parse + ranked excerpt.
 */

import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  OFFICIAL_PACKAGES,
  listOfficialPackageNames,
  getOfficialPackage,
} from "./official-packages.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Default max chars returned by lookupApi */
export const DEFAULT_MAX_CHARS = 4000;

/**
 * Resolve path to api-reference.md (supports pre- and post- skills/ move).
 * @param {string} [overridePath]
 * @returns {string}
 */
export function resolveApiReferencePath(overridePath) {
  if (overridePath) return overridePath;
  const candidates = [
    join(__dirname, "..", "skills", "ursamu-dev", "references", "api-reference.md"),
    join(__dirname, "..", "skill", "references", "api-reference.md"),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return candidates[0];
}

/**
 * @typedef {{ level: number, title: string, startLine: number, endLine: number }} Section
 */

/**
 * Parse markdown into heading sections (ATX headings only).
 *
 * @param {string} markdown
 * @returns {{ lines: string[], sections: Section[] }}
 */
export function parseSections(markdown) {
  const lines = markdown.split("\n");
  /** @type {Section[]} */
  const sections = [];
  let current = null;

  for (let i = 0; i < lines.length; i++) {
    const m = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i]);
    if (m) {
      if (current) current.endLine = i - 1;
      current = {
        level: m[1].length,
        title: m[2].replace(/\s+#+\s*$/, "").trim(),
        startLine: i,
        endLine: lines.length - 1,
      };
      sections.push(current);
    }
  }
  return { lines, sections };
}

/**
 * Score a section against a query (case-insensitive).
 * @param {Section} section
 * @param {string[]} lines
 * @param {string} queryLower
 * @returns {number}
 */
function scoreSection(section, lines, queryLower) {
  const titleLower = section.title.toLowerCase();
  let score = 0;
  if (titleLower === queryLower) score += 100;
  else if (titleLower.includes(queryLower)) score += 50;
  else {
    // token overlap on title
    const qTokens = queryLower.split(/[^a-z0-9_.:@/-]+/).filter(Boolean);
    for (const t of qTokens) {
      if (t.length >= 2 && titleLower.includes(t)) score += 10;
    }
  }
  // body snippet boost (first 40 lines of section)
  const end = Math.min(section.endLine, section.startLine + 40);
  let body = "";
  for (let i = section.startLine; i <= end; i++) body += lines[i] + "\n";
  const bodyLower = body.toLowerCase();
  if (bodyLower.includes(queryLower)) score += 15;
  // camelCase / backtick symbol hits
  if (new RegExp("`" + escapeRegExp(queryLower) + "`", "i").test(body)) score += 25;
  return score;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Build excerpt text for a section, capped by maxChars.
 * @param {string[]} lines
 * @param {Section} section
 * @param {number} maxChars
 * @returns {string}
 */
function excerptFor(lines, section, maxChars) {
  let out = "";
  for (let i = section.startLine; i <= section.endLine; i++) {
    const next = lines[i] + "\n";
    if (out.length + next.length > maxChars) {
      out += next.slice(0, Math.max(0, maxChars - out.length));
      out += "\n…";
      break;
    }
    out += next;
  }
  return out.trimEnd();
}

/**
 * Look up API reference sections matching query.
 *
 * @param {string} query
 * @param {{ maxChars?: number, path?: string, maxResults?: number }} [opts]
 * @returns {{ ok: true, query: string, results: Array<{ title: string, score: number, excerpt: string }> }}
 */
export function lookupApi(query, opts = {}) {
  if (typeof query !== "string" || query.trim() === "") {
    throw new Error("lookup_api requires a non-empty query string");
  }
  const maxChars = opts.maxChars ?? DEFAULT_MAX_CHARS;
  const maxResults = opts.maxResults ?? 3;
  const path = resolveApiReferencePath(opts.path);
  if (!existsSync(path)) {
    throw new Error(`API reference not found at ${path}`);
  }
  const markdown = readFileSync(path, "utf8");
  const { lines, sections } = parseSections(markdown);
  const q = query.trim().toLowerCase();

  const ranked = sections
    .map((s) => ({ section: s, score: scoreSection(s, lines, q) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.section.startLine - b.section.startLine)
    .slice(0, maxResults);

  // Per-result budget so total stays near maxChars
  const per = Math.max(400, Math.floor(maxChars / Math.max(1, ranked.length || 1)));

  return {
    ok: true,
    query: query.trim(),
    path,
    results: ranked.map(({ section, score }) => ({
      title: section.title,
      score,
      startLine: section.startLine + 1,
      excerpt: excerptFor(lines, section, per),
    })),
  };
}

/**
 * Structured official package catalog (deduped by jsr name).
 * @returns {{ ok: true, packages: Array<{ slug: string, aliases: string[], jsr: string, summary: string, install: string }> }}
 */
export function listOfficialPackagesStructured() {
  /** @type {Map<string, { slug: string, aliases: string[], jsr: string, summary: string, install: string }>} */
  const byJsr = new Map();
  for (const slug of listOfficialPackageNames()) {
    const pkg = getOfficialPackage(slug);
    if (!pkg) continue;
    const install = pkg.install ?? `jsr:${pkg.jsr}`;
    const existing = byJsr.get(pkg.jsr);
    if (existing) {
      if (!existing.aliases.includes(slug) && slug !== existing.slug) {
        existing.aliases.push(slug);
      }
    } else {
      byJsr.set(pkg.jsr, {
        slug,
        aliases: [],
        jsr: pkg.jsr,
        summary: pkg.summary,
        install,
      });
    }
  }
  const packages = [...byJsr.values()].sort((a, b) => a.slug.localeCompare(b.slug));
  return { ok: true, packages, count: packages.length };
}

export { OFFICIAL_PACKAGES };
