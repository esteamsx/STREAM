import test from "node:test";
import assert from "node:assert/strict";
import { registerChessRoutes } from "../routes/chess.js";
import { registerWhotRoutes } from "../routes/whot.js";
import { registerSnakesRoutes } from "../routes/snakes.js";
import { registerTttRoutes } from "../routes/tictactoe.js";
import { createMpPersistence } from "../services/mp-persist.js";
import { createPlayerStats } from "../services/player-stats.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { log() {}, warn() {}, error() {} };
const pass = (req, res, next) => next();
class Limiter { middleware() { return pass; } }

const KINDS = {
  chess: { api: "chess", register: registerChessRoutes, stats: "chess", startEvent: "game_start", helloEvent: "hello" },
  whot: { api: "whot", register: registerWhotRoutes, stats: "whot", startEvent: "whot_game_start", helloEvent: "whot_hello" },
  snakes: { api: "snakes", register: registerSnakesRoutes, stats: "snakes", startEvent: "snakes_game_start", helloEvent: "snakes_hello" },
  ttt: { api: "tictactoe", register: registerTttRoutes, stats: "ttt", startEvent: "ttt_game_start", helloEvent: "ttt_hello" },
};

function profileOf(uid) {
  return { uid, firstName: uid, lastName: "", username: uid.toLowerCase(), showProfilePhoto: false };
}

async function boot(kind, fake, profileResolver = profileOf) {
  const cfg = KINDS[kind];
  const handlers = new Map();
  const router = {
    get: (path, ...chain) => handlers.set("GET " + path, chain),
    post: (path, ...chain) => handlers.set("POST " + path, chain),
    use: () => {},
  };
  const persistence = createMpPersistence({ db: fake.db, log: quiet, setTimer: () => 0, clearTimer: () => {} });
  const playerStats = createPlayerStats({ db: fake.db, log: quiet });
  const deps = {
    requireAuth: (req, res, next) => (req.uid ? next() : res.status(401).json({ error: "not_authenticated" })),
    requireSiteOrigin: pass,
    SimpleRateLimiter: Limiter,
    getUserProfile: async (uid) => profileResolver(uid),
    searchUsersByUsername: async () => [],
    creditCompetitiveGameWin: async () => {},
    persistence,
    playerStats,
  };
  let chessHub = null;
  if (kind !== "chess") {
    const chessRouter = { get() {}, post() {}, use() {} };
    chessHub = registerChessRoutes(chessRouter, { ...deps, persistence: null, playerStats: null });
    deps.chessHub = chessHub;
  }
  const hub = cfg.register(router, deps);
  const presence = chessHub || hub;
  await persistence.start();
  const events = new Map();
  const connectUser = (uid, profile) => {
    events.set(uid, []);
    return presence.connect(uid, profile || { uid, username: uid.toLowerCase(), name: uid, photo: null, verified: false, guest: uid.startsWith("guest_") }, { send: (e, d) => events.get(uid).push([e, d]) });
  };
  const last = (uid, name) => [...(events.get(uid) || [])].reverse().find((x) => x[0] === name)?.[1];

  async function call(method, path, { uid = null, params = {}, body = {}, cookies = {}, query = {} } = {}) {
    const chain = handlers.get(method + " " + path);
    assert.ok(chain, "missing route " + method + " " + path);
    const out = { status: 200, body: null, cookies: [], cleared: [], sse: null, ended: false };
    const req = { uid, params, body, cookies, query, ip: "10.0.0.1", secure: true, get: () => "", on() {}, socket: { on() {} } };
    const sse = [];
    const res = {
      headersSent: false,
      set(k, v) { return res; },
      status(c) { out.status = c; return res; },
      json(b) { out.body = b; out.ended = true; return res; },
      cookie(name, value) { out.cookies.push([name, value]); return res; },
      clearCookie(name) { out.cleared.push(name); return res; },
      flushHeaders() {},
      write(text) { sse.push(text); return true; },
      on() {},
      end() { out.ended = true; },
      type() { return res; },
      send(b) { out.body = b; return res; },
    };
    let i = 0;
    const pending = [];
    const next = () => { const h = chain[i++]; if (h) pending.push(Promise.resolve(h(req, res, next))); };
    next();
    while (pending.length) await pending.shift();
    out.sse = sse;
    out.events = () => parseSse(sse);
    return out;
  }
  return { cfg, hub, chessHub, presence, persistence, playerStats, call, connectUser, last, events };
}

