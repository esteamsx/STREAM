import test from "node:test";
import assert from "node:assert/strict";
import { expectedScore, kFactor, rateMatch, RATING_MAX, RATING_MIN, RATING_START, displayRating, clampRating } from "../services/player-rating.js";

const P = (uid, rating, ratedGames, outcome) => ({ uid, rating, ratedGames, outcome });

test("a win raises the rating and a loss lowers it, equally for equal players", () => {
  const r = rateMatch([P("a", 5, 0, "win"), P("b", 5, 0, "loss")]);
  assert.ok(r.get("a").after > 5);
  assert.ok(r.get("b").after < 5);
  assert.ok(Math.abs((r.get("a").after - 5) + (r.get("b").after - 5)) < 0.011);
});

test("quick-play multiplier increases wins and losses by 10% but not draws", () => {
  const standard = rateMatch([P("a", 5, 20, "win"), P("b", 5, 20, "loss")]);
  const quick = rateMatch([P("a", 5, 20, "win"), P("b", 5, 20, "loss")], { deltaMultiplier: 1.1 });
  assert.ok(Math.abs(quick.get("a").delta - standard.get("a").delta * 1.1) < 1e-9);
  assert.ok(Math.abs(quick.get("b").delta - standard.get("b").delta * 1.1) < 1e-9);
  const standardDraw = rateMatch([P("a", 4, 20, "draw"), P("b", 7, 20, "draw")]);
  const quickDraw = rateMatch([P("a", 4, 20, "draw"), P("b", 7, 20, "draw")], { deltaMultiplier: 1.1 });
  assert.equal(quickDraw.get("a").delta, standardDraw.get("a").delta);
  assert.equal(quickDraw.get("b").delta, standardDraw.get("b").delta);
});

test("beating a stronger opponent is worth more than beating a weaker one", () => {
  const strong = rateMatch([P("a", 5, 20, "win"), P("b", 8, 20, "loss")]).get("a").delta;
  const weak = rateMatch([P("a", 5, 20, "win"), P("b", 2, 20, "loss")]).get("a").delta;
  assert.ok(strong > weak * 3);
});

test("losing to a weaker opponent costs more than losing to a stronger one", () => {
  const toWeak = rateMatch([P("a", 5, 20, "loss"), P("b", 2, 20, "win")]).get("a").delta;
  const toStrong = rateMatch([P("a", 5, 20, "loss"), P("b", 8, 20, "win")]).get("a").delta;
  assert.ok(toWeak < toStrong * 3 && toWeak < 0 && toStrong < 0);
});

test("draws: nothing between equals, a gain against stronger, a loss against weaker", () => {
  const equal = rateMatch([P("a", 5, 20, "draw"), P("b", 5, 20, "draw")]);
  assert.equal(equal.get("a").delta, 0);
  const mixed = rateMatch([P("a", 4, 20, "draw"), P("b", 7, 20, "draw")]);
  assert.ok(mixed.get("a").delta > 0);
  assert.ok(mixed.get("b").delta < 0);
});

test("the rating never leaves 0 to 10", () => {
  assert.equal(rateMatch([P("a", 10, 0, "win"), P("b", 0, 0, "loss")]).get("a").after, RATING_MAX);
  assert.equal(rateMatch([P("a", 0, 0, "loss"), P("b", 10, 0, "win")]).get("a").after, RATING_MIN);
  assert.equal(clampRating(NaN), RATING_START);
  let a = 9.8, b = 0.2;
  for (let i = 0; i < 400; i++) {
    const r = rateMatch([P("a", a, i, "win"), P("b", b, i, "loss")]);
    a = r.get("a").after; b = r.get("b").after;
    assert.ok(a <= RATING_MAX && b >= RATING_MIN);
  }
});

test("new players move faster than established ones", () => {
  assert.ok(kFactor(0) > kFactor(15));
  assert.ok(kFactor(15) > kFactor(60));
  const fresh = rateMatch([P("a", 5, 0, "win"), P("b", 5, 0, "loss")]).get("a").delta;
  const veteran = rateMatch([P("a", 5, 60, "win"), P("b", 5, 60, "loss")]).get("a").delta;
  assert.ok(fresh > veteran * 2);
});

test("expected scores of two players add up to one", () => {
  for (const [x, y] of [[5, 5], [2, 8], [9.5, 0.5]]) assert.ok(Math.abs(expectedScore(x, y) + expectedScore(y, x) - 1) < 1e-9);
});

test("the 0–10 curve maps a two-point gap to the FIDE 200-point expectation", () => {
  assert.ok(Math.abs(expectedScore(7, 5) - 0.76) < 0.01);
  assert.ok(Math.abs(expectedScore(5, 7) - 0.24) < 0.01);
});

test("unequal player K factors still transfer the same total rating in a head-to-head game", () => {
  const result = rateMatch([P("new", 5, 0, "win"), P("established", 5, 40, "loss")]);
  const changeA = result.get("new").after - result.get("new").before;
  const changeB = result.get("established").after - result.get("established").before;
  assert.ok(Math.abs(changeA + changeB) <= 0.01);
  assert.ok(changeA > 0 && changeB < 0);
});

test("a long run of random matches keeps ratings fair: stronger players end up higher", () => {
  const skill = { s: 0.8, m: 0.5, w: 0.2 };
  const rating = { s: { r: 5, n: 0 }, m: { r: 5, n: 0 }, w: { r: 5, n: 0 } };
  let seed = 12345;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const ids = Object.keys(skill);
  for (let i = 0; i < 3000; i++) {
    const a = ids[Math.floor(rnd() * 3)];
    let b = ids[Math.floor(rnd() * 3)];
    if (a === b) continue;
    const pa = skill[a] / (skill[a] + skill[b]);
    const aWins = rnd() < pa;
    const r = rateMatch([P(a, rating[a].r, rating[a].n, aWins ? "win" : "loss"), P(b, rating[b].r, rating[b].n, aWins ? "loss" : "win")]);
    rating[a] = { r: r.get(a).after, n: rating[a].n + 1 };
    rating[b] = { r: r.get(b).after, n: rating[b].n + 1 };
  }
  assert.ok(rating.s.r > rating.m.r && rating.m.r > rating.w.r, JSON.stringify(rating));
});

test("multi-player games: the winner gains, the others lose, and the swings are damped", () => {
  const four = rateMatch([P("a", 5, 20, "win"), P("b", 5, 20, "loss"), P("c", 5, 20, "loss"), P("d", 5, 20, "loss")]);
  const two = rateMatch([P("a", 5, 20, "win"), P("b", 5, 20, "loss")]);
  assert.ok(four.get("a").delta > 0 && four.get("b").delta < 0);
  assert.ok(four.get("a").delta < two.get("a").delta);
  assert.ok(Math.abs(four.get("b").delta) < Math.abs(two.get("b").delta));
});

test("the displayed rating has one decimal", () => {
  assert.equal(displayRating(6.349), 6.3);
  assert.equal(displayRating(6.35), 6.4);
  assert.equal(displayRating(99), 10);
});
