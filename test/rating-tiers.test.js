import test from "node:test";
import assert from "node:assert/strict";
import { RATING_TIERS, tierForRating, tierProgress, milestonesReached, formatRating, isPerfectTen } from "../public/rating-tiers.js";
import { badgeSvg } from "../public/rating-badges.js";
import { isBadgeFile } from "../services/rating-badge-image.js";

test("a new player at 5.0 is Iron", () => assert.equal(tierForRating(5).id, "iron"));

test("every tier changes exactly at its boundary", () => {
  const cases = [
    [0, "at_risk"], [4.49, "at_risk"], [4.499, "iron"], [4.5, "iron"], [5.49, "iron"], [5.5, "bronze"],
    [6.49, "bronze"], [6.5, "silver"], [7.49, "silver"], [7.5, "gold"], [8.49, "gold"], [8.5, "platinum"],
    [9.49, "platinum"], [9.5, "diamond"], [9.99, "diamond"], [10, "diamond"],
  ];
  for (const [rating, id] of cases) assert.equal(tierForRating(rating).id, id, String(rating));
});

test("ratings below 4.50 are At Risk, out-of-range and bad input stay safe", () => {
  assert.equal(tierForRating(4.2).id, "at_risk");
  assert.equal(tierForRating(-3).id, "at_risk");
  assert.equal(tierForRating(14).id, "diamond");
  assert.equal(tierForRating(NaN).id, "iron");
});

test("progress points and next milestone are correct", () => {
  const p = (r) => tierProgress(r);
  assert.equal(p(5.3).next.name, "Bronze");
  assert.equal(p(5.3).remaining.toFixed(2), "0.20");
  assert.equal(p(6.2).next.name, "Silver");
  assert.equal(p(6.2).remaining.toFixed(2), "0.30");
  assert.equal(p(8.2).next.name, "Platinum");
  assert.equal(p(9.2).next.name, "Diamond");
  assert.equal(p(4.2).next.name, "Iron");
  assert.equal(p(4.2).remaining.toFixed(2), "0.30");
  assert.equal(p(5.0).percent, 50);
});

test("Diamond progresses to a perfect 10 and 10.0 is the completed maximum-rank state", () => {
  const near = tierProgress(9.7);
  assert.equal(near.maxRank, false);
  assert.equal(near.next.name, "Perfect 10");
  assert.equal(near.next.coins, 25);
  const top = tierProgress(10);
  assert.equal(top.maxRank, true);
  assert.equal(top.next, null);
  assert.equal(top.percent, 100);
  assert.equal(isPerfectTen(9.99), false);
  assert.equal(isPerfectTen(10), true);
});

test("milestonesReached lists tiers cumulatively and adds perfect10 only at 10", () => {
  assert.deepEqual(milestonesReached(4.2), []);
  assert.deepEqual(milestonesReached(5), ["iron"]);
  assert.deepEqual(milestonesReached(9.5), ["iron", "bronze", "silver", "gold", "platinum", "diamond"]);
  assert.deepEqual(milestonesReached(10).slice(-2), ["diamond", "perfect10"]);
  assert.equal(formatRating(5.3), "5.30");
});

test("every tier has distinct badge artwork and valid file names", () => {
  const svgs = RATING_TIERS.map((t) => badgeSvg(t.id, { idPrefix: t.id }));
  assert.equal(new Set(svgs).size, RATING_TIERS.length);
  for (const svg of svgs) assert.match(svg, /^<svg[\s\S]*<\/svg>$/);
  assert.equal(isBadgeFile("diamond.png"), true);
  assert.equal(isBadgeFile("../server.png"), false);
  assert.equal(isBadgeFile("diamond.svg"), false);
});
