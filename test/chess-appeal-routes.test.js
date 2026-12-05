import test from "node:test";
import assert from "node:assert/strict";
import { registerChessRoutes } from "../routes/chess.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

function harness(db) {
  const routes = new Map();
  const router = {
    get(path, ...handlers) { routes.set(`GET ${path}`, handlers); },
    post(path, ...handlers) { routes.set(`POST ${path}`, handlers); },
  };
  const requireAuth = (req, res, next) => { req.uid = req.headers.uid; next(); };
  const requireSiteOrigin = (req, res, next) => next();
  class SimpleRateLimiter { middleware() { return (_req, _res, next) => next(); } }
  registerChessRoutes(router, {
    requireAuth, requireSiteOrigin, SimpleRateLimiter,
    getUserProfile: async (uid) => ({ username: uid, email: uid === "admin" ? "admin@example.test" : "user@example.test" }),
    searchUsersByUsername: async () => [], isVerificationActive: () => false,
    isAdminEmail: (email) => email === "admin@example.test", db, persistence: null, playerStats: null,
  });
  async function call(method, path, { uid = "player-a", body = {}, params = {}, query = {} } = {}) {
    const handlers = routes.get(`${method} ${path}`);
    assert.ok(handlers, `route not registered: ${method} ${path}`);
    const req = { uid, headers: { uid }, body, params, query, cookies: {}, ip: "127.0.0.1", get: () => "https", on: () => {} };
    const res = {
      statusCode: 200, data: null, headers: {}, headersSent: false,
      set(key, value) { if (typeof key === "object") Object.assign(this.headers, key); else this.headers[key] = value; return this; },
      status(code) { this.statusCode = code; return this; },
      json(data) { this.data = data; this.headersSent = true; return this; },
      end() { this.headersSent = true; return this; },
    };
    async function run(index) {
      if (index >= handlers.length || res.headersSent) return;
      let nextPromise = null;
      const next = () => { nextPromise = run(index + 1); return nextPromise; };
      const out = handlers[index](req, res, next);
      if (out && typeof out.then === "function") await out;
      if (nextPromise) await nextPromise;
    }
    await run(0);
    return res;
  }
  return { call };
}

test("appeal routes require a recorded participant and admin-only access for full record and decisions", async () => {
  const { db, stores } = createFakeFirestore();
  await db.collection("chessFairPlayGames").doc("appeal-route-game").set({
    gameId: "appeal-route-game", status: "over", participantUids: ["player-a", "player-b"], playerUids: ["player-a", "player-b"],
    players: { "player-a": { color: "w" }, "player-b": { color: "b" } }, result: { winner: "w" }, endedAt: 1000,
    moves: [{ uci: "e2e4", san: "e4" }],
  });
  const { call } = harness(db);
  const submitted = await call("POST", "/api/chess/game/:id/appeal", { uid: "player-a", params: { id: "appeal-route-game" }, body: { category: "result_dispute", reason: "Please review the recorded game result." } });
  assert.equal(submitted.statusCode, 200);
  assert.equal(submitted.data.appeal.status, "under_review");

  const denied = await call("GET", "/api/admin/chess-appeals", { uid: "player-a", query: { limit: 50 } });
  assert.equal(denied.statusCode, 404);
  const listed = await call("GET", "/api/admin/chess-appeals", { uid: "admin", query: { limit: 50 } });
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.data.appeals.length, 1);
  const appeal = listed.data.appeals[0];

  const detailPath = "/api/admin/chess-appeals/:gameId/:uid";
  const deniedDetail = await call("GET", detailPath, { uid: "player-a", params: { gameId: appeal.gameId, uid: appeal.appellantUid } });
  assert.equal(deniedDetail.statusCode, 404);
  const detail = await call("GET", detailPath, { uid: "admin", params: { gameId: appeal.gameId, uid: appeal.appellantUid } });
  assert.equal(detail.statusCode, 200);
  assert.equal(detail.data.game.moves[0].san, "e4");

  const deniedUpdate = await call("POST", detailPath, { uid: "player-a", params: { gameId: appeal.gameId, uid: appeal.appellantUid }, body: { status: "approved" } });
  assert.equal(deniedUpdate.statusCode, 404);
  const updated = await call("POST", detailPath, { uid: "admin", params: { gameId: appeal.gameId, uid: appeal.appellantUid }, body: { status: "approved" } });
  assert.equal(updated.statusCode, 200);
  assert.equal(updated.data.appeal.status, "approved");
  assert.equal(stores.get("chessFairPlayAppealAudit").size, 1);
  assert.equal((await db.collection("chessFairPlayGames").doc("appeal-route-game").get()).data().result.winner, "w", "approving an appeal must not change the recorded game result or rating");
});
