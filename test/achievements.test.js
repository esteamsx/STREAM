import test from "node:test";
import assert from "node:assert/strict";
import { createAchievements, applyEventToProgress, historicalProgressFromProfile, lagosDay, lagosMonthKey, lagosWeekKey, mergeHistoricalProgress, validateDefinition } from "../services/achievements.js";
import { createPlayerStats } from "../services/player-stats.js";
import { xpForLevel, levelForXp, levelProgress, DEFAULT_ACHIEVEMENTS } from "../public/achievements-defs.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { log() {}, warn() {}, error() {} };
const T0 = Date.parse("2026-12-11T10:00:00Z");

function setup({ history = null, clock = { t: T0 } } = {}) {
  const fake = createFakeFirestore();
  const notes = [], credits = [];
  fake.db.collection("users"); // ensure store
  const engine = createAchievements({
    db: fake.db, now: () => clock.t, log: quiet,
    addNotification: async (uid, type, message, meta) => { notes.push({ uid, type, message, meta }); },
    creditCoinsTx: (tx, ref, data, amount, meta) => {
      credits.push({ amount, meta });
      tx.set(ref, { ...data, coinBalance: (Number(data.coinBalance) || 0) + amount });
      return true;
    },
    historyProvider: history,
  });
  return { fake, engine, notes, credits, clock };
}
const game = (n, kind, outcome) => ({ id: `game:${kind}:${n}`, type: "game", kind, outcome });
const seedUser = (fake, uid, coins = 0) => fake.db.collection("users").doc(uid).set({ coinBalance: coins });

test("level thresholds follow the specified progression", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(xpForLevel), [0, 100, 250, 450, 700, 1000]);
  assert.equal(levelForXp(99), 1);
  assert.equal(levelForXp(100), 2);
  assert.equal(levelForXp(699), 4);
  assert.equal(levelForXp(700), 5);
  const p = levelProgress(175);
  assert.equal(p.level, 2);
  assert.equal(p.needed, 75);
  assert.equal(Math.round(p.percent), 50);
});

test("daily streaks use the Nigerian calendar date", () => {
  assert.equal(lagosDay(Date.parse("2026-12-10T23:30:00Z")), "2026-12-11");
  assert.equal(lagosDay(Date.parse("2026-12-10T22:59:00Z")), "2026-12-10");
  assert.equal(lagosWeekKey(Date.parse("2026-12-11T10:00:00Z")), "2026-12-07");
  assert.equal(lagosWeekKey(Date.parse("2026-12-13T22:30:00Z")), "2026-12-07");
  assert.equal(lagosWeekKey(Date.parse("2026-12-13T23:30:00Z")), "2026-12-14");
});

test("historical social progress uses existing profile counters and preserves higher progress", () => {
  const history = historicalProgressFromProfile({ createdAt: T0 - 400 * 86_400_000, followingCount: 4, likesCount: 2300 }, 12, T0);
  assert.deepEqual(history, { loginCount: 1, accountAgeDays: 400, following: 4, likesReceived: 2300, referrals: 12 });
  const merged = mergeHistoricalProgress({ loginCount: 3, accountAgeDays: 420, following: 8, likesReceived: 10, referrals: 15 }, history);
  assert.deepEqual({ loginCount: merged.loginCount, accountAgeDays: merged.accountAgeDays, following: merged.following, likesReceived: merged.likesReceived, referrals: merged.referrals }, { loginCount: 3, accountAgeDays: 420, following: 8, likesReceived: 2300, referrals: 15 });
});

test("catalogue has unique ids and one badge icon per achievement", () => {
  assert.equal(new Set(DEFAULT_ACHIEVEMENTS.map((d) => d.id)).size, DEFAULT_ACHIEVEMENTS.length);
  assert.equal(new Set(DEFAULT_ACHIEVEMENTS.map((d) => d.icon)).size, DEFAULT_ACHIEVEMENTS.length);
  assert.equal(DEFAULT_ACHIEVEMENTS.length, 33);
});

