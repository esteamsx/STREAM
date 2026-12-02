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
const chessPageSource = readFileSync(new URL("../public/chess/chess-page.js", import.meta.url), "utf8");
const chessCssSource = readFileSync(new URL("../public/chess/chess.css", import.meta.url), "utf8");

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
  const qualifyingScore = { score: 15_000, threshold: 15_000, gold: false };
  const belowThreshold = { score: 14_999, threshold: 15_000, gold: false };
  assert.equal(shouldShowActivityCrown(privateOwner, true), true);
  assert.equal(shouldShowActivityCrown(privateOwner, false), false);
  assert.equal(shouldShowActivityCrown(privateVisitor, false), false);
  assert.equal(shouldShowActivityCrown(achievedVisitor, false), true);
  assert.equal(shouldShowActivityCrown(qualifyingScore, false), true);
  assert.equal(shouldShowActivityCrown(belowThreshold, false), false);
});

test("inactivity decay has a three-day grace period, decays gradually, and is capped", () => {
  const last = 1_000_000;
  assert.equal(CROWN_ACTIVITY_DECAY_GRACE_MS, 3 * 24 * 60 * 60 * 1000);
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

test("crown game details show a subdued calculated win rate", () => {
  assert.match(crownSource, /const winRate = played > 0 \? \(wins \/ played\) \* 100 : 0;/);
  assert.match(crownSource, /ac-game-win-rate/);
  assert.match(crownSource, /\$\{winRate\.toFixed\(1\)\}% win rate/);
});

test("public hidden crown badges load their milestone status immediately", () => {
  assert.match(crownSource, /if \(button\.hidden \|\| button\.classList\.contains\("ac-hidden"\)\) loadBadge\(button\);/);
});

test("chess multiplayer link sheet keeps its title and uses a short Create button", () => {
  assert.match(chessPageSource, /h\("h2", \{ text: "Create Multiplayer Link" \}\)/);
  assert.match(chessPageSource, /id: "cxCreateGo"[\s\S]*?\}, \["Create"\]\)/);
});

test("guest invitation keeps guest join primary and Google sign-in as a spaced text link", () => {
  assert.match(chessPageSource, /class: "cx-btn", id: "cxPlayAsGuest"[\s\S]*?\["Play as Guest"\]/);
  assert.match(chessPageSource, /h\("a", \{ class: "cx-google-link", id: "cxContinueGoogle", href: "\/login\?next="/);
  assert.match(chessPageSource, /encodeURIComponent\("\/chess\/guest\/" \+ encodeURIComponent\(GUEST_TOKEN\) \+ "\?account=1"\)/);
  assert.match(chessCssSource, /\.cx-google-link\{[^}]*text-decoration:underline/);
  assert.match(chessCssSource, /\.cx-google-link\{[^}]*margin:14px auto 0/);
});
