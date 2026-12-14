import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { auraFor, auraClasses, auraVars, xpStepForLevel, AURA_CSS } from "../public/profile-aura.js";
import { TIER_IDS } from "../public/rating-tiers.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("no aura below Gold, whatever the XP level", () => {
  for (const tier of ["at_risk", "iron", "bronze", "silver", null, undefined, "nonsense"]) {
    for (const level of [1, 5, 12, 50, 9999]) assert.equal(auraFor({ tier, level }), null, tier + " L" + level);
  }
  assert.equal(auraFor({ tier: "silver", level: 99, perfect: true }), null);
});

test("XP steps follow the level bands", () => {
  const steps = [[1, 1], [3, 1], [4, 2], [7, 2], [8, 3], [11, 3], [12, 4], [80, 4], [0, 1], [null, 1], ["x", 1]];
  for (const [level, step] of steps) assert.equal(xpStepForLevel(level), step, "level " + level);
});

test("Gold, Platinum and Diamond unlock their own families", () => {
  assert.equal(auraFor({ tier: "gold", level: 1 }).family, "gold");
  assert.equal(auraFor({ tier: "platinum", level: 1 }).family, "platinum");
  assert.equal(auraFor({ tier: "diamond", level: 1 }).family, "diamond");
});

test("rating tier always outranks XP: any higher tier is stronger than any lower tier", () => {
  const maxGold = auraFor({ tier: "gold", level: 500 }).power;
  const minPlat = auraFor({ tier: "platinum", level: 1 }).power;
  const maxPlat = auraFor({ tier: "platinum", level: 500 }).power;
  const minDiamond = auraFor({ tier: "diamond", level: 1 }).power;
  assert.ok(maxGold < minPlat);
  assert.ok(maxPlat < minDiamond);
});

test("XP raises the step inside a family and never decreases power", () => {
  for (const tier of ["gold", "platinum", "diamond"]) {
    let last = 0;
    for (let level = 1; level <= 40; level++) {
      const power = auraFor({ tier, level }).power;
      assert.ok(power >= last, tier + " L" + level);
      last = power;
    }
  }
});

test("only Diamond IV or a perfect 10 is Legendary", () => {
  assert.equal(auraFor({ tier: "diamond", level: 12 }).legendary, true);
  assert.equal(auraFor({ tier: "diamond", level: 11 }).legendary, false);
  assert.equal(auraFor({ tier: "platinum", level: 500 }).legendary, false);
  assert.equal(auraFor({ tier: "gold", level: 500 }).legendary, false);
  const perfect = auraFor({ tier: "diamond", level: 1, perfect: true });
  assert.equal(perfect.legendary, true);
  assert.equal(perfect.family, "diamond");
});

test("aura follows the CURRENT rating and XP: losing either one downgrades or removes it", () => {
  const journey = [
    [{ tier: "diamond", level: 12 }, "diamond-4"],
    [{ tier: "diamond", level: 7 }, "diamond-2"],   // lost XP
    [{ tier: "platinum", level: 7 }, "platinum-2"], // lost a rating tier
    [{ tier: "gold", level: 7 }, "gold-2"],
    [{ tier: "silver", level: 7 }, null],            // dropped below Gold
    [{ tier: "gold", level: 20 }, "gold-4"],         // regained, XP now higher
    [{ tier: "platinum", level: 20 }, "platinum-4"],
  ];
  for (const [input, expected] of journey) assert.equal(auraFor(input)?.id ?? null, expected);
});

test("every tier and XP level gives a distinct, valid aura", () => {
  const seen = new Set();
  for (const tier of TIER_IDS) for (const level of [1, 4, 8, 12]) {
    const aura = auraFor({ tier, level });
    if (!aura) continue;
    assert.ok(!seen.has(aura.id));
    seen.add(aura.id);
    assert.match(auraClasses(aura), /^esau /);
    assert.match(auraVars(aura), /--au-spin:[\d.]+s/);
  }
  assert.equal(seen.size, 12);
});

test("layers escalate by family and step, and lite mode strips the heavy ones", () => {
  assert.doesNotMatch(auraClasses(auraFor({ tier: "gold", level: 1 })), /waves|prism|warp|legend/);
  assert.match(auraClasses(auraFor({ tier: "platinum", level: 1 })), /esau-waves/);
  assert.doesNotMatch(auraClasses(auraFor({ tier: "platinum", level: 1 })), /esau-warp/);
  assert.match(auraClasses(auraFor({ tier: "platinum", level: 8 })), /esau-warp/);
  assert.match(auraClasses(auraFor({ tier: "diamond", level: 1 })), /esau-prism/);
  assert.match(auraClasses(auraFor({ tier: "diamond", level: 12 })), /esau-legend/);
  assert.match(auraClasses(auraFor({ tier: "diamond", level: 12 }), { lite: true }), /esau-lite/);
});

