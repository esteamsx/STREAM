// Global player-rating tiers. Pure logic with no DOM or Node APIs, so the
// server (milestones, emails) and the browser (overlay, badges) share one
// definition of every boundary.
//
// All comparisons use whole hundredths (4.50 -> 450) so decimal values such as
// 5.4999999 or 9.5 can never land on the wrong side of a boundary.

export const RATING_MAX_HUNDREDTHS = 1000;

export const RATING_TIERS = Object.freeze([
  Object.freeze({
    id: "at_risk", name: "At Risk", min: 0,
    blurb: "Your rating has dropped below 4.50. Win rated games to climb back to Iron.",
    colors: Object.freeze({ light: "#ff8a8a", main: "#ff3b3b", dark: "#7a0d14", glow: "rgba(255,59,59,.55)" }),
  }),
  Object.freeze({
    id: "iron", name: "Iron", min: 4.5,
    blurb: "Every player starts here. Iron means you are in the game and building your record.",
    colors: Object.freeze({ light: "#b9bcc6", main: "#7b808d", dark: "#2c2f38", glow: "rgba(150,156,172,.4)" }),
  }),
  Object.freeze({
    id: "bronze", name: "Bronze", min: 5.5,
    blurb: "Bronze players win more than they lose. Your results are starting to show.",
    colors: Object.freeze({ light: "#f0b184", main: "#c26a32", dark: "#5e2c10", glow: "rgba(212,121,60,.5)" }),
  }),
  Object.freeze({
    id: "silver", name: "Silver", min: 6.5,
    blurb: "Silver marks a consistently strong player who beats most opponents.",
    colors: Object.freeze({ light: "#ffffff", main: "#c7ccd6", dark: "#6c7384", glow: "rgba(222,228,240,.55)" }),
  }),
  Object.freeze({
    id: "gold", name: "Gold", min: 7.5,
    blurb: "Gold is for proven winners. Only a committed minority of players get here.",
    colors: Object.freeze({ light: "#fff0a8", main: "#f2b705", dark: "#8a5a00", glow: "rgba(247,190,30,.6)" }),
  }),
  Object.freeze({
    id: "platinum", name: "Platinum", min: 8.5,
    blurb: "Platinum is elite territory, reserved for players who rarely lose.",
    colors: Object.freeze({ light: "#fbfeff", main: "#cfe9f2", dark: "#6a8fa3", glow: "rgba(190,235,250,.6)" }),
  }),
  Object.freeze({
    id: "diamond", name: "Diamond", min: 9.5,
    blurb: "Diamond is the highest rank on ES TEAMS. It is earned by the very best players only.",
    colors: Object.freeze({ light: "#e6f8ff", main: "#4cc9ff", dark: "#0a4fb3", glow: "rgba(76,201,255,.75)" }),
  }),
]);

export const TIER_IDS = Object.freeze(RATING_TIERS.map((tier) => tier.id));
// Milestones are the tiers a player can unlock (everything except At Risk).
export const MILESTONE_TIERS = Object.freeze(RATING_TIERS.filter((tier) => tier.id !== "at_risk"));
export const DIAMOND_TIER_ID = "diamond";
export const PERFECT_TEN_KEY = "perfect10";
export const PERFECT_TEN_COINS = 25;

export const toHundredths = (rating) => {
  const n = Number(rating);
  if (!Number.isFinite(n)) return 500;
  return Math.min(RATING_MAX_HUNDREDTHS, Math.max(0, Math.round(n * 100)));
};

const minHundredths = (tier) => Math.round(tier.min * 100);

export function tierIndexForRating(rating) {
  const h = toHundredths(rating);
  let index = 0;
  for (let i = 0; i < RATING_TIERS.length; i++) if (h >= minHundredths(RATING_TIERS[i])) index = i;
  return index;
}

export const tierForRating = (rating) => RATING_TIERS[tierIndexForRating(rating)];
export const tierById = (id) => RATING_TIERS.find((tier) => tier.id === id) || null;
export const isPerfectTen = (rating) => toHundredths(rating) >= RATING_MAX_HUNDREDTHS;

export function formatRating(rating) {
  return (toHundredths(rating) / 100).toFixed(2);
}

// Progress towards the next milestone. At Risk players progress towards Iron;
// Diamond players progress towards a perfect 10.00; a perfect 10.00 is the
// completed maximum-rank state.
export function tierProgress(rating) {
  const h = toHundredths(rating);
  const index = tierIndexForRating(rating);
  const tier = RATING_TIERS[index];
  if (h >= RATING_MAX_HUNDREDTHS) {
    return { tier, maxRank: true, percent: 100, next: null, remaining: 0 };
  }
  const next = RATING_TIERS[index + 1] || null;
  const floor = index === 0 ? 0 : minHundredths(tier);
  const ceiling = next ? minHundredths(next) : RATING_MAX_HUNDREDTHS;
  const span = Math.max(1, ceiling - floor);
  const percent = Math.max(0, Math.min(100, ((h - floor) / span) * 100));
  const target = next
    ? { id: next.id, name: next.name, rating: next.min }
    : { id: PERFECT_TEN_KEY, name: "Perfect 10", rating: 10, coins: PERFECT_TEN_COINS };
  return { tier, maxRank: false, percent, next: target, remaining: (ceiling - h) / 100 };
}

// Milestone keys a rating has reached, lowest first. Perfect 10 is included
// only at exactly 10.00.
export function milestonesReached(rating) {
  const h = toHundredths(rating);
  const keys = MILESTONE_TIERS.filter((tier) => h >= minHundredths(tier)).map((tier) => tier.id);
  if (h >= RATING_MAX_HUNDREDTHS) keys.push(PERFECT_TEN_KEY);
  return keys;
}
