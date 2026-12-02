import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shouldShowActivityCrown } from "../public/activity-crown.js";
import {
  CROWN_ACTIVITY_GOLD_THRESHOLD,
  CROWN_ACTIVITY_SLIDER_MAX,
  CROWN_ACTIVITY_DECAY_GRACE_MS,
  crownActivityProgress,
  decayCrownActivityScore,
  isGoldActivityCrown,
  normalizeCrownActivityScore,
} from "../services/activity-crown.js";

const crownSource = readFileSync(new URL("../public/activity-crown.js", import.meta.url), "utf8");
const serverSource = readFileSync(new URL("../server.js", import.meta.url), "utf8");

test("activity crown milestone stays dark and becomes public at 15,000 points", () => {
  assert.equal(CROWN_ACTIVITY_GOLD_THRESHOLD, 15_000);
  assert.equal(isGoldActivityCrown(14_999), false);
  assert.equal(isGoldActivityCrown(15_000), true);
  assert.doesNotMatch(crownSource, /\.ac-trigger\.ac-gold\s*\{/);
  assert.match(crownSource, /Only you can see this\./);
});

test("activity score is normalized and slider progress is clamped", () => {
  assert.equal(normalizeCrownActivityScore(-4), 0);
  assert.equal(normalizeCrownActivityScore(Number.NaN), 0);
  assert.equal(normalizeCrownActivityScore(12_345.8), 12_345);
  assert.equal(crownActivityProgress(0), 0);
  assert.equal(crownActivityProgress(CROWN_ACTIVITY_SLIDER_MAX / 2), 50);
  assert.equal(crownActivityProgress(CROWN_ACTIVITY_SLIDER_MAX * 2), 100);
});

test("owner profile keeps its private crown visible; other viewers see only achieved crowns", () => {
  const privateOwner = { gold: false, viewerIsOwner: true };
  const privateVisitor = { gold: false, viewerIsOwner: false };
  const achievedVisitor = { gold: true, viewerIsOwner: false };
  assert.equal(shouldShowActivityCrown(privateOwner, true), true);
  assert.equal(shouldShowActivityCrown(privateOwner, false), false);
  assert.equal(shouldShowActivityCrown(privateVisitor, false), false);
  assert.equal(shouldShowActivityCrown(achievedVisitor, false), true);
});

test("inactivity decay has a two-week grace period, decays gradually, and is capped", () => {
  const last = 1_000_000;
  assert.equal(decayCrownActivityScore(20_000, last, last + CROWN_ACTIVITY_DECAY_GRACE_MS), 20_000);
  assert.equal(decayCrownActivityScore(20_000, last, last + CROWN_ACTIVITY_DECAY_GRACE_MS + 24 * 60 * 60 * 1000), 19_900);
  assert.equal(decayCrownActivityScore(20_000, last, last + 400 * 24 * 60 * 60 * 1000), 10_000);
  assert.equal(decayCrownActivityScore(20_000, null, last + 400 * 24 * 60 * 60 * 1000), 20_000);
});

test("feed badges use a lightweight crown request and defer game stats until overlay open", () => {
  assert.match(crownSource, /\?badge=1/);
  assert.match(crownSource, /fetchCrown\(uid, true, true\)/);
  assert.match(serverSource, /req\.query\.badge === "1" \? undefined : await playerStats\.getOverallStats\(target\)/);
  assert.match(serverSource, /if \(req\.query\.badge === "1"\) return next\(\);\s*return requireAuth\(req, res, next\);/);
});
