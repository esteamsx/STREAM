export const CROWN_ACTIVITY_GOLD_THRESHOLD = 15_000;
export const CROWN_ACTIVITY_SLIDER_MAX = 50_000;

export function normalizeCrownActivityScore(value) {
  const score = Number(value);
  return Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
}

export function crownActivityProgress(value) {
  return Math.min(100, normalizeCrownActivityScore(value) / CROWN_ACTIVITY_SLIDER_MAX * 100);
}

export function isGoldActivityCrown(value) {
  return normalizeCrownActivityScore(value) >= CROWN_ACTIVITY_GOLD_THRESHOLD;
}
