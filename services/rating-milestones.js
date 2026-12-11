import { MILESTONE_TIERS, PERFECT_TEN_KEY, PERFECT_TEN_COINS, tierById, formatRating } from "../public/rating-tiers.js";

export const RATING_MILESTONE_NOTIFICATION = "rating_milestone";

export function milestoneMessage(key, rating, coins = 0) {
  const shown = formatRating(rating);
  if (key === PERFECT_TEN_KEY) {
    return `Perfect 10! You reached the maximum rating of ${shown}.${coins ? ` ${coins} coins were added to your balance.` : ""}`;
  }
  const tier = tierById(key);
  if (!tier) return `Rating milestone reached at ${shown}.`;
  return `${tier.name} unlocked! Your rating reached ${shown}.${key === "diamond" ? " Your Diamond profile badge is now permanently yours." : ""}`;
}

// Delivers the announcements for milestones that player-stats has already
// recorded. player-stats only calls this for the transaction that actually
// created the milestone record, so each milestone is delivered at most once
// per player. This service never decides who earned what.
export function createRatingMilestones({ addNotification, getUserProfile, sendMilestoneEmail, creditPerfectTen = null, log = console } = {}) {
  async function handle({ uid, unlocked }) {
    if (!uid || String(uid).startsWith("guest_") || !Array.isArray(unlocked) || !unlocked.length) return { delivered: 0 };
    const known = new Set([...MILESTONE_TIERS.map((tier) => tier.id), PERFECT_TEN_KEY]);
    const items = unlocked.filter((item) => item && known.has(item.key));
    if (!items.length) return { delivered: 0 };

    let coins = 0;
    if (items.some((item) => item.key === PERFECT_TEN_KEY) && typeof creditPerfectTen === "function") {
      try {
        const credited = await creditPerfectTen(uid);
        coins = credited && credited.credited ? Number(credited.coins) || PERFECT_TEN_COINS : 0;
      } catch (err) {
        log.error("[rating-milestones] coin reward failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      }
    }

    for (const item of items) {
      const itemCoins = item.key === PERFECT_TEN_KEY ? coins : 0;
      try {
        await addNotification(uid, RATING_MILESTONE_NOTIFICATION, milestoneMessage(item.key, item.rating, itemCoins), { tier: item.key, rating: item.rating, coins: itemCoins });
      } catch (err) {
        log.error("[rating-milestones] notification failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
      }
    }

    // One email per reaching event. If several tiers were crossed at once the
    // highest is announced; the earlier ones are still listed in the centre.
    const tierItems = items.filter((item) => item.key !== PERFECT_TEN_KEY);
    const mailItems = [];
    if (tierItems.length) mailItems.push(tierItems[tierItems.length - 1]);
    const perfect = items.find((item) => item.key === PERFECT_TEN_KEY);
    if (perfect) mailItems.push({ ...perfect, coins });
    if (!mailItems.length || typeof sendMilestoneEmail !== "function") return { delivered: items.length, emailed: 0 };

    let emailed = 0;
    try {
      const profile = await getUserProfile(uid);
      if (profile && profile.email && !profile.pendingDeletion) {
        for (const item of mailItems) {
          try {
            await sendMilestoneEmail({
              email: profile.email,
              name: profile.firstName || profile.username || "Player",
              username: profile.username || "",
              tier: item.key,
              rating: item.rating,
              coins: item.coins || 0,
            });
            emailed += 1;
          } catch (err) {
            log.error("[rating-milestones] email failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
          }
        }
      }
    } catch (err) {
      log.error("[rating-milestones] profile read failed: " + String((err && (err.code || err.message)) || err).slice(0, 120));
    }
    return { delivered: items.length, emailed };
  }

  return { handle };
}