test("aura CSS only animates transform and opacity-style properties and respects reduced motion", () => {
  assert.match(AURA_CSS, /prefers-reduced-motion:reduce/);
  assert.doesNotMatch(AURA_CSS, /mix-blend-mode|backdrop-filter|feDisplacementMap|filter:blur/);
  assert.doesNotMatch(AURA_CSS, /@keyframes[^{]+\{[^@]*(width|height|top|left|box-shadow):/);
});

test("ring module renders the aura from current tier + level on every update", () => {
  const ring = read("../public/profile-badge-ring.js");
  assert.match(ring, /from "\/profile-aura\.js\?v=2"/);
  assert.match(ring, /auraFor\(\{ tier, level, perfect \}\)/);
  assert.match(ring, /state\.auraId === auraId/);
  assert.match(ring, /es-profile-badges-refresh/);
  assert.match(ring, /AURA_CSS/);
});

test("every page that imports the ring uses the same cache-busted URL", () => {
  const files = ["../public/site-ui.js", "../views/profile.js", "../views/account.js", "../views/live-tv.js", "../routes/profile-badges.js"];
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /profile-badge-ring\.js\?v=[678]/, file);
    assert.match(text, /profile-badge-ring\.js\?v=9/, file);
  }
});

test("badge route exposes the perfect-10 flag from the same stats object and an invalidate hook", () => {
  const route = read("../routes/profile-badges.js");
  assert.match(route, /perfect: !!\(stats && stats\.rated && isPerfectTen\(stats\.ratingExact\)\)/);
  assert.match(route, /router\.invalidate = /);
  assert.match(read("../server.js"), /profileBadgeRouter\.invalidate/);
});

test("mobile performance guards: off-screen pause, visible-aura cap, small/low-end lite mode", () => {
  const ring = read("../public/profile-badge-ring.js");
  assert.match(ring, /esau-paused/);
  assert.match(ring, /MAX_FULL/);
  assert.match(ring, /LITE_PX/);
  assert.match(ring, /deviceMemory/);
  assert.doesNotMatch(ring, /hardwareConcurrency/);
});

test("profile page feed, comment and follower-list avatars use the shared ring hook", () => {
  const profile = read("../views/profile.js");
  assert.equal((profile.match(/avatar\.dataset\.esUid = /g) || []).length, 4);
});

test("every leaderboard and XP board gives its avatars the ring hook, and rows carry a uid", () => {
  assert.match(read("../services/game-leaderboard.js"), /uid: entry\.id/);
  assert.match(read("../public/game-leaderboard.js"), /avatar\.dataset\.esUid/);
  assert.match(read("../public/game-leaderboard.js"), /attachBadgeRing\(avatar, \{ uid, passive: true \}\)/);
  assert.match(read("../public/chess/chess-page.js"), /avatarBox\.dataset\.esUid/);
  assert.match(read("../views/achievements.js"), /avw\.dataset\.esUid = e\.uid/);
});

test("live games, history, and replay avatars explicitly attach passive rings", () => {
  for (const file of [
    "../public/chess/chess-page.js",
    "../public/ludo/ludo-page.js",
    "../public/snakes/snakes-page.js",
    "../public/tictactoe/ttt-page.js",
    "../public/whot/whot-page.js",
  ]) {
    const source = read(file);
    assert.match(source, /from "\/profile-badge-ring\.js\?v=9"/, file);
    assert.match(source, /attachBadgeRing\([^\n]+passive: true[^\n]*\)/, file);
    assert.match(source, /!p\.bot|!p\.guest/, file);
  }
  for (const file of ["../public/game-history.js", "../public/game-replay-core.js", "../public/chess/chess-replay.js"]) {
    const source = read(file);
    assert.match(source, /from "\/profile-badge-ring\.js\?v=9"/, file);
    assert.match(source, /attachBadgeRing\([^\n]+passive: true[^\n]*\)/, file);
    assert.match(source, /isGuest/, file);
  }
});

test("XP leaderboard keeps ring hosts in a fixed avatar column and loads the shared tap sound", () => {
  const achievements = read("../views/achievements.js");
  assert.match(achievements, /\.ac-avw\{position:relative;flex:0 0 40px;width:40px;height:40px;border-radius:50%\}/);
  assert.doesNotMatch(achievements, /\.ac-avw:has\(\.esbr-frame\)\{margin:/);
  assert.match(achievements, /src=\"\/interactive\.js\" defer/);
});

test("ring draws from known data at once so rebuilt game avatars never blink", () => {
  const ring = read("../public/profile-badge-ring.js");
  assert.match(ring, /const resolved = new Map\(\)/);
  assert.match(ring, /function watch\(node\)/);
});
