import { RATING_START, displayRating } from "./player-rating.js";
import { isBusinessActive } from "./business-rules.js";

const WAT_OFFSET_MS = 60 * 60 * 1000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ALL_TIME_COLLECTION = "chessLeaderboard";
const RATED_COLLECTION = "chessLeaderboardRated";
const PLAYER_STATS_COLLECTION = "playerStats";
const MIN_CHESS_LEADERBOARD_RATING = 4.5;

export function chessWatWeekKey(timestamp) {
  const local = new Date(Number(timestamp) + WAT_OFFSET_MS);
  const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  day.setUTCDate(day.getUTCDate() + 3 - ((day.getUTCDay() + 6) % 7));
  const year = day.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(year, 0, 4));
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 3 - ((firstThursday.getUTCDay() + 6) % 7));
  const week = 1 + Math.round((day.getTime() - firstThursday.getTime()) / WEEK_MS);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export function chessWeeklyCollection(weekKey) {
  return `chessLeaderboardWeekly_${String(weekKey || "").replace(/[^0-9W-]/g, "")}`;
}

function safeProfile(profile = {}) {
  const photo = String(profile.photo || "");
  return {
    username: String(profile.username || "").trim().slice(0, 40),
    name: String(profile.name || "").trim().slice(0, 80),
    verified: profile.verified === true || isBusinessActive(profile),
    photo: /^https:\/\//i.test(photo) || /^\/api\/chess\/avatar\/[A-Za-z0-9_-]+(?:\?v=[a-f0-9]+)?$/i.test(photo) ? photo.slice(0, 700) : null,
  };
}

export async function leaderboardWritesForChessResult(db, tx, entries, resultPlayers, timestamp) {
  const accounts = entries.filter((entry) => entry.uid && !String(entry.uid).startsWith("guest_"));
  if (!accounts.length) return [];
  const weekKey = chessWatWeekKey(timestamp);
  const weeklyCollection = chessWeeklyCollection(weekKey);
  const refs = accounts.map((entry) => ({
    all: db.collection(ALL_TIME_COLLECTION).doc(entry.uid),
    week: db.collection(weeklyCollection).doc(entry.uid),
    rated: entry.g.ratedGames > 0 ? db.collection(RATED_COLLECTION).doc(entry.uid) : null,
  }));
  const readRefs = refs.flatMap((refsForPlayer) => [refsForPlayer.all, refsForPlayer.week, ...(refsForPlayer.rated ? [refsForPlayer.rated] : [])]);
  const snapshots = await Promise.all(readRefs.map((ref) => tx.get(ref)));
  const writes = [];
  let offset = 0;
  for (let i = 0; i < accounts.length; i++) {
    const entry = accounts[i];
    const player = resultPlayers.find((candidate) => String(candidate.uid) === String(entry.uid)) || {};
    const profile = safeProfile(player.profile);
    const allSnap = snapshots[offset++];
    const weekSnap = snapshots[offset++];
    const ratedSnap = refs[i].rated ? snapshots[offset++] : null;
    const priorAll = allSnap.exists ? allSnap.data() || {} : {};
    const priorWeek = weekSnap.exists ? weekSnap.data() || {} : {};
    const won = entry.outcome === "win";
    const allCurrentStreak = won ? Math.max(0, Number(priorAll.currentStreak) || 0) + 1 : 0;
    const weekCurrentStreak = won ? Math.max(0, Number(priorWeek.currentStreak) || 0) + 1 : 0;
    const all = {
      uid: entry.uid, ...profile,
      played: entry.g.played, wins: entry.g.wins, losses: entry.g.losses, draws: entry.g.draws,
      rating: Number(entry.g.rating) || 5, ratedGames: entry.g.ratedGames,
      currentStreak: allCurrentStreak,
      longestStreak: Math.max(Number(priorAll.longestStreak) || 0, allCurrentStreak),
      updatedAt: timestamp,
    };
    const week = {
      uid: entry.uid, week: weekKey, ...profile,
      played: (Number(priorWeek.played) || 0) + 1,
      wins: (Number(priorWeek.wins) || 0) + (won ? 1 : 0),
      losses: (Number(priorWeek.losses) || 0) + (entry.outcome === "loss" ? 1 : 0),
      draws: (Number(priorWeek.draws) || 0) + (entry.outcome === "draw" ? 1 : 0),
      rating: Number(entry.g.rating) || 5,
      ratedGames: entry.g.ratedGames,
      currentStreak: weekCurrentStreak,
      longestStreak: Math.max(Number(priorWeek.longestStreak) || 0, weekCurrentStreak),
      updatedAt: timestamp,
    };
    week.points = week.wins * 3 + week.draws;
    writes.push({ ref: refs[i].all, data: all }, { ref: refs[i].week, data: week });
    if (ratedSnap) writes.push({ ref: refs[i].rated, data: all });
  }
  return writes;
}