test("first qualifying game unlocks the right achievement with XP and a stored notification", async () => {
  const { engine, notes } = setup();
  const r = await engine.processEvent("A1", game(1, "chess", "loss"));
  assert.deepEqual(r.unlocked.map((u) => u.id), ["chess_first_move", "gaming_first_blood"].filter((id) => id === "chess_first_move"));
  const state = await engine.getState("A1");
  assert.equal(state.totalXP, 25);
  assert.equal(state.unlockedCount, 1);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].type, "achievement");
  assert.match(notes[0].message, /First Move/);
  assert.match(notes[0].message, /\+25 XP/);
});

test("a duplicate or replayed event never rewards twice", async () => {
  const { engine, notes, credits, fake } = setup();
  await seedUser(fake, "A1");
  const first = await engine.processEvent("A1", game(1, "chess", "win"));
  const again = await engine.processEvent("A1", game(1, "chess", "win"));
  assert.equal(again.skipped, "duplicate");
  const state = await engine.getState("A1");
  assert.equal(state.progress.chessPlayed, 1);
  assert.equal(state.totalXP, first.totalXP);
  assert.equal(credits.length, 1);
  assert.equal(notes.filter((n) => n.type === "achievement").length, first.unlocked.length);
});

test("coins go through the wallet once and the amount is recorded", async () => {
  const { engine, credits, fake } = setup();
  await seedUser(fake, "A1", 10);
  const r = await engine.processEvent("A1", game(1, "chess", "win"));
  // First Move (0 coins), First Victory (2) and First Blood (2) unlock together.
  assert.equal(credits.length, 1, "a single wallet credit per transaction");
  assert.equal(credits[0].amount, 4);
  assert.equal(fake.raw("users", "A1").coinBalance, 14);
  assert.equal(r.unlocked.reduce((s, u) => s + u.coins, 0), 4);
  assert.equal((await engine.getState("A1")).unlocked.chess_first_victory.coins, 2);
});

test("a milestone awards its badge, XP and coins and levels the player up", async () => {
  const { engine, notes, credits, fake } = setup();
  await seedUser(fake, "A1");
  await fake.db.collection("achievementStates").doc("A1").set({
    uid: "A1", totalXP: 90, level: 1, unlockedCount: 0, unlocked: {}, revoked: {}, events: [], xpHistory: [],
    progress: { chessPlayed: 24, chessWins: 3, gamesPlayed: 24, gameKinds: 1, kinds: ["chess"], multiplayerPlayed: 24, gamesWins: 3 },
  });
  const r = await engine.processEvent("A1", game(50, "chess", "loss"));
  const ids = r.unlocked.map((u) => u.id);
  assert.ok(ids.includes("chess_enthusiast"));
  const s = await engine.getState("A1");
  assert.ok(s.unlocked.chess_enthusiast.at);
  assert.equal(s.totalXP, 90 + r.unlocked.reduce((x, u) => x + u.xp, 0));
  assert.ok(s.level >= 2);
  assert.ok(notes.some((n) => n.type === "level_up"));
  assert.ok(credits.length >= 1);
});

test("losing a game never removes earned XP", async () => {
  const { engine } = setup();
  await engine.processEvent("A1", game(1, "chess", "win"));
  const before = (await engine.getState("A1")).totalXP;
  for (let i = 2; i < 8; i++) await engine.processEvent("A1", game(i, "chess", "loss"));
  assert.ok((await engine.getState("A1")).totalXP >= before);
});

test("consecutive wins unlock streak badges and a loss resets the run", () => {
  let p = {};
  for (let i = 0; i < 4; i++) p = applyEventToProgress(p, game(i, "chess", "win")).progress;
  p = applyEventToProgress(p, game(9, "chess", "loss")).progress;
  assert.equal(p.chessStreak, 0);
  assert.equal(p.chessBestStreak, 4);
  for (let i = 10; i < 15; i++) p = applyEventToProgress(p, game(i, "chess", "win")).progress;
  assert.equal(p.chessBestStreak, 5);
  assert.equal(p.gamesBestStreak, 5);
});

