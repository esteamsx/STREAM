import crypto from "node:crypto";
import { analyzeBotGame, classifyEngineCorrelation, cheatingConfidenceIndicator } from "./chess-anticheat.js";
import { outcomesFromChess } from "./player-stats.js";

let dbPromise;
const getDb = async () => (await (dbPromise ||= import("../config/firebase.js"))).db;
const GAMES = "chessFairPlayGames";
const ACTIVITY = "chessFairPlayActivity";
const AUDIT = "chessFairPlayAudit";
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_EVENTS_PER_GAME = 80;
const activityWindows = new Map();
function guestDisplayName(profile = {}) {
  const values = [profile.name, profile.displayName, profile.username]
    .map((value) => String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 60))
    .filter(Boolean);
  return values.find((value) => !/^guest$/i.test(value)) || values[0] || "";
}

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

function outcomeWithWinner(game, uid, winner) {
  if (winner == null) return "draw";
  return winner === (game.players.w === uid ? "w" : "b") ? "win" : "loss";
}

export async function analyzeAndSaveChessGame(game) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY || !game?.id || game.status !== "over") return null;
  const db = await getDb();
  const moves = (game.moves || []).map((m) => m.uci);
  const activitySnap = await db.collection(ACTIVITY).where("gameId", "==", String(game.id)).get().catch(() => null);
  const activities = activitySnap ? activitySnap.docs.map((d) => d.data()) : [];
  const participantUids = [...new Set([game.players?.w, game.players?.b].filter((uid) => typeof uid === "string" && uid.length > 0))];
  const guestNames = {};
  for (const uid of participantUids) {
    if (!uid.startsWith("guest_")) continue;
    const name = guestDisplayName(game.profiles?.[uid]);
    if (name) guestNames[uid] = name;
  }
  const record = { gameId: String(game.id), status: "over", participantUids, guestNames, playerUids: [], players: {}, moves: (game.moves || []).map((m) => ({ uci: m.uci, san: m.san, color: m.color || null, fen: m.fen || null, at: Number(m.at) || null, thinkMs: Number(m.thinkMs) || 0, clockMs: Number(m.clockMs) || 0 })), gameMode: game.gameMode || "quick", friendly: game.friendly === true, result: game.result || null, createdAt: Number(game.createdAt) || Date.now(), endedAt: Number(game.endedAt) || Date.now(), expiresAt: Date.now() + RETENTION_MS, reviewed: false, decision: null };
  for (const color of ["w", "b"]) {
    const uid = String(game.players?.[color] || "");
    if (!uid || uid.startsWith("guest_")) continue;
    record.playerUids.push(uid);
    const playerMoves = (game.moves || []).filter((_, i) => (color === "w") === (i % 2 === 0));
    const timings = playerMoves.map((m) => Number(m.thinkMs) || 0);
    const activity = activities.filter((a) => a.uid === uid);
    const engine = moves.length ? await analyzeBotGame({ moves, humanColor: color, timings, serverDurationMs: Math.max(0, record.endedAt - record.createdAt), blurCount: 0, blurMs: 0 }).catch(() => null) : null;
    const correlation = Number.isFinite(engine?.agreement) ? Number(engine.agreement) : null;
    const engineChoices = engine?.engineChoices || {};
    const losses = engine?.details?.map((x) => x.centipawnLoss).filter((x) => x != null && Number.isFinite(Number(x))).map(Number) || [];
    const positive = timings.filter((n) => Number.isFinite(n) && n > 0 && n < 600000);
    const detailed = (engine?.details || []).filter((x) => x.meaningful && x.engine === "stockfish");
    const simpleTimed = detailed.filter((x) => Number(x.positionDifficulty) <= 35 && Number(x.thinkMs) > 0);
    const difficultTimed = detailed.filter((x) => Number(x.positionDifficulty) >= 55 && Number(x.thinkMs) > 0);
    const fastDifficultRate = difficultTimed.length ? difficultTimed.filter((x) => x.thinkMs < 1500).length / difficultTimed.length : null;
    const averageFor = (items) => items.length ? Math.round(items.reduce((sum, x) => sum + Number(x.thinkMs), 0) / items.length) : null;
    const historySnap = await db.collection(GAMES).where("playerUids", "array-contains", uid).orderBy("endedAt", "desc").limit(20).get().catch(() => null);
    const history = historySnap ? historySnap.docs.map((d) => ({ id: d.id, game: d.data(), player: d.data().players?.[uid] }))
      .filter((x) => x.id !== String(game.id) && x.game.friendly !== true && x.player && x.player.engineCorrelation != null && Number.isFinite(Number(x.player.engineCorrelation))) : [];
    const historyCorrelation = history.map((x) => Number(x.player.engineCorrelation));
    const historyTiming = history.map((x) => Number(x.player.fastDifficultRate)).filter(Number.isFinite);
    const repeatedHistory = historyCorrelation.length >= 3 && historyCorrelation.filter((x) => x >= .75).length >= 3;
    const priorMeanCorrelation = historyCorrelation.length ? historyCorrelation.reduce((a, b) => a + b, 0) / historyCorrelation.length : null;
    const historySamples = history.reduce((n, x) => n + (Number(x.player.meaningfulSampledMoves) || 0), 0);
    const meaningfulMoves = Number(engineChoices.meaningfulPositions) || 0;
    const correlationPercent = correlation == null ? null : Math.round(correlation * 100);
    const investigationClassification = classifyEngineCorrelation(correlationPercent);
    const confidence = cheatingConfidenceIndicator({ correlation, meaningfulMoves: meaningfulMoves + historySamples,
      meanCpLoss: losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : null,
      difficultQuickRate: fastDifficultRate,
      repeatedHistory: repeatedHistory || (historyTiming.length >= 3 && historyTiming.slice(0, 3).every((x) => x >= .6)),
      supportingPatterns: engineChoices.signal ? 1 : 0 });
    const meanCpLoss = losses.length ? Math.round(losses.reduce((a, b) => a + b, 0) / losses.length) : null;
    const evidence = [];
    if (correlation != null) evidence.push({ type: "engine_correlation", value: correlationPercent, analyzedMoves: meaningfulMoves, exactMatches: engineChoices.exactBestMatches || 0, alternativeApprovedMoves: engineChoices.alternativeApprovedMoves || 0, classification: investigationClassification, insufficientEvidence: meaningfulMoves < 20 });
    if (engineChoices.signal) evidence.push({ type: "leading_engine_candidates", topFourRate: Math.round(engineChoices.topFourRate * 100), within100CpRate: Math.round(engineChoices.within100CpRate * 100), analyzedPositions: engineChoices.positions, comparablePositions: engineChoices.comparablePositions });
    if (meanCpLoss != null) evidence.push({ type: "centipawn_loss", average: meanCpLoss, moves: losses.length, source: "Stockfish pre/post-move evaluations; unavailable for mate or missing scores" });
    if (positive.length) evidence.push({ type: "thinking_time", averageMs: Math.round(positive.reduce((a, b) => a + b, 0) / positive.length), moves: positive.length,
      simpleMoves: simpleTimed.length, simpleAverageMs: averageFor(simpleTimed), difficultMoves: difficultTimed.length,
      difficultAverageMs: averageFor(difficultTimed), difficultFastRate: fastDifficultRate == null ? null : Math.round(fastDifficultRate * 100),
      historicalFastRates: historyTiming.length, supportingEvidenceOnly: true });
    if (historyCorrelation.length) evidence.push({ type: "historical_correlation", games: historyCorrelation.length, priorMeanPercent: Math.round(priorMeanCorrelation * 100), currentChangePercentagePoints: correlationPercent == null ? null : Math.round(correlation * 100 - priorMeanCorrelation * 100), repeatedlyElevated: repeatedHistory, performanceChangeIsContextOnly: true });
    if (historyTiming.length >= 3 && historyTiming.slice(0, 3).every((rate) => rate >= .6)) evidence.push({ type: "historical_timing", games: historyTiming.length, repeatedFastDifficultMovePattern: true, supportingEvidenceOnly: true });
    record.players[uid] = { color, investigationClassification, confidenceIndicator: confidence.score, confidenceLabel: confidence.label,
      insufficientEvidence: meaningfulMoves < 20, meaningfulSampledMoves: meaningfulMoves, excludedForcedMoves: Number(engine?.excludedForced) || 0,
      excludedRecaptures: Number(engine?.excludedRecaptures) || 0, score: confidence.score, classification: investigationClassification,
      previousGames: history.length, historicalRatedGames: history.length, historicalCorrelationMean: priorMeanCorrelation,
      repeatedHighCorrelation: repeatedHistory, fastDifficultRate, simpleMoveCount: simpleTimed.length,
      simpleAverageThinkingMs: averageFor(simpleTimed), difficultMoveCount: difficultTimed.length,
      difficultAverageThinkingMs: averageFor(difficultTimed), engineCorrelation: correlation, engineAnalyzedMoves: meaningfulMoves,
      exactBestMatches: engineChoices.exactBestMatches || 0, alternativeApprovedMoves: engineChoices.alternativeApprovedMoves || 0,
      engineTopFourRate: Number.isFinite(engineChoices.topFourRate) ? Math.round(engineChoices.topFourRate * 100) : null,
      engineNearBestRate: Number.isFinite(engineChoices.within100CpRate) ? Math.round(engineChoices.within100CpRate * 100) : null,
      engineQualityPositions: Number(engineChoices.comparablePositions) || 0, bestMoveFrequency: correlation,
      centipawnLoss: meanCpLoss, centipawnLossMoves: losses.length,
      averageThinkingMs: positive.length ? Math.round(positive.reduce((a, b) => a + b, 0) / positive.length) : 0,
      moveCount: playerMoves.length, awayCount: activity.filter((a) => a.event === "away").length, evidence, engine: engine?.engine || "fallback" };
    for (const detail of engine?.details || []) if (record.moves[detail.ply]) Object.assign(record.moves[detail.ply], { fen: detail.fen,
      engineEvaluationCp: detail.evaluationCp, engineBestMove: detail.bestMove, engineCandidateRank: detail.candidateRank,
      engineAlternatives: detail.alternatives, engineRegretCp: detail.regretCp, centipawnLoss: detail.centipawnLoss,
      centipawnLossSource: detail.centipawnLossSource, engineMatch: detail.matchesBest, meaningful: detail.meaningful,
      forced: detail.forced, recapture: detail.recapture, exclusionReason: detail.exclusionReason,
      positionDifficulty: detail.positionDifficulty, thinkMs: detail.thinkMs, timingSource: detail.timingSource,
      engine: detail.engine });
  }
  await db.collection(GAMES).doc(String(game.id)).set(record, { merge: true });
  return record;
}

