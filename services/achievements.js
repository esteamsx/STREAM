import {
  DEFAULT_ACHIEVEMENTS, METRICS, CATEGORIES, RARITY_ORDER, MAX_UNLOCK_TARGET,
  levelForXp, isUnlockable, progressValue,
} from "../public/achievements-defs.js";
import { ICON_KEYS } from "../public/achievement-badges.js";

const STATE_COLLECTION = "achievementStates";
const DEFS_COLLECTION = "achievements";
const META_COLLECTION = "achievementMeta";
const AUDIT_COLLECTION = "achievementAudit";
const BADGE_COLLECTION = "achievementBadges";
const COUNTS_DOC = "counts";
const MIGRATION_DOC = "migration";
const DEFS_TTL_MS = 30 * 60 * 1000;
const STATE_TTL_MS = 5 * 60 * 1000;
const STATE_CACHE_MAX = 3000;
const BOARD_TTL_MS = 60 * 1000;
const DAY_MS = 86_400_000;
const LAGOS_OFFSET_MS = 3_600_000; // Africa/Lagos is UTC+1 all year, no daylight saving
const MAX_EVENTS = 40;
const MAX_XP_HISTORY = 20;
const TOAST_TTL_MS = 15 * 60 * 1000;
const isGuest = (uid) => String(uid || "").startsWith("guest_");
const isMissingCompositeIndex = (err) => {
  const code = String(err && err.code || "").toLowerCase();
  return (code === "9" || code.includes("failed-precondition")) && /index/i.test(String(err && err.message || ""));
};
export const HISTORICAL_METRICS = Object.freeze(["loginCount", "accountAgeDays", "following", "likesReceived", "referrals"]);

