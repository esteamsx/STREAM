import { RATING_START, rateMatch, roundRating, glickoRate, GLICKO_RD_MAX } from "./player-rating.js";
import { classifyEnding, isGuestUid, MIN_COUNTED_CHESS_MOVES } from "./player-stats.js";

// Keep these aligned with player-stats.js. Replay uses the same 24-hour pair
// window and caps so skipped/unrated rematches do not distort later ratings.
const GAME_KEYS = ["chess", "whot", "snakes", "ttt", "ludo"];
const DAY_MS = 24 * 60 * 60 * 1000;
const RATED_PAIR_LIMIT = 5;
const COUNTED_PAIR_LIMIT = 12;
const RECENT_KEEP = 12;

function fail(message) {
  throw new Error(`Invalid match history: ${message}`);
}

function validateMatch(match, index) {
  const label = `match ${index + 1}`;
  if (!match || typeof match !== "object" || Array.isArray(match)) fail(`${label} must be an object`);
  if (!GAME_KEYS.includes(match.kind)) fail(`${label} has unsupported kind`);
  if (typeof match.gameId !== "string" || !match.gameId.trim() || match.gameId.length > 128) fail(`${label} has invalid gameId`);
  if (match.recordedAt == null || !Number.isFinite(Number(match.recordedAt)) || Number(match.recordedAt) < 0) fail(`${label} needs recordedAt as Unix milliseconds`);
  if (match.length == null || !Number.isFinite(Number(match.length)) || Number(match.length) < 0) fail(`${label} needs a non-negative numeric length`);
  if (!Array.isArray(match.players) || match.players.length < 2) fail(`${label} needs at least two players`);
  const players = match.players.map((player) => {
    if (!player || typeof player.uid !== "string" || !player.uid.trim() || player.uid.length > 128) fail(`${label} has a player without a valid uid`);
    if (!["win", "loss", "draw"].includes(player.outcome)) fail(`${label} has an invalid outcome`);
    return { uid: player.uid, outcome: player.outcome };
  });
  if (new Set(players.map((player) => player.uid)).size !== players.length) fail(`${label} repeats a uid`);
  if (match.kind === "chess" && (players.length !== 2 || !(
    (players[0].outcome === "draw" && players[1].outcome === "draw") ||
    (players[0].outcome === "win" && players[1].outcome === "loss") ||
    (players[0].outcome === "loss" && players[1].outcome === "win")
  ))) fail(`${label} has invalid Chess outcomes`);
  return {
    ...match,
    gameId: match.gameId,
    recordedAt: Number(match.recordedAt),
    reason: match.reason == null ? null : String(match.reason),
    length: Number(match.length),
    players,
  };
}

const emptyState = () => ({
  played: 0, wins: 0, losses: 0, draws: 0,
  rating: RATING_START, ratedGames: 0,
  guestRating: RATING_START, ratingChangePercent: null,
  rd: GLICKO_RD_MAX, guestRd: GLICKO_RD_MAX, lastRatedAt: 0,
  pairs: Object.create(null), recent: [],
});

const pruneStamps = (list, t) => (Array.isArray(list) ? list : []).filter((stamp) => t - stamp < DAY_MS);

/**
 * Replay a complete match ledger in the same order and with the same rating,
 * pair-limit, duplicate-window, friendly and short-abort rules as player-stats.
 * Only registered-account cumulative percentage totals are returned for writing;
 * guest ratings are still replayed because they affect rated Chess games.
 */