export async function listChessFairPlayGames({ limit = 40 } = {}) {
  const snap = await (await getDb()).collection(GAMES).orderBy("endedAt", "desc").limit(Math.max(1, Math.min(100, Number(limit) || 40))).get();
  return snap.docs.map((d) => {
    const game = { id: d.id, ...d.data() };
    return { ...game, confirmationEligible: !!chessFairPlayConfirmationCandidate(game.players) };
  });
}

const REVIEW_CLASSIFICATIONS = new Set(["Suspicious — flag for review", "High suspicion — priority investigation", "Critical investigation", "SUSPICIOUS", "HIGH_SUSPICION"]);
const hasIndependentTimingCorroboration = (evidence = []) => (Array.isArray(evidence) ? evidence : []).some((entry) =>
  entry?.type === "thinking_time" && Number(entry.difficultMoves) >= 5 && Number(entry.difficultFastRate) >= 0.6 ||
  entry?.type === "historical_timing" && Number(entry.games) >= 3 && entry.repeatedFastDifficultMovePattern === true);

export function chessFairPlayConfirmationCandidate(players = {}) {
  return Object.entries(players || {}).map(([uid, player]) => ({ uid, player: player || {} })).find(({ player }) => {
    const classification = player.investigationClassification || player.classification;
    const evidence = Array.isArray(player.evidence) ? player.evidence : [];
    return REVIEW_CLASSIFICATIONS.has(classification) && Number(player.confidenceIndicator ?? player.score ?? 0) >= 65 &&
      Number(player.meaningfulSampledMoves || player.engineAnalyzedMoves || 0) >= 20 &&
      hasIndependentTimingCorroboration(evidence);
  }) || null;
}

