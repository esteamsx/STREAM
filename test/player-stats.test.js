import test from "node:test";
import assert from "node:assert/strict";
import { createPlayerStats, classifyEnding, outcomesFromChess, outcomesFromSeats, outcomesFromLudo } from "../services/player-stats.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { log() {}, warn() {}, error() {} };
function make(startT = 1_800_000_000_000) {
  const fake = createFakeFirestore();
  const clock = { t: startT };
  const stats = createPlayerStats({ db: fake.db, now: () => clock.t, log: quiet });
  return { fake, clock, stats };
}
const duel = (gameId, a, b, outcomeA, extra = {}) => ({ kind: "chess", gameId, reason: "checkmate", length: 30, players: [{ uid: a, outcome: outcomeA }, { uid: b, outcome: outcomeA === "win" ? "loss" : outcomeA === "loss" ? "win" : "draw" }], ...extra });

test("a finished game updates games, wins, losses and the rating for both players", async () => {
  const { stats } = make();
  const res = await stats.recordResult(duel("g1", "A", "B", "win"));
  assert.equal(res.rated, true);
  const a = await stats.getStats("A", "chess");
  const b = await stats.getStats("B", "chess");
  assert.deepEqual([a.played, a.wins, a.losses, a.draws], [1, 1, 0, 0]);
  assert.deepEqual([b.played, b.wins, b.losses, b.draws], [1, 0, 1, 0]);
  assert.ok(a.rating > 5 && b.rating < 5);
});

test("verified Chess results with fewer than three moves by either color are skipped", async () => {
  const { stats, fake } = make();
  const result = duel("too-short", "A", "B", "win", {
    moveColorsKnown: true,
    movesByColor: { w: 3, b: 2 },
  });
  assert.equal((await stats.recordResult(result)).skipped, "minimum_moves");
  assert.equal(fake.raw("playerStats", "A"), undefined);
  assert.equal(fake.raw("chessLeaderboard", "A"), undefined);
});

test("verified Chess results with at least three moves by both colors are counted", async () => {
  const { stats } = make();
  const result = duel("long-enough", "A", "B", "win", {
    moveColorsKnown: true,
    movesByColor: { w: 3, b: 3 },
  });
  assert.equal((await stats.recordResult(result)).rated, true);
  assert.deepEqual(await stats.getStats("A", "chess"), { played: 1, wins: 1, losses: 0, draws: 0, rating: 6.6, rated: true });
});

test("rated results store trend percentages independently for other games", async () => {
  const { stats, fake } = make();
  const ludo = outcomesFromSeats("ludo", {
    id: "ludo-trend-1", seq: 20, result: { winner: 0 },
    players: [{ uid: "A", seat: 0 }, { uid: "B", seat: 1 }],
  });
  await stats.recordResult(ludo);
  assert.ok(fake.raw("playerStats", "A").games.ludo.ratingChangePercent > 0);
  assert.ok(fake.raw("playerStats", "B").games.ludo.ratingChangePercent < 0);
});

test("rating-change percentages accumulate across all five games", async () => {
  const { stats, fake } = make();
  for (const kind of ["chess", "ludo", "snakes", "ttt", "whot"]) {
    const base = { played: 10, wins: 6, losses: 4, draws: 0, rating: 5.4, ratedGames: 10, pairs: {}, recent: [] };
    await fake.db.collection("playerStats").doc("A").set({ games: { [kind]: { ...base, ratingChangePercent: 8 } } });
    await fake.db.collection("playerStats").doc("B").set({ games: { [kind]: { ...base, ratingChangePercent: -4 } } });
    const gameId = `cumulative-${kind}`;
    const result = kind === "chess"
      ? duel(gameId, "A", "B", "win")
      : outcomesFromSeats(kind, { id: gameId, seq: 24, result: { winner: 0 }, players: [{ uid: "A", seat: 0 }, { uid: "B", seat: 1 }] });

    assert.equal((await stats.recordResult(result)).rated, true, `${kind} match is rated`);
    for (const [uid, startingChange] of [["A", 8], ["B", -4]]) {
      const game = fake.raw("playerStats", uid).games[kind];
      const matchChangePercent = ((game.rating - base.rating) / base.rating) * 100;
      assert.ok(Math.abs(game.ratingChangePercent - (startingChange + matchChangePercent)) < 1e-10, `${kind} preserves and adds the match change for ${uid}`);
    }
  }
});

