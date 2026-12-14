import { RATING_START, rateMatch, displayRating, roundRating, glickoRate, deriveRd } from "./player-rating.js";
import { leaderboardWritesForChessResult } from "./chess-leaderboard.js";
import { milestonesReached, tierForRating, DIAMOND_TIER_ID } from "../public/rating-tiers.js";

const COLLECTION = "playerStats";
const CHESS_CORRECTIONS = "chessRatingCorrections";
const DAY_MS = 24 * 60 * 60 * 1000;
const RATED_PAIR_LIMIT = 5;
const COUNTED_PAIR_LIMIT = 12;
export const MIN_COUNTED_CHESS_MOVES = 3;
const RECENT_KEEP = 12;
const GAME_KEYS = ["chess", "whot", "snakes", "ttt", "ludo"];

const ABORT_REASONS = {
  chess: { reasons: ["abandoned", "abandoned_both", "resign"], minLength: 6 },
  whot: { reasons: ["left", "timeout", "resign", "abandoned"], minLength: 6 },
  snakes: { reasons: ["left", "timeout", "resign", "abandoned"], minLength: 6 },
  ttt: { reasons: ["left", "timeout", "resign", "abandoned"], minLength: 3 },
  ludo: { reasons: ["left", "timeout", "resign", "resigned"], minLength: 6 },
};

export const isGuestUid = (uid) => String(uid || "").startsWith("guest_");

const emptyGame = () => ({ played: 0, wins: 0, losses: 0, draws: 0, rating: RATING_START, ratingChangePercent: null, ratedGames: 0, guestRating: RATING_START, drawStreak: 0, guestRatingState: "", pairs: {}, recent: [], rd: deriveRd(0), guestRd: deriveRd(0), lastRatedAt: 0 });

function cleanGame(g) {
  const e = emptyGame();
  if (!g || typeof g !== "object") return e;
  for (const k of ["played", "wins", "losses", "draws", "ratedGames"]) e[k] = Math.max(0, Math.floor(Number(g[k]) || 0));
  e.rating = Number.isFinite(Number(g.rating)) ? roundRating(Number(g.rating)) : RATING_START;
  e.ratingChangePercent = g.ratingChangePercent == null || !Number.isFinite(Number(g.ratingChangePercent)) ? null : Number(g.ratingChangePercent);
  e.guestRating = Number.isFinite(Number(g.guestRating)) ? roundRating(Number(g.guestRating)) : RATING_START;
  e.drawStreak = Math.max(0, Math.floor(Number(g.drawStreak) || 0));
  // Glicko rating deviation. Records saved before it existed get one worked out from how many rated games they have.
  e.rd = Number.isFinite(Number(g.rd)) && Number(g.rd) > 0 ? Number(g.rd) : deriveRd(e.ratedGames);
  e.guestRd = Number.isFinite(Number(g.guestRd)) && Number(g.guestRd) > 0 ? Number(g.guestRd) : deriveRd(e.ratedGames);
  e.lastRatedAt = Math.max(0, Math.floor(Number(g.lastRatedAt) || 0));
  e.guestRatingState = g.guestRatingState === "unrated_identity" ? g.guestRatingState : "";
  e.pairs = g.pairs && typeof g.pairs === "object" ? g.pairs : {};
  e.recent = Array.isArray(g.recent) ? g.recent.slice(-RECENT_KEEP) : [];
  return e;
}

function pruneStamps(list, t) {
  return (Array.isArray(list) ? list : []).filter((x) => t - Number(x) < DAY_MS);
}

export function classifyEnding(kind, reason, length) {
  const rule = ABORT_REASONS[kind];
  if (!rule) return "counted";
  if (rule.reasons.includes(String(reason || "")) && Number(length || 0) < rule.minLength) return "aborted";
  return "counted";
}

export function outcomesFromChess(game) {
  const winner = game.result ? game.result.winner : null;
  const outcome = (c) => (winner == null ? "draw" : winner === c ? "win" : "loss");
  const moves = Array.isArray(game.moves) ? game.moves : [];
  const movesByColor = { w: 0, b: 0 };
  let moveColorsKnown = true;
  for (const move of moves) {
    if (move && (move.color === "w" || move.color === "b")) movesByColor[move.color] += 1;
    else moveColorsKnown = false;
  }
  return {
    kind: "chess",
    gameId: game.id,
    reason: game.result ? game.result.reason : null,
    length: moves.length,
    movesByColor,
    moveColorsKnown,
    gameMode: String(game.gameMode || "quick"),
    friendly: game.friendly === true,
    players: ["w", "b"].map((color) => {
      const uid = game.players[color];
      const profile = game.profiles && game.profiles[uid] || {};
      const player = { uid, outcome: outcome(color) };
      if (profile.username || profile.name || profile.photo) player.profile = { username: profile.username || "", name: profile.name || "", photo: profile.photo || null };
      return player;
    }),
  };
}