test("different games are counted once each", () => {
  let p = {};
  for (const kind of ["chess", "whot", "ludo", "whot", "chess"]) p = applyEventToProgress(p, game(Math.random(), kind, "win")).progress;
  assert.equal(p.gameKinds, 3);
  assert.equal(p.gamesPlayed, 5);
});

test("login streak counts Nigerian days, ignores same-day repeats and resets on a gap", async () => {
  const clock = { t: Date.parse("2026-12-01T08:00:00Z") };
  const { engine } = setup({ clock });
  const createdAt = Date.parse("2025-12-01T08:00:00Z");
  for (let i = 0; i < 7; i++) {
    await engine.onLogin("L1", { createdAt });
    await engine.onLogin("L1", { createdAt }); // same-day repeat
    clock.t += 86_400_000;
  }
  let s = await engine.getState("L1");
  assert.equal(s.progress.loginBestStreak, 7);
  assert.equal(s.progress.loginCount, 7);
  assert.ok(s.unlocked.loyalty_welcome_aboard);
  assert.ok(s.unlocked.loyalty_regular_visitor);
  assert.ok(!s.unlocked.loyalty_dedicated_member);
  assert.ok(s.unlocked.loyalty_veteran, "one year old account");
  clock.t += 3 * 86_400_000;
  await engine.onLogin("L1", { createdAt });
  s = await engine.getState("L1");
  assert.equal(s.progress.loginStreak, 1);
  assert.equal(s.progress.loginBestStreak, 7);
});

test("same-day login can advance account age without incrementing login count", () => {
  const day = lagosDay(T0);
  const createdAt = T0 - 365 * 86_400_000;
  const prior = { loginCount: 1, loginLastDay: day, accountAgeDays: 364 };
  const applied = applyEventToProgress(prior, { type: "login", day, ts: T0, createdAt: { toMillis: () => createdAt } });
  assert.equal(applied.changed, true);
  assert.equal(applied.progress.loginCount, 1);
  assert.equal(applied.progress.accountAgeDays, 365);
});

test("likes, follows and referrals only move forward from verified counts", () => {
  let p = applyEventToProgress({}, { type: "like", delta: 1 }).progress;
  assert.equal(p.likesReceived, 1);
  p = applyEventToProgress(p, { type: "like", delta: -1 }).progress;
  p = applyEventToProgress(p, { type: "like", delta: -1 }).progress;
  assert.equal(p.likesReceived, 0);
  assert.equal(applyEventToProgress({ following: 5 }, { type: "follow", following: 3 }).changed, false);
  assert.equal(applyEventToProgress({ referrals: 2 }, { type: "referral", count: 5 }).progress.referrals, 5);
});

test("disabling an achievement stops new unlocks but keeps earned badges", async () => {
  const { engine } = setup();
  await engine.processEvent("A1", game(1, "chess", "loss"));
  const def = (await engine.loadDefinitions()).find((d) => d.id === "chess_first_victory");
  await engine.saveDefinition({ ...def, enabled: false }, { adminUid: "ADMIN1", creating: false });
  await engine.processEvent("A1", game(2, "chess", "win"));
  let s = await engine.getState("A1");
  assert.ok(!s.unlocked.chess_first_victory, "disabled achievement does not unlock");
  assert.ok(s.unlocked.chess_first_move, "earlier badge is kept");
  await engine.archiveDefinition("chess_first_move", "ADMIN1");
  s = await engine.getState("A1");
  assert.ok(s.unlocked.chess_first_move, "archiving never removes earned badges");
});

test("featured badge: only unlocked badges, changeable and removable", async () => {
  const { engine } = setup();
  await engine.processEvent("A1", game(1, "chess", "loss"));
  await assert.rejects(() => engine.setFeatured("A1", "chess_legend"), /unlocked/);
  await assert.rejects(() => engine.setFeatured("A1", "not_a_real_badge"), /unlocked/);
  assert.equal((await engine.setFeatured("A1", "chess_first_move")).featuredBadgeId, "chess_first_move");
  assert.equal((await engine.getState("A1")).featuredBadgeId, "chess_first_move");
  assert.equal((await engine.setFeatured("A1", null)).featuredBadgeId, "");
});