test("friendly Chess results are not counted in competitive stats or ratings", async () => {
  const { stats } = make();
  await stats.recordResult(duel("rated-before-friendly", "A", "B", "win"));
  const beforeA = await stats.getStats("A", "chess");
  const beforeB = await stats.getStats("B", "chess");
  for (const [i, outcome] of ["win", "loss", "draw"].entries()) {
    const result = await stats.recordResult(duel("friendly-" + i, "A", "B", outcome, { friendly: true }));
    assert.equal(result.skipped, "friendly");
  }
  assert.deepEqual(await stats.getStats("A", "chess"), beforeA);
  assert.deepEqual(await stats.getStats("B", "chess"), beforeB);
});

test("three rated wins between two new players follow Glicko: big early moves that shrink as the rating deviation falls", async () => {
  const { stats, clock, fake } = make();
  const seen = [];
  for (let i = 1; i <= 3; i++) {
    clock.t += 60_000;
    assert.equal((await stats.recordResult(duel("win-" + i, "A", "B", "win"))).rated, true);
    seen.push(fake.raw("playerStats", "A").games.chess.rating);
  }
  assert.deepEqual(seen, [6.62, 7.2, 7.53]);
  assert.equal(fake.raw("playerStats", "B").games.chess.rating, 2.47);
  assert.equal(fake.raw("playerStats", "A").games.chess.rd, 243.2);
});

test("draws count as draws for both players", async () => {
  const { stats } = make();
  await stats.recordResult(duel("g1", "A", "B", "draw", { reason: "stalemate" }));
  const a = await stats.getStats("A", "chess");
  assert.deepEqual([a.played, a.wins, a.losses, a.draws], [1, 0, 0, 1]);
  assert.equal(a.rating, 5);
});

test("a verified material-advantage timeout with no moves is skipped as too short", async () => {
  const { stats } = make();
  const result = outcomesFromChess({
    id: "timeout-material-draw",
    players: { w: "A", b: "B" },
    moves: [],
    result: { winner: null, reason: "timeout_material_draw" },
  });
  assert.deepEqual(result.players.map((p) => p.outcome), ["draw", "draw"]);
  assert.equal((await stats.recordResult(result)).skipped, "minimum_moves");
  assert.equal((await stats.recordResult(result)).skipped, "minimum_moves");
  for (const uid of ["A", "B"]) {
    const player = await stats.getStats(uid, "chess");
    assert.deepEqual([player.played, player.wins, player.losses, player.draws, player.rating], [0, 0, 0, 0, 5]);
  }
});

test("draw ratings move toward the opponent when player ratings differ", async () => {
  const { stats, clock } = make();
  await stats.recordResult(duel("g1", "A", "B", "win"));
  const aBefore = await stats.getStats("A", "chess");
  const bBefore = await stats.getStats("B", "chess");
  assert.ok(aBefore.rating > bBefore.rating);
  clock.t += 60_000;
  const result = await stats.recordResult(duel("g2", "A", "B", "draw", { reason: "stalemate" }));
  assert.equal(result.rated, true);
  const aAfter = await stats.getStats("A", "chess");
  const bAfter = await stats.getStats("B", "chess");
  assert.ok(await stats.getExactRating("A", "chess") < aBefore.rating);
  assert.ok(await stats.getExactRating("B", "chess") > bBefore.rating);
});

test("equal-rated draws remain neutral instead of receiving a non-Elo streak penalty", async () => {
  const { stats, clock } = make();
  await stats.recordResult(duel("draw-1", "A", "B", "draw", { reason: "stalemate" }));
  const afterFirst = await stats.getStats("A", "chess");
  assert.equal(afterFirst.rating, 5);
  clock.t += 60_000;
  await stats.recordResult(duel("draw-2", "A", "B", "draw", { reason: "stalemate" }));
  assert.equal((await stats.getStats("A", "chess")).rating, 5);
  clock.t += 60_000;
  await stats.recordResult(duel("draw-3", "A", "B", "draw", { reason: "stalemate" }));
  assert.equal((await stats.getStats("A", "chess")).rating, 5);
});

test("the same game can never be counted twice", async () => {
  const { stats } = make();
  await stats.recordResult(duel("g1", "A", "B", "win"));
  const again = await stats.recordResult(duel("g1", "A", "B", "win"));
  assert.equal(again.skipped, "duplicate");
  assert.equal((await stats.getStats("A", "chess")).played, 1);
});

