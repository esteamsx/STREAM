import test from "node:test";
import assert from "node:assert/strict";
import { createChessPostGameAnalysis } from "../services/chess-postgame-analysis.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { warn() {}, error() {} };
const completedGame = (id = "analysis-game-1") => ({
  id, status: "over", createdAt: 1_800_000_000_000, endedAt: 1_800_000_060_000,
  players: { w: "player-w", b: "player-b" },
  profiles: {
    "player-w": { username: "whiteplayer", name: "White Player", photo: "https://images.example/white.png", email: "private@example.com" },
    "player-b": { username: "blackplayer", name: "Black Player", photo: null },
  },
  result: { winner: "w", reason: "checkmate" },
  moves: [
    { uci: "e2e4", san: "e4", color: "w" },
    { uci: "e7e5", san: "e5", color: "b" },
    { uci: "g1f3", san: "Nf3", color: "w" },
  ],
});

function waitForStatus(service, gameId, status, timeout = 2000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const poll = async () => {
      const value = await service.getForPlayer(gameId, "player-w");
      if (value?.status === status) return resolve(value);
      if (Date.now() - started > timeout) return reject(new Error(`Timed out waiting for ${status}; got ${value?.status}`));
      setTimeout(poll, 5);
    };
    poll();
  });
}

test("completed Chess games receive asynchronous, move-by-move Stockfish analysis exactly once", async () => {
  const fake = createFakeFirestore();
  let calls = 0;
  const analysis = createChessPostGameAnalysis({
    db: fake.db,
    log: quiet,
    analyzeFen: async (fen) => {
      const turn = fen.split(" ")[1];
      const current = calls++;
      const bestMove = current === 0 ? "g1f3" : turn === "b" ? (fen.includes("4p3") ? "e7e5" : "b8c6") : "g1f3";
      return { engine: "stockfish", score: current === 0 ? 100 : 0, depth: 12, bestMove };
    },
  });
  const game = completedGame();
  const queued = await analysis.enqueue(game);
  assert.equal(queued.queued, true);
  const result = await waitForStatus(analysis, game.id, "complete");
  assert.equal(result.analysis.engine, "Stockfish");
  assert.equal(result.analysis.analyzedMoves, 3);
  assert.equal(result.analysis.players.w.analyzedMoves, 2);
  assert.equal(result.analysis.players.w.accuracy < 100, true);
  assert.equal(result.analysis.moves[0].classification, "mistake");
  assert.equal(result.analysis.moves[0].bestMove, "Nf3");
  assert.equal(result.analysis.moves[0].fenBefore, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  assert.equal(result.analysis.moves[0].fenAfter, "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1");
  assert.doesNotThrow(() => JSON.stringify(result.analysis.moves));
  assert.match(result.analysis.moves[0].explanation, /engine preferred/);
  assert.ok(result.analysis.moves[0].eval);
  assert.equal(result.analysis.players.w.username, "whiteplayer");
  assert.equal(result.analysis.players.w.email, undefined);
  assert.equal(await analysis.getForPlayer(game.id, "intruder"), null);
  assert.equal(JSON.stringify(result).includes("private@example.com"), false);
  await analysis.enqueue(game);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(calls, 4, "duplicate game-over event does not start a second analysis");
});

test("failed analysis can be retried by a participant and not by another account", async () => {
  const fake = createFakeFirestore();
  let fail = true;
  const analysis = createChessPostGameAnalysis({
    db: fake.db, maxAttempts: 1, log: quiet,
    analyzeFen: async (fen) => {
      if (fail) throw new Error("private engine path or stderr must not be exposed");
      const turn = fen.split(" ")[1];
      const moves = turn === "w" ? ["e2e4", "g1f3"] : ["e7e5", "b8c6"];
      return { score: 0, depth: 10, bestMove: moves[0] };
    },
  });
  const game = completedGame("analysis-retry");
  await analysis.enqueue(game);
  await waitForStatus(analysis, game.id, "failed");
  assert.deepEqual(await analysis.retryForPlayer(game.id, "intruder"), { queued: false, code: "not_retryable" });
  fail = false;
  assert.equal((await analysis.retryForPlayer(game.id, "player-b")).queued, true);
  const completed = await waitForStatus(analysis, game.id, "complete");
  assert.equal(completed.analysis.moves.length, 3);
  assert.equal(JSON.stringify(completed).includes("private engine path"), false);
});

test("an expired lease can be reclaimed and a stale worker cannot overwrite the reclaimed result", async () => {
  const fake = createFakeFirestore();
  let clock = 10_000;
  let releaseStale;
  const staleWork = new Promise((resolve) => { releaseStale = resolve; });
  const staleWorker = createChessPostGameAnalysis({
    db: fake.db, now: () => clock, log: quiet,
    analyzeFen: async () => staleWork,
  });
  const game = completedGame("analysis-lease");
  await staleWorker.enqueue(game);
  await waitForStatus(staleWorker, game.id, "running");
  clock += 4 * 60 * 1000;
  const reclaimedWorker = createChessPostGameAnalysis({
    db: fake.db, now: () => clock, log: quiet,
    analyzeFen: async (fen) => ({ score: 50, depth: 12, bestMove: fen.split(" ")[1] === "w" ? "e2e4" : "e7e5" }),
  });
  await reclaimedWorker.process(game.id);
  const reclaimed = await waitForStatus(reclaimedWorker, game.id, "complete");
  const savedEvaluation = reclaimed.analysis.moves[0].eval;
  releaseStale({ score: 1000, depth: 18, bestMove: "e2e4" });
  await new Promise((resolve) => setTimeout(resolve, 30));
  const afterStaleFinish = await reclaimedWorker.getForPlayer(game.id, "player-w");
  assert.equal(afterStaleFinish.analysis.moves[0].eval, savedEvaluation);
  assert.equal(savedEvaluation, "-0.50");
});

test("invalid or active game payloads are never accepted as analysis jobs", async () => {
  const fake = createFakeFirestore();
  const analysis = createChessPostGameAnalysis({ db: fake.db, analyzeFen: async () => null, log: quiet });
  assert.deepEqual(await analysis.enqueue({ ...completedGame("active"), status: "active" }), { queued: false, code: "invalid_game" });
  assert.deepEqual(await analysis.enqueue({ ...completedGame("illegal"), moves: [{ uci: "not-a-move", san: "?", color: "w" }] }), { queued: false, code: "invalid_game" });
});
