import crypto from "node:crypto";

const GAMES = "chessFairPlayGames";
const APPEALS = "chessFairPlayAppeals";
const AUDIT = "chessFairPlayAppealAudit";
const STATUSES = new Set(["under_review", "approved", "rejected"]);
const CATEGORIES = new Set(["cheating", "unsporting_conduct", "disconnect", "result_dispute", "other"]);
const ID_RE = /^[A-Za-z0-9_-]{1,100}$/;
const UID_RE = /^[A-Za-z0-9:_-]{1,128}$/;
const digest = (value) => crypto.createHash("sha256").update(value).digest("hex");

export function createChessAppeals({ db, now = () => Date.now() } = {}) {
  const appealRef = (id) => db.collection(APPEALS).doc(id);
  const isParticipant = (game, uid) => (Array.isArray(game.participantUids) && game.participantUids.includes(uid)) || (Array.isArray(game.playerUids) && game.playerUids.includes(uid) && !uid.startsWith("guest_"));

  async function submit({ gameId, uid, category, reason } = {}) {
    if (!db) return { ok: false, code: "unavailable" };
    if (typeof gameId !== "string" || !ID_RE.test(gameId) || typeof uid !== "string" || !UID_RE.test(uid)) return { ok: false, code: "invalid_id" };
    if (typeof category !== "string" || !CATEGORIES.has(category)) return { ok: false, code: "invalid_category" };
    if (typeof reason !== "string" || reason.trim().length < 10 || reason.trim().length > 500) return { ok: false, code: "invalid_reason" };
    const id = digest(`${gameId}:${uid}`);
    const ref = appealRef(id);
    try {
      return await db.runTransaction(async (tx) => {
        const gameSnap = await tx.get(db.collection(GAMES).doc(gameId));
        if (!gameSnap.exists) return { ok: false, code: "game_not_found" };
        const game = gameSnap.data() || {};
        const completed = game.status === "over" || game.status == null && !!game.result && Number.isFinite(Number(game.endedAt));
        if (!completed || !isParticipant(game, uid)) return { ok: false, code: "not_eligible" };
        const priorSnap = await tx.get(ref);
        if (priorSnap.exists) return { ok: false, code: "duplicate" };
        const createdAt = now();
        const appeal = { id, gameId, appellantUid: uid, category, reason: reason.trim(), status: "under_review", createdAt, updatedAt: createdAt };
        tx.set(ref, appeal);
        return { ok: true, appeal };
      });
    } catch {
      return { ok: false, code: "unavailable" };
    }
  }

  async function getOwn({ gameId, uid } = {}) {
    if (!db) return { ok: false, code: "unavailable" };
    if (typeof gameId !== "string" || !ID_RE.test(gameId) || typeof uid !== "string" || !UID_RE.test(uid)) return { ok: false, code: "invalid_id" };
    try {
      const snap = await appealRef(digest(`${gameId}:${uid}`)).get();
      return snap.exists ? { ok: true, appeal: { id: snap.id, ...snap.data() } } : { ok: false, code: "not_found" };
    } catch { return { ok: false, code: "unavailable" }; }
  }

  async function list({ limit = 50, status = null } = {}) {
    if (!db) return { ok: false, code: "unavailable" };
    if (status != null && !STATUSES.has(status)) return { ok: false, code: "invalid_status" };
    const boundedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit) || 50)));
    try {
      const snap = await db.collection(APPEALS).orderBy("createdAt", "desc").limit(boundedLimit).get();
      let appeals = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      if (status) appeals = appeals.filter((appeal) => appeal.status === status);
      return { ok: true, appeals, limit: boundedLimit };
    } catch { return { ok: false, code: "unavailable" }; }
  }

  // Authorization is intentionally enforced by the calling admin route.
  async function getForAdmin({ gameId, uid } = {}) {
    if (!db) return { ok: false, code: "unavailable" };
    if (typeof gameId !== "string" || !ID_RE.test(gameId) || typeof uid !== "string" || !UID_RE.test(uid)) return { ok: false, code: "invalid_id" };
    try {
      const [appealSnap, gameSnap] = await Promise.all([
        appealRef(digest(`${gameId}:${uid}`)).get(),
        db.collection(GAMES).doc(gameId).get(),
      ]);
      if (!appealSnap.exists) return { ok: false, code: "not_found" };
      if (!gameSnap.exists) return { ok: false, code: "game_not_found" };
      return { ok: true, appeal: { id: appealSnap.id, ...appealSnap.data() }, game: gameSnap.data() };
    } catch { return { ok: false, code: "unavailable" }; }
  }

  async function updateStatus({ gameId, uid, status, adminUid } = {}) {
    if (!db) return { ok: false, code: "unavailable" };
    if (typeof gameId !== "string" || !ID_RE.test(gameId) || typeof uid !== "string" || !UID_RE.test(uid) || typeof adminUid !== "string" || !UID_RE.test(adminUid)) return { ok: false, code: "invalid_id" };
    if (!STATUSES.has(status)) return { ok: false, code: "invalid_status" };
    const id = digest(`${gameId}:${uid}`);
    const ref = appealRef(id);
    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return { ok: false, code: "not_found" };
        const appeal = snap.data() || {};
        if (!STATUSES.has(appeal.status)) return { ok: false, code: "invalid_status" };
        if (appeal.status === status) return { ok: true, appeal: { id, ...appeal }, unchanged: true };
        const at = now();
        const auditId = digest(`${id}:${appeal.status}:${status}:${adminUid}:${at}:${crypto.randomUUID()}`);
        const updated = { ...appeal, status, updatedAt: at };
        tx.set(ref, updated);
        tx.set(db.collection(AUDIT).doc(auditId), { appealId: id, gameId, appellantUid: uid, previousStatus: appeal.status, nextStatus: status, adminUid, at });
        return { ok: true, appeal: { id, ...updated } };
      });
    } catch { return { ok: false, code: "unavailable" }; }
  }

  return { submit, getOwn, list, getForAdmin, updateStatus };
}

export const CHESS_APPEAL_STATUSES = Object.freeze([...STATUSES]);
export const CHESS_APPEAL_CATEGORIES = Object.freeze([...CATEGORIES]);
