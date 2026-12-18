import { RATING_START, displayRating } from "./player-rating.js";
import { isBusinessActive } from "./business-rules.js";

export const LEADERBOARD_GAMES = Object.freeze(["ludo", "snakes", "ttt", "whot"]);
export const MIN_GAME_LEADERBOARD_RATING = 4.5;
const PLAYER_STATS_COLLECTION = "playerStats";

function safeProfile(profile = {}) {
  const photo = String(profile.photo || "");
  return {
    username: String(profile.username || "").trim().slice(0, 40),
    name: String(profile.name || "").trim().slice(0, 80),
    verified: profile.verified === true || isBusinessActive(profile),
    photo: /^https:\/\//i.test(photo) || /^\/api\/chess\/avatar\/[A-Za-z0-9_-]+(?:\?v=[a-f0-9]+)?$/i.test(photo) ? photo.slice(0, 700) : null,
  };
}

export async function readGameLeaderboard(db, { game, limit = 10, getProfile = null } = {}) {
  const gameKey = LEADERBOARD_GAMES.includes(String(game)) ? String(game) : null;
  const pageSize = [10, 50, 100].includes(Number(limit)) ? Number(limit) : 10;
  if (!db || !gameKey) return { game: gameKey, limit: db ? pageSize : 0, entries: [] };

  const snapshot = await db.collection(PLAYER_STATS_COLLECTION).get();
  const ranked = snapshot.docs
    .filter((doc) => !String(doc.id).startsWith("guest_"))
    .map((doc) => {
      const row = doc.data() || {};
      const stats = row.games && row.games[gameKey] && typeof row.games[gameKey] === "object" ? row.games[gameKey] : {};
      const ratingValue = Number(stats.rating);
      const rating = displayRating(Number.isFinite(ratingValue) ? ratingValue : RATING_START);
      const ratedGames = Math.max(0, Math.floor(Number(stats.ratedGames) || 0));
      return {
        id: String(doc.id), rating, ratedGames,
        diamond: !!(row.ratingMilestones && row.ratingMilestones.diamond),
        ratingChangePercent: stats.ratingChangePercent == null || !Number.isFinite(Number(stats.ratingChangePercent)) ? null : Number(stats.ratingChangePercent),
        played: Math.max(0, Math.floor(Number(stats.played) || 0)),
        wins: Math.max(0, Math.floor(Number(stats.wins) || 0)),
        losses: Math.max(0, Math.floor(Number(stats.losses) || 0)),
        draws: Math.max(0, Math.floor(Number(stats.draws) || 0)),
      };
    })
    .filter((entry) => entry.ratedGames > 0 && entry.rating > MIN_GAME_LEADERBOARD_RATING)
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins || a.id.localeCompare(b.id))
    .slice(0, pageSize);

  const entries = await Promise.all(ranked.map(async (entry, index) => {
    let profile = {};
    if (typeof getProfile === "function") {
      try { profile = await getProfile(entry.id) || {}; } catch { /* keep the ranked result if profile data is unavailable */ }
    }
    return {
      rank: index + 1,
      uid: entry.id,
      ...safeProfile(profile),
      rating: entry.rating,
      ratingChangePercent: entry.ratingChangePercent,
      diamond: entry.diamond,
      ratedGames: entry.ratedGames,
      played: entry.played,
      wins: entry.wins,
      losses: entry.losses,
      draws: entry.draws,
    };
  }));
  return { game: gameKey, limit: pageSize, entries };
}
