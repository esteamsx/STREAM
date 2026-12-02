import crypto from "node:crypto";
import { analyzeBotGame } from "./chess-anticheat.js";
import { outcomesFromChess } from "./player-stats.js";

let dbPromise;
const getDb = async () => (await (dbPromise ||= import("../config/firebase.js"))).db;
const GAMES = "chessFairPlayGames";
const ACTIVITY = "chessFairPlayActivity";
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_EVENTS_PER_GAME = 80;
const activityWindows = new Map();

export async function recordChessActivity({ uid, gameId, event, durationMs = 0 }) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY || !uid || !gameId || !["away", "return"].includes(event)) return { recorded: false };
  const now = Date.now();
  const key = `${String(gameId).slice(0, 100)}:${String(uid).slice(0, 100)}`;
  const window = activityWindows.get(key) || { count: 0, lastAt: 0 };
  if (now - window.lastAt < 800 || window.count >= MAX_EVENTS_PER_GAME) return { recorded: false };
  window.count += 1; window.lastAt = now; activityWindows.set(key, window);
  if (activityWindows.size > 5000) for (const [k, v] of activityWindows) if (now - v.lastAt > 86400000) activityWindows.delete(k);
  const id = crypto.createHash("sha256").update(`${key}:${now}:${crypto.randomBytes(6).toString("hex")}`).digest("hex");
  await (await getDb()).collection(ACTIVITY).doc(id).set({ uid: String(uid).slice(0, 128), gameId: String(gameId).slice(0, 100), event, at: now, durationMs: Math.max(0, Math.min(1800000, Number(durationMs) || 0)), expiresAt: now + RETENTION_MS });
  return { recorded: true };
}

function classification(score, games) {
  if (score >= 8 && games >= 3) return "HIGH_SUSPICION";
  if (score >= 4 || games >= 3) return "SUSPICIOUS";
  return "NORMAL";
}
function outcomeWithWinner(game, uid, winner) {
  if (winner == null) return "draw";
  return winner === (game.players.w === uid ? "w" : "b") ? "win" : "loss";
}

export async function analyzeAndSaveChessGame(game) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY || !game?.id || game.status !== "over") return null;
  const db = await getDb();
  const moves = (game.moves || []).map((m) => m.uci);
  if (!moves.length && game.friendly !== true) return null;
  const activitySnap = await db.collection(ACTIVITY).where("gameId", "==", String(game.id)).get().catch(() => null);
  const activities = activitySnap ? activitySnap.docs.map((d) => d.data()) : [];
  const record = { gameId: String(game.id), playerUids: [], players: {}, moves: (game.moves || []).map((m) => ({ uci: m.uci, san: m.san, color: m.color || null, fen: m.fen || null, at: Number(m.at) || null, thinkMs: Number(m.thinkMs) || 0, clockMs: Number(m.clockMs) || 0 })), gameMode: game.gameMode || "quick", friendly: game.friendly === true, result: game.result || null, createdAt: Number(game.createdAt) || Date.now(), endedAt: Number(game.endedAt) || Date.now(), expiresAt: Date.now() + RETENTION_MS, reviewed: false, decision: null };
  for (const color of ["w", "b"]) {
    const uid = String(game.players?.[color] || "");
    if (!uid || uid.startsWith("guest_")) continue;
    record.playerUids.push(uid);
    const playerMoves = (game.moves || []).filter((_, i) => (color === "w") === (i % 2 === 0));
    const timings = playerMoves.map((m) => Number(m.thinkMs) || 0);
    const activity = activities.filter((a) => a.uid === uid);
    const engine = await analyzeBotGame({ moves, humanColor: color, timings, serverDurationMs: Math.max(0, record.endedAt - record.createdAt), blurCount: 0, blurMs: 0 }).catch(() => null);
    const correlation = Number.isFinite(engine?.agreement) ? Number(engine.agreement) : null;
    const engineChoices = engine?.engineChoices || {};
    const losses = engine?.details?.map((x) => Number(x.centipawnLoss)).filter(Number.isFinite) || [];
    let score = correlation == null ? 0 : correlation >= .9 ? 4 : correlation >= .8 ? 3 : correlation >= .7 ? 1 : 0;
    if (engineChoices.signal) score += 2;
    const positive = timings.filter((n) => n > 0);
    if (positive.length >= 10) {
      const mean = positive.reduce((a, b) => a + b, 0) / positive.length;
      const cv = mean ? Math.sqrt(positive.reduce((a, b) => a + (b - mean) ** 2, 0) / positive.length) / mean : 1;
      if (cv < .18) score += 1;
      if (mean < 1800 && correlation >= .8) score += 2;
    }
    const prior = await db.collection(GAMES).where("playerUids", "array-contains", uid).orderBy("endedAt", "desc").limit(20).get().catch(() => null);
    const history = prior ? prior.docs.map((d) => d.data().players?.[uid]).filter(Boolean) : [];
    const historyCorrelation = history.map((x) => Number(x.engineCorrelation)).filter(Number.isFinite);
    if (historyCorrelation.length >= 5 && correlation != null && correlation - historyCorrelation.reduce((a, b) => a + b, 0) / historyCorrelation.length >= .25) score += 2;
    const finalScore = Math.min(10, score);
    const evidence = [];
    if (correlation != null) evidence.push({ type: "engine_correlation", value: Math.round(correlation * 100), analyzedMoves: engine.analyzed || 0 });
    if (engineChoices.signal) evidence.push({ type: "leading_engine_candidates", topFourRate: Math.round(engineChoices.topFourRate * 100), within100CpRate: Math.round(engineChoices.within100CpRate * 100), analyzedPositions: engineChoices.positions, comparablePositions: engineChoices.comparablePositions });
    if (losses.length) evidence.push({ type: "centipawn_loss", average: Math.round(losses.reduce((a, b) => a + b, 0) / losses.length), moves: losses.length });
    if (positive.length >= 10) evidence.push({ type: "thinking_time", averageMs: Math.round(positive.reduce((a, b) => a + b, 0) / positive.length), moves: positive.length });
    record.players[uid] = { color, score: finalScore, classification: classification(finalScore, history.length + 1), previousGames: history.length, engineCorrelation: correlation, engineAnalyzedMoves: Number(engine?.analyzed) || 0, engineTopFourRate: Number.isFinite(engineChoices.topFourRate) ? Math.round(engineChoices.topFourRate * 100) : null, engineNearBestRate: Number.isFinite(engineChoices.within100CpRate) ? Math.round(engineChoices.within100CpRate * 100) : null, engineQualityPositions: Number(engineChoices.positions) || 0, bestMoveFrequency: correlation, centipawnLoss: losses.length ? Math.round(losses.reduce((a, b) => a + b, 0) / losses.length) : null, moveAccuracy: correlation == null ? null : Math.round(correlation * 100), averageThinkingMs: playerMoves.length ? Math.round(timings.reduce((a, b) => a + b, 0) / timings.length) : 0, moveCount: playerMoves.length, awayCount: activity.filter((a) => a.event === "away").length, evidence, engine: engine?.engine || "fallback" };
    for (const detail of engine?.details || []) if (record.moves[detail.ply]) Object.assign(record.moves[detail.ply], { fen: detail.fen, engineEvaluationCp: detail.evaluationCp, engineBestMove: detail.bestMove, engineCandidateRank: detail.candidateRank, engineRegretCp: detail.regretCp, centipawnLoss: detail.centipawnLoss, engineMatch: detail.matchesBest });
  }
  await db.collection(GAMES).doc(String(game.id)).set(record, { merge: true });
  return record;
}