const METRICS = new Set(["rating", "wins", "streak", "points"]);

function chessRatingEntry(doc) {
  const row = doc.data() || {};
  const game = row.games && row.games.chess && typeof row.games.chess === "object" ? row.games.chess : {};
  const ratedGames = Math.max(0, Math.floor(Number(game.ratedGames) || 0));
  const ratingValue = Number(game.rating);
  const rating = displayRating(Number.isFinite(ratingValue) ? ratingValue : RATING_START);
  const ratingChangePercent = game.ratingChangePercent == null || !Number.isFinite(Number(game.ratingChangePercent)) ? null : Number(game.ratingChangePercent);
  const totals = { played: 0, wins: 0, losses: 0, draws: 0 };
  for (const key of Object.keys(totals)) totals[key] = Math.max(0, Math.floor(Number(game[key]) || 0));
  return { id: String(doc.id), rating, ratingChangePercent, ratedGames, ...totals };
}

export async function readChessLeaderboard(db, { period = "all-time", metric, limit = 10, now = Date.now(), getProfile = null } = {}) {
  if (!db) return { period, metric: "rating", limit: 0, week: null, entries: [] };
  const periodKey = period === "weekly" ? "weekly" : "all-time";
  const defaultMetric = periodKey === "weekly" ? "points" : "rating";
  const validMetric = periodKey === "weekly" ? new Set(["points", "wins", "streak"]) : new Set(["rating", "wins", "streak"]);
  const metricKey = METRICS.has(metric) && validMetric.has(metric) ? metric : defaultMetric;
  const pageSize = [10, 50, 100].includes(Number(limit)) ? Number(limit) : 10;
  const week = periodKey === "weekly" ? chessWatWeekKey(now) : null;

  if (periodKey === "all-time" && metricKey === "rating") {
    const snapshot = await db.collection(PLAYER_STATS_COLLECTION).get();
    const ranked = snapshot.docs
      .filter((doc) => !String(doc.id).startsWith("guest_"))
      .map(chessRatingEntry)
      .filter((entry) => entry.ratedGames > 0 && entry.rating > MIN_CHESS_LEADERBOARD_RATING)
      .sort((a, b) => b.rating - a.rating || b.wins - a.wins || a.id.localeCompare(b.id))
      .slice(0, pageSize);
    const entries = await Promise.all(ranked.map(async (entry, index) => {
      let profile = {};
      if (typeof getProfile === "function") {
        try { profile = await getProfile(entry.id) || {}; } catch { /* keep a ranked row if profile details are unavailable */ }
      }
      const resolved = safeProfile(profile);
      const username = resolved.username || entry.id;
      return {
        rank: index + 1,
        uid: entry.id,
        username,
        name: resolved.name || username,
        verified: resolved.verified,
        photo: resolved.photo,
        rating: entry.rating,
        ratingChangePercent: entry.ratingChangePercent,
        ratedGames: entry.ratedGames,
        played: entry.played,
        wins: entry.wins,
        losses: entry.losses,
        draws: entry.draws,
        longestStreak: 0,
        points: 0,
      };
    }));
    return { period: periodKey, metric: metricKey, limit: pageSize, week, entries };
  }

  const collection = periodKey === "weekly" ? chessWeeklyCollection(week) : ALL_TIME_COLLECTION;
  const sortField = metricKey === "streak" ? "longestStreak" : metricKey;
  const snapshot = await db.collection(collection).orderBy(sortField, "desc").limit(pageSize).get();
  const entries = await Promise.all(snapshot.docs.map(async (doc, index) => {
    const row = doc.data() || {};
    let profile = null;
    if (typeof getProfile === "function") {
      try { profile = await getProfile(String(doc.id)); } catch { /* retain the stored projection when profile lookup fails */ }
    }
    const currentProfile = profile ? safeProfile(profile) : {};
    const username = currentProfile.username || String(row.username || doc.id).slice(0, 40);
    return {
      rank: index + 1,
      uid: String(doc.id),
      username,
      name: currentProfile.name || String(row.name || username).slice(0, 80),
      verified: currentProfile.verified === true,
      photo: currentProfile.photo || row.photo || null,
      rating: Number(row.rating) || 5,
      ratedGames: Math.max(0, Number(row.ratedGames) || 0),
      played: Math.max(0, Number(row.played) || 0),
      wins: Math.max(0, Number(row.wins) || 0),
      losses: Math.max(0, Number(row.losses) || 0),
      draws: Math.max(0, Number(row.draws) || 0),
      longestStreak: Math.max(0, Number(row.longestStreak) || 0),
      points: Math.max(0, Number(row.points) || 0),
    };
  }));
  return { period: periodKey, metric: metricKey, limit: pageSize, week, entries };
}