export function outcomesFromSeats(kind, game) {
  const winner = game.result ? game.result.winner : null;
  const outcome = (p) => (winner == null ? "draw" : p.seat === winner ? "win" : "loss");
  return {
    kind,
    gameId: game.id,
    reason: game.result ? game.result.reason : null,
    length: Number(game.seq) || 0,
    players: game.players.map((p) => ({ uid: p.uid, outcome: outcome(p) })),
  };
}

export function outcomesFromLudo(game) {
  const winner = game.result ? game.result.winner : null;
  const outcome = (player) => (winner == null ? "draw" : player.color === winner ? "win" : "loss");
  return {
    kind: "ludo",
    gameId: game.id,
    reason: game.result ? game.result.reason : null,
    length: Number(game.seq) || 0,
    players: game.players.map((player) => ({ uid: player.uid, outcome: outcome(player) })),
  };
}

// Legacy fallback for profiles that predate the persistent overall rating.
// Returns the exact (unrounded) weighted average used before the global score
// began accumulating per-game rating changes.
export function overallRatingOf(games) {
  const source = games && typeof games === "object" ? games : {};
  let points = 0, rated = 0;
  for (const kind of GAME_KEYS) {
    const g = cleanGame(source[kind]);
    points += g.rating * g.ratedGames;
    rated += g.ratedGames;
  }
  return rated ? points / rated : RATING_START;
}

function overallRatingForDoc(doc) {
  const stored = doc && doc.overallRating;
  return stored != null && Number.isFinite(Number(stored))
    ? roundRating(Number(stored))
    : overallRatingOf(doc && doc.games);
}

// Decides which rating milestones a rating change awards. Pure, so the
// transaction can call it and the tests can exercise it directly.
//  - Tiers the player already held before this change are recorded silently
//    (this is how new players start in Iron and how existing players are
//    brought onto the milestone system without a burst of emails).
//  - Tiers crossed upward by this change are recorded and returned in
//    `unlocked` so they can be announced exactly once.
//  - Existing records are never removed or rewritten, so falling to a lower
//    tier keeps the history and regaining a tier cannot announce it again.
export function evaluateMilestones(existing, beforeRating, afterRating, at, source = {}) {
  const records = existing && typeof existing === "object" && !Array.isArray(existing) ? { ...existing } : {};
  const unlocked = [];
  let changed = false;
  for (const key of milestonesReached(beforeRating)) {
    if (records[key]) continue;
    records[key] = { at, rating: roundRating(beforeRating), silent: true };
    changed = true;
  }
  for (const key of milestonesReached(afterRating)) {
    if (records[key]) continue;
    records[key] = { at, rating: roundRating(afterRating), ...source };
    unlocked.push({ key, rating: roundRating(afterRating) });
    changed = true;
  }
  return { records, unlocked, changed };
}

