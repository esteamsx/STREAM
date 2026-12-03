import { Worker } from "worker_threads";
import { Chess } from "../public/chess/chess-engine.js";


const MIN_HUMAN_MOVES = 8;
const MIN_DURATION_MS = 60 * 1000;

let worker = null;
let nextId = 1;
const waiting = new Map();
let chain = Promise.resolve();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./chess-anticheat-worker.js", import.meta.url));
  worker.on("message", (m) => { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w(m); } });
  worker.on("error", () => { for (const [, w] of waiting) w({ error: "worker" }); waiting.clear(); worker = null; });
  worker.on("exit", () => { worker = null; });
  return worker;
}

function runEngine(job) {
  const task = chain.then(() => new Promise((resolve) => {
    const id = nextId++;
    const timer = setTimeout(() => { waiting.delete(id); resolve({ error: "timeout" }); }, 25000);
    waiting.set(id, (m) => { clearTimeout(timer); resolve(m); });
    try { getWorker().postMessage({ id, ...job }); } catch { clearTimeout(timer); waiting.delete(id); resolve({ error: "worker" }); }
  }));
  chain = task.catch(() => {});
  return task;
}

function stats(arr) {
  const n = arr.length;
  if (!n) return { mean: 0, cv: 0 };
  const mean = arr.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  return { mean, cv: mean ? sd / mean : 0 };
}

export function summarizeEngineChoices(details) {
  const sampled = (Array.isArray(details) ? details : []).filter((x) => x && x.engine === "stockfish");
  const meaningful = sampled.filter((x) => x.meaningful !== false && x.forced !== true && x.recapture !== true);
  const comparable = meaningful.filter((x) => x.regretComparable === true);
  const inTopFour = meaningful.filter((x) => Number.isInteger(x.candidateRank) && x.candidateRank >= 1 && x.candidateRank <= 4);
  const exactBestMatches = meaningful.filter((x) => x.matchesBest === true).length;
  const withinPawn = comparable.filter((x) => Number.isFinite(x.regretCp) && x.regretCp <= 100);
  const topFourRate = meaningful.length ? inTopFour.length / meaningful.length : null;
  const within100CpRate = comparable.length ? withinPawn.length / comparable.length : null;
  const exactBestRate = meaningful.length ? exactBestMatches / meaningful.length : null;
  const alternativeApprovedMoves = withinPawn.filter((x) => x.matchesBest !== true && Number.isInteger(x.candidateRank) && x.candidateRank > 1).length;
  const signal = meaningful.length >= 12 && comparable.length >= 10 && topFourRate >= 0.875 && within100CpRate >= 0.8;
  return { positions: sampled.length, meaningfulPositions: meaningful.length, comparablePositions: comparable.length,
    exactBestMatches, exactBestRate, alternativeApprovedMoves,
    alternativeApprovedRate: meaningful.length ? alternativeApprovedMoves / meaningful.length : null,
    topFourRate, within100CpRate, insufficientEvidence: meaningful.length < 20, signal };
}

export function classifyEngineCorrelation(percent) {
  if (!Number.isFinite(percent)) return "INSUFFICIENT_EVIDENCE";
  if (percent >= 95) return "Critical investigation";
  if (percent >= 85) return "High suspicion — priority investigation";
  if (percent >= 75) return "Suspicious — flag for review";
  if (percent >= 65) return "Monitor";
  return "Normal";
}

export function stockfishCentipawnLoss(before, after) {
  if (before?.scoreType !== "cp" || after?.scoreType !== "cp" || !Number.isFinite(before?.score) || !Number.isFinite(after?.score)) return null;
  // UCI scores use side-to-move perspective, so after the move the opponent's
  // score is inverted relative to the player who just moved.
  return Math.max(0, Math.round(before.score + after.score));
}

// This is a review-priority indicator, not a probability and not a finding.
// A single evidence domain cannot produce a high score, and timing is supportive only.
export function cheatingConfidenceIndicator({ correlation, meaningfulMoves = 0, meanCpLoss,
  difficultQuickRate, repeatedHistory = false, supportingPatterns = 0 } = {}) {
  const domains = [];
  if (Number.isFinite(correlation)) domains.push(Math.max(0, Math.min(1, correlation)) * 45);
  if (Number.isFinite(meanCpLoss)) domains.push(Math.max(0, Math.min(1, (120 - meanCpLoss) / 120)) * 18);
  if (Number.isFinite(difficultQuickRate)) domains.push(Math.max(0, Math.min(1, difficultQuickRate)) * 12);
  if (repeatedHistory) domains.push(18);
  if (supportingPatterns > 0) domains.push(Math.min(12, supportingPatterns * 4));
  const raw = domains.reduce((a, b) => a + b, 0);
  const evidenceQuality = Math.min(1, Math.max(0, meaningfulMoves) / 20);
  let score = Math.round(raw * evidenceQuality);
  if (domains.length < 2 || meaningfulMoves < 20) score = Math.min(score, 64);
  return { score, label: "Uncalibrated investigation indicator; not a probability", evidenceDomains: domains.length,
    sufficientSample: meaningfulMoves >= 20 };
}

