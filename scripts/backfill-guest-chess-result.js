#!/usr/bin/env node

import admin from "firebase-admin";
import { rateMatch, roundRating } from "../services/player-rating.js";
import { evaluateMilestones, overallRatingOf } from "../services/player-stats.js";
import { leaderboardWritesForChessResult } from "../services/chess-leaderboard.js";

const PLAYER_STATS = "playerStats";
const USERS = "users";
const REPLAYS = "gameReplays";
const CORRECTIONS = "chessRatingCorrections";
const RECENT_KEEP = 12;
const RATING_START = 5;

function usage() {
  console.error(`Usage:\n  node scripts/backfill-guest-chess-result.js [options]\n\nOptions:\n  --guest-name NAME          Guest display name to attribute (default: Theoleo)\n  --target-username NAME     Registered account username (default: theodora)\n  --opponent-username NAME   Only attribute games against this account\n  --game-id ID               Process one replay instead of scanning all Chess replays\n  --opponent-rating NUMBER   Opponent's pre-game rating (default: 5)\n  --apply                    Commit the correction (default is dry-run)\n  --help                     Show this help\n\nFirebase credentials are read from FIREBASE_SERVICE_ACCOUNT_KEY.`);
}

function option(name, fallback = null) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

if (process.argv.includes("--help")) {
  usage();
  process.exit(0);
}

const guestName = option("--guest-name", "Theoleo");
const targetUsername = option("--target-username", "theodora").toLowerCase();
const opponentUsername = option("--opponent-username", null)?.toLowerCase() || null;
const requestedGameId = option("--game-id", null);
const opponentRating = Number(option("--opponent-rating", "5"));
const apply = process.argv.includes("--apply");

if (!Number.isFinite(opponentRating) || opponentRating < 0 || opponentRating > 10) {
  throw new Error("--opponent-rating must be a number from 0 to 10");
}

const rawCredentials = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
if (!rawCredentials || !rawCredentials.trim()) {
  throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not set");
}

const serviceAccount = JSON.parse(rawCredentials);
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

const cleanGame = (value) => {
  const source = value && typeof value === "object" ? value : {};
  return {
    played: Math.max(0, Math.floor(Number(source.played) || 0)),
    wins: Math.max(0, Math.floor(Number(source.wins) || 0)),
    losses: Math.max(0, Math.floor(Number(source.losses) || 0)),
    draws: Math.max(0, Math.floor(Number(source.draws) || 0)),
    rating: Number.isFinite(Number(source.rating)) ? roundRating(Number(source.rating)) : RATING_START,
    ratingChangePercent: Number.isFinite(Number(source.ratingChangePercent)) ? Number(source.ratingChangePercent) : null,
    ratedGames: Math.max(0, Math.floor(Number(source.ratedGames) || 0)),
    guestRating: Number.isFinite(Number(source.guestRating)) ? roundRating(Number(source.guestRating)) : RATING_START,
    drawStreak: Math.max(0, Math.floor(Number(source.drawStreak) || 0)),
    guestRatingState: source.guestRatingState === "unrated_identity" ? source.guestRatingState : "",
    pairs: source.pairs && typeof source.pairs === "object" ? source.pairs : {},
    recent: Array.isArray(source.recent) ? source.recent.slice(-RECENT_KEEP) : [],
  };
};

function findGuest(players) {
  return (Array.isArray(players) ? players : []).find((player) =>
    player && player.guest === true && String(player.name || "").trim().toLowerCase() === guestName.trim().toLowerCase()
  );
}

function findOpponent(players, guest) {
  return (Array.isArray(players) ? players : []).find((player) =>
    player && player.uid && player.uid !== guest?.uid && player.guest !== true
  );
}

function outcomeFor(game, player) {
  const winner = game.result?.winner;
  if (winner == null) return "draw";
  return winner === player.color ? "win" : "loss";
}

async function resolveTarget() {
  const snap = await db.collection(USERS).where("username", "==", targetUsername).limit(2).get();
  if (snap.empty) throw new Error(`No account found for @${targetUsername}`);
  if (snap.size > 1) throw new Error(`More than one account found for @${targetUsername}`);
  const doc = snap.docs[0];
  return { uid: doc.id, profile: doc.data() || {} };
}

