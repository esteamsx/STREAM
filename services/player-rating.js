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
