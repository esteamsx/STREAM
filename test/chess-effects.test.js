import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "../public/chess/chess-engine.js";
import { moveSoundKind } from "../public/chess/chess-effects.js";

const cases = [
  { piece: "p", fen: "7k/8/8/3p4/4P3/8/8/7K w - - 0 1", capture: "e4d5", quiet: "e4e5" },
  { piece: "n", fen: "7k/8/8/3p4/8/2N5/8/7K w - - 0 1", capture: "c3d5", quiet: "c3b5" },
  { piece: "b", fen: "7k/8/8/4p3/8/2B5/8/7K w - - 0 1", capture: "c3e5", quiet: "c3d4" },
  { piece: "r", fen: "7k/8/8/8/p7/8/8/R6K w - - 0 1", capture: "a1a4", quiet: "a1a2" },
  { piece: "q", fen: "k7/8/8/3p4/8/8/8/3Q3K w - - 0 1", capture: "d1d5", quiet: "d1d2" },
  { piece: "k", fen: "k7/8/8/8/8/8/4p3/4K3 w - - 0 1", capture: "e1e2", quiet: "e1d2" },
];

for (const { piece, fen, capture, quiet } of cases) {
  test(`${piece} quiet move is unchanged and ${piece} capture sound is correct`, () => {
    const ordinary = new Chess(fen).move({ from: quiet.slice(0, 2), to: quiet.slice(2) });
    assert.ok(ordinary, "quiet move should remain legal");
    assert.equal(ordinary.piece, piece);
    assert.equal(ordinary.capture, false);
    assert.equal(moveSoundKind(ordinary, false), "move");

    const captured = new Chess(fen).move({ from: capture.slice(0, 2), to: capture.slice(2) });
    assert.ok(captured, "capture should remain legal");
    assert.equal(captured.piece, piece);
    assert.equal(captured.capture, true);
    assert.equal(moveSoundKind(captured, false), piece === "n" ? "knightCapture" : "capture");
  });
}

test("knight capture takes precedence over check and checkmate sounds", () => {
  assert.equal(moveSoundKind({ piece: "n", capture: true, san: "Nxf7+" }, true), "knightCapture");
  assert.equal(moveSoundKind({ piece: "n", capture: true, san: "Nxf7#" }, true), "knightCapture");
});

test("non-capturing checks retain their existing check sound and checkmate has no move sound", () => {
  assert.equal(moveSoundKind({ piece: "q", capture: false, san: "Qh5+" }, true), "check");
  assert.equal(moveSoundKind({ piece: "r", capture: false, san: "Rh8#" }, true), null);
});
