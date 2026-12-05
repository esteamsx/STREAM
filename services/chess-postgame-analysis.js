import { Chess } from "../public/chess/chess-engine.js";
import { analyzeFenWithStockfish } from "./chess-stockfish.js";
import { randomUUID } from "node:crypto";

const COLLECTION = "chessPostGameAnalysis";
const MAX_MOVES = 240;
const MAX_ATTEMPTS = 5;
const LEASE_MS = 3 * 60 * 1000;
const RETRY_BASE_MS = 30 * 1000;
const MOVE_UCI = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/i;

function safePublicProfile(profile = {}) {
  const photo = String(profile.photo || "");
  return {
    username: String(profile.username || "").slice(0, 40),
    name: String(profile.name || "").slice(0, 80),
    photo: /^https:\/\//i.test(photo) || /^\/api\/chess\/avatar\/[A-Za-z0-9_-]+(?:\?v=[a-f0-9]+)?$/i.test(photo) ? photo.slice(0, 700) : null,
  };
}

function safeInput(game) {
  if (!game || game.status !== "over" || !game.id || !game.players?.w || !game.players?.b) return null;
  if (String(game.players.w) === String(game.players.b) || !game.result || !["w", "b", null].includes(game.result.winner)) return null;
  if (!Array.isArray(game.moves) || game.moves.length > MAX_MOVES) return null;
  const moves = [];
  for (const move of game.moves) {
    if (!move || !["w", "b"].includes(move.color)) return null;
    moves.push({ uci: String(move.uci || ""), san: String(move.san || "").slice(0, 20), color: move.color });
  }
  if (moves.some((move) => !MOVE_UCI.test(move.uci))) return null;
  return {
    gameId: String(game.id).slice(0, 100),
    players: { w: String(game.players.w).slice(0, 128), b: String(game.players.b).slice(0, 128) },
    profiles: {
      w: safePublicProfile(game.profiles?.[game.players.w]),
      b: safePublicProfile(game.profiles?.[game.players.b]),
    },
    moves,
    createdAt: Number(game.createdAt) || 0,
    endedAt: Number(game.endedAt) || 0,
    result: { winner: game.result?.winner === "w" || game.result?.winner === "b" ? game.result.winner : null, reason: String(game.result?.reason || "").slice(0, 60) },
  };
}

function accuracyFromLoss(lossCp) {
  const loss = Math.max(0, Math.min(1200, Number(lossCp) || 0));
  return Math.max(0, Math.min(100, Math.round(100 * Math.exp(-loss / 600))));
}

function moveClass(lossCp, missedWin, best) {
  if (best) return "best";
  if (missedWin) return "missed_win";
  if (lossCp >= 250) return "blunder";
  if (lossCp >= 100) return "mistake";
  if (lossCp >= 40) return "inaccuracy";
  return "good";
}