// Nigeria local calendar date (YYYY-MM-DD) for any timestamp.
export const lagosDay = (ts) => new Date(Number(ts) + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
const dayIndex = (day) => Math.floor(Date.parse(day + "T00:00:00Z") / DAY_MS);
export const lagosMonthKey = (ts) => lagosDay(ts).slice(0, 7);
// Weeks run Monday to Sunday in Nigerian time and are keyed by their Monday.
export function lagosWeekKey(ts) {
  const idx = dayIndex(lagosDay(ts));
  const mondayIdx = idx - ((idx + 3) % 7); // 1970-01-01 was a Thursday
  return new Date(mondayIdx * DAY_MS).toISOString().slice(0, 10);
}

const emptyProgress = () => ({
  chessPlayed: 0, chessWins: 0, chessBestStreak: 0, chessStreak: 0,
  gamesPlayed: 0, gamesWins: 0, gamesBestStreak: 0, gamesStreak: 0,
  gameKinds: 0, kinds: [], multiplayerPlayed: 0,
  loginCount: 0, loginBestStreak: 0, loginStreak: 0, loginLastDay: "", accountAgeDays: 0,
  following: 0, likesReceived: 0, referrals: 0,
});

const newState = (uid) => ({
  uid, totalXP: 0, level: 1, unlockedCount: 0, featuredBadgeId: "",
  unlocked: {}, revoked: {}, progress: emptyProgress(), events: [], xpHistory: [],
  weekKey: "", weekXP: 0, monthKey: "", monthXP: 0, createdAt: 0, updatedAt: 0,
});

const int = (v, min, max, fallback) => {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const timestampMs = (value) => {
  if (value && typeof value.toMillis === "function") return Number(value.toMillis()) || 0;
  if (value && typeof value.toDate === "function") return Number(value.toDate().getTime()) || 0;
  if (typeof value === "string" && !/^\d+(?:\.\d+)?$/.test(value)) return Date.parse(value) || 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n < 100_000_000_000 ? n * 1000 : n;
};

export function historicalProgressFromProfile(user = {}, referralCount = 0, ts = Date.now()) {
  const createdAt = timestampMs(user.createdAt);
  return {
    loginCount: 1,
    accountAgeDays: createdAt && ts >= createdAt ? Math.floor((ts - createdAt) / DAY_MS) : 0,
    following: int(user.followingCount, 0, 1_000_000, 0),
    likesReceived: int(user.likesCount, 0, 1_000_000, 0),
    referrals: int(referralCount, 0, 1_000_000, 0),
  };
}

export function mergeHistoricalProgress(progressIn, history = {}) {
  const p = { ...emptyProgress(), ...(progressIn || {}) };
  for (const metric of HISTORICAL_METRICS) {
    p[metric] = Math.max(int(p[metric], 0, 1_000_000, 0), int(history[metric], 0, 1_000_000, 0));
  }
  return p;
}

// Applies one verified event to a player's progress counters. Pure.
export function applyEventToProgress(progressIn, event, { seeded = false } = {}) {
  const p = { ...emptyProgress(), ...(progressIn || {}) };
  p.kinds = Array.isArray(p.kinds) ? [...p.kinds] : [];
  if (event.type === "game") {
    const kind = String(event.kind || "");
    const win = event.outcome === "win";
    const chess = kind === "chess";
    if (!seeded) {
      p.gamesPlayed += 1;
      p.multiplayerPlayed += 1;
      if (win) p.gamesWins += 1;
      if (chess) { p.chessPlayed += 1; if (win) p.chessWins += 1; }
    }
    if (kind && !p.kinds.includes(kind)) p.kinds.push(kind);
    p.gameKinds = Math.max(p.gameKinds, p.kinds.length);
    p.gamesStreak = win ? p.gamesStreak + 1 : 0;
    p.gamesBestStreak = Math.max(p.gamesBestStreak, p.gamesStreak);
    if (chess) {
      p.chessStreak = win ? p.chessStreak + 1 : 0;
      p.chessBestStreak = Math.max(p.chessBestStreak, p.chessStreak);
    }
  } else if (event.type === "login") {
    const priorAge = p.accountAgeDays;
    const createdAt = timestampMs(event.createdAt), loginAt = timestampMs(event.ts);
    if (createdAt > 0 && loginAt >= createdAt) {
      p.accountAgeDays = Math.max(p.accountAgeDays, Math.floor((loginAt - createdAt) / DAY_MS));
    }
    if (p.loginLastDay === event.day) return { progress: p, changed: p.accountAgeDays !== priorAge };
    p.loginCount += 1;
    p.loginStreak = p.loginLastDay && dayIndex(event.day) - dayIndex(p.loginLastDay) === 1 ? p.loginStreak + 1 : 1;
    p.loginBestStreak = Math.max(p.loginBestStreak, p.loginStreak);
    p.loginLastDay = event.day;
  } else if (event.type === "follow") {
    const next = Math.max(p.following, int(event.following, 0, 1_000_000, 0));
    if (next === p.following) return { progress: p, changed: false };
    p.following = next;
  } else if (event.type === "like") {
    const next = Math.max(0, p.likesReceived + int(event.delta, -1, 1, 0));
    if (next === p.likesReceived) return { progress: p, changed: false };
    p.likesReceived = next;
  } else if (event.type === "referral") {
    const next = Math.max(p.referrals, int(event.count, 0, 1_000_000, 0));
    if (next === p.referrals) return { progress: p, changed: false };
    p.referrals = next;
  } else if (event.type !== "seed") {
    return { progress: p, changed: false };
  }
  return { progress: p, changed: true };
}

export function validateDefinition(input, { existingIds = new Set(), existing = null, editing = false } = {}) {
  const errors = [];
  const id = String(input.id || "").trim();
  if (!/^[a-z0-9_]{3,48}$/.test(id)) errors.push("ID must be 3-48 characters: lowercase letters, numbers and underscores.");
  if (!editing && existingIds.has(id)) errors.push("An achievement with this ID already exists.");
  const name = String(input.name || "").trim();
  if (name.length < 2 || name.length > 60) errors.push("Name must be 2-60 characters.");
  const description = String(input.description || "").trim();
  if (description.length < 3 || description.length > 160) errors.push("Description must be 3-160 characters.");
  if (!CATEGORIES[input.category]) errors.push("Choose a valid category.");
  if (!RARITY_ORDER.includes(input.rarity)) errors.push("Choose a valid rarity.");
  const metric = input.requirement && input.requirement.metric;
  if (!METRICS[metric]) errors.push("Choose a valid requirement type.");
  const target = Math.floor(Number(input.requirement && input.requirement.target));
  if (!Number.isFinite(target) || target < 1 || target > MAX_UNLOCK_TARGET) errors.push(`Requirement target must be 1-${MAX_UNLOCK_TARGET}.`);
  const xpReward = Math.floor(Number(input.xpReward));
  if (!Number.isFinite(xpReward) || xpReward < 0 || xpReward > 10000) errors.push("XP reward must be 0-10000.");
  const coinReward = Math.floor(Number(input.coinReward));
  if (!Number.isFinite(coinReward) || coinReward < 0 || coinReward > 500) errors.push("Coin reward must be 0-500.");
  const icon = ICON_KEYS.includes(input.icon) ? input.icon : "star";
  if (errors.length) return { errors };
  const base = existing || {};
  return {
    errors: [],
    def: {
      id, name, description, category: input.category, rarity: input.rarity, icon,
      requirement: { metric, target },
      xpReward, coinReward,
      enabled: input.enabled !== false,
      order: int(input.order, 0, 100000, base.order || 1000),
      badgeUrl: typeof base.badgeUrl === "string" ? base.badgeUrl : "",
      builtin: !!base.builtin,
    },
  };
}

export function createAchievements({
  db, now = () => Date.now(), log = console,
  addNotification = null, creditCoinsTx = null, historyProvider = null,
  increment = null, onStateChange = null,
} = {}) {
  const stateRef = (uid) => db.collection(STATE_COLLECTION).doc(String(uid));
  const countsRef = () => db.collection(META_COLLECTION).doc(COUNTS_DOC);
  const toasts = new Map();
  let defsCache = null;
  let defsInflight = null;
  let defsGeneration = 0;
  const stateCache = new Map();
  const boardCache = new Map();

  // ---- definitions: code defaults + admin overrides, cached --------------
  async function loadDefinitions({ force = false } = {}) {
    if (!force && defsCache && now() - defsCache.at < DEFS_TTL_MS) return defsCache.list;
    if (!force && defsInflight) return defsInflight;
    const pending = readDefinitions().finally(() => { if (defsInflight === pending) defsInflight = null; });
    if (!force) defsInflight = pending;
    return pending;
  }

  async function readDefinitions() {
    const generation = defsGeneration;
    const byId = new Map(DEFAULT_ACHIEVEMENTS.map((d) => [d.id, { ...d, requirement: { ...d.requirement } }]));
    if (db) {
      try {
        const snap = await db.collection(DEFS_COLLECTION).get();
        for (const doc of snap.docs) {
          const data = doc.data() || {};
          if (!data.requirement || !data.name) continue;
          byId.set(doc.id, { ...(byId.get(doc.id) || {}), ...data, id: doc.id });
        }
      } catch (err) {
        log.error("[achievements] definitions read failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
        if (defsCache) return defsCache.list;
      }
    }
    const list = [...byId.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
    if (generation === defsGeneration) defsCache = { at: now(), list };
    return list;
  }
  const invalidateDefinitions = () => { defsGeneration += 1; defsCache = null; defsInflight = null; boardCache.clear(); };

  function rememberState(uid, state) {
    if (stateCache.size >= STATE_CACHE_MAX) stateCache.clear();
    stateCache.set(uid, { at: now(), state });
  }
  function cachedState(uid) {
    const hit = stateCache.get(uid);
    return hit && now() - hit.at < STATE_TTL_MS ? hit : null;
  }
  function stateChanged(uid) {
    stateCache.delete(uid);
    if (onStateChange) onStateChange(uid);
  }
  function bumpCounts(tx, ids, countsSnap, ts) {
    if (increment) {
      const counts = {};
      for (const id of ids) counts[id] = increment(1);
      tx.set(countsRef(), { counts, updatedAt: ts }, { merge: true });
      return;
    }
    const counts = { ...((countsSnap.exists && countsSnap.data().counts) || {}) };
    for (const id of ids) counts[id] = (Number(counts[id]) || 0) + 1;
    tx.set(countsRef(), { counts, updatedAt: ts });
  }
  async function flushCounts(tally, ts) {
    if (!tally.size) return;
    const counts = {};
    for (const [id, n] of tally) counts[id] = increment(n);
    await countsRef().set({ counts, updatedAt: ts }, { merge: true });
  }
  const definitionMap = async () => new Map((await loadDefinitions()).map((d) => [d.id, d]));

  // ---- the event pipeline -------------------------------------------------
  function evaluate(state, defs, ts, metricFilter = null) {
    const unlocks = [];
    let xpGained = 0;
    for (const def of defs) {
      if (def.enabled === false || def.archived) continue;
      if (metricFilter && !metricFilter.has(def.requirement && def.requirement.metric)) continue;
      if (state.unlocked[def.id] || state.revoked[def.id]) continue;
      if (!isUnlockable(state.progress, def)) continue;
      const xp = int(def.xpReward, 0, 10000, 0);
      const coins = int(def.coinReward, 0, 500, 0);
      unlocks.push({ def, xp, coins });
      xpGained += xp;
    }
    return { unlocks, xpGained };
  }

  function credit(state, { unlocks, xpGained }, ts, src, coinsPaid) {
    const wk = lagosWeekKey(ts), mk = lagosMonthKey(ts);
    for (const u of unlocks) {
      state.unlocked[u.def.id] = { at: ts, xp: u.xp, coins: coinsPaid.get(u.def.id) || 0, src };
      state.xpHistory.push({ id: u.def.id, xp: u.xp, at: ts, why: "unlock" });
    }
    state.xpHistory = state.xpHistory.slice(-MAX_XP_HISTORY);
    state.unlockedCount = Object.keys(state.unlocked).length;
    state.totalXP += xpGained;
    if (state.weekKey !== wk) { state.weekKey = wk; state.weekXP = 0; }
    if (state.monthKey !== mk) { state.monthKey = mk; state.monthXP = 0; }
    state.weekXP += xpGained;
    state.monthXP += xpGained;
    state.level = levelForXp(state.totalXP);
  }

  async function processEvent(uid, event, { tally = null } = {}) {
    uid = String(uid || "");
    if (!db || !uid || isGuest(uid) || !event || !event.id || typeof event.type !== "string") return { skipped: "invalid" };
    if (event.type === "login") {
      const hit = cachedState(uid);
      if (hit && hit.state && hit.state.progress && hit.state.progress.loginLastDay === event.day) return { skipped: "unchanged" };
    }
    const defs = await loadDefinitions();
    const ts = now();
    let seen;
    const outcome = await db.runTransaction(async (tx) => {
      seen = undefined;
      const snap = await tx.get(stateRef(uid));
      let state = snap.exists ? { ...newState(uid), ...snap.data() } : null;
      if (state && Array.isArray(state.events) && state.events.includes(event.id) && event.type !== "login") return { skipped: "duplicate" };
      let seeded = false;
      if (!state) {
        state = newState(uid);
        state.createdAt = ts;
        const history = historyProvider ? await historyProvider(uid, event) : null;
        if (history) { state.progress = { ...state.progress, ...history }; seeded = true; }
      } else if (event.type === "seed") {
        return { skipped: "exists" };
      }
      state.unlocked = { ...(state.unlocked || {}) };
      state.revoked = { ...(state.revoked || {}) };
      state.events = Array.isArray(state.events) ? [...state.events] : [];
      state.xpHistory = Array.isArray(state.xpHistory) ? [...state.xpHistory] : [];
      const applied = applyEventToProgress(state.progress, event, { seeded: seeded && event.type === "game" });
      state.progress = applied.progress;
      const result = evaluate(state, defs, ts);
      if (event.type === "seed" && !result.unlocks.length) return { skipped: "nothing" };
      if (!applied.changed && !result.unlocks.length && !seeded) {
        if (snap.exists) seen = state;
        return { skipped: "unchanged" };
      }

      const levelBefore = state.level;
      const coinsPaid = new Map();
      const totalCoins = result.unlocks.reduce((sum, u) => sum + u.coins, 0);
      const userRef = totalCoins > 0 && creditCoinsTx ? db.collection("users").doc(uid) : null;
      const userSnap = userRef ? await tx.get(userRef) : null;
      const countsSnap = result.unlocks.length && !increment ? await tx.get(countsRef()) : null;

      if (userRef && userSnap && userSnap.exists) {
        // One credit per transaction keeps the signed coin ledger chain intact.
        const withCoins = result.unlocks.filter((u) => u.coins > 0);
        if (creditCoinsTx(tx, userRef, { ...(userSnap.data() || {}) }, totalCoins, { achievementIds: withCoins.map((u) => u.def.id).join(",") })) {
          for (const u of withCoins) coinsPaid.set(u.def.id, u.coins);
        }
      }
      credit(state, result, ts, "auto", coinsPaid);
      state.events.push(String(event.id));
      state.events = state.events.slice(-MAX_EVENTS);
      state.updatedAt = ts;
      tx.set(stateRef(uid), state);
      if (result.unlocks.length && !(tally && increment)) bumpCounts(tx, result.unlocks.map((u) => u.def.id), countsSnap, ts);
      seen = state;
      return { unlocked: result.unlocks.map((u) => ({ id: u.def.id, xp: u.xp, coins: coinsPaid.get(u.def.id) || 0 })), level: { from: levelBefore, to: state.level }, totalXP: state.totalXP, seeded };
    });
    if (outcome && outcome.unlocked) {
      stateChanged(uid);
      if (tally && increment) for (const u of outcome.unlocked) tally.set(u.id, (tally.get(u.id) || 0) + 1);
    }
    if (seen) rememberState(uid, seen);
    if (outcome && outcome.unlocked && outcome.unlocked.length) await announce(uid, outcome, defs);
    return outcome;
  }

  async function reconcileHistoricalProgress(uid, history, { notify = false } = {}) {
    uid = String(uid || "");
    if (!db || !uid || isGuest(uid)) return { skipped: "invalid" };
    const defs = await loadDefinitions();
    const ts = now();
    const metricFilter = new Set(HISTORICAL_METRICS);
    const outcome = await db.runTransaction(async (tx) => {
      const snap = await tx.get(stateRef(uid));
      const state = snap.exists ? { ...newState(uid), ...snap.data() } : newState(uid);
      const priorProgress = (snap.exists && snap.data().progress) || {};
      state.unlocked = { ...(state.unlocked || {}) };
      state.revoked = { ...(state.revoked || {}) };
      state.xpHistory = Array.isArray(state.xpHistory) ? [...state.xpHistory] : [];
      state.progress = mergeHistoricalProgress(state.progress, history);
      const progressChanged = HISTORICAL_METRICS.some((metric) => Number(state.progress[metric]) !== Number(priorProgress[metric] || 0));
      const result = evaluate(state, defs, ts, metricFilter);
      if (!progressChanged && !result.unlocks.length) return { skipped: "unchanged", unlocked: [] };

      const levelBefore = state.level;
      const totalCoins = result.unlocks.reduce((sum, u) => sum + u.coins, 0);
      const userRef = totalCoins > 0 && creditCoinsTx ? db.collection("users").doc(uid) : null;
      const [countsSnap, userSnap] = await Promise.all([
        result.unlocks.length && !increment ? tx.get(countsRef()) : Promise.resolve(null),
        userRef ? tx.get(userRef) : Promise.resolve(null),
      ]);
      const coinsPaid = new Map();
      if (totalCoins > 0) {
        const credited = userRef && userSnap && userSnap.exists && creditCoinsTx(
          tx, userRef, { ...(userSnap.data() || {}) }, totalCoins,
          { achievementIds: result.unlocks.filter((u) => u.coins > 0).map((u) => u.def.id).join(","), source: "history" },
        );
        if (!credited) throw Object.assign(new Error("Historical achievement rewards could not be credited; no badges were changed for this account."), { code: "ACHIEVEMENT_REWARD_NOT_CREDITED" });
        for (const u of result.unlocks) if (u.coins > 0) coinsPaid.set(u.def.id, u.coins);
      }
      credit(state, result, ts, "history", coinsPaid);
      if (!snap.exists) state.createdAt = ts;
      state.updatedAt = ts;
      tx.set(stateRef(uid), state);
      if (result.unlocks.length) bumpCounts(tx, result.unlocks.map((u) => u.def.id), countsSnap, ts);
      return {
        updated: true, progressChanged,
        unlocked: result.unlocks.map((u) => ({ id: u.def.id, xp: u.xp, coins: coinsPaid.get(u.def.id) || 0 })),
        level: { from: levelBefore, to: state.level }, totalXP: state.totalXP,
      };
    });
    if (outcome && outcome.updated) stateChanged(uid);
    if (notify && outcome && outcome.unlocked && outcome.unlocked.length) await announce(uid, outcome, defs);
    return outcome;
  }

  // ---- notifications (once per unlock: only the winning transaction gets here)
  async function announce(uid, outcome, defs) {
    const byId = new Map(defs.map((d) => [d.id, d]));
    const list = outcome.unlocked.map((u) => ({ ...u, def: byId.get(u.id) })).filter((u) => u.def);
    const queue = toasts.get(uid) || [];
    for (const u of list) queue.push({ id: u.id, name: u.def.name, description: u.def.description, rarity: u.def.rarity, icon: u.def.icon, badgeUrl: u.def.badgeUrl || "", xp: u.xp, coins: u.coins, at: now() });
    if (queue.length) toasts.set(uid, queue.slice(-5));
    if (!addNotification) return;
    const send = (type, message, meta) => addNotification(uid, type, message, meta).catch((err) => log.error("[achievements] notification failed: " + String((err && (err.code || err.message)) || err).slice(0, 120)));
    if (list.length > 3) {
      const xp = list.reduce((s, u) => s + u.xp, 0), coins = list.reduce((s, u) => s + u.coins, 0);
      await send("achievement", `${list.length} achievements unlocked from your history! +${xp} XP${coins ? `, +${coins} coins` : ""}`, { id: list[0].id, rarity: list[0].def.rarity, icon: list[0].def.icon, count: list.length, xp, coins, actionUrl: "/achievements" });
    } else {
      for (const u of list) {
        const parts = [`+${u.xp} XP`];
        if (u.coins) parts.push(`+${u.coins} coins`);
        await send("achievement", `Achievement unlocked: ${u.def.name}. ${u.def.description} ${parts.join(", ")}`, { id: u.id, rarity: u.def.rarity, icon: u.def.icon, badgeUrl: u.def.badgeUrl || "", xp: u.xp, coins: u.coins, actionUrl: "/achievements" });
      }
    }
    if (outcome.level && outcome.level.to > outcome.level.from) {
      await send("level_up", `Level up! You reached level ${outcome.level.to}.`, { level: outcome.level.to, actionUrl: "/achievements" });
    }
  }

  function takeToasts(uid) {
    const list = toasts.get(String(uid));
    if (!list) return [];
    toasts.delete(String(uid));
    return list.filter((t) => now() - t.at < TOAST_TTL_MS);
  }

  // ---- event helpers used by the game, login, follow, like and referral hooks
  const onGameSettled = async ({ kind, gameId, players }) => {
    for (const p of players || []) {
      await processEvent(p.uid, { id: `game:${kind}:${gameId}`, type: "game", kind, outcome: p.outcome });
    }
  };
  const onLogin = (uid, { createdAt = 0 } = {}) => {
    const ts = now();
    return processEvent(uid, { id: `login:${lagosDay(ts)}`, type: "login", day: lagosDay(ts), ts, createdAt });
  };
  const onFollow = (uid, following) => processEvent(uid, { id: `follow:${following}:${Math.floor(now() / 1000)}`, type: "follow", following });
  const onLike = (uid, delta, likeKey) => processEvent(uid, { id: `like:${likeKey}:${delta}:${Math.floor(now() / 1000)}`, type: "like", delta });
  const onReferral = (uid, referredUid, count) => processEvent(uid, { id: `referral:${referredUid}`, type: "referral", count });
  const seedUser = (uid, options) => processEvent(uid, { id: "seed", type: "seed" }, options);

  // ---- reads ---------------------------------------------------------------
  async function getState(uid) {
    if (!db || !uid || isGuest(uid)) return null;
    const hit = cachedState(String(uid));
    if (hit) return hit.state;
    const snap = await stateRef(uid).get();
    const state = snap.exists ? { ...newState(uid), ...snap.data() } : null;
    rememberState(String(uid), state);
    return state;
  }

  async function setFeatured(uid, achievementId) {
    const id = achievementId == null || achievementId === "" ? "" : String(achievementId);
    const state = await getState(uid);
    if (id && (!state || !state.unlocked || !state.unlocked[id])) throw Object.assign(new Error("You can only feature a badge you have unlocked."), { status: 400 });
    if (!state) return { featuredBadgeId: "" };
    if ((state.featuredBadgeId || "") === id) return { featuredBadgeId: id };
    await stateRef(uid).set({ featuredBadgeId: id, updatedAt: now() }, { merge: true });
    stateChanged(String(uid));
    boardCache.clear();
    return { featuredBadgeId: id };
  }

  async function leaderboard({ type = "global", limit = 25 } = {}) {
    const size = [10, 25, 50, 100].includes(Number(limit)) ? Number(limit) : 25;
    const ts = now();
    const periodField = type === "weekly" ? "weekKey" : type === "monthly" ? "monthKey" : "";
    const periodKey = type === "weekly" ? lagosWeekKey(ts) : type === "monthly" ? lagosMonthKey(ts) : "";
    const key = `${type}:${size}:${periodKey}`;
    const hit = boardCache.get(key);
    if (hit && now() - hit.at < BOARD_TTL_MS) return hit.rows;
    let q = db.collection(STATE_COLLECTION);
    let field = "totalXP";
    if (type === "weekly") { q = q.where(periodField, "==", periodKey); field = "weekXP"; }
    else if (type === "monthly") { q = q.where(periodField, "==", periodKey); field = "monthXP"; }
    else if (type === "count") field = "unlockedCount";
    let docs;
    try {
      docs = (await q.orderBy(field, "desc").limit(size).get()).docs;
    } catch (err) {
      if (!periodField || !isMissingCompositeIndex(err)) throw err;
      // If the composite index is not active, query its single XP field, filter
      // the active period in memory, and cache the selected board as usual.
      const fallback = await db.collection(STATE_COLLECTION).where(field, ">", 0).orderBy(field, "desc").get();
      docs = fallback.docs
        .filter((doc) => (doc.data() || {})[periodField] === periodKey)
        .sort((a, b) => {
          const av = Number((a.data() || {})[field]) || 0;
          const bv = Number((b.data() || {})[field]) || 0;
          return bv - av || String((a.data() || {}).uid || a.id).localeCompare(String((b.data() || {}).uid || b.id));
        })
        .slice(0, size);
    }
    const rows = docs.map((d) => d.data()).filter((s) => Number(s[field]) > 0).map((s, i) => ({
      rank: i + 1, uid: s.uid, level: Number(s.level) || 1, totalXP: Number(s.totalXP) || 0,
      periodXP: type === "weekly" ? s.weekXP : type === "monthly" ? s.monthXP : undefined,
      unlockedCount: Number(s.unlockedCount) || 0, featuredBadgeId: s.featuredBadgeId || "",
    }));
    boardCache.set(key, { at: now(), rows });
    return rows;
  }

  // ---- admin ---------------------------------------------------------------
  async function writeAudit(entry) {
    const at = now();
    await db.collection(AUDIT_COLLECTION).doc(`${at}_${Math.random().toString(36).slice(2, 8)}`).set({ ...entry, at });
  }

  async function saveDefinition(input, { adminUid, creating }) {
    const defs = await loadDefinitions({ force: true });
    const ids = new Set(defs.map((d) => d.id));
    const existing = defs.find((d) => d.id === String(input.id || "").trim()) || null;
    if (!creating && !existing) throw Object.assign(new Error("Achievement not found."), { status: 404 });
    const checked = validateDefinition(input, { existingIds: ids, existing, editing: !creating });
    if (checked.errors.length) throw Object.assign(new Error(checked.errors[0]), { status: 400, errors: checked.errors });
    const dup = defs.find((d) => d.id !== checked.def.id && !d.archived && d.category === checked.def.category && d.name.toLowerCase() === checked.def.name.toLowerCase());
    if (dup) throw Object.assign(new Error("Another achievement in this category already has that name."), { status: 409 });
    const doc = { ...checked.def, archived: false, updatedAt: now(), updatedBy: adminUid, ...(creating ? { createdAt: now(), createdBy: adminUid } : {}) };
    await db.collection(DEFS_COLLECTION).doc(doc.id).set(doc);
    await writeAudit({ action: creating ? "define" : "edit", admin: adminUid, achievementId: doc.id, reason: "", uid: "" });
    invalidateDefinitions();
    return doc;
  }

  async function archiveDefinition(id, adminUid) {
    const defs = await loadDefinitions({ force: true });
    const def = defs.find((d) => d.id === id);
    if (!def) throw Object.assign(new Error("Achievement not found."), { status: 404 });
    // Archiving never removes badges players already earned.
    await db.collection(DEFS_COLLECTION).doc(id).set({ ...def, enabled: false, archived: true, updatedAt: now(), updatedBy: adminUid });
    await writeAudit({ action: "archive", admin: adminUid, achievementId: id, reason: "", uid: "" });
    invalidateDefinitions();
    return { archived: true };
  }

  async function setBadgeArtwork(id, base64Png, adminUid) {
    const defs = await loadDefinitions({ force: true });
    const def = defs.find((d) => d.id === id);
    if (!def) throw Object.assign(new Error("Achievement not found."), { status: 404 });
    await db.collection(BADGE_COLLECTION).doc(id).set({ data: base64Png, updatedAt: now(), updatedBy: adminUid });
    const badgeUrl = `/api/achievements/badge/${id}?v=${now()}`;
    await db.collection(DEFS_COLLECTION).doc(id).set({ ...def, badgeUrl, updatedAt: now(), updatedBy: adminUid });
    await writeAudit({ action: "badge_art", admin: adminUid, achievementId: id, reason: "", uid: "" });
    invalidateDefinitions();
    return { badgeUrl };
  }

  async function getBadgeArtwork(id) {
    const snap = await db.collection(BADGE_COLLECTION).doc(String(id)).get();
    return snap.exists ? snap.data().data : null;
  }

  async function adminAward(adminUid, uid, achievementId, reason, { grantRewards = true } = {}) {
    const cleanReason = String(reason || "").trim().slice(0, 300);
    if (cleanReason.length < 3) throw Object.assign(new Error("A reason is required."), { status: 400 });
    const defs = await loadDefinitions({ force: true });
    const def = defs.find((d) => d.id === achievementId);
    if (!def) throw Object.assign(new Error("Achievement not found."), { status: 404 });
    if (isGuest(uid)) throw Object.assign(new Error("Guests cannot earn achievements."), { status: 400 });
    const ts = now();
    const outcome = await db.runTransaction(async (tx) => {
      const snap = await tx.get(stateRef(uid));
      const state = snap.exists ? { ...newState(uid), ...snap.data() } : newState(uid);
      if (!snap.exists) state.createdAt = ts;
      state.unlocked = { ...(state.unlocked || {}) };
      state.revoked = { ...(state.revoked || {}) };
      state.xpHistory = Array.isArray(state.xpHistory) ? [...state.xpHistory] : [];
      if (state.unlocked[def.id]) return { already: true };
      delete state.revoked[def.id];
      const xp = grantRewards ? int(def.xpReward, 0, 10000, 0) : 0;
      const coins = grantRewards ? int(def.coinReward, 0, 500, 0) : 0;
      const countsSnap = increment ? null : await tx.get(countsRef());
      const coinsPaid = new Map();
      if (coins > 0 && creditCoinsTx) {
        const userRef = db.collection("users").doc(uid);
        const userSnap = await tx.get(userRef);
        if (userSnap.exists && creditCoinsTx(tx, userRef, { ...(userSnap.data() || {}) }, coins, { achievementId: def.id, admin: adminUid })) coinsPaid.set(def.id, coins);
      }
      credit(state, { unlocks: [{ def, xp, coins }], xpGained: xp }, ts, "admin", coinsPaid);
      state.updatedAt = ts;
      tx.set(stateRef(uid), state);
      bumpCounts(tx, [def.id], countsSnap, ts);
      return { xp, coins: coinsPaid.get(def.id) || 0, level: state.level };
    });
    if (outcome.already) throw Object.assign(new Error("The player already has this achievement."), { status: 409 });
    stateChanged(uid);
    await writeAudit({ action: "award", admin: adminUid, uid, achievementId, reason: cleanReason, xp: outcome.xp, coins: outcome.coins });
    boardCache.clear();
    await announce(uid, { unlocked: [{ id: def.id, xp: outcome.xp, coins: outcome.coins }], level: { from: 0, to: 0 } }, defs);
    return outcome;
  }

  async function adminRevoke(adminUid, uid, achievementId, reason) {
    const cleanReason = String(reason || "").trim().slice(0, 300);
    if (cleanReason.length < 3) throw Object.assign(new Error("A reason is required."), { status: 400 });
    const ts = now();
    const outcome = await db.runTransaction(async (tx) => {
      const snap = await tx.get(stateRef(uid));
      if (!snap.exists) return { missing: true };
      const state = { ...newState(uid), ...snap.data() };
      const entry = state.unlocked && state.unlocked[achievementId];
      if (!entry) return { missing: true };
      state.unlocked = { ...state.unlocked };
      delete state.unlocked[achievementId];
      state.revoked = { ...(state.revoked || {}), [achievementId]: ts };
      const xp = int(entry.xp, 0, 10000, 0);
      state.totalXP = Math.max(0, state.totalXP - xp);
      if (state.weekKey === lagosWeekKey(ts)) state.weekXP = Math.max(0, state.weekXP - xp);
      if (state.monthKey === lagosMonthKey(ts)) state.monthXP = Math.max(0, state.monthXP - xp);
      state.unlockedCount = Object.keys(state.unlocked).length;
      state.level = levelForXp(state.totalXP);
      if (state.featuredBadgeId === achievementId) state.featuredBadgeId = "";
      state.xpHistory = [...(state.xpHistory || []), { id: achievementId, xp: -xp, at: ts, why: "revoke" }].slice(-MAX_XP_HISTORY);
      state.updatedAt = ts;
      const countsSnap = await tx.get(countsRef());
      tx.set(stateRef(uid), state);
      const counts = { ...((countsSnap.exists && countsSnap.data().counts) || {}) };
      counts[achievementId] = Math.max(0, (Number(counts[achievementId]) || 0) - 1);
      tx.set(countsRef(), { counts, updatedAt: ts });
      return { xp };
    });
    if (outcome.missing) throw Object.assign(new Error("The player does not have this achievement."), { status: 404 });
    stateChanged(uid);
    await writeAudit({ action: "revoke", admin: adminUid, uid, achievementId, reason: cleanReason, xp: -outcome.xp });
    boardCache.clear();
    return outcome;
  }

  async function adminStats() {
    const snap = await countsRef().get();
    return (snap.exists && snap.data().counts) || {};
  }

  async function recentAudit(limit = 25) {
    const snap = await db.collection(AUDIT_COLLECTION).orderBy("at", "desc").limit(Math.min(100, limit)).get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  // ---- historical migration: resumable, in small batches ---------------------
  async function migrateBatch({ limit = 25 } = {}) {
    const size = int(limit, 1, 50, 25);
    const metaRef = db.collection(META_COLLECTION).doc(MIGRATION_DOC);
    const meta = (await metaRef.get()).data() || {};
    if (meta.done) return { done: true, processed: meta.processed || 0, cursor: meta.cursor || "" };
    let q = db.collection("users").orderBy("__name__");
    if (meta.cursor) q = q.startAfter(meta.cursor);
    const snap = await q.limit(size).get();
    let seeded = 0, existing = 0;
    const tally = new Map();
    for (const doc of snap.docs) {
      try {
        const r = await seedUser(doc.id, { tally });
        if (r && r.skipped === "exists") existing += 1; else seeded += 1;
      } catch (err) {
        log.error("[achievements] migration failed for a user: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      }
    }
    if (increment) await flushCounts(tally, now());
    const cursor = snap.docs.length ? snap.docs[snap.docs.length - 1].id : meta.cursor || "";
    const done = snap.docs.length < size;
    const next = { cursor, done, processed: (meta.processed || 0) + snap.docs.length, updatedAt: now() };
    await metaRef.set(next);
    return { ...next, seeded, existing };
  }
  const migrationStatus = async () => (await db.collection(META_COLLECTION).doc(MIGRATION_DOC).get()).data() || { cursor: "", done: false, processed: 0 };
  const resetMigration = () => db.collection(META_COLLECTION).doc(MIGRATION_DOC).set({ cursor: "", done: false, processed: 0, updatedAt: now() });

  return {
    loadDefinitions, definitionMap, invalidateDefinitions, processEvent, getState, setFeatured, leaderboard, takeToasts,
    onGameSettled, onLogin, onFollow, onLike, onReferral, seedUser, reconcileHistoricalProgress,
    saveDefinition, archiveDefinition, setBadgeArtwork, getBadgeArtwork, adminAward, adminRevoke, adminStats, recentAudit,
    migrateBatch, migrationStatus, resetMigration, progressValue,
  };
}
