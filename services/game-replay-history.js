import { Chess } from "../public/chess/chess-engine.js";

const GAMES = "gameReplays";
const USERS = "gameReplayUsers";
const LEGACY_CHESS = "chessFairPlayGames";
const SCHEMA_VERSION = 1;
const STANDARD_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ALLOWED_KINDS = new Set(["chess", "ludo", "snakes", "ttt", "whot"]);
const CHUNK_SIZE = 24;
const MAX_FRAMES = 2000;
const SEAT_COLORS = ["red", "green", "yellow", "blue"];

const clone = (value) => JSON.parse(JSON.stringify(value));
const cleanText = (value, max = 80) => String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
const accountUid = (uid) => typeof uid === "string" && uid.length > 0 && !uid.startsWith("guest_");
const safeResult = (result) => {
  if (!result || typeof result !== "object") return null;
  const out = {};
  for (const key of ["winner", "reason", "line", "points", "collect", "pos"]) {
    if (Object.prototype.hasOwnProperty.call(result, key)) out[key] = clone(result[key]);
  }
  return out;
};
const safePlayer = (uid, role, source = {}, profile = {}) => {
  const guest = typeof uid === "string" && uid.startsWith("guest_");
  const nameCandidates = [profile.name, profile.displayName, profile.username, source.displayName, source.name].map((value) => cleanText(value, 60)).filter(Boolean);
  const name = nameCandidates.find((value) => !/^(w|b|white|black|guest)$/i.test(value)) || nameCandidates[0] || (guest ? "Guest" : (Number.isInteger(source.seat) ? `Player ${source.seat + 1}` : role));
  return {
    uid,
    role: cleanText(role, 16),
    seat: Number.isInteger(source.seat) ? source.seat : null,
    color: cleanText(source.color || source.colorName || (Number.isInteger(source.seat) ? SEAT_COLORS[source.seat] : role), 16),
    name,
    username: guest ? "" : cleanText(profile.username || source.username, 40),
    ...(guest ? { guest: true } : {}),
  };
};
// Older saved chess records only kept the account players; add the guest seat back from participantUids.
function legacyPlayers(record) {
  const accounts = Array.isArray(record.playerUids) ? record.playerUids : [];
  const everyone = Array.isArray(record.participantUids) && record.participantUids.length ? record.participantUids : accounts;
  const taken = new Set(accounts.map((uid, i) => record.players?.[uid]?.color || (i === 0 ? "w" : "b")));
  return everyone.map((uid, i) => {
    let color = record.players?.[uid]?.color;
    if (!color) color = !taken.has("w") ? "w" : !taken.has("b") ? "b" : (i === 0 ? "w" : "b");
    if (!record.players?.[uid]?.color) taken.add(color);
    return safePlayer(uid, color, { color, name: record.guestNames?.[uid] }, {});
  }).sort((a, b) => (a.color === "w" ? -1 : 1) - (b.color === "w" ? -1 : 1));
}

function playersFor(kind, game) {
  if (kind === "chess") {
    return ["w", "b"].map((color) => {
      const uid = game.players?.[color];
      return typeof uid === "string" ? safePlayer(uid, color, { color }, game.profiles?.[uid] || {}) : null;
    }).filter(Boolean);
  }
  return (Array.isArray(game.players) ? game.players : []).map((p) => {
    const uid = typeof p?.uid === "string" ? p.uid : "";
    // Ludo players are identified by a colour number (0 = red), which is falsy and was lost when saved as text. Keep it as the seat.
    const source = kind === "ludo" && !Number.isInteger(p?.seat) && Number.isInteger(p?.color) ? { ...p, seat: p.color } : p;
    return uid ? safePlayer(uid, source.color ?? source.seat, source, game.profiles?.[uid] || {}) : null;
  }).filter(Boolean);
}

function chessFrames(game) {
  const moves = Array.isArray(game.moves) ? game.moves : [];
  let position = new Chess();
  const frames = [{ index: 0, event: { type: "start" }, state: { fen: position.fen() || STANDARD_FEN } }];
  for (let i = 0; i < moves.length && i < MAX_FRAMES - 1; i++) {
    const move = moves[i] || {};
    let fen = "";
    // Replay the recorded move itself so every frame is the position AFTER that move, through to the final (mating) move.
    // Older saved records can carry a fen from the analysis step that is the position BEFORE the move, so a stored fen is only a fallback.
    try {
      const uci = String(move.uci || "");
      const replayMove = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)
        ? { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }
        : String(move.san || "");
      if (replayMove && position.move(replayMove)) fen = position.fen();
    } catch { /* fall back to the stored position below */ }
    if (!fen && typeof move.fen === "string" && move.fen) {
      const stored = cleanText(move.fen, 120);
      try { position = new Chess(stored); fen = stored; } catch { fen = ""; }
    }
    frames.push({
      index: i + 1,
      event: { type: "move", san: cleanText(move.san, 24), uci: cleanText(move.uci, 12), color: cleanText(move.color, 1) },
      state: { fen: fen || null },
    });
  }
  return frames;
}

