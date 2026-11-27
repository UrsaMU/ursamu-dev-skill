/**
 * Unit tests for lib/api-index.js
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseSections,
  lookupApi,
  listOfficialPackagesStructured,
  resolveApiReferencePath,
} from "../../lib/api-index.js";
import { existsSync } from "fs";

describe("parseSections", () => {
  it("splits ATX headings", () => {
    const md = `# A\n\nhello\n\n## B\n\nworld\n`;
    const { sections } = parseSections(md);
    assert.equal(sections.length, 2);
    assert.equal(sections[0].title, "A");
    assert.equal(sections[1].title, "B");
  });
});

describe("lookupApi", () => {
  it("finds known API topics from packaged reference", () => {
    const path = resolveApiReferencePath();
    assert.ok(existsSync(path), `expected api-reference at ${path}`);
    const r = lookupApi("addCmd", { maxChars: 2000 });
    assert.equal(r.ok, true);
    assert.ok(r.results.length >= 1, "expected at least one hit");
    assert.ok(
      r.results.some((x) => /addCmd|ICmd|Command/i.test(x.title + x.excerpt)),
      "expected addCmd-related content"
    );
  });

  it("rejects empty query", () => {
    assert.throws(() => lookupApi(""), /non-empty/);
  });

  it("caps excerpt size", () => {
    const r = lookupApi("plugin", { maxChars: 500, maxResults: 2 });
    const total = r.results.reduce((n, x) => n + x.excerpt.length, 0);
    // allow some slack for multi-result split
    assert.ok(total <= 1200, `total ${total} too large`);
  });
});

describe("listOfficialPackagesStructured", () => {
  it("returns packages with jsr names", () => {
    const r = listOfficialPackagesStructured();
    assert.equal(r.ok, true);
    assert.ok(r.count > 5);
    assert.ok(r.packages.some((p) => p.jsr === "@ursamu/mail"));
    // aliases collapsed
    const channels = r.packages.filter((p) => p.jsr === "@ursamu/channels");
    assert.equal(channels.length, 1);
  });
});