test("admin award and revoke are audited, revoked badges are not re-earned", async () => {
  const { engine, fake } = setup();
  await seedUser(fake, "A1");
  await assert.rejects(() => engine.adminAward("ADMIN1", "A1", "chess_master", ""), /reason/i);
  const award = await engine.adminAward("ADMIN1", "A1", "chess_master", "Verified historic wins");
  assert.equal(award.xp, 100);
  await assert.rejects(() => engine.adminAward("ADMIN1", "A1", "chess_master", "again please"), /already/);
  await engine.setFeatured("A1", "chess_master");
  const revoke = await engine.adminRevoke("ADMIN1", "A1", "chess_master", "Awarded by mistake");
  assert.equal(revoke.xp, 100);
  const s = await engine.getState("A1");
  assert.equal(s.totalXP, 0);
  assert.equal(s.featuredBadgeId, "");
  assert.ok(s.revoked.chess_master);
  const audit = await engine.recentAudit();
  assert.deepEqual(audit.map((a) => a.action).sort(), ["award", "revoke"]);
  for (const a of audit) { assert.equal(a.admin, "ADMIN1"); assert.equal(a.uid, "A1"); assert.equal(a.achievementId, "chess_master"); assert.ok(a.reason && a.at); }
  assert.equal((await engine.adminStats()).chess_master, 0);
});

test("history seeding awards eligible achievements once and does not double count the triggering game", async () => {
  const history = async () => ({ loginCount: 1, accountAgeDays: 400, chessPlayed: 120, chessWins: 100, gamesPlayed: 130, multiplayerPlayed: 130, gamesWins: 105, kinds: ["chess", "whot"], gameKinds: 2, following: 30, referrals: 5 });
  const { engine, notes, fake } = setup({ history });
  await seedUser(fake, "OLD");
  const r = await engine.processEvent("OLD", game(1, "chess", "win"));
  const ids = new Set(r.unlocked.map((u) => u.id));
  for (const id of ["chess_master", "chess_veteran", "loyalty_veteran", "referral_connector", "community_network_builder", "loyalty_welcome_aboard"]) assert.ok(ids.has(id), id);
  assert.ok(!ids.has("chess_legend"));
  const s = await engine.getState("OLD");
  assert.equal(s.progress.chessPlayed, 120, "triggering game already inside the history");
  assert.equal(notes.filter((n) => n.type === "achievement").length, 1, "one summary instead of a flood");
  assert.ok(s.unlocked.chess_master && s.progress.chessBestStreak === 1);
  const again = await engine.seedUser("OLD");
  assert.equal(again.skipped, "exists");
});

test("historical reconciliation repairs existing social progress and awards once", async () => {
  const { engine, credits, notes, fake } = setup();
  await seedUser(fake, "HISTORY1");
  await fake.db.collection("achievementStates").doc("HISTORY1").set({
    uid: "HISTORY1", totalXP: 0, level: 1, unlockedCount: 0, unlocked: {}, revoked: {}, events: [], xpHistory: [],
    progress: { loginCount: 0, accountAgeDays: 0, following: 0, likesReceived: 0, referrals: 0 },
  });
  const history = { loginCount: 1, accountAgeDays: 365, following: 1, likesReceived: 25, referrals: 5 };
  const result = await engine.reconcileHistoricalProgress("HISTORY1", history);
  const earned = new Set(result.unlocked.map((x) => x.id));
  for (const id of ["loyalty_welcome_aboard", "loyalty_veteran", "community_social_starter", "community_supporter", "referral_first", "referral_connector"]) assert.ok(earned.has(id), id);
  assert.equal(earned.size, 6);
  assert.equal(result.totalXP, 375);
  assert.equal(credits.length, 1);
  assert.equal(credits[0].amount, 50);
  assert.equal(fake.raw("users", "HISTORY1").coinBalance, 50);
  assert.equal(notes.length, 0, "bulk history reconciliation does not send per-user toast notifications");
  const again = await engine.reconcileHistoricalProgress("HISTORY1", history);
  assert.equal(again.skipped, "unchanged");
  assert.equal(credits.length, 1, "re-running never pays rewards twice");
  const state = await engine.getState("HISTORY1");
  assert.equal(state.unlockedCount, 6);
  assert.equal(state.progress.likesReceived, 25);
  assert.equal((await engine.adminStats()).community_supporter, 1);
});

