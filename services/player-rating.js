export const RATING_MIN = 0;
export const RATING_MAX = 10;
export const RATING_START = 5;
// One site-rating point represents about 100 Elo points. The classic 400-point
// logistic divisor therefore becomes 4 on this 0–10 scale (a 2-point gap gives
// the higher player roughly 0.76 expected score, matching FIDE's table).
export const RATING_SCALE = 4;

export const clampRating = (r) => Math.min(RATING_MAX, Math.max(RATING_MIN, Number.isFinite(r) ? r : RATING_START));
export const roundRating = (r) => Math.round(clampRating(r) * 100) / 100;
export const displayRating = (r) => Math.round(clampRating(r) * 10) / 10;

export function expectedScore(rating, opponent) {
  return 1 / (1 + Math.pow(10, (opponent - rating) / RATING_SCALE));
}

export function kFactor(ratedGames) {
  const n = Number(ratedGames) || 0;
  // Calibrated for a 0–10 rating scale: 0.60/0.35/0.20 corresponds roughly
  // to FIDE K=60/35/20 when one site point is about 100 Elo points. New players
  // move faster; established ratings settle as more results accumulate.
  if (n < 10) return 0.6;
  if (n < 30) return 0.35;
  return 0.2;
}

const SCORE = { win: 1, draw: 0.5, loss: 0 };

export function pairDelta(me, opp, score) {
  const k = (kFactor(me.ratedGames) + kFactor(opp.ratedGames)) / 2;
  return k * (score - expectedScore(me.rating, opp.rating));
}

export function rateMatch(players, { deltaMultiplier = 1 } = {}) {
  const n = players.length;
  const out = new Map();
  if (n < 2) return out;
  const winners = players.filter((p) => p.outcome === "win");
  const damp = n > 2 ? 2 / n : 1;
  for (const me of players) {
    let sum = 0;
    let count = 0;
    if (winners.length === 1) {
      const w = winners[0];
      if (me === w) {
        for (const other of players) {
          if (other === me) continue;
          sum += pairDelta(me, other, 1);
          count += 1;
        }
      } else {
        sum += pairDelta(me, w, 0);
        count += 1;
      }
    } else {
      for (const other of players) {
        if (other === me) continue;
        sum += pairDelta(me, other, 0.5);
        count += 1;
      }
    }
    const multiplier = Number.isFinite(Number(deltaMultiplier)) ? Math.max(0, Number(deltaMultiplier)) : 1;
    const outcomeMultiplier = me.outcome === "draw" ? 1 : multiplier;
    const delta = count ? (sum / count) * damp * outcomeMultiplier : 0;
    out.set(me.uid, { before: me.rating, after: roundRating(me.rating + delta), delta });
  }
  return out;
}

export const outcomeScore = (outcome) => SCORE[outcome];

/* ------------------------------------------------------------------ *
 * Glicko (Glickman, 1999) for Chess.
 *
 * Glicko adds a rating deviation (RD): how uncertain a rating is. A new or inactive player has a large RD, so one
 * result moves the rating a lot; an established player has a small RD, so it moves a little. Nothing else changes
 * the size of a move: there is no fixed amount per win or loss and no multiplier for any time control.
 *
 * The site shows ratings on a 0-10 scale where one point is about 100 Elo and 5.0 is the 1500 starting rating of
 * the published Glicko system. The maths runs in Elo units, then the result is mapped back to the site scale, so
 * stored ratings keep their meaning. RD is stored in Elo units (350 = completely unknown).
 * ------------------------------------------------------------------ */
export const GLICKO_RD_MAX = 350;
export const GLICKO_RD_MIN = 30;
const GLICKO_Q = Math.LN10 / 400;
const ELO_PER_POINT = 100;
const ELO_BASE = 1500;
// An established player (RD 50) who stops playing drifts back to "unknown" (RD 350) after about a year.
const RD_RISE_PER_DAY = Math.sqrt((GLICKO_RD_MAX ** 2 - 50 ** 2) / 365);
const DAY = 24 * 60 * 60 * 1000;

export const siteToElo = (rating) => ELO_BASE + (clampRating(rating) - RATING_START) * ELO_PER_POINT;
export const eloToSite = (elo) => RATING_START + (elo - ELO_BASE) / ELO_PER_POINT;
const clampRd = (rd) => Math.min(GLICKO_RD_MAX, Math.max(GLICKO_RD_MIN, Number.isFinite(rd) ? rd : GLICKO_RD_MAX));

export function glickoG(rd) {
  return 1 / Math.sqrt(1 + (3 * GLICKO_Q * GLICKO_Q * rd * rd) / (Math.PI * Math.PI));
}
export function glickoExpected(elo, opponentElo, opponentRd) {
  return 1 / (1 + Math.pow(10, (-glickoG(opponentRd) * (elo - opponentElo)) / 400));
}

// Players rated before RD existed get one from their own history: the RD they would have after the same number of
// rated games against established opponents (RD 50) at an even rating. No games means a fully uncertain rating.
export function deriveRd(ratedGames) {
  let rd = GLICKO_RD_MAX;
  const g = glickoG(50);
  const d2 = 1 / (GLICKO_Q * GLICKO_Q * g * g * 0.25);
  const games = Math.min(500, Math.max(0, Math.floor(Number(ratedGames) || 0)));
  for (let i = 0; i < games; i++) rd = Math.max(GLICKO_RD_MIN, Math.sqrt(1 / (1 / (rd * rd) + 1 / d2)));
  return Math.round(rd * 100) / 100;
}

// Uncertainty grows while a player is away. lastRatedAt of 0 (never recorded) adds nothing.
export function inflateRd(rd, lastRatedAt, at) {
  const days = lastRatedAt > 0 && at > lastRatedAt ? (at - lastRatedAt) / DAY : 0;
  return clampRd(Math.sqrt(clampRd(rd) ** 2 + RD_RISE_PER_DAY ** 2 * days));
}

/** One rated game between two players. Inputs and outputs use the site scale; both sides use pre-game values. */
export function glickoRate(a, b, at = Date.now()) {
  const side = (me, opp) => {
    const meRd = inflateRd(me.rd, me.lastRatedAt, at);
    const oppRd = inflateRd(opp.rd, opp.lastRatedAt, at);
    const elo = siteToElo(me.rating);
    const oppElo = siteToElo(opp.rating);
    const score = me.outcome === "win" ? 1 : me.outcome === "draw" ? 0.5 : 0;
    const g = glickoG(oppRd);
    const expected = glickoExpected(elo, oppElo, oppRd);
    const d2 = 1 / (GLICKO_Q * GLICKO_Q * g * g * expected * (1 - expected));
    const precision = 1 / (meRd * meRd) + 1 / d2;
    const nextElo = elo + (GLICKO_Q / precision) * g * (score - expected);
    return {
      before: me.rating,
      after: roundRating(eloToSite(nextElo)),
      rdBefore: meRd,
      rd: Math.round(clampRd(Math.sqrt(1 / precision)) * 100) / 100,
      expected,
    };
  };
  return new Map([[a.uid, side(a, b)], [b.uid, side(b, a)]]);
}
