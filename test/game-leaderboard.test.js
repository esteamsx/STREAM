import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readGameLeaderboard } from "../services/game-leaderboard.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

test("game leaderboards rank only rated stats for the selected game", async () => {
  const fake = createFakeFirestore();
  fake.stores.set("playerStats", new Map([
    ["player-a", { games: {
      ludo: { rating: 6.2, ratedGames: 3, played: 4, wins: 3, losses: 1, draws: 0, ratingChangePercent: 2.4 },
      chess: { rating: 5.1, ratedGames: 2, played: 2, wins: 2 },
    } }],
    ["player-b", { games: {
      ludo: { rating: 5.6, ratedGames: 2, played: 3, wins: 1, losses: 2, draws: 0, ratingChangePercent: -1.8 },
      whot: { rating: 9.9, ratedGames: 20, played: 20, wins: 20 },
    } }],
    ["threshold", { games: { ludo: { rating: 4.5, ratedGames: 1, played: 1, wins: 1 } } }],
    ["other-game-only", { games: { ttt: { rating: 9.8, ratedGames: 20, played: 20, wins: 20 } } }],
    ["unrated", { games: { ludo: { rating: 5, ratedGames: 0, played: 8, wins: 6 } } }],
    ["guest_anon", { games: { ludo: { rating: 9.7, ratedGames: 10, played: 10, wins: 10 } } }],
  ]));

  const result = await readGameLeaderboard(fake.db, {
    game: "ludo",
    limit: 50,
    getProfile: async (uid) => ({ username: uid, name: `Player ${uid}`, photo: "https://images.example/player.webp", email: "private@example.com" }),
  });
  assert.equal(result.game, "ludo");
  assert.equal(result.limit, 50);
  assert.deepEqual(result.entries.map((row) => [row.username, row.rating]), [["player-a", 6.2], ["player-b", 5.6]]);
  assert.deepEqual([result.entries[0].wins, result.entries[0].losses, result.entries[0].ratingChangePercent], [3, 1, 2.4]);
  assert.equal(result.entries[0].draws, 0);
  assert.equal(result.entries[0].photo, "https://images.example/player.webp");
  assert.equal("email" in result.entries[0], false);
  assert.equal(typeof result.entries[0].uid, "string");
});

test("shared non-Chess game leaderboard displays draws after losses", async () => {
  const ui = await readFile(new URL("../public/game-leaderboard.js", import.meta.url), "utf8");
  assert.match(ui, /\["Rank", "Player", "Rating", "Wins", "Losses", "Draws", "Change"\]/);
  assert.match(ui, /Number\(row\.draws \|\| 0\)\.toLocaleString\(\)/);
  assert.match(ui, /colspan: "7"/);
});

test("unsupported game names and invalid page sizes fall back safely", async () => {
  const fake = createFakeFirestore();
  assert.deepEqual(await readGameLeaderboard(fake.db, { game: "chess" }), { game: null, limit: 10, entries: [] });
  const result = await readGameLeaderboard(fake.db, { game: "whot", limit: 999 });
  assert.deepEqual([result.game, result.limit, result.entries.length], ["whot", 10, 0]);
});
