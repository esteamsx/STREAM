import { parentPort } from "node:worker_threads";
import { Chess } from "../public/chess/chess-engine.js";
import { chooseMove } from "../public/chess/chess-bot.js";
import { analyzeFenWithStockfish } from "./chess-stockfish.js";
import { prepareChessAntiCheatPositions, prioritizeChessAntiCheatPositions } from "./chess-anticheat-sampling.js";
import { stockfishCentipawnLoss } from "./chess-anticheat.js";

parentPort.on("message", async ({ id, moves, humanColor, timings = [], maxPositions = 32, timeMs = 220 }) => {
  try {
    const positions = prepareChessAntiCheatPositions(moves, humanColor, timings);
    const eligible = prioritizeChessAntiCheatPositions(positions, maxPositions);
    const details = [];
    for (const position of eligible) {
      const { ply, fen, legalCount, inCheck, capture, recapture, forced, meaningful, positionDifficulty, thinkMs } = position;
      const g = new Chess(fen);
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
      const alternatives = Array.isArray(sf?.alternatives) ? sf.alternatives.map((line) => ({
        move: line.move, rank: line.rank, scoreCp: Number.isFinite(line.score) ? Math.round(line.score) : null,
        scoreType: line.scoreType || null,
      })) : [];
      const chosenLine = alternatives.find((line) => line.move === played);
      const bestLine = alternatives.find((line) => line.rank === 1);
      const candidateRank = Number.isInteger(chosenLine?.rank) ? chosenLine.rank : null;
      const regretComparable = engine === "stockfish" && bestLine?.scoreType === "cp" && Number.isFinite(bestLine.scoreCp);
      const regretCp = regretComparable && chosenLine?.scoreType === "cp" && Number.isFinite(chosenLine.scoreCp)
        ? Math.max(0, Math.round(bestLine.scoreCp - chosenLine.scoreCp)) : null;
      let cpLoss = null;
      let cpLossSource = null;
      const actualMove = g.move({ from: played.slice(0, 2), to: played.slice(2, 4), promotion: played[4] });
      if (engine === "stockfish" && actualMove && bestLine?.scoreType === "cp" && Number.isFinite(bestLine.scoreCp)) {
        const after = await analyzeFenWithStockfish(g.fen(), { timeMs: 120, multiPv: 1 });
        // UCI score is from the current side-to-move perspective, so invert after
        // the played move before comparing it to the player's pre-move evaluation.
        const loss = after?.engine === "stockfish" ? stockfishCentipawnLoss({ scoreType: bestLine.scoreType, score: bestLine.scoreCp }, after) : null;
        if (loss != null) {
          cpLoss = loss;
          cpLossSource = "stockfish-pre-post-move";
        }
      }
      details.push({ ply, fen, playedMove: played, bestMove, evaluationCp: Number.isFinite(evaluation) ? Math.round(evaluation) : null,
        alternatives, centipawnLoss: cpLoss, centipawnLossSource: cpLoss == null ? null : cpLossSource,
        matchesBest: engine === "stockfish" && bestMove === played, candidateRank, regretCp,
        regretComparable, engine, legalMoveCount: legalCount, inCheck, capture, recapture, forced,
        meaningful, exclusionReason: meaningful ? null : forced ? "forced" : recapture ? "obvious_recapture" : null,
        positionDifficulty, thinkMs, timingSource: thinkMs > 0 ? "server-recorded-game-move" : null,
      });
    }
    const meaningfulDetails = details.filter((x) => x.meaningful && x.engine === "stockfish");
    const analyzed = meaningfulDetails.length;
    parentPort.postMessage({ id, analyzed, sampledPositions: details.length,
      meaningfulPositions: positions.filter((p) => p.meaningful).length,
      excludedForced: positions.filter((p) => p.forced).length,
      excludedRecaptures: positions.filter((p) => p.recapture && !p.forced).length,
      matches: meaningfulDetails.filter((x) => x.matchesBest).length, details,
      engine: details.some((x) => x.engine === "stockfish") ? "stockfish" : "fallback" });
  } catch (err) {
    parentPort.postMessage({ id, error: String((err && err.message) || err) });
  }
});
