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

  const mostWins = await readChessLeaderboard(fake.db, { period: "all-time", metric: "wins", limit: 10, now });
  assert.equal(mostWins.entries[0].username, "alpha");
  assert.equal(mostWins.entries[0].uid, undefined);
  assert.equal(mostWins.entries[0].wins, 2);
  assert.equal(mostWins.entries[0].longestStreak, 2);
  assert.equal(mostWins.entries[0].photo, "https://images.example/a.webp");
  assert.equal(mostWins.entries[0].email, undefined);

  const rating = await readChessLeaderboard(fake.db, { period: "all-time", metric: "rating", limit: 50, now });
  assert.equal(rating.limit, 50);
  assert.equal(rating.entries.length, 2);
  assert.ok(rating.entries[0].rating > rating.entries[1].rating);
  const streak = await readChessLeaderboard(fake.db, { period: "all-time", metric: "streak", limit: 100, now });
  assert.equal(streak.limit, 100);
  assert.equal(streak.entries[0].longestStreak, 2);

  const weekly = await readChessLeaderboard(fake.db, { period: "weekly", metric: "points", limit: 10, now });
  assert.equal(weekly.week, "2026-W02");
  assert.equal(weekly.entries[0].username, "alpha");
  assert.equal(weekly.entries[0].points, 6);
  assert.equal(weekly.entries[0].played, 3);
  assert.equal(weekly.entries[0].longestStreak, 2);
  assert.equal(fake.log.gets, 4, "each leaderboard page performs one materialized-index query, not per-player stats reads");
});

test("invalid leaderboard choices fall back to safe supported period, metric, and page size", async () => {
  const fake = createFakeFirestore();
  const result = await readChessLeaderboard(fake.db, { period: "nope", metric: "points", limit: 999 });
  assert.deepEqual([result.period, result.metric, result.limit], ["all-time", "rating", 10]);
});
