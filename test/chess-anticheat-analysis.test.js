import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, chmod, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { summarizeEngineChoices } from "../services/chess-anticheat.js";
import { analyzeFenWithStockfish, parseStockfishInfo } from "../services/chess-stockfish.js";

test("Stockfish MultiPV info retains rank, root score type, and candidate move", () => {
  assert.deepEqual(parseStockfishInfo("info depth 17 multipv 3 score cp -44 pv e7e5 g1f3 b8c6"), {
    depth: 17, multipv: 3, score: -44, scoreType: "cp", pv: "e7e5",
  });
  const mate = parseStockfishInfo("info depth 20 multipv 2 score mate -3 pv d8h4");
  assert.equal(mate.multipv, 2);
  assert.equal(mate.scoreType, "mate");
  assert.equal(mate.score, -100000);
});

test("Stockfish requests and returns a bounded ranked set of candidate moves", async () => {
  const dir = await mkdtemp(join(tmpdir(), "chess-stockfish-test-"));
  const enginePath = join(dir, "fake-stockfish");
  const fakeEngine = `#!/usr/bin/env node
let input = "";
process.stdin.on("data", (chunk) => {
  input += chunk.toString();
  if (!input.includes("go depth")) return;
  const count = Number((input.match(/setoption name MultiPV value (\\d+)/) || [])[1]) || 1;
  const moves = ["e2e4", "d2d4", "g1f3", "c2c4"];
  const lines = Array.from({ length: count }, (_, i) => "info depth 12 multipv " + (i + 1) + " score cp " + (60 - i * 20) + " pv " + moves[i]);
  lines.push("bestmove " + moves[0]);
  process.stdout.write(lines.join("\\n") + "\\n");
});
`;
  try {
    await writeFile(enginePath, fakeEngine);
    await chmod(enginePath, 0o755);
    const result = await analyzeFenWithStockfish("test fen", { timeMs: 100, multiPv: 4, binaryPath: enginePath });
    assert.equal(result.engine, "stockfish");
    assert.equal(result.bestMove, "e2e4");
    assert.deepEqual(result.alternatives.map((line) => [line.rank, line.move, line.score]), [
      [1, "e2e4", 60], [2, "d2d4", 40], [3, "g1f3", 20], [4, "c2c4", 0],
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("consistent near-best second, third, or fourth choices add a review signal without requiring top-move matches", () => {
  const details = Array.from({ length: 16 }, (_, i) => ({
    engine: "stockfish",
    candidateRank: 2 + (i % 3),
    regretComparable: true,
    regretCp: i === 15 ? 130 : 60,
  }));
  const summary = summarizeEngineChoices(details);
  assert.equal(summary.positions, 16);
  assert.equal(summary.topFourRate, 1);
  assert.equal(summary.within100CpRate, 15 / 16);
  assert.equal(summary.signal, true);
});

test("the new signal requires enough Stockfish positions and does not aggregate fallback-engine moves", () => {
  const repeated = (n, engine = "stockfish") => Array.from({ length: n }, () => ({
    engine, candidateRank: 2, regretComparable: true, regretCp: 20,
  }));
  assert.equal(summarizeEngineChoices(repeated(11)).signal, false);
  assert.equal(summarizeEngineChoices(repeated(16, "fallback")).signal, false);
  const mixed = repeated(12).concat(repeated(20, "fallback"));
  assert.equal(summarizeEngineChoices(mixed).positions, 12);
  assert.equal(summarizeEngineChoices(mixed).signal, true);
});

test("moves outside the leading four or more than one pawn down weaken the review signal", () => {
  const details = Array.from({ length: 16 }, (_, i) => ({
    engine: "stockfish",
    candidateRank: i < 8 ? 2 : null,
    regretComparable: true,
    regretCp: i < 8 ? 40 : null,
  }));
  assert.equal(summarizeEngineChoices(details).signal, false);

  for (const detail of details) {
    detail.candidateRank = 3;
    detail.regretCp = 160;
  }
  assert.equal(summarizeEngineChoices(details).signal, false);
});

test("ranked-move evidence is retained in fair-play records and shown as review evidence", async () => {
  const fairplay = await readFile(new URL("../services/chess-fairplay.js", import.meta.url), "utf8");
  const admin = await readFile(new URL("../views/admin.js", import.meta.url), "utf8");
  const routes = await readFile(new URL("../routes/chess.js", import.meta.url), "utf8");
  assert.match(fairplay, /engineCandidateRank: detail\.candidateRank/);
  assert.match(fairplay, /type: "leading_engine_candidates"/);
  assert.match(fairplay, /investigationClassification/);
  assert.match(fairplay, /confidenceIndicator: confidence\.score/);
  assert.match(fairplay, /chessFairPlayAudit/);
  assert.match(fairplay, /action,\s*previousDecision:/);
  assert.match(fairplay, /tx\.set\(auditRef/);
  assert.match(fairplay, /data\.decision === "confirmed"\) return \{ ok: true, noop: true/);
  assert.match(fairplay, /chessFairPlayConfirmationCandidate/);
  assert.match(fairplay, /hasIndependentTimingCorroboration/);
  assert.match(admin, /Stockfish top-four choices/);
  assert.match(admin, /review signal only/);
  assert.match(admin, /chess-fairplay-scroll/);
  assert.match(admin, /Inspect move-by-move Stockfish evidence/);
  assert.match(admin, /class="chess-fairplay-table"/);
  assert.match(admin, /tbody class="fc-row"/);
  assert.match(admin, /confidence indicator/);
  assert.match(admin, /querySelector\('details\.chess-fairplay-evidence'\)\.open/);
  assert.match(admin, /data-range="lifetime"/);
  assert.match(admin, /Monthly lifetime request trend/);
  assert.match(routes, /router\.get\("\/api\/admin\/chess-fairplay", requireAuth, requireFairPlayAdmin/);
  assert.match(routes, /router\.post\("\/api\/admin\/chess-fairplay\/:id\/:action", requireAuth, requireSiteOrigin, requireFairPlayAdmin/);
});