export function replayRatingChanges(matches) {
  if (!Array.isArray(matches)) fail("matches must be an array");
  const ordered = matches.map((match, index) => ({ match: validateMatch(match, index), index }))
    .sort((a, b) => a.match.recordedAt - b.match.recordedAt || a.index - b.index)
    .map(({ match }) => match);
  const states = new Map();
  const summary = { input: ordered.length, rated: 0, countedUnrated: 0, skippedFriendly: 0, skippedAborted: 0, skippedMinimumMoves: 0, skippedDuplicate: 0, skippedPairLimit: 0 };

  const stateFor = (kind, uid) => {
    if (!states.has(kind)) states.set(kind, new Map());
    const byUid = states.get(kind);
    if (!byUid.has(uid)) byUid.set(uid, emptyState());
    return byUid.get(uid);
  };

  for (const match of ordered) {
    const entries = match.players.map((player) => ({ ...player, state: stateFor(match.kind, player.uid) }));
    if (match.friendly === true) { summary.skippedFriendly += 1; continue; }
    if (classifyEnding(match.kind, match.reason, match.length) === "aborted") { summary.skippedAborted += 1; continue; }
    if (match.kind === "chess" && match.moveColorsKnown === true) {
      const movesByColor = match.movesByColor || {};
      if (Number(movesByColor.w) < MIN_COUNTED_CHESS_MOVES || Number(movesByColor.b) < MIN_COUNTED_CHESS_MOVES) {
        summary.skippedMinimumMoves += 1;
        continue;
      }
    }
    if (entries.some((entry) => entry.state.recent.includes(match.gameId))) { summary.skippedDuplicate += 1; continue; }

    let counted = true;
    let rated = entries.some((entry) => !isGuestUid(entry.uid));
    const activePairStamps = new Map();
    for (const a of entries) {
      for (const b of entries) {
        if (a === b) continue;
        const stamps = pruneStamps(a.state.pairs[b.uid], match.recordedAt);
        activePairStamps.set(`${a.uid}\u0000${b.uid}`, stamps);
        if (stamps.length >= COUNTED_PAIR_LIMIT) counted = false;
        if (stamps.length >= RATED_PAIR_LIMIT) rated = false;
      }
    }
    if (!counted) { summary.skippedPairLimit += 1; continue; }

    const ratingInputs = entries.map((entry) => ({
      uid: entry.uid,
      rating: isGuestUid(entry.uid) ? entry.state.guestRating : entry.state.rating,
      rd: isGuestUid(entry.uid) ? entry.state.guestRd : entry.state.rd,
      lastRatedAt: entry.state.lastRatedAt,
      ratedGames: entry.state.ratedGames,
      outcome: entry.outcome,
    }));
    // Same split as live recording: Chess uses Glicko, the other games keep their original calculation.
    const glicko = rated && match.kind === "chess" && ratingInputs.length === 2;
    const ratingChanges = !rated ? null : glicko ? glickoRate(ratingInputs[0], ratingInputs[1], match.recordedAt) : rateMatch(ratingInputs, {
      deltaMultiplier: Number.isFinite(Number(match.ratingMultiplier)) ? Number(match.ratingMultiplier) : 1,
    });

    for (const entry of entries) {
      const state = entry.state;
      state.played += 1;
      if (entry.outcome === "win") state.wins += 1;
      else if (entry.outcome === "loss") state.losses += 1;
      else state.draws += 1;

      if (ratingChanges) {
        const after = ratingChanges.get(entry.uid).after;
        if (glicko) {
          if (isGuestUid(entry.uid)) state.guestRd = ratingChanges.get(entry.uid).rd; else state.rd = ratingChanges.get(entry.uid).rd;
          state.lastRatedAt = match.recordedAt;
        }
        if (isGuestUid(entry.uid)) {
          state.guestRating = after;
          state.ratedGames += 1;
        } else {
          const previousRating = state.rating;
          state.rating = roundRating(after);
          state.ratedGames += 1;
          const changePercent = previousRating > 0 ? ((state.rating - previousRating) / previousRating) * 100 : 0;
          state.ratingChangePercent = (state.ratingChangePercent ?? 0) + changePercent;
        }
      }

      const nextPairs = Object.create(null);
      for (const other of entries) {
        if (other === entry) continue;
        nextPairs[other.uid] = activePairStamps.get(`${entry.uid}\u0000${other.uid}`).concat([match.recordedAt]);
      }
      for (const [uid, stamps] of Object.entries(state.pairs)) {
        if (Object.hasOwn(nextPairs, uid)) continue;
        const kept = pruneStamps(stamps, match.recordedAt);
        if (kept.length) nextPairs[uid] = kept;
      }
      state.pairs = nextPairs;
      state.recent = state.recent.concat([match.gameId]).slice(-RECENT_KEEP);
    }
    if (rated) summary.rated += 1;
    else summary.countedUnrated += 1;
  }

  return { states, summary };
}