test("migration runs in resumable batches", async () => {
  const history = async () => ({ loginCount: 1, accountAgeDays: 0 });
  const { engine, fake } = setup({ history });
  const base = fake.db.collection.bind(fake.db);
  fake.db.collection = (name) => {
    const col = base(name);
    if (name !== "users") return col;
    return { ...col, orderBy: () => ({ startAfter: (cursor) => ({ limit: (n) => ({ get: async () => {
      const all = [...fake.stores.get("users").keys()].sort().filter((id) => !cursor || id > cursor).slice(0, n);
      return { docs: all.map((id) => ({ id })), size: all.length };
    } }) }), limit: (n) => ({ get: async () => {
      const all = [...fake.stores.get("users").keys()].sort().slice(0, n);
      return { docs: all.map((id) => ({ id })), size: all.length };
    } }) }) };
  };
  for (const id of ["u1", "u2", "u3", "u4", "u5"]) await seedUser(fake, id);
  const first = await engine.migrateBatch({ limit: 2 });
  assert.equal(first.done, false);
  assert.equal(first.cursor, "u2");
  const second = await engine.migrateBatch({ limit: 2 });
  assert.equal(second.cursor, "u4");
  const third = await engine.migrateBatch({ limit: 2 });
  assert.equal(third.done, true);
  assert.equal(third.processed, 5);
  assert.ok((await engine.getState("u5")).unlocked.loyalty_welcome_aboard);
  assert.equal((await engine.migrateBatch({ limit: 2 })).done, true);
});

test("guests never earn achievements", async () => {
  const { engine } = setup();
  assert.equal((await engine.processEvent("guest_abc", game(1, "chess", "win"))).skipped, "invalid");
});

test("XP leaderboards are separate: global, weekly, monthly and badge count", async () => {
  const clock = { t: T0 };
  const { engine } = setup({ clock });
  await engine.processEvent("A", game(1, "chess", "win"));
  await engine.processEvent("B", game(1, "chess", "loss"));
  clock.t += 8 * 86_400_000; // next week
  await engine.processEvent("B", game(2, "whot", "win"));
  const global = await engine.leaderboard({ type: "global", limit: 10 });
  assert.equal(global[0].uid, "A");
  assert.ok(global[0].totalXP > global[1].totalXP);
  const weekly = await engine.leaderboard({ type: "weekly", limit: 10 });
  assert.deepEqual(weekly.map((r) => r.uid), ["B"]);
  assert.equal((await engine.leaderboard({ type: "count", limit: 10 }))[0].uid, "A");
  assert.ok((await engine.leaderboard({ type: "monthly", limit: 10 })).length >= 1);
});

