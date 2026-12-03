import test from "node:test";
import assert from "node:assert/strict";
import { registerChessRoutes } from "../routes/chess.js";

const pass = (_req, _res, next) => next();
class Limiter { middleware() { return pass; } }

async function setup() {
  const routes = new Map();
  const router = {
    get(path, ...handlers) { routes.set("GET " + path, handlers); },
    post(path, ...handlers) { routes.set("POST " + path, handlers); },
    use() {},
  };
  const jobs = new Map();
  const analysis = {
    start() {},
    async enqueue(game) {
      if (!jobs.has(game.id)) jobs.set(game.id, game);
      return { queued: true };
    },
    async getForPlayer(id, uid) {
      const game = jobs.get(id);
      if (!game || !Object.values(game.players).includes(uid)) return null;
      return { status: "queued", gameId: id };
    },
  };
  registerChessRoutes(router, {
    requireAuth: (req, res, next) => req.uid ? next() : res.status(401).json({ error: "not_authenticated" }),
    requireSiteOrigin: pass,
    SimpleRateLimiter: Limiter,
    getUserProfile: async (uid) => ({ uid, username: uid, firstName: "Player", lastName: "One" }),
    searchUsersByUsername: async () => [],
    chessAnalysis: analysis,
  });
  async function call(method, path, { uid = null, body = {}, params = {} } = {}) {
    const chain = routes.get(method + " " + path);
    assert.ok(chain, `missing route ${method} ${path}`);
    const out = { status: 200, body: null };
    const req = { uid, body, params, query: {}, ip: "127.0.0.1" };
    const res = {
      set() { return res; },
      status(code) { out.status = code; return res; },
      json(value) { out.body = value; return res; },
    };
    let index = 0;
    const invoke = async () => {
      const handler = chain[index++];
      if (handler) await handler(req, res, invoke);
    };
    await invoke();
    return out;
  }
  return { call, jobs };
}

const validBody = {
  clientId: "0123456789abcdef0123456789abcdef",
  humanColor: "w",
  moves: ["e2e4"],
  result: { winner: "w", reason: "resign" },
};

test("bot analysis replays legal moves server-side and deduplicates repeat submissions", async () => {
  const app = await setup();
  const first = await app.call("POST", "/api/chess/bot/analysis", { uid: "alice", body: validBody });
  const second = await app.call("POST", "/api/chess/bot/analysis", { uid: "alice", body: validBody });
  assert.equal(first.status, 202);
  assert.equal(first.body.gameId, second.body.gameId);
  assert.equal(app.jobs.size, 1);
  const saved = app.jobs.get(first.body.gameId);
  assert.deepEqual(saved.moves.map((move) => move.uci), ["e2e4"]);
  assert.deepEqual(saved.players, { w: "alice", b: "chess_engine_bot" });
});

test("bot analysis rejects illegal move histories and malformed or contradictory terminal results", async () => {
  const app = await setup();
  const illegal = await app.call("POST", "/api/chess/bot/analysis", { uid: "alice", body: { ...validBody, moves: ["e2e5"] } });
  assert.equal(illegal.status, 400);
  const malformed = await app.call("POST", "/api/chess/bot/analysis", { uid: "alice", body: { ...validBody, result: { winner: "x", reason: "resign" } } });
  assert.equal(malformed.status, 400);
  const terminalMismatch = await app.call("POST", "/api/chess/bot/analysis", { uid: "alice", body: { ...validBody, moves: ["f2f3", "e7e5", "g2g4", "d8h4"], result: { winner: "b", reason: "resign" } } });
  assert.equal(terminalMismatch.status, 400);
  assert.equal(app.jobs.size, 0);
});

test("bot analysis requires an account and analysis reads remain participant-only", async () => {
  const app = await setup();
  const missingAuth = await app.call("POST", "/api/chess/bot/analysis", { body: validBody });
  assert.equal(missingAuth.status, 401);
  const queued = await app.call("POST", "/api/chess/bot/analysis", { uid: "alice", body: validBody });
  const path = "/api/chess/game/:id/analysis";
  const participant = await app.call("GET", path, { uid: "alice", params: { id: queued.body.gameId } });
  const stranger = await app.call("GET", path, { uid: "mallory", params: { id: queued.body.gameId } });
  assert.equal(participant.status, 200);
  assert.equal(stranger.status, 404);
});