function parseSse(chunks) {
  return chunks.join("").split("\n\n").map((block) => {
    const m = /event: ([^\n]+)\ndata: (.+)/s.exec(block);
    return m ? [m[1], JSON.parse(m[2])] : null;
  }).filter(Boolean);
}
const lastEvent = (stream, name) => [...stream.events()].reverse().find((e) => e[0] === name)?.[1];

function guestRoute(cfg, tail) { return "/api/" + cfg.api + "/guest" + tail; }

async function startGuestGame(w, kind, host = "HOST", name = "Zed") {
  const cfg = w.cfg;
  w.connectUser(host);
  const created = await w.call("POST", guestRoute(cfg, "/links"), { uid: host, body: { color: "white" } });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const token = (created.body.link || created.body).token;
  const joined = await w.call("POST", guestRoute(cfg, "/join/:token"), { params: { token }, body: { name } });
  assert.equal(joined.status, 200, JSON.stringify(joined.body));
  const [cookieName, cookieValue] = joined.cookies[0];
  const cookies = { [cookieName]: cookieValue };
  const query = kind === "ttt" ? { invite: token } : {};
  const stream = await w.call("GET", guestRoute(cfg, "/stream"), { cookies, query });
  assert.ok(stream.sse.length > 0, "stream should have opened");
  const guestUid = cookieValue.split(".")[0];
  return { token, cookies, query, guestUid, host, stream };
}

