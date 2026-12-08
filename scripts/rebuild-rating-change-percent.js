#!/usr/bin/env node
// Rebuilds cumulative per-match rating-change percentages from an authoritative
// all-time match ledger. Dry-run is the default; --apply is required to write.
//
// Usage:
//   node scripts/rebuild-rating-change-percent.js --history /secure/path/history.json
//   node scripts/rebuild-rating-change-percent.js --history /secure/path/history.json --apply
//
// The input must be JSON with schemaVersion: 1, scope: "all-time-playerStats",
// complete: true, coverage set to true for all five games, and a matches array.
// Each match needs kind, gameId, recordedAt (Unix ms used by recordResult),
// reason, length, optional friendly, and players: [{ uid, outcome }].
// Never point this script at the 90-day Chess fair-play archive as if it were a
// complete ledger: that archive is neither all-time nor a history for other games.

import { readFile } from "node:fs/promises";
import { replayRatingChanges } from "../services/rating-change-replay.js";
import { RATING_START, roundRating } from "../services/player-rating.js";

const GAME_KEYS = ["chess", "whot", "snakes", "ttt", "ludo"];
const PAGE_SIZE = 300;
const WRITE_CONCURRENCY = 20;

function usage() {
  console.log(`Usage: node scripts/rebuild-rating-change-percent.js --history <file> [--apply]\n\nDry-run is the default. The history file must declare complete all-time coverage for chess, whot, snakes, ttt and ludo. FIREBASE_SERVICE_ACCOUNT_KEY is required.`);
}

function parseArgs(argv) {
  const parsed = { history: null, apply: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") parsed.help = true;
    else if (arg === "--apply") parsed.apply = true;
    else if (arg === "--history") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw new Error("--history requires a JSON file path");
      parsed.history = argv[++i];
    } else throw new Error(`Unknown option: ${arg}`);
  }
  return parsed;
}

function validateEnvelope(history) {
  if (!history || typeof history !== "object" || Array.isArray(history)) throw new Error("History file must contain a JSON object");
  if (history.schemaVersion !== 1) throw new Error("History file schemaVersion must be 1");
  if (history.scope !== "all-time-playerStats") throw new Error('History file scope must be "all-time-playerStats"');
  if (history.complete !== true) throw new Error("History file must set complete: true; partial match histories are unsafe");
  if (!history.coverage || GAME_KEYS.some((kind) => history.coverage[kind] !== true)) {
    throw new Error("History coverage must explicitly set chess, whot, snakes, ttt and ludo to true");
  }
  if (!Array.isArray(history.matches)) throw new Error("History file must contain a matches array");
}

const int = (value) => Math.max(0, Math.floor(Number(value) || 0));
const percent = (value) => value == null || !Number.isFinite(Number(value)) ? null : Number(value);
const percentEqual = (a, b) => a === b || (a != null && b != null && Math.abs(a - b) < 1e-12);

function canonical(game) {
  const value = game && typeof game === "object" ? game : {};
  return {
    played: int(value.played),
    wins: int(value.wins),
    losses: int(value.losses),
    draws: int(value.draws),
    ratedGames: int(value.ratedGames),
    rating: Number.isFinite(Number(value.rating)) ? roundRating(Number(value.rating)) : RATING_START,
    ratingChangePercent: percent(value.ratingChangePercent),
  };
}

function stateFor(replayed, uid, kind) {
  return replayed.states.get(kind)?.get(uid) || {
    played: 0, wins: 0, losses: 0, draws: 0, ratedGames: 0,
    rating: RATING_START, ratingChangePercent: null,
  };
}

function metricsEqual(a, b) {
  return a.played === b.played && a.wins === b.wins && a.losses === b.losses &&
    a.draws === b.draws && a.ratedGames === b.ratedGames && a.rating === b.rating;
}

async function loadPlayerStats(db) {
  const documents = [];
  let cursor = null;
  for (;;) {
    let query = db.collection("playerStats").orderBy("__name__").limit(PAGE_SIZE);
    if (cursor) query = query.startAfter(cursor);
    const page = await query.get();
    if (page.empty) break;
    documents.push(...page.docs);
    cursor = page.docs[page.docs.length - 1];
    if (page.docs.length < PAGE_SIZE) break;
  }
  return documents;
}