export function summarizeChessSuspiciousAccounts(records = []) {
  const accounts = new Map();
  const pairStats = new Map();
  for (const game of Array.isArray(records) ? records : []) {
    if (!game || game.friendly === true || !game.result) continue;
    const players = game.players && typeof game.players === "object" ? game.players : {};
    const uids = (Array.isArray(game.playerUids) ? game.playerUids : Object.keys(players)).map(String).filter((uid) => uid && !uid.startsWith("guest_"));
    if (uids.length !== 2) continue;
    for (const uid of uids) {
      const player = players[uid] || {};
      const account = accounts.get(uid) || { uid, games: 0, supportedGames: [], opponents: new Set(), lastSeen: 0 };
      account.games += 1;
      account.lastSeen = Math.max(account.lastSeen, Number(game.endedAt) || 0);
      const corroborated = REVIEW_CLASSIFICATIONS.has(player.investigationClassification || player.classification) &&
        Number(player.confidenceIndicator ?? player.score ?? 0) >= 65 && Number(player.meaningfulSampledMoves || player.engineAnalyzedMoves || 0) >= 20 &&
        hasIndependentTimingCorroboration(player.evidence);
      if (corroborated) account.supportedGames.push(String(game.gameId || game.id || "").slice(0, 100));
      const opponentUid = uids.find((other) => other !== uid);
      account.opponents.add(opponentUid);
      const pairId = [uid, opponentUid].sort().join("\0");
      const pair = pairStats.get(pairId) || { uids: [uid, opponentUid].sort(), games: 0, wins: new Map() };
      if (uid === uids[0]) pair.games += 1;
      const winnerColor = game.result.winner;
      const outcome = winnerColor == null ? "draw" : player.color === winnerColor ? "win" : "loss";
      if (outcome === "win") pair.wins.set(uid, (pair.wins.get(uid) || 0) + 1);
      pairStats.set(pairId, pair);
      accounts.set(uid, account);
    }
  }
  for (const pair of pairStats.values()) {
    const wins = Math.max(...pair.wins.values(), 0);
    if (pair.games < 4 || wins / pair.games < 0.75) continue;
    for (const uid of pair.uids) {
      const account = accounts.get(uid);
      if (account) account.pairPattern = true;
    }
  }
  return [...accounts.values()].filter((x) => x.supportedGames.length >= 2 || x.pairPattern)
    .map((x) => ({ uid: x.uid, gamesInWindow: x.games, supportedGameCount: x.supportedGames.length,
      gameIds: x.supportedGames.slice(-5), opponentCount: x.opponents.size, repeatedOpponentPattern: !!x.pairPattern,
      signals: [x.supportedGames.length >= 2 ? "Corroborated fair-play signals across multiple completed games" : null,
        x.pairPattern ? "Repeated outcome pattern against one account; contextual review only" : null].filter(Boolean), lastSeen: x.lastSeen }))
    .sort((a, b) => Number(b.repeatedOpponentPattern) - Number(a.repeatedOpponentPattern) || b.supportedGameCount - a.supportedGameCount || b.lastSeen - a.lastSeen)
    .slice(0, 50);
}

