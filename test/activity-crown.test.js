import test from "node:test";
import assert from "node:assert/strict";
import {
  CROWN_ACTIVITY_GOLD_THRESHOLD,
  CROWN_ACTIVITY_SLIDER_MAX,
  crownActivityProgress,
  isGoldActivityCrown,
  normalizeCrownActivityScore,
} from "../services/activity-crown.js";

test("activity crown stays muted below 15,000 points and turns gold at the threshold", () => {
  assert.equal(CROWN_ACTIVITY_GOLD_THRESHOLD, 15_000);
  assert.equal(isGoldActivityCrown(14_999), false);
  assert.equal(isGoldActivityCrown(15_000), true);
  assert.equal(isGoldActivityCrown(15_001), true);
});

test("activity score is normalized and slider progress is clamped", () => {
  assert.equal(normalizeCrownActivityScore(-4), 0);
  assert.equal(normalizeCrownActivityScore(Number.NaN), 0);
  assert.equal(normalizeCrownActivityScore(12_345.8), 12_345);
  assert.equal(crownActivityProgress(0), 0);
  assert.equal(crownActivityProgress(CROWN_ACTIVITY_SLIDER_MAX / 2), 50);
  assert.equal(crownActivityProgress(CROWN_ACTIVITY_SLIDER_MAX * 2), 100);
});
