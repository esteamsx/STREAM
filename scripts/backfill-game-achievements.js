#!/usr/bin/env node
import dotenv from "dotenv";

const argv = process.argv.slice(2);
const has = (name) => argv.includes(name);
const value = (name) => {
  const prefix = `${name}=`;
  const entry = argv.find((arg) => arg.startsWith(prefix));
  return entry ? entry.slice(prefix.length) : "";
};
const envFile = value("--env-file");
if (envFile) dotenv.config({ path: envFile, quiet: true });
else dotenv.config({ quiet: true });

if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
  console.error("FIREBASE_SERVICE_ACCOUNT_KEY is required (load it through the environment or --env-file).");
  process.exit(1);
}

const { db } = await import("../config/firebase.js");
const { creditAchievementCoinsTx, isCoinRestricted } = await import("../services/auth.js");
const { coinLedgerMismatch } = await import("../services/coin-ledger.js");
const { createAchievements } = await import("../services/achievements.js");
const admin = (await import("firebase-admin")).default;

const GAME_METRICS = new Set([
  "chessPlayed", "chessWins", "chessBestStreak", "gamesPlayed", "gamesWins",
  "gamesBestStreak", "gameKinds", "multiplayerPlayed",
]);
const isGuest = (uid) => String(uid || "").startsWith("guest_");
const int = (value) => Math.max(0, Math.floor(Number(value) || 0));

function progressFromStats(stats) {
  const games = stats && stats.games && typeof stats.games === "object" ? stats.games : {};
  const kinds = Object.keys(games).filter((kind) => int(games[kind] && games[kind].played) > 0);
  const sum = (field) => kinds.reduce((total, kind) => total + int(games[kind] && games[kind][field]), 0);
  const chess = games.chess || {};
  return {
    chessPlayed: int(chess.played),
    chessWins: int(chess.wins),
    gamesPlayed: sum("played"),
    gamesWins: sum("wins"),
    multiplayerPlayed: sum("played"),
    kinds,
    gameKinds: kinds.length,
    // Match ordering is not present in the aggregate stats. Never infer historic streaks.
    chessBestStreak: 0,
    gamesBestStreak: 0,
  };
}

const statsSnap = await db.collection("playerStats").get();
const rows = statsSnap.docs
  .filter((doc) => !isGuest(doc.id))
  .map((doc) => ({ uid: doc.id, stats: doc.data() || {} }))
  .filter(({ stats }) => Object.values(stats.games || {}).some((game) => int(game && game.played) > 0));
const userSnaps = rows.length
  ? await db.getAll(...rows.map(({ uid }) => db.collection("users").doc(uid)))
  : [];
const eligibleRows = rows.filter((_, index) => userSnaps[index]?.exists);
const stateSnaps = eligibleRows.length
  ? await db.getAll(...eligibleRows.map(({ uid }) => db.collection("achievementStates").doc(uid)))
  : [];
const stateByUid = new Map(eligibleRows.map((row, index) => [row.uid, stateSnaps[index]]));
const userByUid = new Map(eligibleRows.map((row, index) => [row.uid, userSnaps[rows.indexOf(row)]]));
const progressByUid = new Map(eligibleRows.map((row) => [row.uid, progressFromStats(row.stats)]));