export async function listChessSuspiciousAccounts({ limit = 150 } = {}) {
  const snap = await (await getDb()).collection(GAMES).orderBy("endedAt", "desc").limit(Math.max(1, Math.min(200, Number(limit) || 150))).get();
  return summarizeChessSuspiciousAccounts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
}

export async function decideChessFairPlay(gameId, action, adminUid, { playerStats, addNotification } = {}) {
  const db = await getDb();
  const ref = db.collection(GAMES).doc(String(gameId || "").slice(0, 100));
  const auditRef = db.collection(AUDIT).doc();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { ok: false, code: "not_found" };
    const data = snap.data() || {};
    if (action === "reviewed") action = "clear";
    if (!["confirm", "clear", "reverse"].includes(action)) return { ok: false, code: "bad_action" };
    if (action === "reverse" && data.decision !== "confirmed") return { ok: false, code: "not_confirmed" };
    if (action === "confirm" && data.decision === "confirmed") return { ok: true, noop: true, data: { ...data, decision: "confirmed" } };
    const candidate = action === "confirm" ? chessFairPlayConfirmationCandidate(data.players) : null;
    if (action === "confirm" && !candidate) return { ok: false, code: "insufficient_evidence" };
    const next = action === "confirm" ? "confirmed" : action === "clear" ? "cleared" : "reversed";
    const at = Date.now();
    tx.set(ref, { ...data, reviewed: true, reviewedAt: at, reviewedBy: String(adminUid || "").slice(0, 128), decision: next }, { merge: true });
    tx.set(auditRef, { gameId: String(gameId || "").slice(0, 100), actorUid: String(adminUid || "").slice(0, 128), action,
      previousDecision: data.decision || null, decision: next, playerUids: data.playerUids || [], at });
    return { ok: true, data: { ...data, decision: next } };
  }).then(async (result) => {
    if (!result.ok || !playerStats || result.data.friendly === true) return result;
    const game = { id: result.data.gameId, players: Object.fromEntries(Object.entries(result.data.players || {}).map(([uid, p]) => [p.color, uid])), result: result.data.result, moves: result.data.moves };
    const original = outcomesFromChess(game);
    const suspect = chessFairPlayConfirmationCandidate(result.data.players);
    const confirmedWinner = suspect?.player?.color;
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
