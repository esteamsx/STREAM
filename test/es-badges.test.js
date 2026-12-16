import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/es-badges.js", import.meta.url), "utf8");

test("business/official badge uses the platinum treatment", () => {
  assert.match(source, /es-vb-official>path:first-child\{fill:url\(#esvbPlatinumGrad\)\}/);
  assert.match(source, /esvbPlatinumGrad/);
  assert.match(source, /es-vb-official>path:nth-child\(2\)\{stroke:#000000/);
  assert.match(source, /esvb-sheet\.esvb-off\{--esvb-glow:rgba\(203,213,225/);
  assert.match(source, /stop-color="#1F2937"/);
  assert.match(source, /stop-color="#111827"/);
  assert.doesNotMatch(source, /#F0C2FF|#B565FF|#7C3AED/);
});

test("standard blue verification badge remains unchanged", () => {
  assert.match(source, /<path fill="#00E0FF"/);
  assert.match(source, /svg\.es-vb-official/);
  assert.match(source, /official \? "official" : "blue"/);
  assert.match(source, /official \? "es-vb-official" : "es-vb-blue"/);
});

test("verification popup only responds to direct badge hits", () => {
  assert.doesNotMatch(source, /getBoundingClientRect\(\)/);
  assert.match(source, /var direct = node\.closest\("\[data-es-vb\]"\)/);
  assert.match(source, /node\.closest\('svg\[aria-label="Verified"\]'\)/);
});