const engine = createAchievements({
  db,
  creditCoinsTx: creditAchievementCoinsTx,
  increment: (n) => admin.firestore.FieldValue.increment(n),
  historyProvider: async (uid) => progressByUid.get(String(uid)) || null,
  log: { log() {}, warn() {}, error() {} },
});
const defs = await engine.loadDefinitions({ force: true });
const unexpectedNonGameUnlocks = defs.filter((def) =>
  !GAME_METRICS.has(def.requirement?.metric) || !["chess", "gaming"].includes(def.category)
).filter((def) => def.enabled !== false && !def.archived).filter((def) => {
  return eligibleRows.some(({ uid }) => {
    const snap = stateByUid.get(uid);
    if (snap?.exists) return false; // The engine's seed operation deliberately leaves existing states unchanged.
    return int(progressByUid.get(uid)?.[def.requirement.metric]) >= Number(def.requirement.target);
  });
});
if (unexpectedNonGameUnlocks.length) {
  console.error("Refusing to proceed: game-only history would satisfy a non-game achievement definition.");
  process.exitCode = 1;
  await db.app?.delete?.();
} else {
  const forecast = new Map();
  const forecastByUid = new Map();
  for (const { uid } of eligibleRows) {
    const stateSnap = stateByUid.get(uid);
    if (stateSnap?.exists) continue;
    const progress = progressByUid.get(uid);
    for (const def of defs) {
      if (def.enabled === false || def.archived || !GAME_METRICS.has(def.requirement?.metric)) continue;
      const target = Number(def.requirement?.target);
      if (int(progress[def.requirement.metric]) < target) continue;
      forecast.set(def.id, (forecast.get(def.id) || 0) + 1);
      const userForecast = forecastByUid.get(uid) || { awards: 0, xp: 0, coins: 0 };
      userForecast.awards += 1;
      userForecast.xp += int(def.xpReward);
      userForecast.coins += int(def.coinReward);
      forecastByUid.set(uid, userForecast);
    }
  }
  const forecastAwards = [...forecast.values()].reduce((a, b) => a + b, 0);
  const forecastXP = defs.reduce((total, def) => total + (forecast.get(def.id) || 0) * int(def.xpReward), 0);
  const forecastCoins = defs.reduce((total, def) => total + (forecast.get(def.id) || 0) * int(def.coinReward), 0);
  let walletEligible = true, restrictedCoinRecipients = 0, mismatchedCoinLedgers = 0;
  for (const [uid, plan] of forecastByUid) {
    if (!plan.coins) continue;
    const userData = userByUid.get(uid)?.data() || {};
    if (coinLedgerMismatch(userData)) { walletEligible = false; mismatchedCoinLedgers += 1; }
    if (isCoinRestricted(userData)) { walletEligible = false; restrictedCoinRecipients += 1; }
  }
  const summary = {
    mode: has("--apply") ? "apply" : "dry-run",
    playerStatsDocuments: statsSnap.size,
    accountProfilesWithGameStats: eligibleRows.length,
    alreadyInitializedAchievementStates: eligibleRows.filter(({ uid }) => stateByUid.get(uid)?.exists).length,
    plannedNewAchievements: forecastAwards,
    plannedXP: forecastXP,
    plannedCoins: forecastCoins,
    coinWalletsEligible: walletEligible,
    restrictedCoinRecipients,
    mismatchedCoinLedgers,
    achievementsById: Object.fromEntries(forecast),
  };
  console.log(JSON.stringify(summary, null, 2));

  if (has("--apply")) {
    const expected = {
      awards: Number(value("--expect-awards")),
      xp: Number(value("--expect-xp")),
      coins: Number(value("--expect-coins")),
    };
    if (expected.awards !== forecastAwards || expected.xp !== forecastXP || expected.coins !== forecastCoins || !walletEligible) {
      console.error("Refusing to write: the live preview differs from the explicitly approved reward totals.");
      process.exitCode = 2;
    } else {
      let actualAwards = 0, actualXP = 0, actualCoins = 0, processedUsers = 0;
      const actualById = {};
      for (const { uid } of eligibleRows) {
        if (stateByUid.get(uid)?.exists) continue;
        const result = await engine.seedUser(uid);
        const unlocked = Array.isArray(result?.unlocked) ? result.unlocked : [];
        if (!unlocked.length) continue;
        processedUsers += 1;
        for (const award of unlocked) {
          actualAwards += 1;
          actualXP += int(award.xp);
          actualCoins += int(award.coins);
          actualById[award.id] = (actualById[award.id] || 0) + 1;
        }
      }
      const applied = { processedUsers, actualAwards, actualXP, actualCoins, achievementsById: actualById };
      console.log(JSON.stringify({ applied }, null, 2));
      if (actualAwards !== expected.awards || actualXP !== expected.xp || actualCoins !== expected.coins) {
        console.error("The idempotent backfill completed, but actual rewards differed from the preflight due to live record or wallet eligibility changes.");
        process.exitCode = 3;
      }
    }
  } else {
    console.log("No writes performed. Add --apply and matching --expect-awards, --expect-xp, and --expect-coins values to apply a reviewed preview.");
  }
}

await admin.app().delete();
