import { RATING_START, rateMatch, displayRating, roundRating } from "./player-rating.js";

const COLLECTION = "playerStats";
const DAY_MS = 24 * 60 * 60 * 1000;
const RATED_PAIR_LIMIT = 5;
const COUNTED_PAIR_LIMIT = 12;
const RECENT_KEEP = 12;
const DRAW_STREAK_START = 2;
const DRAW_PENALTY_STEP = 0.1;
const DRAW_PENALTY_MAX = 0.25;
const GAME_KEYS = ["chess", "whot", "snakes", "ttt", "ludo"];

const ABORT_REASONS = {
  chess: { reasons: ["abandoned", "abandoned_both", "resign", "move_timeout", "timeout"], minLength: 6 },
  whot: { reasons: ["left", "timeout", "resign", "abandoned"], minLength: 6 },
  snakes: { reasons: ["left", "timeout", "resign", "abandoned"], minLength: 6 },
  ttt: { reasons: ["left", "timeout", "resign", "abandoned"], minLength: 3 },
  ludo: { reasons: ["left", "timeout", "resign", "resigned"], minLength: 6 },
};

export const isGuestUid = (uid) => String(uid || "").startsWith("guest_");

const emptyGame = () => ({ played: 0, wins: 0, losses: 0, draws: 0, rating: RATING_START, ratedGames: 0, drawStreak: 0, pairs: {}, recent: [] });

function cleanGame(g) {
  const e = emptyGame();
  if (!g || typeof g !== "object") return e;
  for (const k of ["played", "wins", "losses", "draws", "ratedGames"]) e[k] = Math.max(0, Math.floor(Number(g[k]) || 0));
  e.rating = Number.isFinite(Number(g.rating)) ? roundRating(Number(g.rating)) : RATING_START;
  e.drawStreak = Math.max(0, Math.floor(Number(g.drawStreak) || 0));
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
  return {
    kind: "chess",
    gameId: game.id,
    reason: game.result ? game.result.reason : null,
    length: game.moves ? game.moves.length : 0,
    players: [{ uid: game.players.w, outcome: outcome("w") }, { uid: game.players.b, outcome: outcome("b") }],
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

export function createPlayerStats({ db = null, now = () => Date.now(), log = console } = {}) {
  const refOf = (uid) => db.collection(COLLECTION).doc(String(uid));

  async function recordResult(result) {
    if (!db) return { skipped: "no_db" };
    const kind = result.kind;
    if (!GAME_KEYS.includes(kind)) return { skipped: "bad_kind" };
    const players = (result.players || []).filter((p) => p && p.uid);
    if (players.length < 2) return { skipped: "few_players" };
    if (new Set(players.map((p) => p.uid)).size !== players.length) return { skipped: "same_player" };
    if (classifyEnding(kind, result.reason, result.length) === "aborted") return { skipped: "aborted" };
    const t = now();
    return db.runTransaction(async (tx) => {
      const refs = players.map((p) => refOf(p.uid));
      const snaps = await Promise.all(refs.map((r) => tx.get(r)));
      const docs = snaps.map((s) => (s.exists ? s.data() || {} : {}));
      const entries = players.map((p, i) => {
        const games = docs[i].games && typeof docs[i].games === "object" ? { ...docs[i].games } : {};
        const g = cleanGame(games[kind]);
        return { uid: p.uid, outcome: p.outcome, games, g, doc: docs[i] };
      });
      if (entries.some((e) => e.g.recent.includes(result.gameId))) return { skipped: "duplicate" };
      let counted = true;
      let rated = entries.every((e) => !isGuestUid(e.uid));
      for (const a of entries) {
        for (const b of entries) {
          if (a === b) continue;
          const stamps = pruneStamps(a.g.pairs[b.uid], t);
          if (stamps.length >= COUNTED_PAIR_LIMIT) counted = false;
          if (stamps.length >= RATED_PAIR_LIMIT) rated = false;
        }
      }
      if (!counted) return { skipped: "pair_limit" };
      const rating = rated ? rateMatch(entries.map((e) => ({ uid: e.uid, rating: e.g.rating, ratedGames: e.g.ratedGames, outcome: e.outcome }))) : null;
      const recordedRatings = {};
      for (const e of entries) {
        e.g.played += 1;
        if (e.outcome === "win") e.g.wins += 1;
        else if (e.outcome === "loss") e.g.losses += 1;
        else e.g.draws += 1;
        if (rating) {
          e.g.drawStreak = e.outcome === "draw" ? e.g.drawStreak + 1 : 0;
          const drawPenalty = e.outcome === "draw" && e.g.drawStreak >= DRAW_STREAK_START
            ? Math.min(DRAW_PENALTY_MAX, DRAW_PENALTY_STEP * (e.g.drawStreak - DRAW_STREAK_START + 1))
            : 0;
          e.g.rating = roundRating(rating.get(e.uid).after - drawPenalty);
          e.g.ratedGames += 1;
          recordedRatings[e.uid] = e.g.rating;
        }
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
      entries.forEach((e, i) => tx.set(refs[i], { ...e.doc, games: e.games, updatedAt: t }));
      return { counted: true, rated, ratings: rating ? recordedRatings : null };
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
      const g = cleanGame(doc.games && doc.games[kind]);
      return { played: g.played, wins: g.wins, losses: g.losses, draws: g.draws, rating: displayRating(g.rating), rated: g.ratedGames > 0 };
    } catch (err) {
      log.error("[player-stats] read failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      return empty && view;
    }
  }

  async function getOverallStats(uid) {
    const empty = { played: 0, wins: 0, losses: 0, draws: 0, rating: displayRating(RATING_START), rated: false, byGame: {} };
    if (!db || !uid) return empty;
    try {
      const snap = await refOf(uid).get();
      if (!snap.exists) return empty;
      const doc = snap.data() || {};
      let ratingPoints = 0, ratedGames = 0;
      const out = { ...empty, byGame: {} };
      for (const kind of GAME_KEYS) {
        const g = cleanGame(doc.games && doc.games[kind]);
        out.byGame[kind] = { played: g.played, wins: g.wins, losses: g.losses, draws: g.draws, rating: displayRating(g.rating), rated: g.ratedGames > 0 };
        for (const key of ["played", "wins", "losses", "draws"]) out[key] += g[key];
        ratingPoints += g.rating * g.ratedGames;
        ratedGames += g.ratedGames;
      }
      out.rating = displayRating(ratedGames ? ratingPoints / ratedGames : RATING_START);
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
      }
      tx.set(aRef, { ...aDoc, games, updatedAt: now(), convertedFrom: guestUid });
      tx.delete(gRef);
      return { merged: true };
    });
  }

  return { recordResult, getStats, getOverallStats, mergeGuest };
}
