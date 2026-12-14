import test from "node:test";
import assert from "node:assert/strict";
import { chessWatWeekKey, readChessLeaderboard } from "../services/chess-leaderboard.js";
import { createPlayerStats, outcomesFromChess } from "../services/player-stats.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { log() {}, warn() {}, error() {} };

test("weekly leaderboard keys use Nigeria's WAT calendar across the UTC Sunday boundary", () => {
  assert.equal(chessWatWeekKey(Date.UTC(2026, 0, 4, 22, 59)), "2026-W01");
  assert.equal(chessWatWeekKey(Date.UTC(2026, 0, 4, 23, 0)), "2026-W02");
  assert.equal(chessWatWeekKey(Date.UTC(2025, 11, 31, 23, 30)), "2026-W01");
});

test("only accepted Chess stat transactions feed all-time and weekly ranking metrics", async () => {
  const fake = createFakeFirestore();
  const now = Date.UTC(2026, 0, 4, 23, 0);
  const stats = createPlayerStats({ db: fake.db, now: () => now, log: quiet });
  const game = (id, winner) => outcomesFromChess({
    id, players: { w: "account-a", b: "account-b" },
    profiles: {
      "account-a": { username: "alpha", name: "Alpha Player", photo: "https://images.example/a.webp", email: "private@example.com" },
      "account-b": { username: "beta", name: "Beta Player", photo: null },
    },
    moves: Array.from({ length: 20 }, (_, i) => ({ uci: `m${i}` })),
    result: { winner, reason: "checkmate" },
  });
  await stats.recordResult(game("rank-1", "w"));
  await stats.recordResult(game("rank-2", "w"));
  await stats.recordResult(game("rank-3", "b"));
  assert.equal((await stats.recordResult(game("rank-3", "b"))).skipped, "duplicate");
  assert.equal((await stats.recordResult({ ...game("friendly-rank", "w"), friendly: true })).skipped, "friendly");

  const getCurrentProfile = async (uid) => ({
    username: uid === "account-a" ? "alpha" : "beta",
    name: uid === "account-a" ? "Alpha Player" : "Beta Player",
    photo: uid === "account-a" ? "https://images.example/current.webp" : null,
  });
  const mostWins = await readChessLeaderboard(fake.db, { period: "all-time", metric: "wins", limit: 10, now, getProfile: getCurrentProfile });
  assert.equal(mostWins.entries[0].username, "alpha");
  assert.equal(mostWins.entries[0].uid, "account-a");
  assert.equal(mostWins.entries[0].wins, 2);
  assert.equal(mostWins.entries[0].longestStreak, 2);
  assert.equal(mostWins.entries[0].photo, "https://images.example/current.webp");
  assert.equal(mostWins.entries[0].email, undefined);

  const rating = await readChessLeaderboard(fake.db, {
    period: "all-time", metric: "rating", limit: 50, now,
    getProfile: async (uid) => ({ username: uid === "account-a" ? "alpha" : "beta", name: uid === "account-a" ? "Alpha Player" : "Beta Player" }),
  });
  assert.equal(rating.limit, 50);
  assert.equal(rating.entries.length, 2);
  assert.ok(rating.entries.every((entry) => entry.rating > 4.5));
  // Glicko moves new players a lot, so the order is decided by the ratings, not by who won more games.
  assert.deepEqual(rating.entries.map((e) => e.rating), [...rating.entries.map((e) => e.rating)].sort((x, y) => y - x));
  const alpha = rating.entries.find((entry) => entry.username === "alpha");
  assert.equal(alpha.name, "Alpha Player");
  assert.equal(alpha.losses, 1);
  assert.ok(alpha.ratingChangePercent > 0, "the cumulative change retains the two wins and the later loss");
  assert.ok(Number.isFinite(fake.raw("playerStats", "account-b").games.chess.ratingChangePercent), "the opponent's cumulative change keeps adding up across both losses and the win");
  const streak = await readChessLeaderboard(fake.db, { period: "all-time", metric: "streak", limit: 100, now });
  assert.equal(streak.limit, 100);
  assert.equal(streak.entries[0].longestStreak, 2);

  const weekly = await readChessLeaderboard(fake.db, { period: "weekly", metric: "points", limit: 10, now, getProfile: getCurrentProfile });
  assert.equal(weekly.week, "2026-W02");
  assert.equal(weekly.entries[0].username, "alpha");
  assert.equal(weekly.entries[0].points, 6);
  assert.equal(weekly.entries[0].played, 3);
  assert.equal(weekly.entries[0].longestStreak, 2);
  assert.equal(weekly.entries[0].photo, "https://images.example/current.webp");
  assert.equal(fake.log.gets, 4, "each leaderboard page performs one collection query, not per-player stats reads");
});

test("all-time rating leaderboard includes rated Chess players above 4.5 and resolves names", async () => {
  const fake = createFakeFirestore();
  fake.stores.set("playerStats", new Map([
    ["site-top", { games: {
      chess: { rating: 6.2, ratedGames: 2, played: 2, wins: 2 },
      ttt: { rating: 9.8, ratedGames: 20, played: 20, wins: 20 },
    } }],
    ["site-next", { games: {
      chess: { rating: 5.6, ratedGames: 3, played: 4, wins: 2 },
      whot: { rating: 9.9, ratedGames: 20, played: 20, wins: 20 },
    } }],
    ["site-loser", { games: { chess: { rating: 4.6, ratedGames: 2, played: 2, losses: 2 } } }],
    ["site-floor", { games: { chess: { rating: 4.5, ratedGames: 2, played: 2, losses: 2 } } }],
    ["site-baseline", { games: { chess: { rating: 5, ratedGames: 0, played: 0 } } }],
    ["guest_anonymous", { games: { chess: { rating: 9.5, ratedGames: 2, wins: 2 } } }],
  ]));
  const result = await readChessLeaderboard(fake.db, {
    metric: "rating",
    getProfile: async (uid) => ({ username: uid, name: `Player ${uid}`, photo: "https://images.example/player.webp" }),
  });
  assert.deepEqual(result.entries.map((entry) => [entry.username, entry.rating]), [["site-top", 6.2], ["site-next", 5.6], ["site-loser", 4.6]]);
  assert.equal(result.entries[0].name, "Player site-top");
  assert.equal(result.entries[0].photo, "https://images.example/player.webp");
  assert.equal(result.entries[0].wins, 2);
  assert.equal(result.entries[0].uid, "site-top");

  const fallback = await readChessLeaderboard(fake.db, { metric: "rating" });
  assert.equal(fallback.entries[0].uid, "site-top");
  assert.equal(fallback.entries[0].username, "site-top");
  assert.equal(fallback.entries[0].name, "site-top");
});

test("invalid leaderboard choices fall back to safe supported period, metric, and page size", async () => {
  const fake = createFakeFirestore();
  const result = await readChessLeaderboard(fake.db, { period: "nope", metric: "points", limit: 999 });
  assert.deepEqual([result.period, result.metric, result.limit], ["all-time", "rating", 10]);
});
