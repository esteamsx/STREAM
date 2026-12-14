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

const { default: admin } = await import("firebase-admin");
const { db } = await import("../config/firebase.js");
const {
  createAchievements, HISTORICAL_METRICS, historicalProgressFromProfile, mergeHistoricalProgress,
} = await import("../services/achievements.js");
const { isUnlockable } = await import("../public/achievements-defs.js");
const { appendCoinLedger, coinLedgerMismatch } = await import("../services/coin-ledger.js");

const PAGE_SIZE = Math.min(500, Math.max(25, Number(value("--page-size")) || 250));
const metricSet = new Set(HISTORICAL_METRICS);
const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
const restricted = (user) => user?.coinRestricted === true || Number(user?.coinRestrictedUntil || 0) > Date.now();
const creditCoinsTx = (tx, userRef, user, amount, meta = {}) => {
  const coins = int(amount);
  if (!coins || coinLedgerMismatch(user) || restricted(user)) return false;
  const ledger = appendCoinLedger(tx, userRef, user, coins, "achievement_reward", meta);
  tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(coins), ...ledger });
  return true;
};

async function scanCollection(name, fields, visit) {
  let cursor = null, total = 0;
  for (;;) {
    let query = db.collection(name)
      .orderBy(admin.firestore.FieldPath.documentId())
      .select(...fields)
      .limit(PAGE_SIZE);
    if (cursor) query = query.startAfter(cursor);
    const snap = await query.get();
    for (const doc of snap.docs) { visit(doc); total += 1; }
    if (snap.size < PAGE_SIZE) break;
    cursor = snap.docs[snap.docs.length - 1];
  }
  return total;
}

const users = new Map();
const states = new Map();
const referralCounts = new Map();
let userDocsRead = 0, stateDocsRead = 0, referralDocsRead = 0;
const log = { log() {}, warn() {}, error() {} };
const engine = createAchievements({ db, creditCoinsTx, log, increment: (n) => admin.firestore.FieldValue.increment(n) });
const defs = (await engine.loadDefinitions({ force: true })).filter((def) =>
  metricSet.has(def.requirement?.metric) && def.enabled !== false && !def.archived
);

try {
  userDocsRead = await scanCollection("users", [
    "createdAt", "followingCount", "likesCount", "coinBalance", "coinLedgerTip", "coinLedgerTipBalance",
    "coinRestricted", "coinRestrictedUntil",
  ], (doc) => {
    if (String(doc.id).startsWith("guest_")) return;
    users.set(doc.id, doc.data() || {});
  });
  stateDocsRead = await scanCollection("achievementStates", [
    "progress", "unlocked", "revoked", "totalXP", "level", "unlockedCount", "featuredBadgeId",
    "weekKey", "weekXP", "monthKey", "monthXP", "xpHistory", "events", "createdAt", "updatedAt",
  ], (doc) => states.set(doc.id, doc.data() || {}));
  referralDocsRead = await scanCollection("referrals", ["referrerUid"], (doc) => {
    const uid = String((doc.data() || {}).referrerUid || "");
    if (uid && users.has(uid)) referralCounts.set(uid, (referralCounts.get(uid) || 0) + 1);
  });

  const now = Date.now();
  const plans = [];
  const byAchievement = new Map();
  let projectedAwards = 0, projectedXP = 0, projectedCoins = 0, coinRecipients = 0, walletProblems = 0;
  for (const [uid, user] of users) {
    const current = states.get(uid) || null;
    const history = historicalProgressFromProfile(user, referralCounts.get(uid) || 0, now);
    const progress = mergeHistoricalProgress(current?.progress, history);
    const unlocked = current?.unlocked || {};
    const revoked = current?.revoked || {};
    const awards = defs.filter((def) => !unlocked[def.id] && !revoked[def.id] && isUnlockable(progress, def));
    const progressChanged = HISTORICAL_METRICS.some((metric) => Number(progress[metric]) !== Number(current?.progress?.[metric] || 0));
    if (!progressChanged && !awards.length) continue;
    const xp = awards.reduce((sum, def) => sum + int(def.xpReward), 0);
    const coins = awards.reduce((sum, def) => sum + int(def.coinReward), 0);
    plans.push({ uid, history, awards, xp, coins });
    projectedAwards += awards.length;
    projectedXP += xp;
    projectedCoins += coins;
    if (coins > 0) {
      coinRecipients += 1;
      const userData = user || {};
      if (coinLedgerMismatch(userData) || restricted(userData)) walletProblems += 1;
    }
    for (const def of awards) byAchievement.set(def.id, (byAchievement.get(def.id) || 0) + 1);
  }

  const report = {
    mode: has("--apply") ? "apply" : "dry-run",
    historicalMetrics: HISTORICAL_METRICS,
    collectionDocumentsRead: { users: userDocsRead, achievementStates: stateDocsRead, referrals: referralDocsRead },
    eligibleProfiles: users.size,
    existingAchievementStates: states.size,
    referrersWithSuccessfulSignups: referralCounts.size,
    profilesNeedingProgressSync: plans.length,
    plannedNewAchievements: projectedAwards,
    plannedXP: projectedXP,
    plannedCoins: projectedCoins,
    plannedCoinRecipients: coinRecipients,
    recipientsWithRestrictedOrMismatchedWallets: walletProblems,
    achievementsById: Object.fromEntries([...byAchievement].sort(([a], [b]) => a.localeCompare(b))),
  };
  console.log(JSON.stringify(report, null, 2));

  if (!has("--apply")) {
    console.log("No writes performed. Apply requires the exact preview totals via --expect-awards, --expect-xp, and --expect-coins.");
  } else {
    const expected = {
      awards: Number(value("--expect-awards")),
      xp: Number(value("--expect-xp")),
      coins: Number(value("--expect-coins")),
    };
    if (expected.awards !== projectedAwards || expected.xp !== projectedXP || expected.coins !== projectedCoins || walletProblems > 0) {
      console.error("Refusing to write: preview totals changed, a wallet needs review, or exact expected totals were not supplied.");
      process.exitCode = 2;
    } else {
      let actualAwards = 0, actualXP = 0, actualCoins = 0, processedProfiles = 0;
      const actualById = {};
      for (let i = 0; i < plans.length; i++) {
        const plan = plans[i];
        const result = await engine.reconcileHistoricalProgress(plan.uid, plan.history);
        const unlocked = Array.isArray(result?.unlocked) ? result.unlocked : [];
        processedProfiles += 1;
        for (const item of unlocked) {
          actualAwards += 1;
          actualXP += int(item.xp);
          actualCoins += int(item.coins);
          actualById[item.id] = (actualById[item.id] || 0) + 1;
        }
        if ((i + 1) % 25 === 0 || i + 1 === plans.length) console.log(`Processed ${i + 1}/${plans.length} planned profiles.`);
      }
      const applied = { processedProfiles, actualAwards, actualXP, actualCoins, achievementsById: actualById };
      console.log(JSON.stringify({ applied }, null, 2));
      if (actualAwards !== expected.awards || actualXP !== expected.xp || actualCoins !== expected.coins) {
        console.error("The idempotent backfill completed, but actual reward totals differed from the preflight.");
        process.exitCode = 3;
      }
    }
  }
} finally {
  await admin.app().delete();
}