for (const kind of Object.keys(KINDS)) {
  test(kind + ": a guest link and an active guest game survive a server restart", async () => {
    const fake = createFakeFirestore();
    const a = await boot(kind, fake);
    const s = await startGuestGame(a, kind);
    const infoBefore = await a.call("GET", guestRoute(a.cfg, "/info/:token"), { params: { token: s.token }, cookies: s.cookies, query: s.query });
    assert.equal(infoBefore.body.status, "playing");
    assert.equal(infoBefore.body.you, true);
    const helloA = lastEvent(s.stream, a.cfg.helloEvent);
    const startA = lastEvent(s.stream, a.cfg.startEvent);
    const gameId = (helloA && helloA.game && helloA.game.id) || (startA && startA.id);
    assert.ok(gameId, "a game should be running");
    await a.persistence.shutdown();

    const stored = [...fake.stores.get("mpRooms").values()];
    const guestDoc = stored.find((d) => d.type === "guest");
    assert.ok(guestDoc, "guest session must be stored");
    const guestData = JSON.parse(guestDoc.data);
    assert.ok(guestData.secretHash && !guestData.secret, "guest secret must be stored hashed");

    const b = await boot(kind, fake);
    const infoAfter = await b.call("GET", guestRoute(b.cfg, "/info/:token"), { params: { token: s.token }, cookies: s.cookies, query: s.query });
    assert.equal(infoAfter.status, 200);
    assert.equal(infoAfter.body.status, "playing");
    assert.equal(infoAfter.body.you, true, "the same guest cookie must still be accepted");

    const stream = await b.call("GET", guestRoute(b.cfg, "/stream"), { cookies: s.cookies, query: s.query });
    assert.ok(stream.sse.length > 0);
    b.connectUser(s.host);
    const hello = lastEvent(stream, b.cfg.helloEvent);
    const restoredGame = (hello && hello.game) || null;
    assert.ok(restoredGame, "the game must be resumed for the reconnecting guest");
    assert.equal(restoredGame.id, gameId);
    const hostHello = b.last(s.host, b.cfg.helloEvent);
    assert.equal(hostHello.game.id, gameId);
  });

  test(kind + ": a wrong or forged guest cookie is still rejected after a restart", async () => {
    const fake = createFakeFirestore();
    const a = await boot(kind, fake);
    const s = await startGuestGame(a, kind);
    await a.persistence.shutdown();
    const b = await boot(kind, fake);
    const [name, value] = Object.entries(s.cookies)[0];
    const forged = { [name]: value.split(".")[0] + ".deadbeefdeadbeefdeadbeefdeadbeefdead" };
    const res = await b.call("GET", guestRoute(b.cfg, "/stream"), { cookies: forged, query: s.query });
    assert.equal(res.status, 401);
  });

  test(kind + ": profile cards are only available for players in your game", async () => {
    const fake = createFakeFirestore();
    const a = await boot(kind, fake);
    const s = await startGuestGame(a, kind);
    const own = await a.call("GET", guestRoute(a.cfg, "/profile/:uid"), { params: { uid: s.guestUid }, cookies: s.cookies, query: s.query });
    assert.equal(own.status, 200, JSON.stringify(own.body));
    assert.equal(own.body.self, true);
    assert.equal(own.body.viewerIsGuest, true);
    assert.equal(own.body.stats.rating, 5);
    const opp = await a.call("GET", guestRoute(a.cfg, "/profile/:uid"), { params: { uid: s.host }, cookies: s.cookies, query: s.query });
    assert.equal(opp.status, 200);
    assert.equal(opp.body.self, false);
    assert.equal(opp.body.profile.uid, s.host);
    const stranger = await a.call("GET", "/api/" + a.cfg.api + "/profile/:uid", { uid: "STRANGER", params: { uid: s.host } });
    assert.equal(stranger.status, 403);
    const hostView = await a.call("GET", "/api/" + a.cfg.api + "/profile/:uid", { uid: s.host, params: { uid: s.guestUid } });
    assert.equal(hostView.status, 200);
    assert.equal(hostView.body.profile.guest, true);
    const anon = await a.call("GET", "/api/" + a.cfg.api + "/profile/:uid", { params: { uid: s.host } });
    assert.equal(anon.status, 401);
  });

  test(kind + ": a guest who signs up keeps their seat, game and stats, with no duplicate player", async () => {
    const fake = createFakeFirestore();
    const a = await boot(kind, fake);
    const s = await startGuestGame(a, kind);
    const stats = a.playerStats;
    await fake.db.collection("playerStats").doc(s.guestUid).set({ games: { [a.cfg.stats]: { played: 3, wins: 2, losses: 1, draws: 0, rating: 5, ratedGames: 0, pairs: {}, recent: [] } } });
    await fake.db.collection("playerStats").doc("ACCOUNT").set({ games: { [a.cfg.stats]: { played: 1, wins: 0, losses: 1, draws: 0, rating: 4.6, ratedGames: 1, pairs: {}, recent: [] } } });

    const isHost = await a.call("POST", guestRoute(a.cfg, "/claim"), { uid: s.host, cookies: s.cookies, query: s.query });
    assert.equal(isHost.status, 400);

    const claimed = await a.call("POST", guestRoute(a.cfg, "/claim"), { uid: "ACCOUNT", cookies: s.cookies, query: s.query });
    assert.equal(claimed.status, 200, JSON.stringify(claimed.body));
    assert.equal(claimed.body.resumed, true);
    assert.ok(claimed.body.next.startsWith("/"));
    assert.ok(claimed.cleared.length >= 1, "the guest cookie must be cleared");

    const merged = await stats.getStats("ACCOUNT", a.cfg.stats);
    assert.equal(merged.played, 4);
    assert.equal(merged.wins, 2);
    assert.equal(merged.losses, 2);
    assert.equal(fake.raw("playerStats", s.guestUid), undefined, "the guest stats record must be gone");

    const old = await a.call("GET", guestRoute(a.cfg, "/stream"), { cookies: s.cookies, query: s.query });
    assert.equal(old.status, 401, "the old guest session is not valid any more");

    a.connectUser("ACCOUNT");
    const hello = a.last("ACCOUNT", a.cfg.helloEvent);
    assert.ok(hello && hello.game, "the account must land in the same game");
    const gameId = a.hub.activeGameOf ? a.hub.activeGameOf("ACCOUNT").id : a.hub.myGame("ACCOUNT").id;
    assert.equal(hello.game.id, gameId);
    const seatsOfAccount = a.hub.activeGameOf ? a.hub.activeGameOf("ACCOUNT").players.filter((p) => p.uid === "ACCOUNT").length : 1;
    assert.equal(seatsOfAccount, 1);
    const guestSeat = a.hub.activeGameOf ? a.hub.activeGameOf(s.guestUid) : a.hub.myGame(s.guestUid);
    assert.equal(guestSeat, null, "the old guest identity must not keep a seat");

    await a.persistence.shutdown();
    const b = await boot(kind, fake);
    b.connectUser("ACCOUNT");
    b.connectUser(s.host);
    assert.ok(b.last("ACCOUNT", b.cfg.helloEvent).game, "the converted seat survives a restart too");
  });

  test(kind + ": a signed-in player who is already in a game cannot be merged into another", async () => {
    const fake = createFakeFirestore();
    const a = await boot(kind, fake);
    const s = await startGuestGame(a, kind);
    a.connectUser("OTHER1"); a.connectUser("OTHER2");
    if (kind === "chess") a.hub.challenge("OTHER1", { toUid: "OTHER2", color: "white" }), a.hub.respond("OTHER2", [...a.events.get("OTHER2")].find((e) => e[0] === "challenge")[1].id, true);
    else a.hub.startDirect("OTHER1", "OTHER2");
    const res = await a.call("POST", guestRoute(a.cfg, "/claim"), { uid: "OTHER1", cookies: s.cookies, query: s.query });
    assert.equal(res.status, 409);
    const still = await a.call("GET", guestRoute(a.cfg, "/info/:token"), { params: { token: s.token }, cookies: s.cookies, query: s.query });
    assert.equal(still.body.you, true, "the guest session must be left untouched");
  });
}