test("exact ratings preserve two-decimal threshold values while display stats remain rounded", async () => {
  const { stats, fake } = make();
  await fake.db.collection("playerStats").doc("A").set({ games: { chess: { rating: 8.54, ratedGames: 12 } } });
  assert.equal(await stats.getExactRating("A", "chess"), 8.54);
  assert.equal((await stats.getStats("A", "chess")).rating, 8.5);
});

test("non-friendly Chess games against guests rate the registered player using the guest baseline", async () => {
  const { stats, fake } = make();
  const res = await stats.recordResult(duel("g1", "HOST", "guest_abc", "win"));
  assert.equal(res.rated, true);
  const host = await stats.getStats("HOST", "chess");
  assert.equal(host.played, 1);
  assert.equal(host.wins, 1);
  assert.ok(host.rating > 5);
  assert.ok(fake.raw("playerStats", "guest_abc").games.chess.guestRating < 5);
});

test("guest Chess rematches are rated only up to the existing per-opponent cap", async () => {
  const { stats, clock, fake } = make();
  const results = [];
  for (let i = 1; i <= 6; i++) {
    clock.t += 60_000;
    results.push(await stats.recordResult(duel("guest-win-" + i, "HOST", "guest_abc", "win")));
  }
  assert.deepEqual(results.slice(0, 5).map((result) => result.rated), [true, true, true, true, true]);
  assert.equal(results[5].rated, false);
  assert.ok((await stats.getStats("HOST", "chess")).rating > 5);
  assert.ok(fake.raw("playerStats", "guest_abc").games.chess.guestRating < 5);
});

test("a rated Chess loss to a baseline guest lowers the registered player's rating exactly once", async () => {
  const { stats, fake } = make();
  await fake.db.collection("playerStats").doc("HOST").set({ games: { chess: {
    played: 12, wins: 10, losses: 1, draws: 1, rating: 6.4, ratedGames: 12,
    ratingChangePercent: 2.5641025641025665, recent: ["previous-game"], pairs: {},
  } } });
  const result = await stats.recordResult(duel("rated-guest-loss", "HOST", "guest_loss", "loss"));
  assert.equal(result.rated, true);
  assert.equal(result.ratings.HOST, 6.18);
  const host = fake.raw("playerStats", "HOST").games.chess;
  assert.deepEqual([host.played, host.wins, host.losses, host.draws, host.ratedGames, host.rating], [13, 10, 2, 1, 13, 6.18]);
  assert.deepEqual([fake.raw("chessLeaderboard", "HOST").rating, fake.raw("chessLeaderboardRated", "HOST").ratedGames], [6.18, 13]);
  assert.equal((await stats.recordResult(duel("rated-guest-loss", "HOST", "guest_loss", "loss"))).skipped, "duplicate");
  assert.deepEqual([fake.raw("playerStats", "HOST").games.chess.played, fake.raw("playerStats", "HOST").games.chess.losses], [13, 2]);
});

test("guest-only Chess matches remain unrated", async () => {
  const { stats } = make();
  const result = await stats.recordResult(duel("guest-only", "guest_a", "guest_b", "win"));
  assert.equal(result.rated, false);
  assert.equal((await stats.getStats("guest_a", "chess")).rating, 5);
});

test("non-Chess matches against guests are rated for both sides, once", async () => {
  const { stats, fake } = make();
  for (const kind of ["ludo", "snakes", "ttt", "whot"]) {
    const game = { id: `${kind}-guest`, seq: 20, result: { winner: 0 }, players: [{ uid: "HOST", seat: 0 }, { uid: "guest_" + kind, seat: 1 }] };
    const result = await stats.recordResult(outcomesFromSeats(kind, game));
    assert.equal(result.rated, true, kind);
    assert.ok((await stats.getStats("HOST", kind)).rating > 5, kind + " winner rises");
    assert.ok(fake.raw("playerStats", "guest_" + kind).games[kind].guestRating < 5, kind + " guest falls");
    assert.equal((await stats.recordResult(outcomesFromSeats(kind, game))).skipped, "duplicate");
  }
  const loss = await stats.recordResult(outcomesFromSeats("ttt", { id: "ttt-loss", seq: 9, result: { winner: 1 }, players: [{ uid: "HOST", seat: 0 }, { uid: "guest_ttt2", seat: 1 }] }));
  assert.equal(loss.rated, true);
  assert.ok(fake.raw("playerStats", "guest_ttt2").games.ttt.guestRating > 5);
  const draw = await stats.recordResult(outcomesFromSeats("whot", { id: "whot-draw", seq: 9, result: { winner: null }, players: [{ uid: "HOST", seat: 0 }, { uid: "guest_whotd", seat: 1 }] }));
  assert.equal(draw.rated, true);
});

