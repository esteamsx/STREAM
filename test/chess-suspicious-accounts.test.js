import test from "node:test";
import assert from "node:assert/strict";
import { chessFairPlayConfirmationCandidate, summarizeChessSuspiciousAccounts } from "../services/chess-fairplay.js";

function game(id, winner, { friendly = false, supported = false } = {}) {
  const a = { color: "w", investigationClassification: "High suspicion — priority investigation", confidenceIndicator: 72,
    meaningfulSampledMoves: 24, evidence: supported ? [{ type: "thinking_time", difficultMoves: 6, difficultFastRate: 0.7 }] : [{ type: "engine_correlation" }] };
  const b = { color: "b", investigationClassification: "Normal", confidenceIndicator: 10, meaningfulSampledMoves: 24, evidence: [] };
  return { id, gameId: id, endedAt: 1000 + Number(id.slice(-1)), friendly, playerUids: ["account-a", "account-b"], players: { "account-a": a, "account-b": b }, result: { winner: winner === "account-a" ? "w" : winner === "account-b" ? "b" : null } };
}

test("one high-correlation-style game without corroborating evidence does not enter the account queue", () => {
  const rows = summarizeChessSuspiciousAccounts([game("game-1", "account-a")]);
  assert.deepEqual(rows, []);
});

test("multiple corroborated completed games create an advisory account review row", () => {
  const rows = summarizeChessSuspiciousAccounts([game("game-1", "account-a", { supported: true }), game("game-2", "account-a", { supported: true })]);
  const row = rows.find((x) => x.uid === "account-a");
  assert.ok(row);
  assert.equal(row.supportedGameCount, 2);
  assert.match(row.signals[0], /multiple completed games/);
  assert.equal(row.repeatedOpponentPattern, false);
});

test("repeated same-opponent results are advisory, while friendly games are excluded", () => {
  const repeated = [1, 2, 3, 4].map((n) => game("game-" + n, "account-a"));
  const rows = summarizeChessSuspiciousAccounts(repeated);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((x) => x.repeatedOpponentPattern));
  assert.ok(rows.every((x) => x.signals.some((s) => /contextual review only/.test(s))));
  assert.deepEqual(summarizeChessSuspiciousAccounts(repeated.map((x) => ({ ...x, friendly: true }))), []);
});

test("engine correlation alone cannot confirm a case, but corroborating timing can", () => {
  const player = { investigationClassification: "Critical investigation", confidenceIndicator: 90, meaningfulSampledMoves: 40, evidence: [{ type: "engine_correlation", value: 98 }, { type: "centipawn_loss", average: 3 }] };
  assert.equal(chessFairPlayConfirmationCandidate({ "account-a": player }), null);
  const candidate = chessFairPlayConfirmationCandidate({ "account-a": { ...player, evidence: [...player.evidence, { type: "thinking_time", difficultMoves: 6, difficultFastRate: 0.7 }] } });
  assert.equal(candidate.uid, "account-a");
  assert.equal(chessFairPlayConfirmationCandidate({ "account-a": { ...player, evidence: [{ type: "thinking_time", difficultMoves: 2, difficultFastRate: 0.9 }] } }), null);
});