export function replayBotGame(uciMoves, humanColor) {
  if (!Array.isArray(uciMoves) || uciMoves.length < 4 || uciMoves.length > 600) return { ok: false, reason: "bad_moves" };
  const g = new Chess();
  for (const u of uciMoves) {
    if (typeof u !== "string" || !/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(u)) return { ok: false, reason: "bad_moves" };
    if (!g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })) return { ok: false, reason: "illegal" };
  }
  const res = g.result();
  const humanMoves = uciMoves.filter((_, i) => (humanColor === "w") === (i % 2 === 0)).length;
  return { ok: true, humanWon: !!(res.over && res.winner === humanColor && res.reason === "checkmate"), humanMoves };
}

export async function analyzeBotGame({ moves, humanColor, timings, serverDurationMs, blurCount, blurMs }) {
  const reasons = [];
  let score = 0;
  const humanPlyCount = moves.filter((_, i) => (humanColor === "w") === (i % 2 === 0)).length;

  if (humanPlyCount < MIN_HUMAN_MOVES) return { verdict: "too_short", score: 0, reasons: ["Game was too short"], humanMoves: humanPlyCount };
  if (serverDurationMs < MIN_DURATION_MS) return { verdict: "too_short", score: 0, reasons: ["Game was over too quickly"], humanMoves: humanPlyCount };

  const times = (Array.isArray(timings) ? timings : []).map(Number).filter((x) => Number.isFinite(x) && x >= 0 && x < 600000);
  const avgFromServer = serverDurationMs / humanPlyCount;
  if (avgFromServer < 1500) { score += 2; reasons.push("Moves were played extremely fast"); }
  else if (avgFromServer < 3500) { score += 1; reasons.push("Moves were played very fast"); }
  if (times.length >= 10) {
    const { mean, cv } = stats(times);
    if (cv < 0.22 && mean < 20000) { score += 1; reasons.push("Move times were unusually even"); }
    const fast = times.filter((t) => t < 1500).length / times.length;
    if (fast > 0.6) { score += 1; reasons.push("Most moves took under 1.5 seconds"); }
  }

  const bc = Number(blurCount) || 0;
  const bm = Number(blurMs) || 0;
  if (bm / serverDurationMs > 0.3 || bc >= Math.max(6, humanPlyCount * 0.5)) { score += 1; reasons.push("Left the game page many times during play"); }

  let agreement = null;
  let analyzed = 0;
  const eng = await runEngine({ moves, humanColor, timings, maxPositions: 32, timeMs: 220 });
  const engineChoices = summarizeEngineChoices(eng.details);
  if (!eng.error && eng.analyzed >= 1) {
    analyzed = eng.analyzed;
    agreement = engineChoices.exactBestRate;
    const pct = Math.round(agreement * 100);
    if (agreement >= 0.8) { score += 4; reasons.push(`Matched the engine's top move ${pct}% of the time`); }
    else if (agreement >= 0.68) { score += 3; reasons.push(`Matched the engine's top move ${pct}% of the time`); }
    else if (agreement >= 0.55) { score += 1; reasons.push(`Matched the engine's top move ${pct}% of the time`); }
  }
  if (engineChoices.signal) {
    score += 2;
    reasons.push(`Repeatedly chose a Stockfish top-four move in ${Math.round(engineChoices.topFourRate * 100)}% of sampled positions, within 1 pawn of the best in ${Math.round(engineChoices.within100CpRate * 100)}% of comparable positions`);
  }

  const verdict = score >= 4 ? "ai" : score >= 3 ? "suspicious" : "human";
  const losses = Array.isArray(eng.details) ? eng.details.map((x) => Number(x.centipawnLoss)).filter(Number.isFinite) : [];
  const meanCpLoss = losses.length ? Math.round(losses.reduce((a, b) => a + b, 0) / losses.length) : null;
  return {
    verdict, score, reasons, humanMoves: humanPlyCount, agreement, analyzed, engineChoices,
    investigationClassification: classifyEngineCorrelation(Number.isFinite(agreement) ? Math.round(agreement * 100) : NaN),
    insufficientEvidence: engineChoices.insufficientEvidence,
    avgMs: Math.round(avgFromServer), meanCpLoss, engine: eng.engine || "fallback",
    details: Array.isArray(eng.details) ? eng.details : [],
  };
}