test("guest links expire only by their own rules, not because of a restart", async () => {
  const fake = createFakeFirestore();
  const a = await boot("chess", fake);
  a.connectUser("HOST");
  const created = await a.call("POST", "/api/chess/guest/links", { uid: "HOST", body: { color: "white" } });
  const token = (created.body.link || created.body).token;
  await a.persistence.shutdown();

  const b = await boot("chess", fake);
  const info = await b.call("GET", "/api/chess/guest/info/:token", { params: { token } });
  assert.equal(info.body.status, "open");

  const docs = fake.stores.get("mpRooms");
  const key = [...docs.keys()].find((k) => k.startsWith("chess:link:"));
  const stored = docs.get(key);
  const data = JSON.parse(stored.data);
  assert.ok(stored.expiresAt >= data.expiresAt + 60 * 60 * 1000 - 5, "an open link is kept until one hour after it expires");
  stored.expiresAt = Date.now() - 1000;
  docs.set(key, stored);
  await b.persistence.shutdown();
  const c = await boot("chess", fake);
  const gone = await c.call("GET", "/api/chess/guest/info/:token", { params: { token } });
  assert.notEqual(gone.body.status, "open", "a record past its own expiry is removed on boot");
  assert.equal(docs.has(key), false);
});

test("chess guest info keeps hosted photos direct and scopes embedded photos to the guest token", async () => {
  const fake = createFakeFirestore();
  let photoURL = "https://images.example.test/host.jpg";
  const w = await boot("chess", fake, (uid) => ({ ...profileOf(uid), photoURL, showProfilePhoto: true }));
  w.connectUser("HOST");
  const created = await w.call("POST", "/api/chess/guest/links", { uid: "HOST", body: { color: "white" } });
  const token = created.body.link.token;

  const hosted = await w.call("GET", "/api/chess/guest/info/:token", { params: { token } });
  assert.equal(hosted.body.host.photo, photoURL);

  photoURL = "data:image/png;base64,QUJD";
  const embedded = await w.call("GET", "/api/chess/guest/info/:token", { params: { token } });
  assert.equal(embedded.body.host.photo, `/api/chess/guest/avatar/${token}`);
  await w.persistence.shutdown();
});

