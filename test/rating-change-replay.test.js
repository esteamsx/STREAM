import test from "node:test";
import assert from "node:assert/strict";
import { replayRatingChanges } from "../services/rating-change-replay.js";
import { createPlayerStats } from "../services/player-stats.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { log() {}, warn() {}, error() {} };
const chess = (gameId, recordedAt, outcome = "win", extra = {}) => ({
  kind: "chess", gameId, recordedAt, reason: "checkmate", length: 30,
  players: [{ uid: "A", outcome }, { uid: "B", outcome: outcome === "win" ? "loss" : outcome === "loss" ? "win" : "draw" }],
  ...extra,
});

function expectSameState(state, stored) {
  for (const key of ["played", "wins", "losses", "draws", "rating", "ratedGames", "ratingChangePercent"]) {
    const actual = stored[key] ?? null;
    assert.ok(Object.is(state[key], actual) || (Number.isFinite(state[key]) && Number.isFinite(actual) && Math.abs(state[key] - actual) < 1e-10), `${key}: replay=${state[key]} stored=${actual}`);
  }
}

test("replay matches live recorded stats across all five games", async () => {
  const fake = createFakeFirestore();
  let now = 1_800_000_000_000;
  const stats = createPlayerStats({ db: fake.db, now: () => now, log: quiet });
  const matches = [
    chess("chess-1", now),
    { kind: "whot", gameId: "whot-1", recordedAt: now + 1, reason: "complete", length: 20, players: [{ uid: "A", outcome: "win" }, { uid: "B", outcome: "loss" }] },
    { kind: "snakes", gameId: "snakes-1", recordedAt: now + 2, reason: "complete", length: 20, players: [{ uid: "A", outcome: "draw" }, { uid: "B", outcome: "draw" }] },
    { kind: "ttt", gameId: "ttt-1", recordedAt: now + 3, reason: "complete", length: 6, players: [{ uid: "A", outcome: "loss" }, { uid: "B", outcome: "win" }] },
    { kind: "ludo", gameId: "ludo-1", recordedAt: now + 4, reason: "complete", length: 25, players: [{ uid: "A", outcome: "win" }, { uid: "B", outcome: "loss" }] },
  ];
  for (const match of matches) {
    now = match.recordedAt;
    const result = await stats.recordResult(match);
    assert.equal(result.counted, true, match.kind);
  }

  const replayed = replayRatingChanges(matches);
  for (const kind of ["chess", "whot", "snakes", "ttt", "ludo"]) {
    for (const uid of ["A", "B"]) {
      expectSameState(replayed.states.get(kind).get(uid), fake.raw("playerStats", uid).games[kind]);
    }
  }
});

test("replay honors the five-rated/twelve-counted pair caps", async () => {
  const fake = createFakeFirestore();
  let now = 1_800_000_000_000;
  const stats = createPlayerStats({ db: fake.db, now: () => now, log: quiet });
  const matches = Array.from({ length: 14 }, (_, i) => chess(`cap-${i}`, now + i * 60_000));
  const results = [];
  for (const match of matches) {
    now = match.recordedAt;
    results.push(await stats.recordResult(match));
  }
  const replayed = replayRatingChanges(matches);
  assert.equal(replayed.summary.rated, 5);
  assert.equal(replayed.summary.countedUnrated, 7);
  assert.equal(replayed.summary.skippedPairLimit, 2);
  assert.deepEqual(results.slice(0, 5).map((result) => result.rated), [true, true, true, true, true]);
  assert.equal(results[12].skipped, "pair_limit");
  for (const uid of ["A", "B"]) expectSameState(replayed.states.get("chess").get(uid), fake.raw("playerStats", uid).games.chess);
});

test("friendly and short-aborted results are excluded from reconstructed totals", () => {
  const matches = [
    chess("friendly", 100, "win", { friendly: true }),
    chess("abort", 200, "win", { reason: "resign", length: 2 }),
    chess("counted", 300, "win"),
  ];
  const replayed = replayRatingChanges(matches);
  assert.deepEqual(replayed.summary, {
    input: 3, rated: 1, countedUnrated: 0, skippedFriendly: 1,
    skippedAborted: 1, skippedMinimumMoves: 0, skippedDuplicate: 0, skippedPairLimit: 0,
  });
  assert.equal(replayed.states.get("chess").get("A").played, 1);
});

test("replay skips verified short Chess games but keeps legacy records without color metadata", () => {
  const replayed = replayRatingChanges([
    chess("legacy", 100),
    chess("verified-short", 200, "win", { moveColorsKnown: true, movesByColor: { w: 3, b: 2 } }),
    chess("verified-enough", 300, "win", { moveColorsKnown: true, movesByColor: { w: 3, b: 3 } }),
  ]);
  assert.equal(replayed.summary.skippedMinimumMoves, 1);
  assert.equal(replayed.states.get("chess").get("A").played, 2);
});

test("history without an exact timestamp or match length is rejected", () => {
  assert.throws(() => replayRatingChanges([{ ...chess("no-time", 0), recordedAt: undefined }]), /recordedAt/);
  assert.throws(() => replayRatingChanges([{ ...chess("no-length", 0), length: undefined }]), /length/);
});