export async function listChessFairPlayGames({ limit = 40 } = {}) {
  const snap = await (await getDb()).collection(GAMES).orderBy("endedAt", "desc").limit(Math.max(1, Math.min(100, Number(limit) || 40))).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function decideChessFairPlay(gameId, action, adminUid, { playerStats, addNotification } = {}) {
  const db = await getDb();
  const ref = db.collection(GAMES).doc(String(gameId || "").slice(0, 100));
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { ok: false, code: "not_found" };
    const data = snap.data() || {};
    if (action === "reviewed") action = "clear";
    if (!["confirm", "clear", "reverse"].includes(action)) return { ok: false, code: "bad_action" };
    if (action === "reverse" && data.decision !== "confirmed") return { ok: false, code: "not_confirmed" };
    const next = action === "confirm" ? "confirmed" : action === "clear" ? "cleared" : "reversed";
    tx.set(ref, { ...data, reviewed: true, reviewedAt: Date.now(), reviewedBy: String(adminUid || "").slice(0, 128), decision: next }, { merge: true });
    return { ok: true, data: { ...data, decision: next } };
  }).then(async (result) => {
    if (!result.ok || !playerStats || result.data.friendly === true) return result;
    const game = { id: result.data.gameId, players: Object.fromEntries(Object.entries(result.data.players || {}).map(([uid, p]) => [p.color, uid])), result: result.data.result, moves: result.data.moves };
    const original = outcomesFromChess(game);
    const suspect = Object.values(result.data.players || {}).filter((p) => p && p.classification !== "NORMAL").sort((a, b) => Number(b.score || 0) - Number(a.score || 0))[0];
    const confirmedWinner = suspect?.color;
    if (action === "confirm" && confirmedWinner) {
      const replacement = { ...original, gameId: `${game.id}:fairplay`, players: original.players.map((p) => ({ uid: p.uid, outcome: p.uid === game.players[confirmedWinner] ? "loss" : "win" })) };
      await playerStats.replaceResult?.(original, replacement, `${game.id}:confirm`);
      if (addNotification) for (const p of replacement.players) await addNotification(p.uid, "chess_fair_play", p.outcome === "win" ? "Your opponent was found to have violated ES Teams fair-play rules. The game result was adjusted in your favour." : "A fair-play violation was confirmed in your game. The game was recorded as a loss.", { gameId: game.id }).catch(() => {});
    } else if (action === "reverse" && confirmedWinner) {
      const adjusted = { ...original, players: original.players.map((p) => ({ uid: p.uid, outcome: p.uid === game.players[confirmedWinner] ? "loss" : "win" })) };
      await playerStats.replaceResult?.(adjusted, original, `${game.id}:reverse`);
    }
    return result;
  });
}

export const markChessFairPlayReviewed = (gameId, reviewedBy) => decideChessFairPlay(gameId, "clear", reviewedBy);