test("chess: a friendly Standard challenge stays unrated after acceptance and a completed result", async () => {
  const fake = createFakeFirestore();
  const w = await boot("chess", fake);
  w.connectUser("HOST");
  w.connectUser("ACCOUNT");
  const sent = await w.call("POST", "/api/chess/challenge", { uid: "HOST", body: { toUid: "ACCOUNT", color: "white", mode: "standard", friendly: true } });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  const invite = w.last("ACCOUNT", "challenge");
  assert.equal(invite.mode, "standard");
  assert.equal(invite.friendly, true, "the invitee is told this is an unrated match before accepting");
  const accepted = await w.call("POST", "/api/chess/challenge/:id/respond", { uid: "ACCOUNT", params: { id: invite.id }, body: { accept: true } });
  assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
  const game = w.hub.myGame("HOST");
  assert.equal(game.gameMode, "standard");
  assert.equal(game.friendly, true);
  assert.equal(w.hub.myGame("ACCOUNT").friendly, true);
  for (const [uid, from, to] of [["HOST", "e2", "e4"], ["ACCOUNT", "e7", "e5"], ["HOST", "g1", "f3"], ["ACCOUNT", "b8", "c6"], ["HOST", "f1", "b5"], ["ACCOUNT", "a7", "a6"]]) {
    const seat = w.hub.myGame(uid);
    w.hub.move(uid, game.id, seat.key, { from, to });
  }
  w.hub.resign("ACCOUNT", game.id, w.hub.myGame("ACCOUNT").key);
  await new Promise((resolve) => setImmediate(resolve));
  for (const uid of ["HOST", "ACCOUNT"]) {
    const stats = await w.playerStats.getStats(uid, "chess");
    assert.deepEqual([stats.played, stats.wins, stats.losses, stats.draws, stats.rating], [0, 0, 0, 0, 5]);
  }
  await w.persistence.shutdown();
});

test("chess: friendly Quick guest links preserve their type through account acceptance", async () => {
  const fake = createFakeFirestore();
  const w = await boot("chess", fake);
  w.connectUser("HOST");
  w.connectUser("ACCOUNT");
  const created = await w.call("POST", "/api/chess/guest/links", { uid: "HOST", body: { color: "white", mode: "quick", friendly: true } });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const token = created.body.link.token;
  assert.equal(created.body.link.friendly, true);
  const info = await w.call("GET", "/api/chess/guest/info/:token", { params: { token } });
  assert.equal(info.body.friendly, true, "the invite page can label the match before joining");
  assert.equal(info.body.mode, "quick");
  const joined = await w.call("POST", "/api/chess/guest/account/join/:token", { uid: "ACCOUNT", params: { token }, body: { friendly: false } });
  assert.equal(joined.status, 200, JSON.stringify(joined.body));
  assert.equal(w.hub.myGame("ACCOUNT").gameMode, "quick");
  assert.equal(w.hub.myGame("ACCOUNT").friendly, true, "the invite's type, not an acceptance payload, controls the game");
  await w.persistence.shutdown();
});

test("chess: an authenticated invite joins under the account UID and records results to that account", async () => {
  const fake = createFakeFirestore();
  const w = await boot("chess", fake);
  w.connectUser("HOST");
  w.connectUser("ACCOUNT");
  const created = await w.call("POST", "/api/chess/guest/links", { uid: "HOST", body: { color: "white", mode: "standard" } });
  assert.equal(created.status, 200);
  const token = created.body.link.token;

  const joined = await w.call("POST", "/api/chess/guest/account/join/:token", { uid: "ACCOUNT", params: { token } });
  assert.equal(joined.status, 200, JSON.stringify(joined.body));
  const game = w.hub.myGame("ACCOUNT");
  assert.ok(game, "account is seated in the invitation game");
  assert.equal(game.color, "b");
  assert.equal(game.opponent.uid, "HOST");
  assert.equal(game.minutes, 10);
  assert.equal(game.friendly, false);
  assert.ok(game.clocks.w <= 10 * 60 * 1000 && game.clocks.w > 9.9 * 60 * 1000);
  assert.ok(game.clocks.b <= 10 * 60 * 1000 && game.clocks.b > 9.9 * 60 * 1000);

  for (const [uid, from, to] of [["HOST", "e2", "e4"], ["ACCOUNT", "e7", "e5"], ["HOST", "g1", "f3"], ["ACCOUNT", "b8", "c6"], ["HOST", "f1", "b5"], ["ACCOUNT", "a7", "a6"]]) {
    const seat = w.hub.myGame(uid);
    w.hub.move(uid, game.id, seat.key, { from, to });
  }
  w.hub.resign("ACCOUNT", game.id, game.key);
  await new Promise((resolve) => setImmediate(resolve));
  const accountStats = await w.playerStats.getStats("ACCOUNT", "chess");
  const hostStats = await w.playerStats.getStats("HOST", "chess");
  assert.equal(accountStats.played, 1);
  assert.equal(accountStats.losses, 1);
  assert.equal(hostStats.played, 1);
  assert.equal(hostStats.wins, 1);
  await w.persistence.shutdown();
});

