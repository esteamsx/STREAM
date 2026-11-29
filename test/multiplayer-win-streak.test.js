import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { multiplayerWinStreakCoins, nextMultiplayerWinStreak } from "../services/multiplayer-win-streak.js";

const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("streak increments on wins and resets on losses or draws", () => {
  assert.equal(nextMultiplayerWinStreak(0, "win"), 1);
  assert.equal(nextMultiplayerWinStreak(2, "win"), 3);
  assert.equal(nextMultiplayerWinStreak(2, "loss"), 0);
  assert.equal(nextMultiplayerWinStreak(2, "draw"), 0);
});

test("ordinary accounts receive one coin at every third win only above 8.5", () => {
  assert.equal(multiplayerWinStreakCoins(1, 9), 0);
  assert.equal(multiplayerWinStreakCoins(3, 8.5), 0);
  assert.equal(multiplayerWinStreakCoins(3, 8.51), 1);
  assert.equal(multiplayerWinStreakCoins(6, 9), 1);
  assert.equal(multiplayerWinStreakCoins(4, 9), 0);
});

test("the admin receives ten coins at each eligible third-win milestone", () => {
  assert.equal(multiplayerWinStreakCoins(3, 8.51, true), 10);
  assert.equal(multiplayerWinStreakCoins(6, 9, true), 10);
  assert.equal(multiplayerWinStreakCoins(3, 8.5, true), 0);
});

test("the transaction is account-only, supports all multiplayer games, and persists an idempotency event", () => {
  const auth = source("../services/auth.js");
  assert.match(auth, /const MULTIPLAYER_STREAK_GAMES = new Set\(\["chess", "ludo", "snakes", "ttt", "whot"\]\)/);
  assert.match(auth, /accountUid\.startsWith\("guest_"\)/);
  assert.match(auth, /if \(eventSnap\.exists\) \{ result = eventSnap\.data\(\) \|\| result; return; \}/);
  assert.match(auth, /db\.runTransaction\(async \(tx\) => \{[\s\S]*?multiplayerWinStreak: streak/);
  assert.match(auth, /appendCoinLedger\(tx, userRef, data, amount, "multiplayer_win_streak"/);
  assert.match(auth, /owner !== accountUid \|\| savedType !== type \|\| savedId !== id/);
});

test("every multiplayer hub path except computer games is wired to result recording and account gift lookup", () => {
  const shared = source("../services/mp-guest-support.js");
  const ludo = source("../routes/ludo.js");
  assert.match(shared, /hub\.addGameOverListener/);
  assert.match(shared, /recordMultiplayerStreakResult\(player\.uid, statsKey/);
  assert.match(ludo, /hub\.setOnGameOver/);
  assert.match(ludo, /recordMultiplayerStreakResult\(player\.uid, "ludo"/);
  const server = source("../server.js");
  assert.match(server, /app\.get\("\/api\/multiplayer-streak-gift\/:gameType\/:gameId", requireAuth/);
});
