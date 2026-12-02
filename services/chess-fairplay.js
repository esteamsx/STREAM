import crypto from "crypto";
import { analyzeBotGame } from "./chess-anticheat.js";

let dbPromise;
const getDb = async () => (await (dbPromise ||= import("../config/firebase.js"))).db;
const GAMES = "chessFairPlayGames";
const ACTIVITY = "chessFairPlayActivity";
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_EVENTS_PER_GAME = 80;
const activityWindows = new Map();

export async function recordChessActivity({ uid, gameId, event, durationMs = 0, at = Date.now() }) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY || !uid || !gameId || !["away", "return"].includes(event)) return { recorded: false };
  const now = Date.now();
  const db = await getDb();
  const key = `${String(gameId).slice(0, 100)}:${String(uid).slice(0, 100)}`;
  const window = activityWindows.get(key) || { count: 0, lastAt: 0 };
  if (now - window.lastAt < 800 || window.count >= MAX_EVENTS_PER_GAME) return { recorded: false };
  window.count += 1;
  window.lastAt = now;
  activityWindows.set(key, window);
  if (activityWindows.size > 5000) {
    for (const [k, v] of activityWindows) if (now - v.lastAt > 24 * 60 * 60 * 1000) activityWindows.delete(k);
  }
  const ref = db.collection(ACTIVITY).doc(crypto.createHash("sha256").update(`${key}:${now}:${crypto.randomBytes(6).toString("hex")}`).digest("hex"));
  await ref.set({ uid: String(uid).slice(0, 128), gameId: String(gameId).slice(0, 100), event, at: now, durationMs: Math.max(0, Math.min(30 * 60 * 1000, Number(durationMs) || 0)), expiresAt: now + RETENTION_MS });
  return { recorded: true };
}

function classify(score, gamesCount) {
  if (gamesCount < 3 || score < 3) return "Normal";
  if (score < 5) return "Unusual";
  if (score < 8) return "Suspicious";
  return "High-priority investigation";
}