function frameCountOf(kind, game) {
  return kind === "chess" ? chessFrames(game).length : Math.min(MAX_FRAMES, Array.isArray(game.replayFrames) ? game.replayFrames.length : 0);
}

export function createGameReplayHistory({ db, now = () => Date.now(), resolveAttribution = null } = {}) {
  if (!db?.collection) throw new TypeError("A Firestore-compatible db is required.");

  async function archive(kind, game) {
    if (!ALLOWED_KINDS.has(kind) || !game?.id || game.status !== "over") return { saved: false, reason: "not_complete" };
    let players = playersFor(kind, game);
    let participants = players.filter((p) => accountUid(p.uid));
    if (!participants.length) return { saved: false, reason: "no_account_players" };

    const gameId = cleanText(game.id, 100);
    const archiveId = `${kind}_${gameId}`;
    const headerRef = db.collection(GAMES).doc(archiveId);
    const existing = await headerRef.get();
    let header = existing.exists ? existing.data() : null;
    const endedAt = Number(game.endedAt) || now();
    const createdAt = Number(game.createdAt) || endedAt;

    if (header?.complete) {
      players = Array.isArray(header.players) ? header.players : players;
      participants = players.filter((p) => accountUid(p.uid));
    }

    // A guest with a registered account's name (Theoleo -> @theodora) also gets the match in that account's history.
    // The guest stays in the player list; only the account's own index and frames are added.
    const attributions = header?.complete && header.attributions && typeof header.attributions === "object" ? { ...header.attributions } : {};
    if (!header?.complete && typeof resolveAttribution === "function" && game.friendly !== true) {
      for (const p of players) {
        if (!p.guest) continue;
        try {
          const target = await resolveAttribution(p.name);
          if (target && accountUid(target.uid) && !participants.some((x) => x.uid === target.uid) && !attributions[target.uid]) attributions[target.uid] = p.uid;
        } catch { /* history must never fail because of the lookup */ }
      }
    }
    for (const [targetUid, guestUid] of Object.entries(attributions)) {
      const source = players.find((p) => p.uid === guestUid);
      if (source && !participants.some((x) => x.uid === targetUid)) participants = participants.concat([{ ...source, uid: targetUid }]);
    }

    if (!header?.complete) {
      const frames = kind === "chess" ? chessFrames(game) : (Array.isArray(game.replayFrames) ? game.replayFrames.slice(0, MAX_FRAMES) : []);
      if (!frames.length) return { saved: false, reason: "no_frames" };
      header = {
        schemaVersion: SCHEMA_VERSION,
        gameId,
        kind,
        complete: false,
        frameCount: frames.length,
        players,
        result: safeResult(game.result),
        createdAt,
        endedAt,
        friendly: game.friendly === true,
        gameMode: cleanText(game.gameMode || game.mode, 24),
        ...(Object.keys(attributions).length ? { attributions } : {}),
      };
      await headerRef.set(header, { merge: true });

      for (const player of participants) {
        const seat = player.seat;
        const playerFrames = kind === "whot"
          ? frames.slice(0, MAX_FRAMES).map((frame, index) => {
              const state = clone(frame.stateBySeat?.[String(seat)] ?? frame.stateBySeat?.[seat] ?? null);
              if (state && typeof state === "object") delete state.reveal;
              return {
                index,
                event: clone(frame.eventBySeat?.[String(seat)] ?? frame.eventBySeat?.[seat] ?? null),
                state,
              };
            })
          : frames.slice(0, MAX_FRAMES).map((frame, index) => ({
              index,
              event: clone(frame.event ?? null),
              state: clone(frame.state ?? null),
            }));
        if (playerFrames.some((frame) => frame.state == null)) continue;
        const frameCollection = headerRef.collection("players").doc(player.uid).collection("frames");
        for (let start = 0, chunkIndex = 0; start < playerFrames.length; start += CHUNK_SIZE, chunkIndex++) {
          await frameCollection.doc(String(chunkIndex).padStart(4, "0")).set({
            schemaVersion: SCHEMA_VERSION,
            chunkIndex,
            frames: playerFrames.slice(start, start + CHUNK_SIZE),
          });
        }
      }
      header.complete = true;
      await headerRef.set({ ...header, complete: true }, { merge: true });
    }

    // Per-user indexes contain only match summaries; full replay frames remain under the authorized player path.
    for (const player of participants) {
      const indexRef = db.collection(USERS).doc(player.uid).collection("matches").doc(archiveId);
      await indexRef.set({
        schemaVersion: SCHEMA_VERSION,
        gameId,
        archiveId,
        kind,
        players,
        result: safeResult(header.result),
        createdAt: Number(header.createdAt) || createdAt,
        endedAt: Number(header.endedAt) || endedAt,
        friendly: header.friendly === true,
        frameCount: Number(header.frameCount) || frameCountOf(kind, game),
        ready: true,
      }, { merge: true });
    }
    return { saved: true, gameId, frameCount: Number(header.frameCount) || 0 };
  }

  async function list(uid, kind, limit = 30) {
    if (!accountUid(uid) || !ALLOWED_KINDS.has(kind)) return [];
    const bounded = Math.max(1, Math.min(50, Number(limit) || 30));
    let snapshot;
    try {
      snapshot = await db.collection(USERS).doc(uid).collection("matches")
        .where("kind", "==", kind).where("ready", "==", true).orderBy("endedAt", "desc").limit(bounded).get();
    } catch (e) {
      // Small test doubles or an index rollout may not support the compound query; filter a bounded scan instead.
      snapshot = await db.collection(USERS).doc(uid).collection("matches").orderBy("endedAt", "desc").limit(200).get().catch(() => null);
      if (!snapshot) throw e;
    }
    const rows = snapshot.docs.map((doc) => ({ ...doc.data(), legacy: false })).filter((row) => row.kind === kind && row.ready !== false);
    if (kind === "chess") {
      const legacy = await legacyChessList(uid, bounded).catch(() => []);
      const seen = new Set(rows.map((row) => row.gameId));
      for (const row of legacy) if (!seen.has(row.gameId)) rows.push(row);
    }
    return rows.sort((a, b) => (Number(b.endedAt) || 0) - (Number(a.endedAt) || 0)).slice(0, bounded);
  }

  async function legacyChessList(uid, limit) {
    const snapshot = await db.collection(LEGACY_CHESS).where("playerUids", "array-contains", uid).limit(Math.min(200, limit * 3)).get();
    return snapshot.docs.map((doc) => {
      const record = doc.data() || {};
      const players = legacyPlayers(record);
      return {
        gameId: String(record.gameId || doc.id), kind: "chess", players,
        result: safeResult(record.result), createdAt: Number(record.createdAt) || 0,
        endedAt: Number(record.endedAt) || 0, friendly: record.friendly === true,
        frameCount: 1 + (Array.isArray(record.moves) ? record.moves.length : 0), legacy: true,
      };
    }).sort((a, b) => b.endedAt - a.endedAt).slice(0, limit);
  }

  async function get(uid, kind, gameId) {
    if (!accountUid(uid) || !ALLOWED_KINDS.has(kind)) return null;
    const archiveId = `${kind}_${cleanText(gameId, 100)}`;
    const indexRef = db.collection(USERS).doc(uid).collection("matches").doc(archiveId);
    const indexSnapshot = await indexRef.get();
    if (!indexSnapshot.exists || indexSnapshot.data()?.ready === false) {
      if (kind === "chess") return legacyChessGet(uid, gameId);
      return null;
    }
    const index = indexSnapshot.data() || {};
    if (index.kind !== kind) return null;
    const headerSnapshot = await db.collection(GAMES).doc(archiveId).get();
    if (!headerSnapshot.exists) return kind === "chess" ? legacyChessGet(uid, gameId) : null;
    const header = headerSnapshot.data() || {};
    if (!header.complete || header.kind !== kind || !(header.players?.some((p) => p.uid === uid) || (header.attributions && header.attributions[uid]))) return null;
    const frameSnapshot = await db.collection(GAMES).doc(archiveId).collection("players").doc(uid).collection("frames")
      .orderBy("chunkIndex", "asc").get();
    const frames = frameSnapshot.docs.flatMap((doc) => Array.isArray(doc.data()?.frames) ? doc.data().frames : [])
      .filter((frame) => Number.isInteger(frame.index) && frame.index < Number(header.frameCount))
      .sort((a, b) => a.index - b.index);
    if (!frames.length) return null;
    return {
      game: {
        gameId: header.gameId, kind, players: header.players, result: header.result || null,
        createdAt: header.createdAt, endedAt: header.endedAt, friendly: header.friendly === true,
        frameCount: frames.length, legacy: false,
      },
      frames,
    };
  }

  async function legacyChessGet(uid, rawGameId) {
    const gameId = cleanText(rawGameId, 100);
    const snapshot = await db.collection(LEGACY_CHESS).doc(gameId).get();
    if (!snapshot.exists) return null;
    const record = snapshot.data() || {};
    if (!Array.isArray(record.playerUids) || !record.playerUids.includes(uid)) return null;
    const players = legacyPlayers(record);
    const frames = chessFrames(record);
    return {
      game: {
        gameId: String(record.gameId || gameId), kind: "chess", players, result: safeResult(record.result),
        createdAt: Number(record.createdAt) || 0, endedAt: Number(record.endedAt) || 0,
        friendly: record.friendly === true, frameCount: frames.length, legacy: true,
      },
      frames,
    };
  }

  return { archive, list, get };
}