export function createPlayerStats({ db = null, now = () => Date.now(), log = console, onMilestones = null, onSettled = null } = {}) {
  const refOf = (uid) => db.collection(COLLECTION).doc(String(uid));
  const guestAttributionTargets = new Map();

  async function guestAttributionTarget(username) {
    const key = String(username || "").trim().toLowerCase();
    if (!db || !key) return null;
    if (!guestAttributionTargets.has(key)) {
      const pending = db.collection("users").where("username", "==", key).limit(2).get()
        .then((snap) => snap.size === 1 ? { uid: snap.docs[0].id, profile: snap.docs[0].data() || {} } : null)
        .catch((error) => { guestAttributionTargets.delete(key); throw error; });
      guestAttributionTargets.set(key, pending);
    }
    return guestAttributionTargets.get(key);
  }

  // Runs after the transaction has committed. Fire and forget: the records are
  // already saved, and a slow email must never hold up a finished game.
  function announceMilestones(unlocks, context) {
    for (const [uid, list] of Object.entries(unlocks || {})) {
      if (!list || !list.length) continue;
      badgeCache.delete(String(uid));
      if (typeof onMilestones !== "function") continue;
      Promise.resolve()
        .then(() => onMilestones({ uid, unlocked: list, ...context }))
        .catch((err) => log.error("[player-stats] milestone handler failed: " + String((err && (err.code || err.message)) || err).slice(0, 120)));
    }
  }

  function needsGuestRecovery(doc, kind) {
    const g = cleanGame(doc && doc.games && doc.games[kind]);
    if (g.ratedGames || g.guestRatingState || !g.played || g.played > RATED_PAIR_LIMIT || g.wins !== g.played || g.losses || g.draws) return false;
    const pairs = Object.entries(g.pairs);
    const count = pairs.reduce((sum, [, stamps]) => sum + (Array.isArray(stamps) ? stamps.length : 0), 0);
    return pairs.length > 0 && count === g.played && pairs.every(([opponent]) => isGuestUid(opponent));
  }

  async function recoverGuestWinRating(uid, kind) {
    if (!db || !uid || isGuestUid(uid)) return null;
    return db.runTransaction(async (tx) => {
      const ref = refOf(uid);
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const doc = snap.data() || {};
      const games = doc.games && typeof doc.games === "object" ? { ...doc.games } : {};
      const g = cleanGame(games[kind]);
      const pairEntries = Object.entries(g.pairs);
      const pairCount = pairEntries.reduce((sum, [, stamps]) => sum + (Array.isArray(stamps) ? stamps.length : 0), 0);
      // Before guest games were rated, their outcome counters and opponent IDs
      // were retained, but not per-result outcomes. Recover only the unambiguous
      // all-win case, with a small enough opponent history to have been rated.
      if (g.ratedGames || g.guestRatingState || !g.played || g.played > RATED_PAIR_LIMIT || g.wins !== g.played || g.losses || g.draws ||
          pairCount !== g.played || !pairEntries.length || pairEntries.some(([opponent]) => !isGuestUid(opponent))) return null;
      let rating = RATING_START;
      let ratedGames = 0;
      const guestRatings = new Map();
      for (const [, stamps] of pairEntries) {
        for (let i = 0; i < stamps.length; i++) {
          const opponent = pairEntries.find(([, list]) => list === stamps)?.[0];
          const opponentRating = guestRatings.get(opponent) ?? RATING_START;
          const change = rateMatch([{ uid, rating, ratedGames, outcome: "win" }, { uid: opponent, rating: opponentRating, ratedGames: 0, outcome: "loss" }]);
          rating = change.get(uid).after;
          guestRatings.set(opponent, change.get(opponent).after);
          ratedGames += 1;
        }
      }
      const previousRating = g.rating;
      g.rating = rating;
      g.ratedGames = ratedGames;
      games[kind] = g;
      const overallRating = roundRating(overallRatingForDoc(doc) + (g.rating - previousRating));
      tx.set(ref, { ...doc, games, overallRating, updatedAt: now() });
      return g;
    });
  }

  async function recordResult(result) {
    if (!db) return { skipped: "no_db" };
    const kind = result.kind;
    if (!GAME_KEYS.includes(kind)) return { skipped: "bad_kind" };
    if (typeof result.gameId !== "string" || !result.gameId.trim() || result.gameId.length > 128) return { skipped: "bad_game_id" };
    const players = (result.players || []).filter((p) => p && p.uid);
    if (players.length < 2) return { skipped: "few_players" };
    if (new Set(players.map((p) => p.uid)).size !== players.length) return { skipped: "same_player" };
    if (players.some((player) => !["win", "loss", "draw"].includes(player.outcome))) return { skipped: "bad_outcome" };
    if (kind === "chess" && (players.length !== 2 || !(
      (players[0].outcome === "draw" && players[1].outcome === "draw") ||
      (players[0].outcome === "win" && players[1].outcome === "loss") ||
      (players[0].outcome === "loss" && players[1].outcome === "win")
    ))) return { skipped: "bad_outcome" };
    if (result.friendly === true) return { skipped: "friendly" };
    if (classifyEnding(kind, result.reason, result.length) === "aborted") return { skipped: "aborted" };
    if (kind === "chess" && result.moveColorsKnown === true) {
      const movesByColor = result.movesByColor || {};
      if (Number(movesByColor.w) < MIN_COUNTED_CHESS_MOVES || Number(movesByColor.b) < MIN_COUNTED_CHESS_MOVES) {
        return { skipped: "minimum_moves" };
      }
    }
    const t = now();
    return db.runTransaction(async (tx) => {
      const refs = players.map((p) => refOf(p.uid));
      const snaps = await Promise.all(refs.map((r) => tx.get(r)));
      const docs = snaps.map((s) => (s.exists ? s.data() || {} : {}));
      const entries = players.map((p, i) => {
        const games = docs[i].games && typeof docs[i].games === "object" ? { ...docs[i].games } : {};
        const g = cleanGame(games[kind]);
        const overallRating = overallRatingForDoc(docs[i]);
        return { uid: p.uid, outcome: p.outcome, games, g, doc: docs[i], beforeOverall: overallRating, overallRating };
      });
      if (entries.some((e) => e.g.recent.includes(result.gameId))) return { skipped: "duplicate" };
      let counted = true;
      // A non-friendly match with a registered player is rated in every game, even when
      // the opponent is a guest; guests use their per-link guestRating baseline.
      // Matches between guests only stay unrated.
      let rated = entries.some((e) => !isGuestUid(e.uid));
      for (const a of entries) {
        for (const b of entries) {
          if (a === b) continue;
          const stamps = pruneStamps(a.g.pairs[b.uid], t);
          if (stamps.length >= COUNTED_PAIR_LIMIT) counted = false;
          if (stamps.length >= RATED_PAIR_LIMIT) rated = false;
        }
      }
      if (!counted) return { skipped: "pair_limit" };
      const ratingInputs = entries.map((e) => ({ uid: e.uid, rating: isGuestUid(e.uid) ? e.g.guestRating : e.g.rating, rd: isGuestUid(e.uid) ? e.g.guestRd : e.g.rd, lastRatedAt: e.g.lastRatedAt, ratedGames: e.g.ratedGames, outcome: e.outcome }));
      // Chess uses Glicko (rating deviation, no per-mode or fixed amounts). The other games keep their existing calculation.
      const glicko = rated && kind === "chess" && ratingInputs.length === 2;
      const rating = !rated ? null : glicko ? glickoRate(ratingInputs[0], ratingInputs[1], t) : rateMatch(ratingInputs, {
        deltaMultiplier: Number.isFinite(Number(result.ratingMultiplier)) ? Number(result.ratingMultiplier) : 1,
      });
      const recordedRatings = {};
      for (const e of entries) {
        e.g.played += 1;
        if (e.outcome === "win") e.g.wins += 1;
        else if (e.outcome === "loss") e.g.losses += 1;
        else e.g.draws += 1;
        if (rating) {
          const change = rating.get(e.uid);
          if (glicko) { if (isGuestUid(e.uid)) e.g.guestRd = change.rd; else e.g.rd = change.rd; e.g.lastRatedAt = t; }
          if (isGuestUid(e.uid)) {
            e.g.guestRating = rating.get(e.uid).after;
            e.g.ratedGames += 1;
          } else {
            const previousRating = e.g.rating;
            e.g.rating = roundRating(rating.get(e.uid).after);
            e.overallRating = roundRating(e.overallRating + (e.g.rating - previousRating));
            e.g.ratedGames += 1;
            const matchChangePercent = previousRating > 0 ? ((e.g.rating - previousRating) / previousRating) * 100 : 0;
            const accumulatedChangePercent = Number.isFinite(e.g.ratingChangePercent) ? e.g.ratingChangePercent : 0;
            e.g.ratingChangePercent = accumulatedChangePercent + matchChangePercent;
            recordedRatings[e.uid] = e.g.rating;
          }
        }
        if (!rating && entries.some((player) => isGuestUid(player.uid)) && !isGuestUid(e.uid)) e.g.guestRatingState = "unrated_identity";
        const pairs = {};
        for (const o of entries) {
          if (o === e) continue;
          pairs[o.uid] = pruneStamps(e.g.pairs[o.uid], t).concat([t]);
        }
        for (const [uid, list] of Object.entries(e.g.pairs)) {
          if (pairs[uid]) continue;
          const kept = pruneStamps(list, t);
          if (kept.length) pairs[uid] = kept;
        }
        e.g.pairs = pairs;
        e.g.recent = e.g.recent.concat([String(result.gameId)]).slice(-RECENT_KEEP);
        e.games[kind] = e.g;
      }
      if (kind === "chess") {
        const leaderboardWrites = await leaderboardWritesForChessResult(db, tx, entries, players, t);
        leaderboardWrites.forEach(({ ref, data }) => tx.set(ref, data));
      }
      // Milestones are decided here, inside the same transaction that commits
      // the rating, so a retried or duplicated result can never award twice.
      const unlocks = {};
      const milestoneDocs = new Map();
      if (rating) {
        for (const e of entries) {
          if (isGuestUid(e.uid)) continue;
          const verdict = evaluateMilestones(e.doc.ratingMilestones, e.beforeOverall, e.overallRating, t, { game: kind });
          if (!verdict.changed) continue;
          milestoneDocs.set(e.uid, verdict.records);
          if (verdict.unlocked.length) unlocks[e.uid] = verdict.unlocked;
        }
      }
      entries.forEach((e, i) => {
        const extra = milestoneDocs.has(e.uid) ? { ratingMilestones: milestoneDocs.get(e.uid) } : {};
        const overall = rating && !isGuestUid(e.uid) ? { overallRating: e.overallRating } : {};
        tx.set(refs[i], { ...e.doc, games: e.games, ...overall, ...extra, updatedAt: t });
      });
      const settled = entries.filter((e) => !isGuestUid(e.uid)).map((e) => ({ uid: e.uid, outcome: e.outcome }));
      return { counted: true, rated, ratings: rating ? recordedRatings : null, unlocks, settled };
    }).then((outcome) => {
      if (outcome && outcome.unlocks && Object.keys(outcome.unlocks).length) {
        announceMilestones(outcome.unlocks, { kind, gameId: String(result.gameId) });
      }
      if (outcome && outcome.counted && outcome.rated && typeof onSettled === "function" && Array.isArray(outcome.settled) && outcome.settled.length) {
        Promise.resolve()
          .then(() => onSettled({ kind, gameId: String(result.gameId), players: outcome.settled }))
          .catch((err) => log.error("[player-stats] settled handler failed: " + String((err && (err.code || err.message)) || err).slice(0, 120)));
      }
      return outcome;
    });
  }

  // Used by the match history: which registered account (if any) a guest name stands for.
  // The name and account are the same ones the result attribution uses.
  async function resolveGuestAttribution(guestName, { guestNameToMatch = "Theoleo", targetUsername = "theodora" } = {}) {
    if (String(guestName || "").trim().toLowerCase() !== String(guestNameToMatch).trim().toLowerCase()) return null;
    const target = await guestAttributionTarget(targetUsername);
    return target ? { uid: target.uid, username: target.profile.username || targetUsername } : null;
  }

  async function attributeGuestChessResult({ game, guestName, targetUid, targetProfile = {}, opponentRating = RATING_START } = {}) {
    if (!db || !game || (game.kind && game.kind !== "chess") || game.friendly === true) return { skipped: "not_eligible" };
    if (!game.id || !game.players || !game.result) return { skipped: "bad_game" };
    const guestEntry = Object.entries(game.players).find(([color, uid]) => {
      const profile = game.profiles && game.profiles[uid];
      return isGuestUid(uid) && ["w", "b"].includes(color) && String(profile?.name || "").trim().toLowerCase() === String(guestName || "").trim().toLowerCase();
    });
    if (!guestEntry) return { skipped: "guest_not_found" };
    const [guestColor, guestUid] = guestEntry;
    const opponentColor = guestColor === "w" ? "b" : "w";
    const opponentUid = game.players[opponentColor];
    if (!opponentUid || isGuestUid(opponentUid) || !targetUid || String(targetUid) === String(opponentUid)) return { skipped: "not_eligible" };
    const winner = game.result.winner;
    const outcome = winner == null ? "draw" : winner === guestColor ? "win" : "loss";
    const opponentOutcome = winner == null ? "draw" : winner === opponentColor ? "win" : "loss";
    const t = now();
    const correctionId = `guest-name-attribution:${targetUid}:chess:${game.id}:v1`;
    return db.runTransaction(async (tx) => {
      const targetRef = refOf(targetUid);
      const correctionRef = db.collection(CHESS_CORRECTIONS).doc(correctionId);
      const opponentRef = refOf(opponentUid);
      const [targetSnap, correctionSnap, opponentSnap] = await Promise.all([tx.get(targetRef), tx.get(correctionRef), tx.get(opponentRef)]);
      const targetDoc = targetSnap.exists ? targetSnap.data() || {} : {};
      const current = cleanGame(targetDoc.games && targetDoc.games.chess);
      if (correctionSnap.exists || current.recent.includes(String(game.id))) return { skipped: "duplicate", gameId: String(game.id) };
      const opponentDoc = opponentSnap.exists ? opponentSnap.data() || {} : {};
      const opponentGame = cleanGame(opponentDoc.games && opponentDoc.games.chess);
      const ratings = glickoRate(
        { uid: String(targetUid), rating: current.rating, rd: current.rd, lastRatedAt: current.lastRatedAt, outcome },
        { uid: String(opponentUid), rating: roundRating(Number(opponentRating)), rd: opponentGame.rd, lastRatedAt: opponentGame.lastRatedAt, outcome: opponentOutcome },
        t,
      );
      const next = { ...current };
      next.rd = ratings.get(String(targetUid)).rd;
      next.lastRatedAt = t;
      next.played += 1;
      if (outcome === "win") next.wins += 1;
      else if (outcome === "loss") next.losses += 1;
      else next.draws += 1;
      next.ratedGames += 1;
      const beforeRating = current.rating;
      next.rating = roundRating(ratings.get(String(targetUid)).after);
      const beforeOverall = overallRatingForDoc(targetDoc);
      const nextOverall = roundRating(beforeOverall + (next.rating - beforeRating));
      const changePercent = beforeRating > 0 ? ((next.rating - beforeRating) / beforeRating) * 100 : 0;
      next.ratingChangePercent = (Number.isFinite(next.ratingChangePercent) ? next.ratingChangePercent : 0) + changePercent;
      next.pairs = { ...next.pairs, [opponentUid]: pruneStamps(next.pairs[opponentUid], t).concat([t]) };
      next.recent = next.recent.concat([String(game.id)]).slice(-RECENT_KEEP);
      const verdict = evaluateMilestones(targetDoc.ratingMilestones, beforeOverall, nextOverall, t, { game: "chess" });
      const profile = {
        username: String(targetProfile.username || "").slice(0, 40),
        name: String(targetProfile.name || [targetProfile.firstName, targetProfile.lastName].filter(Boolean).join(" ")).slice(0, 80),
        photo: targetProfile.photo || targetProfile.photoURL || null,
      };
      const resultPlayers = [{ uid: String(targetUid), outcome, profile }];
      const writes = await leaderboardWritesForChessResult(db, tx, [{ uid: String(targetUid), outcome, g: next }], resultPlayers, t);
      writes.forEach(({ ref, data }) => tx.set(ref, data));
      const updated = { ...targetDoc, games: { ...(targetDoc.games || {}), chess: next }, overallRating: nextOverall, updatedAt: t };
      if (verdict.changed) updated.ratingMilestones = verdict.records;
      tx.set(targetRef, updated);
      tx.set(correctionRef, { operationId: correctionId, status: "applied", uid: String(targetUid), username: profile.username, guestName: String(guestName || ""), gameId: String(game.id), guestUid, opponentUid: String(opponentUid), outcome, opponentRating: roundRating(Number(opponentRating)), before: current, after: next, preparedAt: t, appliedAt: t });
      return { applied: true, gameId: String(game.id), ratings: { before: beforeRating, after: next.rating }, unlocks: verdict.unlocked };
    });
  }

  async function attributeGuestResult({ kind, game, result, guestName = "Theoleo", targetUsername = "theodora" } = {}) {
    if (!db || !game || !result) return { skipped: "not_eligible" };
    if (kind === "chess") {
      const target = await guestAttributionTarget(targetUsername);
      return target ? attributeGuestChessResult({ game, guestName, targetUid: target.uid, targetProfile: target.profile }) : { skipped: "target_not_found" };
    }
    if (!result.gameId || !Array.isArray(result.players) || game.friendly === true) return { skipped: "not_eligible" };
    const target = await guestAttributionTarget(targetUsername);
    if (!target) return { skipped: "target_not_found" };
    const profiles = game.profiles && typeof game.profiles === "object" ? game.profiles : {};
    const guest = result.players.find((player) => isGuestUid(player.uid) && String(profiles[player.uid]?.name || "").trim().toLowerCase() === String(guestName).trim().toLowerCase());
    if (!guest) return { skipped: "guest_not_found" };
    if (result.players.some((player) => String(player.uid) === String(target.uid))) return { skipped: "target_is_player" };
    const opponents = result.players.filter((player) => player.uid && !isGuestUid(player.uid) && String(player.uid) !== String(target.uid));
    if (!opponents.length || String(target.uid) === String(guest.uid)) return { skipped: "not_eligible" };
    if (!["win", "loss", "draw"].includes(guest.outcome)) return { skipped: "bad_outcome" };
    const others = result.players.filter((player) => player.uid && String(player.uid) !== String(guest.uid));
    const multiplier = Number.isFinite(Number(result.ratingMultiplier)) ? Number(result.ratingMultiplier) : 1;
    const t = now();
    const correctionId = `guest-name-attribution:${target.uid}:${kind}:${result.gameId}:v1`;
    return db.runTransaction(async (tx) => {
      const targetRef = refOf(target.uid);
      const correctionRef = db.collection(CHESS_CORRECTIONS).doc(correctionId);
      const otherRefs = others.map((player) => (isGuestUid(player.uid) ? null : refOf(player.uid)));
      const [targetSnap, correctionSnap, ...otherSnaps] = await Promise.all([tx.get(targetRef), tx.get(correctionRef), ...otherRefs.map((ref) => (ref ? tx.get(ref) : Promise.resolve(null)))]);
      const targetDoc = targetSnap.exists ? targetSnap.data() || {} : {};
      const current = cleanGame(targetDoc.games && targetDoc.games[kind]);
      if (correctionSnap.exists || current.recent.includes(String(result.gameId))) return { skipped: "duplicate", gameId: String(result.gameId) };
      // Same rule as Chess: the account is rated against the other players at the baseline rating, with their own experience deciding the K factor.
      const rivals = others.map((player, i) => {
        const snap = otherSnaps[i];
        const doc = snap && snap.exists ? snap.data() || {} : {};
        const g = cleanGame(doc.games && doc.games[kind]);
        return { uid: String(player.uid), rating: RATING_START, ratedGames: isGuestUid(player.uid) ? 0 : g.ratedGames, outcome: player.outcome };
      });
      const ratings = rateMatch([{ uid: String(target.uid), rating: current.rating, ratedGames: current.ratedGames, outcome: guest.outcome }, ...rivals], { deltaMultiplier: multiplier });
      const next = { ...current };
      next.played += 1;
      if (guest.outcome === "win") next.wins += 1;
      else if (guest.outcome === "loss") next.losses += 1;
      else next.draws += 1;
      next.ratedGames += 1;
      const beforeRating = current.rating;
      next.rating = roundRating(ratings.get(String(target.uid)).after);
      const beforeOverall = overallRatingForDoc(targetDoc);
      const nextOverall = roundRating(beforeOverall + (next.rating - beforeRating));
      const changePercent = beforeRating > 0 ? ((next.rating - beforeRating) / beforeRating) * 100 : 0;
      next.ratingChangePercent = (Number.isFinite(next.ratingChangePercent) ? next.ratingChangePercent : 0) + changePercent;
      next.pairs = { ...next.pairs };
      for (const opponent of opponents) next.pairs[opponent.uid] = pruneStamps(next.pairs[opponent.uid], t).concat([t]);
      next.recent = next.recent.concat([String(result.gameId)]).slice(-RECENT_KEEP);
      const verdict = evaluateMilestones(targetDoc.ratingMilestones, beforeOverall, nextOverall, t, { game: kind });
      const updated = { ...targetDoc, games: { ...(targetDoc.games || {}), [kind]: next }, overallRating: nextOverall, updatedAt: t };
      if (verdict.changed) updated.ratingMilestones = verdict.records;
      tx.set(targetRef, updated);
      tx.set(correctionRef, { operationId: correctionId, status: "applied", uid: target.uid, username: target.profile.username || targetUsername, guestName, gameId: String(result.gameId), kind, guestUid: String(guest.uid), opponentUids: opponents.map((player) => String(player.uid)), outcome: guest.outcome, before: current, after: next, preparedAt: t, appliedAt: t });
      return { applied: true, gameId: String(result.gameId), kind, outcome: guest.outcome, ratings: { before: beforeRating, after: next.rating }, unlocks: verdict.unlocked };
    });
  }

  async function replaceResult(result, replacement, operationId) {
    if (!db) return { skipped: "no_db" };
    const players = (result.players || []).filter((p) => p && p.uid && !isGuestUid(p.uid));
    const nextPlayers = (replacement.players || []).filter((p) => p && p.uid && !isGuestUid(p.uid));
    if (players.length < 2 || nextPlayers.length < 2 || players.length !== nextPlayers.length) return { skipped: "few_players" };
    const marker = `fairplay:${String(operationId || result.gameId)}`;
    return db.runTransaction(async (tx) => {
      const refs = players.map((p) => refOf(p.uid));
      const snaps = await Promise.all(refs.map((r) => tx.get(r)));
      if (snaps.some((s) => !s.exists)) return { skipped: "missing_stats" };
      const entries = snaps.map((s, i) => ({ ref: refs[i], doc: s.data() || {}, game: cleanGame((s.data() || {}).games?.chess) }));
      if (entries.some((e) => e.game.recent.includes(marker))) return { skipped: "duplicate" };
      const byUid = new Map(nextPlayers.map((p) => [String(p.uid), p.outcome]));
      for (let i = 0; i < entries.length; i++) {
        const old = players[i].outcome, next = byUid.get(String(players[i].uid));
        if (!["win", "loss", "draw"].includes(next)) return { skipped: "bad_outcome" };
        if (old !== next) {
          if (old === "win") entries[i].game.wins = Math.max(0, entries[i].game.wins - 1);
          if (old === "loss") entries[i].game.losses = Math.max(0, entries[i].game.losses - 1);
          if (old === "draw") entries[i].game.draws = Math.max(0, entries[i].game.draws - 1);
          if (next === "win") entries[i].game.wins += 1;
          if (next === "loss") entries[i].game.losses += 1;
          if (next === "draw") entries[i].game.draws += 1;
        }
        entries[i].game.recent = entries[i].game.recent.concat([marker]).slice(-RECENT_KEEP);
        tx.set(entries[i].ref, { ...entries[i].doc, games: { ...entries[i].doc.games, chess: entries[i].game }, updatedAt: now() });
      }
      return { replaced: true, operationId: marker };
    });
  }

  async function getStats(uid, kind) {
    const empty = cleanGame(null);
    const view = { played: 0, wins: 0, losses: 0, draws: 0, rating: displayRating(RATING_START), rated: false };
    if (!db || !uid) return view;
    try {
      const snap = await refOf(uid).get();
      if (!snap.exists) return view;
      const doc = snap.data() || {};
      const recovered = needsGuestRecovery(doc, kind) ? await recoverGuestWinRating(uid, kind) : null;
      const g = recovered || cleanGame(doc.games && doc.games[kind]);
      return { played: g.played, wins: g.wins, losses: g.losses, draws: g.draws, rating: displayRating(g.rating), rated: g.ratedGames > 0 };
    } catch (err) {
      log.error("[player-stats] read failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      return empty && view;
    }
  }

  async function getExactRating(uid, kind) {
    if (!db || !uid || !GAME_KEYS.includes(kind)) return RATING_START;
    try {
      const recovered = await recoverGuestWinRating(uid, kind);
      const snap = await refOf(uid).get();
      if (!snap.exists) return RATING_START;
      const doc = snap.data() || {};
      const game = recovered || cleanGame(doc.games && doc.games[kind]);
      return Number(game.rating);
    } catch (err) {
      log.error("[player-stats] rating read failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      return RATING_START;
    }
  }

  // Small cache for the profile badge flag: profile views are frequent and the
  // flag changes at most once per player, so a few minutes of staleness is fine.
  const badgeCache = new Map();
  const BADGE_TTL_MS = 5 * 60 * 1000;
  async function getBadgeState(uid) {
    const none = { diamond: false };
    if (!db || !uid || isGuestUid(uid)) return none;
    const key = String(uid);
    const hit = badgeCache.get(key);
    if (hit && now() - hit.at < BADGE_TTL_MS) return hit.state;
    try {
      const snap = await refOf(key).get();
      const doc = snap.exists ? snap.data() || {} : {};
      const records = doc.ratingMilestones && typeof doc.ratingMilestones === "object" ? doc.ratingMilestones : {};
      const state = { diamond: !!records[DIAMOND_TIER_ID] || tierForRating(overallRatingForDoc(doc)).id === DIAMOND_TIER_ID };
      if (badgeCache.size >= 2000) badgeCache.clear();
      badgeCache.set(key, { at: now(), state });
      return state;
    } catch (err) {
      log.error("[player-stats] badge read failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      return none;
    }
  }

  async function getOverallStats(uid) {
    const empty = { played: 0, wins: 0, losses: 0, draws: 0, rating: displayRating(RATING_START), ratingExact: roundRating(RATING_START), tier: tierForRating(RATING_START).id, milestones: [], diamond: false, rated: false, byGame: {} };
    if (!db || !uid) return empty;
    try {
      const snap = await refOf(uid).get();
      if (!snap.exists) return empty;
      const doc = snap.data() || {};
      let ratedGames = 0;
      let exact = overallRatingForDoc(doc);
      const out = { ...empty, byGame: {} };
      for (const kind of GAME_KEYS) {
        const previousGame = cleanGame(doc.games && doc.games[kind]);
        const recovered = needsGuestRecovery(doc, kind) ? await recoverGuestWinRating(uid, kind) : null;
        const g = recovered || previousGame;
        if (recovered) exact = roundRating(exact + (g.rating - previousGame.rating));
        out.byGame[kind] = { played: g.played, wins: g.wins, losses: g.losses, draws: g.draws, rating: displayRating(g.rating), rated: g.ratedGames > 0 };
        for (const key of ["played", "wins", "losses", "draws"]) out[key] += g[key];
        ratedGames += g.ratedGames;
      }
      out.rating = displayRating(exact);
      out.ratingExact = roundRating(exact);
      out.tier = tierForRating(out.ratingExact).id;
      const records = doc.ratingMilestones && typeof doc.ratingMilestones === "object" ? doc.ratingMilestones : {};
      out.milestones = Object.keys(records);
      // Diamond is permanent once earned. A player who is at Diamond now but has
      // not played since milestones were introduced still shows the badge.
      out.diamond = !!records[DIAMOND_TIER_ID] || out.tier === DIAMOND_TIER_ID;
      out.rated = ratedGames > 0;
      return out;
    } catch (err) {
      log.error("[player-stats] overall read failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      return empty;
    }
  }

  async function mergeGuest(guestUid, uid) {
    if (!db || !isGuestUid(guestUid) || !uid || isGuestUid(uid)) return { merged: false };
    return db.runTransaction(async (tx) => {
      const gRef = refOf(guestUid);
      const aRef = refOf(uid);
      const [gSnap, aSnap] = await Promise.all([tx.get(gRef), tx.get(aRef)]);
      if (!gSnap.exists) return { merged: false };
      const gDoc = gSnap.data() || {};
      const aDoc = aSnap.exists ? aSnap.data() || {} : {};
      const games = aDoc.games && typeof aDoc.games === "object" ? { ...aDoc.games } : {};
      const beforeOverall = overallRatingForDoc(aDoc);
      let ratingDelta = 0;
      for (const kind of GAME_KEYS) {
        const src = cleanGame(gDoc.games && gDoc.games[kind]);
        if (!src.played) continue;
        const dst = cleanGame(games[kind]);
        const rated = dst.ratedGames + src.ratedGames;
        games[kind] = {
          ...dst,
          played: dst.played + src.played,
          wins: dst.wins + src.wins,
          losses: dst.losses + src.losses,
          draws: dst.draws + src.draws,
          ratedGames: rated,
          rating: rated ? roundRating((dst.rating * dst.ratedGames + src.rating * src.ratedGames) / rated) : dst.rating,
          recent: dst.recent.concat(src.recent).slice(-RECENT_KEEP),
        };
        ratingDelta += games[kind].rating - dst.rating;
      }
      const overallRating = roundRating(beforeOverall + ratingDelta);
      const verdict = evaluateMilestones(aDoc.ratingMilestones, beforeOverall, overallRating, now(), { game: "merge" });
      const extra = verdict.changed ? { ratingMilestones: verdict.records } : {};
      tx.set(aRef, { ...aDoc, games, overallRating, ...extra, updatedAt: now(), convertedFrom: guestUid });
      tx.delete(gRef);
      return { merged: true, unlocks: verdict.unlocked.length ? { [uid]: verdict.unlocked } : {} };
    }).then((outcome) => {
      if (outcome && outcome.unlocks && Object.keys(outcome.unlocks).length) announceMilestones(outcome.unlocks, { kind: "merge", gameId: "guest:" + guestUid });
      return outcome;
    });
  }

  const api = { recordResult, getStats, getExactRating, getOverallStats, getBadgeState, mergeGuest };
  Object.defineProperty(api, "attributeGuestResult", { value: attributeGuestResult, enumerable: false });
  Object.defineProperty(api, "resolveGuestAttribution", { value: resolveGuestAttribution, enumerable: false });
  Object.defineProperty(api, "attributeGuestChessResult", { value: attributeGuestChessResult, enumerable: false });
  Object.defineProperty(api, "replaceResult", { value: replaceResult, enumerable: false });
  return api;
}