test("guest-only matches in other games stay unrated", async () => {
  const { stats } = make();
  const result = await stats.recordResult(outcomesFromSeats("ludo", { id: "ludo-gg", seq: 20, result: { winner: 0 }, players: [{ uid: "guest_a", seat: 0 }, { uid: "guest_b", seat: 1 }] }));
  assert.equal(result.rated, false);
});

test("Theoleo guest results are attributed to @theodora in every game with rating, exactly once", async () => {
  const { stats, fake } = make();
  await fake.db.collection("users").doc("THEO").set({ username: "theodora", firstName: "Theodora" });
  for (const kind of ["ludo", "snakes", "ttt", "whot"]) {
    const game = { id: `${kind}-theo`, seq: 20, result: { winner: 0 }, players: [{ uid: "guest_t", seat: 0 }, { uid: "HOST", seat: 1 }], profiles: { guest_t: { name: "Theoleo" }, HOST: { name: "Host" } } };
    const result = outcomesFromSeats(kind, game);
    const first = await stats.attributeGuestResult({ kind, game, result });
    assert.equal(first.applied, true, kind);
    assert.ok((await stats.getStats("THEO", kind)).rating > 5, kind + " win raises rating");
    assert.equal((await stats.attributeGuestResult({ kind, game, result })).skipped, "duplicate");
    const lossGame = { ...game, id: `${kind}-theo-loss`, result: { winner: 1 } };
    await stats.attributeGuestResult({ kind, game: lossGame, result: outcomesFromSeats(kind, lossGame) });
    const s = await stats.getStats("THEO", kind);
    assert.deepEqual([s.played, s.wins, s.losses], [2, 1, 1]);
    const other = { ...game, id: `${kind}-other`, profiles: { guest_t: { name: "Someone" }, HOST: { name: "Host" } } };
    assert.equal((await stats.attributeGuestResult({ kind, game: other, result: outcomesFromSeats(kind, other) })).skipped, "guest_not_found");
  }
});

test("legacy all-win records exclusively against guests are recovered once", async () => {
  const { stats, fake } = make();
  await fake.db.collection("playerStats").doc("HOST").set({ games: { chess: {
    played: 3, wins: 3, losses: 0, draws: 0, rating: 5, ratedGames: 0,
    pairs: { guest_abc: [1, 2, 3] }, recent: ["old-1", "old-2", "old-3"],
  } } });
  assert.equal((await stats.getStats("HOST", "chess")).rating, 5.8);
  const recovered = fake.raw("playerStats", "HOST").games.chess;
  assert.equal(recovered.ratedGames, 3);
  assert.equal((await stats.getStats("HOST", "chess")).rating, 5.8);
});

test("short resigns and abandons are filtered, but completed timeout wins count", async () => {
  const { stats } = make();
  assert.equal((await stats.recordResult(duel("g1", "A", "B", "win", { reason: "resign", length: 2 }))).skipped, "aborted");
  assert.equal((await stats.recordResult(duel("g2", "A", "B", "win", { reason: "checkmate", length: 4 }))).counted, true);
  const timeoutWin = await stats.recordResult(duel("g3", "C", "D", "win", { reason: "move_timeout", length: 1 }));
  assert.equal(timeoutWin.counted, true);
  assert.equal(timeoutWin.rated, true);
  assert.equal((await stats.getStats("A", "chess")).played, 1);
  assert.equal((await stats.getStats("C", "chess")).wins, 1);
  assert.equal(classifyEnding("chess", "move_timeout", 1), "counted");
  assert.equal(classifyEnding("chess", "timeout", 1), "counted");
  assert.equal(classifyEnding("chess", "abandoned", 1), "aborted");
  assert.equal(classifyEnding("ttt", "resign", 2), "aborted");
  assert.equal(classifyEnding("ttt", "resign", 5), "counted");
});