test("weekly and monthly XP leaderboards fall back when their composite index is unavailable", async () => {
  const clock = { t: T0 };
  const { fake, engine } = setup({ clock });
  const weekKey = lagosWeekKey(clock.t), monthKey = lagosMonthKey(clock.t);
  const state = (uid, week, weekXP, month, monthXP) => ({
    uid, weekKey: week, weekXP, monthKey: month, monthXP,
    totalXP: weekXP + monthXP, level: 1, unlockedCount: 1,
  });
  fake.stores.set("achievementStates", new Map([
    ["week-top", state("week-top", weekKey, 600, monthKey, 100)],
    ["week-low", state("week-low", weekKey, 150, monthKey, 300)],
    ["old-week", state("old-week", "2026-11-30", 900, monthKey, 250)],
    ["old-month", state("old-month", weekKey, 350, "2026-11", 800)],
  ]));

  const collection = fake.db.collection.bind(fake.db);
  fake.db.collection = (name) => {
    const base = collection(name);
    if (name !== "achievementStates") return base;
    return {
      doc: base.doc, get: base.get, orderBy: base.orderBy, limit: base.limit,
      where(field, op, value) {
        const query = base.where(field, op, value);
        if (op !== "==" || (field !== "weekKey" && field !== "monthKey")) return query;
        return {
          orderBy(sortField, direction) {
            query.orderBy(sortField, direction);
            return { limit() { return { get: async () => { throw Object.assign(new Error("The query requires an index."), { code: "failed-precondition" }); } }; } };
          },
        };
      },
    };
  };

  const weekly = await engine.leaderboard({ type: "weekly", limit: 10 });
  assert.deepEqual(weekly.map((row) => row.uid), ["week-top", "old-month", "week-low"]);
  const monthly = await engine.leaderboard({ type: "monthly", limit: 10 });
  assert.deepEqual(monthly.map((row) => row.uid), ["week-low", "old-week", "week-top"]);
});

test("unlock toasts are queued once for the next notification poll", async () => {
  const { engine } = setup();
  await engine.processEvent("A1", game(1, "chess", "loss"));
  const toasts = engine.takeToasts("A1");
  assert.equal(toasts[0].id, "chess_first_move");
  assert.deepEqual(engine.takeToasts("A1"), []);
});

test("definition validation protects ids, ranges and duplicates", async () => {
  const good = { id: "custom_one", name: "Custom One", description: "Do the thing.", category: "gaming", rarity: "gold", icon: "star", requirement: { metric: "gamesWins", target: 20 }, xpReward: 100, coinReward: 10 };
  assert.equal(validateDefinition(good).errors.length, 0);
  assert.ok(validateDefinition({ ...good, id: "Bad Id" }).errors.length);
  assert.ok(validateDefinition({ ...good, requirement: { metric: "nope", target: 5 } }).errors.length);
  assert.ok(validateDefinition({ ...good, xpReward: -5 }).errors.length);
  assert.ok(validateDefinition(good, { existingIds: new Set(["custom_one"]) }).errors.length);
  const { engine } = setup();
  await engine.saveDefinition(good, { adminUid: "ADMIN1", creating: true });
  await assert.rejects(() => engine.saveDefinition(good, { adminUid: "ADMIN1", creating: true }), /already exists/);
  await assert.rejects(() => engine.saveDefinition({ ...good, id: "custom_two" }, { adminUid: "ADMIN1", creating: true }), /same name|already has that name/);
  const custom = (await engine.loadDefinitions()).find((d) => d.id === "custom_one");
  assert.equal(custom.xpReward, 100);
});

test("only verified, rated, completed games reach the achievement engine", async () => {
  const fake = createFakeFirestore();
  const settled = [];
  const stats = createPlayerStats({ db: fake.db, now: () => T0, log: quiet, onSettled: (e) => settled.push(e) });
  const players = (a, b, ao) => [{ uid: a, outcome: ao }, { uid: b, outcome: ao === "win" ? "loss" : "win" }];
  await stats.recordResult({ kind: "chess", gameId: "ok1", reason: "checkmate", length: 30, players: players("A", "B", "win") });
  await stats.recordResult({ kind: "chess", gameId: "abandon", reason: "abandoned", length: 2, players: players("A", "B", "win") });
  await stats.recordResult({ kind: "chess", gameId: "friendly", reason: "checkmate", length: 30, friendly: true, players: players("A", "B", "win") });
  await stats.recordResult({ kind: "chess", gameId: "ok1", reason: "checkmate", length: 30, players: players("A", "B", "win") });
  await stats.recordResult({ kind: "whot", gameId: "vsguest", reason: "finished", length: 20, players: players("guest_y", "guest_x", "win") });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(settled.map((e) => e.gameId), ["ok1"]);
  assert.deepEqual(settled[0].players.map((p) => p.outcome).sort(), ["loss", "win"]);
});
