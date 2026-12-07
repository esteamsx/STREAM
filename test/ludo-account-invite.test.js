import test from "node:test";
import assert from "node:assert/strict";
import { registerLudoRoutes } from "../routes/ludo.js";

const pass = (req, res, next) => next();
class Limiter { middleware() { return pass; } }
class HubError extends Error {}

function setup() {
  const routes = new Map();
  const joined = [];
  const hub = {
    HubError,
    setOnGameOver() {},
    isOnline(uid) { return uid === "HOST"; },
    isBusy() { return false; },
    startDirect(hostUid, accountUid, options) {
      joined.push({ hostUid, accountUid, options });
      return "game-1";
    },
  };
  const router = {
    get(path, ...handlers) { routes.set("GET " + path, handlers); },
    post(path, ...handlers) { routes.set("POST " + path, handlers); },
  };
  registerLudoRoutes(router, {
    requireAuth: (req, res, next) => req.uid ? next() : res.status(401).json({ error: "Sign in" }),
    requireSiteOrigin: pass,
    SimpleRateLimiter: Limiter,
    getUserProfile: async (uid) => ({ username: uid.toLowerCase(), firstName: uid, lastName: "Player" }),
    searchUsersByUsername: async () => [],
    creditCompetitiveGameWin: async () => {},
    chessHub: {},
    playerStats: null,
    hub,
  });
  async function request(method, path, options = {}) {
    let foundPath = path;
    let params = {};
    for (const key of routes.keys()) {
      const [verb, pattern] = key.split(" ");
      if (verb !== method) continue;
      const names = [];
      const re = new RegExp("^" + pattern.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&").replace(/:([A-Za-z]+)/g, (_m, name) => { names.push(name); return "([^/]+)"; }) + "$");
      const match = path.match(re);
      if (match) {
        foundPath = key;
        params = Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(match[i + 1])]));
        break;
      }
    }
    const handlers = routes.get(foundPath);
    assert.ok(handlers, "registered route: " + method + " " + path);
    const req = { uid: null, params, body: {}, query: {}, cookies: {}, ip: "127.0.0.1", secure: true, get: () => "https", ...options };
    const res = {
      statusCode: 200,
      headers: {},
      status(code) { this.statusCode = code; return this; },
      set(name, value) { if (typeof name === "object") Object.assign(this.headers, name); else this.headers[name] = value; return this; },
      cookie() { return this; },
      json(body) { this.body = body; return this; },
      end() { return this; },
    };
    for (const handler of handlers) {
      let nextCalled = false;
      const next = () => { nextCalled = true; };
      const result = handler(req, res, next);
      if (result && typeof result.then === "function") await result;
      if (!nextCalled) break;
    }
    return res;
  }
  return { request, joined };
}

test("Ludo authenticated invitation joins the account with the link's chosen color", async () => {
  const { request, joined } = setup();
  const created = await request("POST", "/api/ludo/guest/links", { uid: "HOST", body: { color: "green" } });
  assert.equal(created.statusCode, 200);
  const token = created.body.link.token;
  const response = await request("POST", "/api/ludo/guest/account/join/" + token, { uid: "ACCOUNT" });
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.ok, true);
  assert.deepEqual(joined, [{ hostUid: "HOST", accountUid: "ACCOUNT", options: { color: "green" } }]);
  const info = await request("GET", "/api/ludo/guest/info/" + token, { uid: "ACCOUNT" });
  assert.equal(info.body.status, "playing");
  assert.equal(info.body.you, true);
});

test("Ludo Google-required links reject guest joins while default links still allow them", async () => {
  const { request } = setup();
  const required = await request("POST", "/api/ludo/guest/links", { uid: "HOST", body: { requireGoogle: true } });
  const requiredToken = required.body.link.token;
  assert.equal(required.body.link.requireGoogle, true);
  const restrictedInfo = await request("GET", "/api/ludo/guest/info/" + requiredToken);
  assert.equal(restrictedInfo.body.requireGoogle, true);
  const denied = await request("POST", "/api/ludo/guest/join/" + requiredToken, { body: { name: "Guest Player" } });
  assert.equal(denied.statusCode, 403);
  assert.equal(denied.body.code, "google_sign_in_required");
  const account = await request("POST", "/api/ludo/guest/account/join/" + requiredToken, { uid: "ACCOUNT" });
  assert.equal(account.statusCode, 200, JSON.stringify(account.body));

  const openSetup = setup();
  const open = await openSetup.request("POST", "/api/ludo/guest/links", { uid: "HOST", body: {} });
  const openToken = open.body.link.token;
  assert.equal(open.body.link.requireGoogle, false);
  const openInfo = await openSetup.request("GET", "/api/ludo/guest/info/" + openToken);
  assert.equal(openInfo.body.requireGoogle, false);
  const guest = await openSetup.request("POST", "/api/ludo/guest/join/" + openToken, { body: { name: "Guest Player" } });
  assert.equal(guest.statusCode, 200, JSON.stringify(guest.body));
});