test("repeat farming between the same two accounts stops moving the rating, then stops counting", async () => {
  const { stats, clock } = make();
  const results = [];
  for (let i = 0; i < 14; i++) { clock.t += 60_000; results.push(await stats.recordResult(duel("g" + i, "A", "B", "win"))); }
  assert.equal(results.slice(0, 5).every((r) => r.rated), true);
  assert.equal(results[5].rated, false);
  assert.equal(results[11].counted, true);
  assert.equal(results[12].skipped, "pair_limit");
  assert.equal(results[13].skipped, "pair_limit");
  const a = await stats.getStats("A", "chess");
  assert.equal(a.played, 12);
  const ratingAfterLimit = a.rating;
  clock.t += 25 * 3600_000;
  const fresh = await stats.recordResult(duel("late", "A", "B", "win"));
  assert.equal(fresh.rated, true);
  assert.ok((await stats.getStats("A", "chess")).rating >= ratingAfterLimit);
});

test("a player can not write their own stats: only the server result path exists", async () => {
  const { stats } = make();
  assert.deepEqual(Object.keys(stats).sort(), ["getBadgeState", "getExactRating", "getOverallStats", "getStats", "mergeGuest", "recordResult"]);
  const res = await stats.recordResult({ kind: "chess", gameId: "x", players: [{ uid: "A", outcome: "win" }], reason: "checkmate", length: 30 });
  assert.equal(res.skipped, "few_players");
  const same = await stats.recordResult({ kind: "chess", gameId: "y", players: [{ uid: "A", outcome: "win" }, { uid: "A", outcome: "loss" }], reason: "checkmate", length: 30 });
  assert.equal(same.skipped, "same_player");
});

test("invalid Chess result IDs and inconsistent outcomes cannot update stats or leaderboard projections", async () => {
  const { stats, fake } = make();
  assert.equal((await stats.recordResult(duel("", "A", "B", "win"))).skipped, "bad_game_id");
  assert.equal((await stats.recordResult(duel("invalid-outcome", "A", "B", "win", {
    players: [{ uid: "A", outcome: "win" }, { uid: "B", outcome: "win" }],
  }))).skipped, "bad_outcome");
  assert.equal((await stats.recordResult(duel("bad-value", "A", "B", "win", {
    players: [{ uid: "A", outcome: "maybe" }, { uid: "B", outcome: "loss" }],
  }))).skipped, "bad_outcome");
  assert.equal(fake.raw("playerStats", "A"), undefined);
  assert.equal(fake.raw("chessLeaderboard", "A"), undefined);
});

test("each game keeps its own stats and rating", async () => {
  const { stats } = make();
  await stats.recordResult(duel("g1", "A", "B", "win"));
  await stats.recordResult({ kind: "ttt", gameId: "t1", reason: "win", length: 6, players: [{ uid: "A", outcome: "loss" }, { uid: "B", outcome: "win" }] });
  const chess = await stats.getStats("A", "chess");
  const ttt = await stats.getStats("A", "ttt");
  assert.equal(chess.wins, 1);
  assert.equal(ttt.losses, 1);
  assert.ok(chess.rating > 5 && ttt.rating < 5);
  assert.equal((await stats.getStats("A", "whot")).played, 0);
});

test("guest stats move into the account when the guest signs up, once", async () => {
  const { stats, fake } = make();
  await stats.recordResult(duel("g1", "HOST", "guest_abc", "loss"));
  await stats.recordResult(duel("g2", "HOST", "guest_abc", "win"));
  await stats.recordResult(duel("g3", "ACCOUNT", "B", "win"));
  const merged = await stats.mergeGuest("guest_abc", "ACCOUNT");
  assert.equal(merged.merged, true);
  const acc = await stats.getStats("ACCOUNT", "chess");
  assert.deepEqual([acc.played, acc.wins, acc.losses], [3, 2, 1]);
  assert.equal(fake.raw("playerStats", "guest_abc"), undefined);
  assert.equal((await stats.mergeGuest("guest_abc", "ACCOUNT")).merged, false);
  assert.equal((await stats.getStats("ACCOUNT", "chess")).played, 3);
});

test("merging refuses to run for real accounts or the wrong direction", async () => {
  const { stats } = make();
  assert.equal((await stats.mergeGuest("ACCOUNT", "OTHER")).merged, false);
  assert.equal((await stats.mergeGuest("guest_a", "guest_b")).merged, false);
});

