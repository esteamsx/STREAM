export const CROWN_ACTIVITY_GOLD_THRESHOLD = 15_000;
export const CROWN_ACTIVITY_SLIDER_MAX = 50_000;
export const CROWN_ACTIVITY_DECAY_GRACE_MS = 14 * 24 * 60 * 60 * 1000;
export const CROWN_ACTIVITY_DECAY_PER_DAY = 0.005;
export const CROWN_ACTIVITY_MAX_DECAY = 0.5;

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

export function decayCrownActivityScore(score, lastActiveAt, now = Date.now()) {
  const normalized = normalizeCrownActivityScore(score);
  const last = Number(lastActiveAt);
  if (!normalized || !Number.isFinite(last) || last <= 0 || now <= last + CROWN_ACTIVITY_DECAY_GRACE_MS) return normalized;
  const inactiveDays = Math.floor((now - last - CROWN_ACTIVITY_DECAY_GRACE_MS) / 86_400_000);
  const decay = Math.min(CROWN_ACTIVITY_MAX_DECAY, inactiveDays * CROWN_ACTIVITY_DECAY_PER_DAY);
  return Math.max(0, Math.floor(normalized * (1 - decay)));
}