function cpText(cp) {
  if (Math.abs(Number(cp) || 0) >= 99_000) return Number(cp) > 0 ? "Mate for White" : "Mate for Black";
  const pawns = (Number(cp) || 0) / 100;
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

function explain(label, bestMoveSan, lossCp) {
  if (label === "best") return "Best move — this matches the engine's top choice.";
  if (label === "missed_win") return `Missed a winning opportunity. ${bestMoveSan ? `The stronger move was ${bestMoveSan}.` : "The engine found a way to keep a winning advantage."}`;
  if (label === "blunder") return `Blunder — this gives away about ${cpText(lossCp)} pawns of evaluation.${bestMoveSan ? ` Try ${bestMoveSan} instead.` : ""}`;
  if (label === "mistake") return `Mistake — the engine preferred ${bestMoveSan || "another move"}, saving about ${cpText(lossCp)} pawns.`;
  if (label === "inaccuracy") return `Inaccuracy — a more accurate choice was ${bestMoveSan || "available"}.`;
  return "A reasonable move that keeps the position close to the engine evaluation.";
}

function sanForUci(fen, uci) {
  const parsed = MOVE_UCI.exec(String(uci || ""));
  if (!parsed) return null;
  try {
    const position = new Chess(fen);
    const move = position.move({ from: parsed[1], to: parsed[2], promotion: parsed[3] });
    return move?.san || null;
  } catch { return null; }
}

async function analyzeGame(input, analyzeFen) {
  const chess = new Chess();
  const positions = [];
  for (let index = 0; index <= input.moves.length; index++) {
    const fen = chess.fen();
    const turn = chess.turnColor();
    const engine = await analyzeFen(fen, { depth: 12, timeMs: 150, multiPv: 1 });
    if (!engine || !Number.isFinite(Number(engine.score)) || !engine.bestMove) throw new Error("ENGINE_UNAVAILABLE");
    positions.push({ fen, turn, score: Number(engine.score), depth: Math.max(0, Number(engine.depth) || 0), bestMove: String(engine.bestMove) });
    if (index === input.moves.length) break;
    const move = input.moves[index];
    if (move.color !== turn) throw new Error("INVALID_GAME_RECORD");
    const parsed = MOVE_UCI.exec(move.uci);
    if (!parsed || !chess.move({ from: parsed[1], to: parsed[2], promotion: parsed[3] })) throw new Error("INVALID_GAME_RECORD");
  }

  const counts = {
    w: { accuracyTotal: 0, analyzedMoves: 0, best: 0, inaccuracies: 0, mistakes: 0, blunders: 0, missedWins: 0 },
    b: { accuracyTotal: 0, analyzedMoves: 0, best: 0, inaccuracies: 0, mistakes: 0, blunders: 0, missedWins: 0 },
  };
  const moves = input.moves.map((move, index) => {
    const before = positions[index];
    const after = positions[index + 1];
    const best = before.bestMove.toLowerCase() === move.uci.toLowerCase();
    const lossCp = Math.max(0, Math.min(2000, before.score + after.score));
    const missedWin = !best && before.score >= 300 && -after.score < 100;
    const label = moveClass(lossCp, missedWin, best);
    const actualSan = move.san || sanForUci(before.fen, move.uci) || move.uci;
    const bestMoveSan = best ? actualSan : sanForUci(before.fen, before.bestMove);
    const accuracy = accuracyFromLoss(lossCp);
    const stats = counts[move.color];
    stats.accuracyTotal += accuracy;
    stats.analyzedMoves += 1;
    if (best) stats.best += 1;
    if (label === "inaccuracy") stats.inaccuracies += 1;
    if (label === "mistake") stats.mistakes += 1;
    if (label === "blunder") stats.blunders += 1;
    if (label === "missed_win") stats.missedWins += 1;
    const whiteEvalCp = after.turn === "w" ? after.score : -after.score;
    return {
      ply: index + 1,
      color: move.color,
      san: actualSan,
      fenBefore: before.fen,
      fenAfter: after.fen,
      classification: label,
      accuracy,
      bestMove: bestMoveSan,
      eval: cpText(whiteEvalCp),
      evalCp: Math.max(-100000, Math.min(100000, Math.round(whiteEvalCp))),
      lossCp: Math.round(lossCp),
      depth: Math.min(before.depth, after.depth),
      explanation: explain(label, bestMoveSan, lossCp),
    };
  });

  const players = {};
  for (const color of ["w", "b"]) {
    const summary = counts[color];
    players[color] = {
      ...summary,
      accuracy: summary.analyzedMoves ? Math.round(summary.accuracyTotal / summary.analyzedMoves) : 0,
      username: input.profiles[color].username,
      name: input.profiles[color].name,
      photo: input.profiles[color].photo,
    };
    delete players[color].accuracyTotal;
  }
  return { engine: "Stockfish", analyzedMoves: moves.length, players, moves };
}

export function createChessPostGameAnalysis({ db = null, analyzeFen = analyzeFenWithStockfish, now = () => Date.now(), log = console, maxAttempts = MAX_ATTEMPTS, maxConcurrent = 2, pollMs = 30_000 } = {}) {
  const inFlight = new Set();
  const concurrencyLimit = Math.max(1, Math.min(8, Number(maxConcurrent) || 2));
  let workerTimer = null;
  const refFor = (id) => db.collection(COLLECTION).doc(String(id));

  async function claim(gameId) {
    const ref = refFor(gameId);
    const claimAt = now();
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const job = snap.data() || {};
      if (["complete", "failed"].includes(job.status)) return null;
      if (job.status === "running" && Number(job.leaseUntil) > claimAt) return null;
      if (Number(job.retryAt) > claimAt) return null;
      const attempts = (Number(job.attempts) || 0) + 1;
      if (attempts > Math.max(1, Number(maxAttempts) || MAX_ATTEMPTS)) {
        tx.set(ref, { ...job, status: "failed", retryAt: 0, leaseUntil: 0, updatedAt: claimAt, publicError: "Analysis temporarily unavailable." });
        return null;
      }
      const leaseId = randomUUID();
      tx.set(ref, { ...job, status: "running", attempts, leaseId, leaseUntil: claimAt + LEASE_MS, updatedAt: claimAt });
      return { input: job.input || null, leaseId };
    });
  }

  async function process(gameId) {
    if (!db || inFlight.has(gameId) || inFlight.size >= concurrencyLimit) return;
    inFlight.add(gameId);
    try {
      const claimResult = await claim(gameId);
      if (!claimResult?.input) return;
      const { input, leaseId } = claimResult;
      try {
        const result = await analyzeGame(input, analyzeFen);
        const ref = refFor(gameId);
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists) return;
          const job = snap.data() || {};
          if (job.status !== "running" || job.leaseId !== leaseId) return;
          tx.set(ref, { ...job, status: "complete", analysis: result, completedAt: now(), updatedAt: now(), leaseUntil: 0, leaseId: null, retryAt: 0 });
        });
      } catch (error) {
        const ref = refFor(gameId);
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists) return;
          const job = snap.data() || {};
          if (job.status !== "running" || job.leaseId !== leaseId) return;
          const attempts = Math.max(1, Number(job.attempts) || 1);
          const failed = attempts >= Math.max(1, Number(maxAttempts) || MAX_ATTEMPTS);
          const retryAt = failed ? 0 : now() + Math.min(6 * 60 * 60 * 1000, RETRY_BASE_MS * (2 ** (attempts - 1)));
          tx.set(ref, { ...job, status: failed ? "failed" : "retry", retryAt, leaseUntil: 0, leaseId: null, updatedAt: now(), publicError: "Analysis temporarily unavailable." });
        });
        log.warn?.("[chess-analysis] analysis deferred", { gameId: String(gameId).slice(0, 100), code: error?.message === "INVALID_GAME_RECORD" ? "invalid_record" : "engine_unavailable" });
      }
    } catch (error) {
      log.warn?.("[chess-analysis] job processing failed", { gameId: String(gameId).slice(0, 100) });
    } finally {
      inFlight.delete(gameId);
      void runQueue().catch(() => {});
    }
  }

  async function enqueue(game) {
    if (!db) return { queued: false, code: "unavailable" };
    const input = safeInput(game);
    if (!input || !/^[A-Za-z0-9_-]{1,100}$/.test(input.gameId)) return { queued: false, code: "invalid_game" };
    const ref = refFor(input.gameId);
    const t = now();
    let shouldRun = false;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const prior = snap.exists ? snap.data() || {} : {};
      if (["queued", "running", "retry", "complete", "failed"].includes(prior.status)) return;
      tx.set(ref, { gameId: input.gameId, players: input.players, input, status: "queued", attempts: 0, retryAt: 0, leaseUntil: 0, createdAt: t, updatedAt: t });
      shouldRun = true;
    });
    if (shouldRun) void process(input.gameId);
    return { queued: true, duplicate: !shouldRun };
  }

  async function getForPlayer(gameId, uid) {
    if (!db || !gameId || !uid) return null;
    const snap = await refFor(gameId).get();
    if (!snap.exists) return null;
    const job = snap.data() || {};
    if (![job.players?.w, job.players?.b].includes(String(uid))) return null;
    return {
      gameId: String(job.gameId || gameId),
      status: ["queued", "running", "retry", "failed", "complete"].includes(job.status) ? job.status : "queued",
      retryable: job.status === "failed",
      analysis: job.status === "complete" && job.analysis ? job.analysis : null,
    };
  }

  async function retryForPlayer(gameId, uid) {
    if (!db || !gameId || !uid) return { queued: false, code: "not_found" };
    const ref = refFor(gameId);
    let allowed = false;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const job = snap.data() || {};
      if (![job.players?.w, job.players?.b].includes(String(uid))) return;
      if (job.status !== "failed") { allowed = job.status === "queued" || job.status === "running" || job.status === "retry" || job.status === "complete"; return; }
      tx.set(ref, { ...job, status: "queued", attempts: 0, retryAt: 0, leaseUntil: 0, leaseId: null, updatedAt: now(), publicError: null });
      allowed = true;
    });
    if (allowed) void process(String(gameId));
    return { queued: allowed, code: allowed ? null : "not_retryable" };
  }

  async function runQueue() {
    if (!db) return;
    for (const status of ["queued", "retry", "running"]) {
      const snap = await db.collection(COLLECTION).where("status", "==", status).limit(30).get().catch(() => null);
      if (!snap) continue;
      for (const doc of snap.docs) {
        const job = doc.data() || {};
        if (status === "retry" && Number(job.retryAt) > now()) continue;
        if (status === "running" && Number(job.leaseUntil) > now()) continue;
        void process(doc.id);
      }
    }
  }

  function start() {
    if (!db || workerTimer) return;
    void runQueue().catch(() => {});
    workerTimer = setInterval(() => { void runQueue().catch(() => {}); }, pollMs);
    workerTimer.unref?.();
  }
  function stop() { if (workerTimer) clearInterval(workerTimer); workerTimer = null; }

  return { enqueue, process, runQueue, start, stop, getForPlayer, retryForPlayer };
}