export async function analyzeAndSaveChessGame(game) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY || !game || !game.id || game.status !== "over") return null;
  if (!Object.values(game.players || {}).some((uid) => uid && !String(uid).startsWith("guest_"))) return null;
  const db = await getDb();
  const moves = (game.moves || []).map((m) => m.uci);
  if (!moves.length) return null;
  const activitySnap = await db.collection(ACTIVITY).where("gameId", "==", String(game.id)).get().catch(() => null);
  const activities = [];
  if (activitySnap) activitySnap.forEach((doc) => activities.push(doc.data()));
  const players = {};
  for (const color of ["w", "b"]) {
    const uid = String(game.players[color] || "");
    if (!uid || uid.startsWith("guest_")) continue;
    const playerMoves = (game.moves || []).filter((_, i) => (color === "w") === (i % 2 === 0));
    const timings = playerMoves.map((m) => Number(m.thinkMs) || 0);
    const playerActivity = activities.filter((a) => a.uid === uid);
    let engine = null;
    try {
      engine = await analyzeBotGame({ moves, humanColor: color, timings, serverDurationMs: Math.max(0, (game.endedAt || Date.now()) - (game.createdAt || Date.now())), blurCount: 0, blurMs: 0 });
    } catch { /* engine analysis is advisory and must not interfere with game completion */ }
    const awayCount = playerActivity.filter((a) => a.event === "away").length;
    const awayMs = playerActivity.filter((a) => a.event === "return").reduce((sum, a) => sum + (Number(a.durationMs) || 0), 0);
    const correlation = engine?.agreement == null ? null : Number(engine.agreement);
    let gameScore = correlation == null ? 0 : correlation >= 0.9 ? 3 : correlation >= 0.8 ? 2 : correlation >= 0.7 ? 1 : 0;
    const positiveTimes = timings.filter((n) => n > 0);
    if (positiveTimes.length >= 10) {
      const mean = positiveTimes.reduce((a, b) => a + b, 0) / positiveTimes.length;
      const cv = mean ? Math.sqrt(positiveTimes.reduce((a, b) => a + (b - mean) ** 2, 0) / positiveTimes.length) / mean : 1;
      if (cv < 0.12) { gameScore += 1; }
    }
    const evidence = [];
    if (correlation != null) evidence.push({ type: "engine_correlation", value: Math.round(correlation * 100), analyzedMoves: engine.analyzed || 0, source: "existing ES Teams chess evaluator; sampled post-game positions" });
    if (positiveTimes.length >= 10) {
      const mean = positiveTimes.reduce((a, b) => a + b, 0) / positiveTimes.length;
      const cv = mean ? Math.sqrt(positiveTimes.reduce((a, b) => a + (b - mean) ** 2, 0) / positiveTimes.length) / mean : 1;
      if (cv < 0.12) evidence.push({ type: "timing_regularities", coefficientOfVariation: Number(cv.toFixed(3)), moves: positiveTimes.length });
    }
    if (engine?.avgMs) evidence.push({ type: "average_thinking_time", valueMs: engine.avgMs, moves: playerMoves.length });
    if (awayCount) evidence.push({ type: "page_visibility", awayCount, awayDurationMs: awayMs, weight: "context only; never sufficient for a flag" });
    const prior = await db.collection(GAMES).where("playerUids", "array-contains", uid).orderBy("endedAt", "desc").limit(19).get().catch(() => null);
    const history = [];
    if (prior) prior.forEach((doc) => { if (doc.id !== game.id) { const x = doc.data()?.players?.[uid]; if (x) history.push(x); } });
    const previousGames = history.length;
    const historyCorrelation = history.map((x) => x.engineCorrelation).filter(Number.isFinite);
    const currentCorrelation = engine?.agreement == null ? null : Number(engine.agreement);
    let historicalJump = false;
    if (historyCorrelation.length >= 5 && currentCorrelation != null) {
      const mean = historyCorrelation.reduce((a, b) => a + b, 0) / historyCorrelation.length;
      historicalJump = currentCorrelation - mean >= 0.25;
      if (historicalJump) evidence.push({ type: "historical_change", previousGames: historyCorrelation.length, priorMeanCorrelation: Math.round(mean * 100), currentCorrelation: Math.round(currentCorrelation * 100) });
    }
    // Browser activity is recorded for context and explicitly contributes no suspicion points.
    const combined = Math.min(10, gameScore + (historicalJump ? 2 : 0));
    const allHistoryScores = history.map((x) => Number(x.score) || 0);
    const score = allHistoryScores.length >= 2 ? Math.round((combined * 0.65 + allHistoryScores.reduce((a, b) => a + b, 0) / allHistoryScores.length * 0.35) * 10) / 10 : combined;
    players[uid] = {
      color, score, classification: classify(score, previousGames + 1), previousGames,
      engineCorrelation: currentCorrelation, engineAnalyzedMoves: Number(engine?.analyzed) || 0,
      bestMoveFrequency: currentCorrelation, centipawnLoss: null, moveAccuracy: null,
      averageThinkingMs: playerMoves.length ? Math.round(timings.reduce((a, b) => a + b, 0) / timings.length) : 0,
      moveCount: playerMoves.length, awayCount, awayDurationMs: awayMs,
      evidence, engine: "ES Teams chess evaluator (not Stockfish)",
    };
  }
  const record = {
    gameId: String(game.id), playerUids: Object.keys(players), players,
    moves: (game.moves || []).map((m) => ({ uci: m.uci, san: m.san, color: m.color || null, at: Number(m.at) || null, thinkMs: Number(m.thinkMs) || 0, clockMs: Number(m.clockMs) || 0 })),
    gameMode: game.gameMode || "quick", result: game.result || null,
    createdAt: Number(game.createdAt) || Date.now(), endedAt: Number(game.endedAt) || Date.now(),
    expiresAt: Date.now() + RETENTION_MS, reviewed: false, reviewedAt: null,
  };
  await db.collection(GAMES).doc(String(game.id)).set(record, { merge: true });
  return record;
}

export async function listChessFairPlayGames({ limit = 40 } = {}) {
  const db = await getDb();
  const snap = await db.collection(GAMES).orderBy("endedAt", "desc").limit(Math.max(1, Math.min(100, Number(limit) || 40))).get();
  const out = [];
  snap.forEach((doc) => out.push({ id: doc.id, ...doc.data() }));
  return out;
}

export async function markChessFairPlayReviewed(gameId, reviewedBy) {
  const db = await getDb();
  const ref = db.collection(GAMES).doc(String(gameId || "").slice(0, 100));
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.update({ reviewed: true, reviewedAt: Date.now(), reviewedBy: String(reviewedBy || "").slice(0, 128) });
  return true;
}
