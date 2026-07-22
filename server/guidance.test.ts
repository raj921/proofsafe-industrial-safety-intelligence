import assert from "node:assert/strict";
import test from "node:test";
import { GUIDANCE_SOURCES, searchGuidance } from "./guidance.js";

test("guidance catalog exposes only cited source records", () => {
  assert.equal(GUIDANCE_SOURCES.length, 3);
  for (const source of GUIDANCE_SOURCES) {
    assert.match(source.url, /^https:\/\//);
    assert.ok(source.publisher.length > 0);
    assert.ok(source.summary.length > 0);
  }
});

test("guidance retrieval prioritizes the relevant hot-work and confined-space source", () => {
  const results = searchGuidance("hot work gas confined space ventilation", 2);
  assert.equal(results.length, 2);
  assert.equal(results[0].id, "factories-act-sections-36-37");
});