test("results are read straight from the finished game objects", () => {
  const chess = outcomesFromChess({ id: "c1", players: { w: "A", b: "B" }, moves: new Array(40).fill({}), result: { winner: "b", reason: "checkmate" } });
  assert.deepEqual(chess.players, [{ uid: "A", outcome: "loss" }, { uid: "B", outcome: "win" }]);
  assert.equal(chess.length, 40);
  assert.equal(chess.friendly, false);
  assert.equal(outcomesFromChess({ id: "c2", players: { w: "A", b: "B" }, moves: [], friendly: true, result: { winner: null, reason: "agreement" } }).friendly, true);
  const seats = outcomesFromSeats("whot", { id: "w1", seq: 9, players: [{ uid: "A", seat: 0 }, { uid: "B", seat: 1 }, { uid: "C", seat: 2 }], result: { winner: 1, reason: "empty" } });
  assert.deepEqual(seats.players.map((p) => p.outcome), ["loss", "win", "loss"]);
  const drawn = outcomesFromSeats("ttt", { id: "t1", seq: 9, players: [{ uid: "A", seat: 0 }, { uid: "B", seat: 1 }], result: { winner: null, reason: "draw" } });
  assert.deepEqual(drawn.players.map((p) => p.outcome), ["draw", "draw"]);
  const ludo = outcomesFromLudo({ id: "l1", seq: 42, players: [{ uid: "A", color: 0 }, { uid: "B", color: 1 }, { uid: "C", color: 2 }], result: { winner: 2, reason: "home" } });
  assert.deepEqual(ludo.players.map((p) => p.outcome), ["loss", "loss", "win"]);
  assert.equal(ludo.kind, "ludo");
  assert.equal(ludo.length, 42);
});

test("overall stats total games and retain separate totals for every game", async () => {
  const { stats } = make();
  await stats.recordResult(duel("c1", "A", "B", "win"));
  await stats.recordResult({ kind: "ludo", gameId: "l1", reason: "home", length: 30, players: [{ uid: "A", outcome: "loss" }, { uid: "C", outcome: "win" }] });
  const overall = await stats.getOverallStats("A");
  assert.deepEqual([overall.played, overall.wins, overall.losses, overall.draws], [2, 1, 1, 0]);
  assert.equal(overall.byGame.chess.played, 1);
  assert.equal(overall.byGame.ludo.losses, 1);
  assert.equal(overall.byGame.whot.played, 0);
});

test("a Whot win raises the per-game rating and does not dilute the overall rating", async () => {
  const { stats, fake } = make();
  await fake.db.collection("playerStats").doc("ADMIN").set({
    games: { chess: { played: 24, wins: 21, losses: 2, draws: 1, rating: 7.42, ratedGames: 24, pairs: {}, recent: [] } },
  });
  await fake.db.collection("playerStats").doc("OPP").set({
    games: { whot: { played: 2, wins: 1, losses: 1, draws: 0, rating: 4.6, ratedGames: 2, pairs: {}, recent: [] } },
  });
  const before = await stats.getOverallStats("ADMIN");
  const result = outcomesFromSeats("whot", {
    id: "admin-whot-win", seq: 15, result: { winner: 0, reason: "empty" },
    players: [{ uid: "ADMIN", seat: 0 }, { uid: "OPP", seat: 1 }],
  });

  assert.equal((await stats.recordResult(result)).rated, true);
  const winner = await stats.getStats("ADMIN", "whot");
  const loser = await stats.getStats("OPP", "whot");
  const after = await stats.getOverallStats("ADMIN");
  assert.ok(winner.rating > 5);
  assert.ok(loser.rating < 4.6);
  assert.ok(after.ratingExact > before.ratingExact);
  assert.equal(fake.raw("playerStats", "ADMIN").overallRating, after.ratingExact);
  assert.equal(after.byGame.whot.rating, winner.rating);
});

