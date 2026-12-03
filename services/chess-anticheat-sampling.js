import { Chess } from "../public/chess/chess-engine.js";

function sideAtPly(startingColor, ply) { return ply % 2 === 0 ? startingColor : startingColor === "w" ? "b" : "w"; }

export function prepareChessAntiCheatPositions(moves, humanColor, timings = [], startFen) {
  if (!Array.isArray(moves) || !["w", "b"].includes(humanColor)) return [];
  const prepared = [];
  const game = new Chess(startFen);
  const startingColor = game.turnColor();
  let previousOpponentTo = null;
  let previousOpponentWasCapture = false;
  let humanMoveIndex = 0;
  for (let ply = 0; ply < moves.length; ply++) {
    const uci = moves[ply];
    if (typeof uci !== "string" || !/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(uci)) break;
    const currentColor = sideAtPly(startingColor, ply);
    const humanMove = currentColor === humanColor;
    const destination = uci.slice(2, 4);
    const capture = !!game.pieceAt(destination) || game.fen().split(/\s+/)[3] === destination;
    if (humanMove) {
      const legalCount = game.legalMoves().length;
      const inCheck = game.inCheck();
      const recapture = capture && previousOpponentWasCapture && destination === previousOpponentTo;
      const forced = legalCount <= 1 || (inCheck && legalCount <= 2);
      // Documented difficulty proxy: legal branching, check evasions and non-recapture
      // captures; it prioritizes samples, but is not a ground-truth difficulty rating.
      const positionDifficulty = Math.round(Math.min(100,
        Math.log2(Math.max(1, legalCount)) * 15 + (inCheck ? 25 : 0) + (capture && !recapture ? 12 : 0)));
      prepared.push({ ply, fen: game.fen(), legalCount, inCheck, capture, recapture, forced,
        meaningful: !forced && !recapture && legalCount > 1, positionDifficulty,
        thinkMs: Number(timings?.[humanMoveIndex]) || 0 });
      humanMoveIndex++;
    } else {
      previousOpponentTo = destination;
      previousOpponentWasCapture = capture;
    }
    if (!game.move({ from: uci.slice(0, 2), to: destination, promotion: uci[4] })) break;
  }
  return prepared;
}

export function prioritizeChessAntiCheatPositions(positions, maxPositions = 32) {
  return (Array.isArray(positions) ? positions : []).filter((p) => p.meaningful)
    .sort((a, b) => b.positionDifficulty - a.positionDifficulty || a.ply - b.ply)
    .slice(0, Math.max(1, Number(maxPositions) || 32))
    .sort((a, b) => a.ply - b.ply);
}
