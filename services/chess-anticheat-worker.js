import { parentPort } from "node:worker_threads";
import { Chess } from "../public/chess/chess-engine.js";
import { chooseMove } from "../public/chess/chess-bot.js";
import { analyzeFenWithStockfish } from "./chess-stockfish.js";

function sameSide(humanColor, ply) { return (humanColor === "w") === (ply % 2 === 0); }

parentPort.on("message", async ({ id, moves, humanColor, maxPositions = 24, timeMs = 260 }) => {
  try {
    const humanPlies = moves.map((_, i) => i).filter((i) => sameSide(humanColor, i));
    const candidates = humanPlies.slice(6);
    const step = Math.max(1, Math.ceil(candidates.length / Math.max(1, maxPositions)));
    const picked = candidates.filter((_, k) => k % step === 0).slice(0, maxPositions);
    const details = [];
    for (const ply of picked) {
      const g = new Chess();
      let valid = true;
      for (let j = 0; j < ply; j++) {
        const u = moves[j];
        if (!g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })) { valid = false; break; }
      }
      if (!valid || g.legalMoves().length <= 1) continue;
      const fen = g.fen();
      const played = moves[ply];
      const sf = await analyzeFenWithStockfish(fen, { timeMs, multiPv: 4 });
      let bestMove = sf?.bestMove || null;
      let evaluation = sf?.score ?? null;
      let engine = sf?.engine || "fallback";
      if (!bestMove) {
        const best = chooseMove(g, "hard", { timeMs, rng: () => 0 });
        if (!best) continue;
        bestMove = best.uci;
        evaluation = best.score;
      }
      const matches = bestMove === played;
      const alternatives = Array.isArray(sf?.alternatives) ? sf.alternatives : [];
      const chosenLine = alternatives.find((line) => line.move === played);
      const bestLine = alternatives.find((line) => line.rank === 1);
      const candidateRank = Number.isInteger(chosenLine?.rank) ? chosenLine.rank : null;
      const regretComparable = engine === "stockfish" && bestLine?.scoreType === "cp" && Number.isFinite(bestLine.score);
      const regretCp = regretComparable && chosenLine?.scoreType === "cp" && Number.isFinite(chosenLine.score)
        ? Math.max(0, Math.round(bestLine.score - chosenLine.score))
        : null;
      let cpLoss = null;
      const before = g.fen();
      const actual = g.move({ from: played.slice(0, 2), to: played.slice(2, 4), promotion: played[4] });
      if (actual) {
        const playedEval = chooseMove(new Chess(g.fen()), "medium", { timeMs: Math.min(100, timeMs), rng: () => 0 })?.score;
        if (Number.isFinite(evaluation) && Number.isFinite(playedEval)) cpLoss = Math.max(0, Math.round(Math.abs(evaluation - playedEval)));
      }
      details.push({ ply, fen: before, playedMove: played, bestMove, evaluationCp: Number.isFinite(evaluation) ? Math.round(evaluation) : null, centipawnLoss: cpLoss, matchesBest: matches, candidateRank, regretCp, regretComparable, engine });
    }
    const analyzed = details.length;
    parentPort.postMessage({ id, analyzed, matches: details.filter((x) => x.matchesBest).length, details, engine: details.some((x) => x.engine === "stockfish") ? "stockfish" : "fallback" });
  } catch (err) {
    parentPort.postMessage({ id, error: String((err && err.message) || err) });
  }
});