test("a stored overall-rating correction is preserved and increased by a win in another game", async () => {
  const { stats, fake } = make();
  await fake.db.collection("playerStats").doc("ADMIN").set({
    overallRating: 7.52,
    games: { chess: { played: 24, wins: 21, losses: 2, draws: 1, rating: 7.42, ratedGames: 24, pairs: {}, recent: [] } },
  });
  await fake.db.collection("playerStats").doc("OPP").set({
    games: { whot: { played: 2, wins: 1, losses: 1, draws: 0, rating: 4.6, ratedGames: 2, pairs: {}, recent: [] } },
  });
  const before = await stats.getOverallStats("ADMIN");
  const result = outcomesFromSeats("whot", {
    id: "admin-whot-win-with-adjustment", seq: 15, result: { winner: 0, reason: "empty" },
    players: [{ uid: "ADMIN", seat: 0 }, { uid: "OPP", seat: 1 }],
  });

  assert.equal(before.ratingExact, 7.52);
  assert.equal((await stats.recordResult(result)).rated, true);
  const after = await stats.getOverallStats("ADMIN");
  const gameDelta = fake.raw("playerStats", "ADMIN").games.whot.rating - 5;
  assert.equal(after.ratingExact, Math.round((7.52 + gameDelta) * 100) / 100);
  assert.ok(after.ratingExact > before.ratingExact);
});

test("without a database nothing breaks", async () => {
  const stats = createPlayerStats({ db: null, log: quiet });
  assert.equal((await stats.recordResult(duel("g", "A", "B", "win"))).skipped, "no_db");
  assert.equal((await stats.getStats("A", "chess")).rating, 5);
});

test("Chess uses one Glicko calculation for every mode: no multiplier, uncertainty drives the size of the move", async () => {
  const deltas = [];
  for (const [i, gameMode] of ["bullet", "blitz", "rapid", "standard", "quick"].entries()) {
    const { stats, fake } = make();
    await fake.db.collection("playerStats").doc("A").set({ games: { chess: { played: 40, wins: 20, losses: 20, draws: 0, rating: 6, ratedGames: 40, rd: 60, pairs: {}, recent: [] } } });
    await fake.db.collection("playerStats").doc("B").set({ games: { chess: { played: 40, wins: 20, losses: 20, draws: 0, rating: 6, ratedGames: 40, rd: 60, pairs: {}, recent: [] } } });
    await stats.recordResult(duel("m" + i, "A", "B", "win", { gameMode, ratingMultiplier: 5 }));
    deltas.push((await stats.getStats("A", "chess")).rating);
  }
  assert.equal(new Set(deltas).size, 1, "same result in every mode");
  assert.equal(deltas[0], 6.1);
});

test("a new player's rating moves far more than an established player's, and uncertainty shrinks after a game", async () => {
  const { stats, fake } = make();
  await fake.db.collection("playerStats").doc("OLD").set({ games: { chess: { played: 200, wins: 100, losses: 100, draws: 0, rating: 6, ratedGames: 200, rd: 35, pairs: {}, recent: [] } } });
  await stats.recordResult(duel("n1", "NEW", "OLD", "win"));
  const fresh = fake.raw("playerStats", "NEW").games.chess;
  const old = fake.raw("playerStats", "OLD").games.chess;
  assert.ok(fresh.rating - 5 > 5 * (6 - old.rating), "the new player moved much further");
  assert.ok(fresh.rd < 350 && fresh.rd > 200);
  assert.ok(old.rd < 35 && old.rd >= 30);
  assert.ok(fresh.lastRatedAt > 0);
});

test("a Chess record saved before Glicko gets an RD from its own game count and keeps its displayed rating", async () => {
  const { stats, fake } = make();
  await fake.db.collection("playerStats").doc("LEG").set({ games: { chess: { played: 30, wins: 15, losses: 15, draws: 0, rating: 7.3, ratedGames: 30, pairs: {}, recent: [] } } });
  assert.equal((await stats.getStats("LEG", "chess")).rating, 7.3);
  await stats.recordResult(duel("leg1", "LEG", "OPP", "draw"));
  const g = fake.raw("playerStats", "LEG").games.chess;
  assert.ok(g.rd > 55 && g.rd < 70, "derived from 30 rated games, not reset to 350");
  assert.ok(g.rating < 7.3, "a draw against a lower, less certain rating costs a little");
});

test("a Friendly Chess game never changes rating, RD or last-rated time", async () => {
  const { stats, fake } = make();
  const res = await stats.recordResult(duel("fr1", "A", "B", "win", { friendly: true }));
  assert.equal(res.skipped, "friendly");
  assert.equal(fake.raw("playerStats", "A"), undefined);
});