async function makePlan(db, replayed) {
  const documents = await loadPlayerStats(db);
  const byUid = new Map(documents.map((doc) => [doc.id, doc]));
  const mismatches = [];
  const candidates = [];

  // Any replayed registered account with counted results must have a current
  // stats document; do not create accounts or guess whether one was deleted.
  for (const [kind, players] of replayed.states) {
    for (const [uid, state] of players) {
      if (uid.startsWith("guest_") || !state.played) continue;
      if (!byUid.has(uid)) mismatches.push(`${kind}/${uid}: replay contains ${state.played} counted matches but playerStats document is missing`);
    }
  }

  for (const doc of documents) {
    if (doc.id.startsWith("guest_")) continue;
    const data = doc.data() || {};
    for (const kind of GAME_KEYS) {
      const current = canonical(data.games?.[kind]);
      const expected = canonical(stateFor(replayed, doc.id, kind));
      if (!metricsEqual(current, expected)) {
        mismatches.push(`${kind}/${doc.id}: stored counters/rating do not match replay (stored ${JSON.stringify({ played: current.played, wins: current.wins, losses: current.losses, draws: current.draws, ratedGames: current.ratedGames, rating: current.rating })}; replay ${JSON.stringify({ played: expected.played, wins: expected.wins, losses: expected.losses, draws: expected.draws, ratedGames: expected.ratedGames, rating: expected.rating })})`);
        continue;
      }
      if (!percentEqual(current.ratingChangePercent, expected.ratingChangePercent)) {
        candidates.push({
          uid: doc.id,
          kind,
          ref: doc.ref,
          before: current.ratingChangePercent,
          after: expected.ratingChangePercent,
          expectedMetrics: {
            played: current.played, wins: current.wins, losses: current.losses,
            draws: current.draws, ratedGames: current.ratedGames, rating: current.rating,
          },
        });
      }
    }
  }
  return { documents: documents.length, mismatches, candidates };
}

async function applyCandidate(db, candidate) {
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(candidate.ref);
    if (!snap.exists) throw new Error(`${candidate.kind}/${candidate.uid}: stats document disappeared after preflight`);
    const data = snap.data() || {};
    const current = canonical(data.games?.[candidate.kind]);
    if (!metricsEqual(current, candidate.expectedMetrics) || !percentEqual(current.ratingChangePercent, candidate.before)) {
      throw new Error(`${candidate.kind}/${candidate.uid}: stats changed after preflight; no overwrite attempted`);
    }
    tx.update(candidate.ref, { [`games.${candidate.kind}.ratingChangePercent`]: candidate.after });
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) { usage(); return; }
  if (!options.history) { usage(); throw new Error("--history is required"); }
  const history = JSON.parse(await readFile(options.history, "utf8"));
  validateEnvelope(history);
  const replayed = replayRatingChanges(history.matches);

  const { db } = await import("../config/firebase.js");
  try {
    const plan = await makePlan(db, replayed);
    console.log(`History matches: ${replayed.summary.input}; replayed rated: ${replayed.summary.rated}; counted but unrated: ${replayed.summary.countedUnrated}`);
    console.log(`Skipped: friendly=${replayed.summary.skippedFriendly}, aborted=${replayed.summary.skippedAborted}, duplicate=${replayed.summary.skippedDuplicate}, pair-limit=${replayed.summary.skippedPairLimit}`);
    console.log(`Player stats documents checked: ${plan.documents}; percentage fields needing change: ${plan.candidates.length}; consistency mismatches: ${plan.mismatches.length}`);
    if (plan.mismatches.length) {
      console.error("Migration stopped: replay does not exactly reproduce current stored rating/counters. No writes were made.");
      for (const mismatch of plan.mismatches.slice(0, 30)) console.error(`  - ${mismatch}`);
      if (plan.mismatches.length > 30) console.error(`  ... and ${plan.mismatches.length - 30} more`);
      process.exitCode = 2;
      return;
    }
    for (const change of plan.candidates.slice(0, 50)) {
      console.log(`  ${change.kind}/${change.uid}: ${change.before ?? "null"} -> ${change.after ?? "null"}`);
    }
    if (plan.candidates.length > 50) console.log(`  ... and ${plan.candidates.length - 50} more planned updates`);
    if (!options.apply) {
      console.log("Dry run only. No Firestore writes were made. Re-run with --apply to update only ratingChangePercent fields.");
      return;
    }

    let applied = 0;
    for (let offset = 0; offset < plan.candidates.length; offset += WRITE_CONCURRENCY) {
      const chunk = plan.candidates.slice(offset, offset + WRITE_CONCURRENCY);
      await Promise.all(chunk.map((candidate) => applyCandidate(db, candidate)));
      applied += chunk.length;
      console.log(`Applied ${applied}/${plan.candidates.length}`);
    }
    console.log(`Done. Updated ${applied} cumulative rating percentage field(s); ratings, counts and leaderboard records were not changed.`);
  } finally {
    await db.terminate().catch(() => {});
  }
}

main().catch((error) => {
  console.error(error?.stack || error);
  process.exitCode = 1;
});