for (const kind of ["whot", "snakes", "ttt"]) {
  test(kind + ": an authenticated invitation joins the account and cannot be claimed twice", async () => {
    const fake = createFakeFirestore();
    const w = await boot(kind, fake);
    w.connectUser("HOST");
    w.connectUser("ACCOUNT");
    const cfg = w.cfg;
    const created = await w.call("POST", guestRoute(cfg, "/links"), { uid: "HOST", body: {} });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    const token = (created.body.link || created.body).token;
    const joined = await w.call("POST", guestRoute(cfg, "/account/join/:token"), { uid: "ACCOUNT", params: { token } });
    assert.equal(joined.status, 200, JSON.stringify(joined.body));
    assert.ok(w.events.get("ACCOUNT").some(([event]) => event === cfg.startEvent), "authenticated invitee is seated in the game");
    const info = await w.call("GET", guestRoute(cfg, "/info/:token"), { uid: "ACCOUNT", params: { token } });
    assert.equal(info.body.status, "playing");
    assert.equal(info.body.you, true, "the account invitee is recognized by the invitation page");
    const repeated = await w.call("POST", guestRoute(cfg, "/account/join/:token"), { uid: "ACCOUNT", params: { token } });
    assert.equal(repeated.status, 200);
    assert.equal(repeated.body.alreadyJoined, true);
    await w.persistence.shutdown();
  });
}
test("chess: account invite join rejects the host and only allows the invited seat", async () => {
  const fake = createFakeFirestore();
  const w = await boot("chess", fake);
  w.connectUser("HOST");
  w.connectUser("ACCOUNT");
  w.connectUser("OTHER");
  const created = await w.call("POST", "/api/chess/guest/links", { uid: "HOST", body: { color: "random" } });
  const token = created.body.link.token;
  const self = await w.call("POST", "/api/chess/guest/account/join/:token", { uid: "HOST", params: { token } });
  assert.equal(self.status, 400);
  const joined = await w.call("POST", "/api/chess/guest/account/join/:token", { uid: "ACCOUNT", params: { token } });
  assert.equal(joined.status, 200);
  const other = await w.call("POST", "/api/chess/guest/account/join/:token", { uid: "OTHER", params: { token } });
  assert.equal(other.status, 409);
  await w.persistence.shutdown();
});

for (const kind of Object.keys(KINDS)) {
  test(kind + ": guest access defaults to allowed and Google-required links reject guests but accept accounts", async () => {
    const restricted = await boot(kind, createFakeFirestore());
    restricted.connectUser("HOST");
    restricted.connectUser("ACCOUNT");
    const cfg = restricted.cfg;
    const required = await restricted.call("POST", guestRoute(cfg, "/links"), { uid: "HOST", body: { requireGoogle: true } });
    const requiredToken = required.body.link.token;
    assert.equal(required.body.link.requireGoogle, true);
    const requiredInfo = await restricted.call("GET", guestRoute(cfg, "/info/:token"), { params: { token: requiredToken } });
    assert.equal(requiredInfo.body.requireGoogle, true);
    const denied = await restricted.call("POST", guestRoute(cfg, "/join/:token"), { params: { token: requiredToken }, body: { name: "Guest Player" } });
    assert.equal(denied.status, 403);
    assert.equal(denied.body.code, "google_sign_in_required");
    const accountJoin = await restricted.call("POST", guestRoute(cfg, "/account/join/:token"), { uid: "ACCOUNT", params: { token: requiredToken } });
    assert.equal(accountJoin.status, 200, JSON.stringify(accountJoin.body));
    await restricted.persistence.shutdown();

    const open = await boot(kind, createFakeFirestore());
    open.connectUser("HOST");
    const allowed = await open.call("POST", guestRoute(open.cfg, "/links"), { uid: "HOST", body: {} });
    const allowedToken = allowed.body.link.token;
    assert.equal(allowed.body.link.requireGoogle, false);
    const allowedInfo = await open.call("GET", guestRoute(open.cfg, "/info/:token"), { params: { token: allowedToken } });
    assert.equal(allowedInfo.body.requireGoogle, false);
    const guestJoin = await open.call("POST", guestRoute(open.cfg, "/join/:token"), { params: { token: allowedToken }, body: { name: "Guest Player" } });
    assert.equal(guestJoin.status, 200, JSON.stringify(guestJoin.body));
    await open.persistence.shutdown();
  });
}
