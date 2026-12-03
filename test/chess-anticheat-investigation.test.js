import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "../public/chess/chess-engine.js";
import { classifyEngineCorrelation, cheatingConfidenceIndicator, stockfishCentipawnLoss, summarizeEngineChoices } from "../services/chess-anticheat.js";
import { prepareChessAntiCheatPositions, prioritizeChessAntiCheatPositions } from "../services/chess-anticheat-sampling.js";

function legalGame(uciMoves, fen) {
  const chess = new Chess(fen);
  for (const uci of uciMoves) assert.ok(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }), `legal fixture move ${uci}`);
  return chess;
}

test("correlation investigation bands match all requested boundaries", () => {
  assert.equal(classifyEngineCorrelation(0), "Normal");
  assert.equal(classifyEngineCorrelation(64), "Normal");
  assert.equal(classifyEngineCorrelation(65), "Monitor");
  assert.equal(classifyEngineCorrelation(74), "Monitor");
  assert.equal(classifyEngineCorrelation(75), "Suspicious — flag for review");
  assert.equal(classifyEngineCorrelation(84), "Suspicious — flag for review");
  assert.equal(classifyEngineCorrelation(85), "High suspicion — priority investigation");
  assert.equal(classifyEngineCorrelation(94), "High suspicion — priority investigation");
  assert.equal(classifyEngineCorrelation(95), "Critical investigation");
  assert.equal(classifyEngineCorrelation(null), "INSUFFICIENT_EVIDENCE");
});

test("engine correlation counts exact and alternative approved moves separately and excludes fallback/forced/recapture", () => {
  const sampled = Array.from({ length: 20 }, (_, i) => ({
    engine: "stockfish", meaningful: i !== 18 && i !== 19, forced: i === 18,
    recapture: i === 19, matchesBest: i < 12, candidateRank: i < 14 ? (i < 12 ? 1 : 2) : null,
    regretComparable: true, regretCp: 40,
  }));
  sampled.push({ engine: "fallback", meaningful: true, matchesBest: true, candidateRank: 1, regretComparable: true, regretCp: 0 });
  const summary = summarizeEngineChoices(sampled);
  assert.equal(summary.positions, 20);
  assert.equal(summary.meaningfulPositions, 18);
  assert.equal(summary.exactBestMatches, 12);
  assert.equal(summary.exactBestRate, 12 / 18);
  assert.equal(summary.alternativeApprovedMoves, 2);
  assert.equal(summary.alternativeApprovedRate, 2 / 18);
  assert.equal(summary.insufficientEvidence, true);
});

test("confidence is distinct from correlation, explicitly uncalibrated, and timing alone cannot produce high confidence", () => {
  const timingOnly = cheatingConfidenceIndicator({ difficultQuickRate: 1, meaningfulMoves: 40 });
  assert.ok(timingOnly.score <= 64);
  assert.equal(timingOnly.evidenceDomains, 1);
  assert.match(timingOnly.label, /not a probability/);
  const oneWeakSignal = cheatingConfidenceIndicator({ correlation: 0.7, meaningfulMoves: 10 });
  assert.ok(oneWeakSignal.score <= 64);
  assert.equal(oneWeakSignal.sufficientSample, false);
});

test("Stockfish centipawn loss uses side-to-move-correct before/after scores and excludes mate scores", () => {
  assert.equal(stockfishCentipawnLoss({ scoreType: "cp", score: 80 }, { scoreType: "cp", score: -35 }), 45);
  assert.equal(stockfishCentipawnLoss({ scoreType: "cp", score: 20 }, { scoreType: "cp", score: -40 }), 0);
  assert.equal(stockfishCentipawnLoss({ scoreType: "mate", score: 100000 }, { scoreType: "cp", score: -20 }), null);
});

test("meaningful sampler tags an obvious recapture and aligns server move-time values", () => {
  const moves = ["e2e4", "d7d5", "e4d5", "d8d5"];
  legalGame(moves);
  const positions = prepareChessAntiCheatPositions(moves, "w", [900, 1200]);
  assert.equal(positions.length, 2);
  assert.equal(positions[0].thinkMs, 900);
  assert.equal(positions[1].thinkMs, 1200);
  assert.equal(positions[1].capture, true);
  assert.equal(positions[1].recapture, false, "a capture is not a recapture unless the previous move also captured");
  assert.equal(positions[1].meaningful, true);
  assert.equal(positions[1].positionDifficulty >= 0, true);

  const recaptureFen = "7k/8/5n2/8/4R3/8/2B5/K7 b - - 0 1";
  const recaptureMoves = ["f6e4", "c2e4"];
  legalGame(recaptureMoves, recaptureFen);
  const recapture = prepareChessAntiCheatPositions(recaptureMoves, "w", [750], recaptureFen)[0];
  assert.equal(recapture.capture, true);
  assert.equal(recapture.recapture, true);
  assert.equal(recapture.meaningful, false);
});

test("sample prioritization excludes forced moves, prefers difficult positions, and marks small samples as insufficient", () => {
  const positions = [
    { ply: 0, meaningful: true, positionDifficulty: 10 },
    { ply: 1, meaningful: true, positionDifficulty: 90 },
    { ply: 2, meaningful: false, forced: true, positionDifficulty: 100 },
    { ply: 3, meaningful: true, positionDifficulty: 60 },
  ];
  const selected = prioritizeChessAntiCheatPositions(positions, 2);
  assert.deepEqual(selected.map((x) => x.ply), [1, 3]);
  const fixture = Array.from({ length: 20 }, (_, i) => ({ engine: "stockfish", meaningful: i < 8, matchesBest: true, candidateRank: 1, regretComparable: true, regretCp: 0 }));
  assert.equal(summarizeEngineChoices(fixture).insufficientEvidence, true);
});

test("ordinary-human and engine-assisted evidence fixtures remain indicators, not a calibrated verdict", () => {
  const humanLike = Array.from({ length: 20 }, (_, i) => ({ engine: "stockfish", meaningful: true, matchesBest: i < 8, candidateRank: i < 8 ? 1 : i % 4 + 1, regretComparable: true, regretCp: i < 8 ? 0 : 140 }));
  const assistedLike = Array.from({ length: 20 }, (_, i) => ({ engine: "stockfish", meaningful: true, matchesBest: i < 19, candidateRank: i < 19 ? 1 : 2, regretComparable: true, regretCp: 10 }));
  const human = summarizeEngineChoices(humanLike);
  const assisted = summarizeEngineChoices(assistedLike);
  assert.equal(classifyEngineCorrelation(Math.round(human.exactBestRate * 100)), "Normal");
  assert.equal(classifyEngineCorrelation(Math.round(assisted.exactBestRate * 100)), "Critical investigation");
  assert.notEqual(assisted.exactBestRate, null);
  // These are deterministic synthetic fixtures, not empirical false-positive calibration.
});
