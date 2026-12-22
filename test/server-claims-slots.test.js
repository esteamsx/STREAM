// Buying a server creates an empty, system-named slot: no phone number, no label from the browser.
import test from "node:test";
import assert from "node:assert/strict";
process.env.SESSION_SECRET ||= "test-secret-for-ledger-signing-0123456789";
const { registerServerClaimRoutes } = await import("../services/server-claims.js");

function fakeDb(user) {
  const docs = new Map([["users/u1", user]]);
  const ref = (col, id) => ({ id, _p: `${col}/${id}`, collection: (sub) => ({ doc: (n) => ref(`${col}/${id}/${sub}`, n) }), update: async (p) => { docs.set(`${col}/${id}`, { ...docs.get(`${col}/${id}`), ...p }); } });
  const snap = (p) => ({ exists: docs.has(p), data: () => docs.get(p) });
  return {
    docs,
    collection: (col) => ({ doc: (id) => ref(col, id), where: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }) }),
    runTransaction: async (fn) => fn({
      get: async (r) => snap(r._p),
      create: (r, d) => { if (docs.has(r._p)) throw new Error("exists"); docs.set(r._p, d); },
      update: (r, p) => {
        const cur = { ...docs.get(r._p) };
        for (const [k, v] of Object.entries(p)) {
          const inc = v && typeof v === "object" ? (v.operand ?? v._operand ?? v.value) : undefined;
          cur[k] = typeof inc === "number" && v.constructor?.name !== "Object" ? (Number(cur[k]) || 0) + inc : v;
        }
        docs.set(r._p, cur);
      },
      set: (r, d) => docs.set(r._p, d),
    }),
  };
}
function setup({ user = { coinBalance: 500 }, service = async () => ({ id: "slot1", serverNo: 1, name: "Server 1" }) } = {}) {
  const routes = {};
  const app = { get: (p, ...h) => (routes["GET " + p] = h), post: (p, ...h) => (routes["POST " + p] = h) };
  const calls = [];
  const db = fakeDb(user);
  registerServerClaimRoutes(app, {
    db, requireAuth: (q, r, n) => n(), requireSiteOrigin: (q, r, n) => n(), SimpleRateLimiter: class { middleware() { return (q, r, n) => n(); } },
    botServiceFetch: async (url, o) => { calls.push({ url, body: JSON.parse(o.body) }); return service(url, o); },
    isVerificationActive: () => false, isBusinessActive: () => false,
  });
  const post = async (body) => {
    const h = routes["POST /api/server-claims"]; const req = { uid: "u1", body, userProfile: {} };
    let status = 200, payload; const res = { set: () => res, status: (c) => ((status = c), res), json: (p) => ((payload = p), res) };
    await h[h.length - 1](req, res); return { status, body: payload };
  };
  return { post, calls, db };
}

test("a purchase needs no label and no phone number and creates one slot", async () => {
  const { post, calls, db } = setup();
  const r = await post({ planId: "heroku-premium-60", label: "My Premium Server", phoneNumber: "2348000000000" });
  assert.equal(r.status, 201);
  assert.equal(r.body.server.name, "Server 1");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/internal/bots/slots");
  assert.deepEqual(Object.keys(calls[0].body).sort(), ["durationDays", "isAdmin", "plan", "uid"]);
  assert.equal(db.docs.get("users/u1").coinBalance, 370, "130 coins charged");
  const claim = [...db.docs.entries()].find(([k]) => k.startsWith("serverClaims/"))[1];
  assert.equal(claim.status, "ready");
  assert.equal(claim.deploymentId, "slot1");
  assert.equal("phoneNumber" in claim || "label" in claim, false);
});

test("buying the same plan twice is allowed (each purchase is its own slot)", async () => {
  const { post, db } = setup();
  assert.equal((await post({ planId: "heroku-premium-60" })).status, 201);
  assert.equal((await post({ planId: "heroku-premium-60" })).status, 201);
  assert.equal([...db.docs.keys()].filter((k) => k.startsWith("serverClaims/")).length, 2);
});

test("if the hosting service refuses (e.g. plan limit), the coins are refunded and the reason is shown", async () => {
  const { post, db } = setup({ service: async () => { throw Object.assign(new Error("Your plan allows 1 server and you already have 1."), { status: 400 }); } });
  const r = await post({ planId: "heroku-premium-60" });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /plan allows 1 server/);
  assert.equal(r.body.coinsRefunded, true);
  assert.equal(db.docs.get("users/u1").coinBalance, 500, "balance restored");
});

test("an unexpected service failure is generic and also refunds", async () => {
  const { post, db } = setup({ service: async () => { throw Object.assign(new Error("pg: connection string postgres://secret"), { status: 500 }); } });
  const r = await post({ planId: "heroku-premium-60" });
  assert.equal(r.status, 502);
  assert.doesNotMatch(JSON.stringify(r.body), /postgres|secret/);
  assert.equal(db.docs.get("users/u1").coinBalance, 500);
});

test("not enough coins buys nothing and never reaches the hosting service", async () => {
  const { post, calls } = setup({ user: { coinBalance: 10 } });
  const r = await post({ planId: "heroku-premium-90" });
  assert.equal(r.status, 402);
  assert.equal(calls.length, 0);
});