async function loadReplays() {
  if (requestedGameId) {
    const snap = await db.collection(REPLAYS).doc(`chess_${requestedGameId}`).get();
    return snap.exists ? [{ id: snap.id, ...snap.data() }] : [];
  }
  const snap = await db.collection(REPLAYS).where("kind", "==", "chess").get();
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

function candidateFromReplay(replay) {
  if (!replay.complete || replay.friendly === true || replay.gameMode !== "standard") return null;
  const guest = findGuest(replay.players);
  const opponent = guest && findOpponent(replay.players, guest);
  if (!guest || !opponent) return null;
  if (opponentUsername && String(opponent.username || "").toLowerCase() !== opponentUsername) return null;
  const gameId = String(replay.gameId || replay.id || "").replace(/^chess_/, "");
  if (!gameId) return null;
  return {
    gameId,
    replay,
    guest,
    opponent,
    outcome: outcomeFor(replay, guest),
    opponentOutcome: outcomeFor(replay, opponent),
  };
}

async function applyCandidate(target, candidate) {
  const now = Date.now();
  const statsRef = db.collection(PLAYER_STATS).doc(target.uid);
  const correctionId = `guest-name-attribution:${target.uid}:chess:${candidate.gameId}:v1`;
  const correctionRef = db.collection(CORRECTIONS).doc(correctionId);

  return db.runTransaction(async (tx) => {
    const [statsSnap, correctionSnap, opponentSnap] = await Promise.all([
      tx.get(statsRef),
      tx.get(correctionRef),
      tx.get(db.collection(PLAYER_STATS).doc(candidate.opponent.uid)),
    ]);
    const currentDoc = statsSnap.exists ? statsSnap.data() || {} : {};
    const currentGame = cleanGame(currentDoc.games?.chess);
    if (correctionSnap.exists || currentGame.recent.includes(candidate.gameId)) {
      return { skipped: "duplicate", gameId: candidate.gameId };
    }

    const beforeRating = currentGame.rating;
    const opponentDoc = opponentSnap.exists ? opponentSnap.data() || {} : {};
    const opponentGame = cleanGame(opponentDoc.games?.chess);
    const ratedPlayers = [
      { uid: target.uid, rating: currentGame.rating, ratedGames: currentGame.ratedGames, outcome: candidate.outcome },
      { uid: candidate.opponent.uid, rating: opponentRating, ratedGames: opponentGame.ratedGames, outcome: candidate.opponentOutcome },
    ];
    const rating = rateMatch(ratedPlayers);
    const targetRating = roundRating(rating.get(target.uid).after);
    const nextGame = { ...currentGame };
    nextGame.played += 1;
    if (candidate.outcome === "win") nextGame.wins += 1;
    else if (candidate.outcome === "loss") nextGame.losses += 1;
    else nextGame.draws += 1;
    nextGame.ratedGames += 1;
    nextGame.rating = targetRating;
    const changePercent = beforeRating > 0 ? ((targetRating - beforeRating) / beforeRating) * 100 : 0;
    nextGame.ratingChangePercent = (Number.isFinite(nextGame.ratingChangePercent) ? nextGame.ratingChangePercent : 0) + changePercent;
    nextGame.pairs = { ...nextGame.pairs, [candidate.opponent.uid]: [...(Array.isArray(nextGame.pairs[candidate.opponent.uid]) ? nextGame.pairs[candidate.opponent.uid] : []), now] };
    nextGame.recent = [...nextGame.recent, candidate.gameId].slice(-RECENT_KEEP);

    const milestoneVerdict = evaluateMilestones(
      currentDoc.ratingMilestones,
      overallRatingOf(currentDoc.games),
      overallRatingOf({ ...(currentDoc.games || {}), chess: nextGame }),
      now,
      { game: "chess" },
    );
    const resultPlayers = [{ uid: target.uid, outcome: candidate.outcome, profile: {
      username: target.profile.username || targetUsername,
      name: [target.profile.firstName, target.profile.lastName].filter(Boolean).join(" "),
      photo: target.profile.photoURL || null,
    } }];
    const entries = [{ uid: target.uid, outcome: candidate.outcome, g: nextGame }];
    const leaderboardWrites = await leaderboardWritesForChessResult(db, tx, entries, resultPlayers, now);
    leaderboardWrites.forEach(({ ref, data }) => tx.set(ref, data));

    const afterDoc = { ...currentDoc, games: { ...(currentDoc.games || {}), chess: nextGame }, updatedAt: now };
    if (milestoneVerdict.changed) afterDoc.ratingMilestones = milestoneVerdict.records;
    tx.set(statsRef, afterDoc);
    tx.set(correctionRef, {
      operationId: correctionId,
      status: "applied",
      uid: target.uid,
      username: targetUsername,
      guestName,
      gameId: candidate.gameId,
      opponentUid: candidate.opponent.uid,
      opponentUsername: candidate.opponent.username || null,
      outcome: candidate.outcome,
      opponentRating,
      before: { ...currentGame },
      after: { ...nextGame },
      preparedAt: now,
      appliedAt: now,
    });
    return { applied: true, gameId: candidate.gameId, before: currentGame, after: nextGame, milestone: milestoneVerdict.unlocked };
  });
}

try {
  const target = await resolveTarget();
  const replays = await loadReplays();
  const candidates = replays.map(candidateFromReplay).filter(Boolean).sort((a, b) => a.gameId.localeCompare(b.gameId));
  if (!candidates.length) throw new Error(`No completed standard Chess replay found for guest ${guestName}`);

  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", target: { uid: target.uid, username: targetUsername }, candidates: candidates.map((candidate) => ({ gameId: candidate.gameId, guest: candidate.guest.name, opponent: candidate.opponent.username || candidate.opponent.uid, outcome: candidate.outcome })) }, null, 2));
  if (!apply) process.exit(0);
  for (const candidate of candidates) console.log(JSON.stringify(await applyCandidate(target, candidate)));
} finally {
  await admin.app().delete();
}
