// Website-side hosting routes, exercised through a tiny in-memory "app" so no HTTP server or Express install is needed.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { registerBotHostingRoutes, planForProfile, bindingTag, readAltchaBinding, makeAttestation } from "../routes/bot-hosting.js";
import { loadConfig } from "../bot-service/config.js";

// The service depends on pg/mongodb, which live in bot-service/node_modules (not installed by a root-only npm install).
let BotOrchestrator = null;
try { ({ BotOrchestrator } = await import("../bot-service/bots.js")); } catch { /* cross-check skipped below */ }

const KEY = "shared-internal-key-for-tests";
const ADMIN = "boss@example.com";

function harness({ profiles = {}, service = async () => ({}), verify = async () => true } = {}) {
  const routes = [];
  const app = {};
  for (const m of ["get", "post", "delete"]) app[m] = (path, ...handlers) => routes.push({ method: m.toUpperCase(), path, handlers });
  const calls = [], captchaSeen = [];
  const pass = (req, res, next) => next();
  registerBotHostingRoutes(app, {
    requireAuth: (req, res, next) => { if (!req.uid) return res.status(401).json({ error: "Please sign in." }); req.userProfile = profiles[req.uid] || { email: `${req.uid}@x.co` }; next(); },
    requireSiteOrigin: pass,
    requireAdmin: (req, res, next) => (req.userProfile.email === ADMIN ? next() : res.status(403).json({ error: "Admin only." })),
    SimpleRateLimiter: class { middleware() { return pass; } },
    botServiceFetch: async (url, opts = {}) => { calls.push({ url, opts, body: opts.body ? JSON.parse(opts.body) : null }); return service(url, opts); },
    getUserProfile: async (uid) => profiles[uid] || null,
    isAdminEmail: (e) => e === ADMIN,
    isBusinessActive: (p) => !!p.business, isVerificationActive: (p) => !!p.verified,
    verifyCaptcha: async (payload) => { captchaSeen.push(payload); return verify(payload); },
    createChallenge: async (opts) => ({ _opts: opts, salt: `abc?${new URLSearchParams({ ...opts.params, expires: String(Math.floor(opts.expires.getTime() / 1000)) })}`, challenge: "c", maxnumber: opts.maxNumber, algorithm: "SHA-256", signature: "s" }),
    altchaKey: "altcha-key", internalKey: KEY, botServiceUrl: "http://bots.invalid",
    sendBotServerEmail: async (m) => { harness.sent.push(m); },
    siteOrigin: () => "https://site.test", maxUploadMB: 5,
  });
  const find = (method, path) => routes.find((r) => r.method === method && r.path === path);
  async function call(method, path, { uid = null, params = {}, query = {}, body = {}, headers = {} } = {}) {
    const route = find(method, path); assert.ok(route, `no route ${method} ${path}`);
    const req = { uid, params, query, body, headers, get: (h) => headers[h.toLowerCase()] };
    let status = 200, payload;
    const res = { set() { return res; }, status(c) { status = c; return res; }, json(p) { payload = p; return res; } };
    for (const h of route.handlers) {
      let advanced = false;
      await h(req, res, () => { advanced = true; });
      if (!advanced) break;
    }
    return { status, body: payload };
  }
  return { call, calls, captchaSeen, routes };
}
harness.sent = [];

test("plan comes from the account record: admin > business > premium > free", () => {
  const d = { isAdminEmail: (e) => e === ADMIN, isBusinessActive: (p) => !!p.business, isVerificationActive: (p) => !!p.verified };
  assert.equal(planForProfile({ email: ADMIN }, d), "admin");
  assert.equal(planForProfile({ email: "a@b.c", business: true, verified: true }, d), "business");
  assert.equal(planForProfile({ email: "a@b.c", verified: true }, d), "premium");
  assert.equal(planForProfile({ email: "a@b.c" }, d), "free");
  assert.equal(planForProfile(null, d), "free");
});

test("every user route requires sign-in and every admin route additionally requires an admin", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } } });
  for (const r of h.routes.filter((x) => x.path.startsWith("/api/bots") || x.path.startsWith("/api/admin"))) {
    const path = r.path.replace(":id", "abc123").replace(":uid", "u2").replace(":versionId", "0123456789abcdef");
    const anon = await h.call(r.method, r.path, { params: { id: "abc123", uid: "u2", versionId: "0123456789abcdef" } });
    assert.equal(anon.status, 401, `${r.method} ${path} must reject anonymous callers`);
    if (r.path.startsWith("/api/admin")) {
      const user = await h.call(r.method, r.path, { uid: "u1", params: { id: "abc123", uid: "u2", versionId: "0123456789abcdef" } });
      assert.equal(user.status, 403, `${r.method} ${path} must reject non-admins`);
    }
  }
});

test("deploy ignores any plan the browser sends and uses the server-side account plan and the signed-in uid", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } }, service: async () => ({ id: "srv" }) });
  await h.call("POST", "/api/bots/deploy", { uid: "u1", body: { label: "L", phoneNumber: "2348000000000", plan: "business", uid: "victim", isAdmin: true } });
  const sent = h.calls.at(-1).body;
  assert.equal(sent.plan, "free"); assert.equal(sent.uid, "u1"); assert.equal(sent.isAdmin, false);
});

test("server ids are validated before anything is forwarded, and ids from the URL cannot inject paths", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } } });
  for (const bad of ["../admin", "a/b", "a b", "x".repeat(70), "a?b=1"]) {
    const r = await h.call("GET", "/api/bots/:id/status", { uid: "u1", params: { id: bad } });
    assert.equal(r.status, 404);
  }
  assert.equal(h.calls.length, 0);
});

test("ownership comes from the service: a foreign server id is answered like a missing one", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } }, service: async () => { throw Object.assign(new Error("Server not found."), { status: 404 }); } });
  const r = await h.call("POST", "/api/bots/:id/stop", { uid: "u1", params: { id: "someoneelses" } });
  assert.equal(r.status, 404);
  assert.match(h.calls.at(-1).url, /stop/); assert.equal(h.calls.at(-1).body.uid, "u1");
});

test("rollover challenge: only for eligible servers, bound to this user + server + action, expires in 5 minutes", async () => {
  let eligible = true;
  const h = harness({ profiles: { u1: { email: "u1@x.co" } }, service: async () => ({ eligible, message: "Rollover opens when 3 days or less remain." }) });
  const ok = await h.call("GET", "/api/bots/:id/rollover/challenge", { uid: "u1", params: { id: "srv1" } });
  assert.equal(ok.status, 200);
  const params = readAltchaBinding(Buffer.from(JSON.stringify({ salt: ok.body.salt })).toString("base64"));
  assert.deepEqual([params.u, params.s, params.a], [bindingTag("u1"), bindingTag("srv1"), "rollover"]);
  assert.ok(Math.abs(params.e * 1000 - (Date.now() + 5 * 60000)) < 5000);
  eligible = false;
  assert.equal((await h.call("GET", "/api/bots/:id/rollover/challenge", { uid: "u1", params: { id: "srv1" } })).status, 409);
});

const payloadFor = (uid, id, { act = "rollover", expires = Math.floor(Date.now() / 1000) + 300 } = {}) =>
  Buffer.from(JSON.stringify({ salt: `s?${new URLSearchParams({ u: bindingTag(uid), s: bindingTag(id), a: act, expires })}`, number: 1, signature: "x" })).toString("base64");

test("rollover verifies the captcha server-side: wrong user, wrong server, wrong action, expired and replayed solutions are refused", async () => {
  const seen = new Set();
  const h = harness({ profiles: { u1: { email: "u1@x.co" }, u2: { email: "u2@x.co" } }, service: async (url) => (url.includes("?") ? { eligible: true } : { ok: true, expiresAt: 1 }), verify: async (p) => (seen.has(p) ? false : (seen.add(p), true)) });
  const post = (uid, id, altcha) => h.call("POST", "/api/bots/:id/rollover", { uid, params: { id }, body: { altcha } });
  assert.equal((await post("u1", "srv1", undefined)).status, 400);
  assert.equal((await post("u2", "srv1", payloadFor("u1", "srv1"))).status, 400, "another user cannot use it");
  assert.equal((await post("u1", "srv2", payloadFor("u1", "srv1"))).status, 400, "another server cannot use it");
  assert.equal((await post("u1", "srv1", payloadFor("u1", "srv1", { act: "delete" }))).status, 400, "another action cannot use it");
  assert.equal((await post("u1", "srv1", payloadFor("u1", "srv1", { expires: Math.floor(Date.now() / 1000) - 5 }))).status, 400, "expired");
  assert.equal(h.captchaSeen.length, 0, "mismatches are rejected before the one-time token is even consumed");
  const good = payloadFor("u1", "srv1");
  assert.equal((await post("u1", "srv1", good)).status, 200);
  assert.equal((await post("u1", "srv1", good)).status, 400, "replay is refused");
  const final = h.calls.filter((c) => c.opts.method === "POST").at(-1);
  assert.ok(final.body.attestation.nonce && final.body.attestation.sig);
});

test("the site's rollover attestation is accepted by the bot service once, for that user and server only", { skip: !BotOrchestrator && "bot-service dependencies are not installed" }, async () => {
  const orch = new BotOrchestrator({ config: loadConfig({ INTERNAL_API_KEY: KEY }), store: {}, heroku: {}, sourceStore: {} });
  const a = makeAttestation(KEY, "u1", "srv1");
  assert.equal(orch.verifyAttestation({ uid: "u1", id: "srv1", ...a }), true);
  assert.equal(orch.verifyAttestation({ uid: "u2", id: "srv1", ...a }), false);
  assert.equal(orch.verifyAttestation({ uid: "u1", id: "srv2", ...a }), false);
  assert.equal(orch.verifyAttestation({ uid: "u1", id: "srv1", ...makeAttestation("other-key", "u1", "srv1") }), false);
  assert.equal(orch.verifyAttestation({ uid: "u1", id: "srv1", ...makeAttestation(KEY, "u1", "srv1", Date.now() - 10 * 60000) }), false);
});

test("the internal e-mail endpoint needs the shared key, only mails free users, and never invents an address", async () => {
  const profiles = { free1: { email: "free1@x.co", firstName: "Free" }, prem: { email: "p@x.co", verified: true }, noMail: { email: "" } };
  const h = harness({ profiles }); harness.sent.length = 0;
  const post = (body, key = KEY) => h.call("POST", "/api/internal/bot-notify", { body, headers: { "x-internal-key": key } });
  const base = { kind: "expiry_reminder", serverName: "Bot", expiresAt: Date.now() + 1000 };
  assert.equal((await post({ ...base, uid: "free1" }, "wrong")).status, 401);
  assert.equal((await post({ ...base, uid: "free1", kind: "spam" })).status, 400);
  assert.deepEqual((await post({ ...base, uid: "prem" })).body, { sent: false, reason: "not_free" });
  assert.deepEqual((await post({ ...base, uid: "noMail" })).body, { sent: false, reason: "no_address" });
  assert.deepEqual((await post({ ...base, uid: "ghost" })).body, { sent: false, reason: "no_address" });
  assert.deepEqual((await post({ ...base, uid: "free1" })).body, { sent: true });
  assert.equal(harness.sent.length, 1); assert.equal(harness.sent[0].email, "free1@x.co");
  assert.equal(harness.sent[0].manageUrl, "https://site.test/deploy-bot");
});

test("GitHub source settings are admin-only and load through the bot service", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" }, boss: { email: ADMIN } }, service: async () => ({ configured: false, repositoryUrl: "", status: "not-configured" }) });
  assert.equal((await h.call("GET", "/api/admin/bot-source", { uid: "u1" })).status, 403);
  const result = await h.call("GET", "/api/admin/bot-source", { uid: "boss" });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { configured: false, repositoryUrl: "", status: "not-configured" });
  assert.equal(h.calls.at(-1).url, "/internal/admin/source");
});

test("repository URLs are validated by the bot service before the website reports success", async () => {
  const h = harness({ profiles: { boss: { email: ADMIN } }, service: async () => ({ ok: true, url: "https://github.com/esteamsx/STREAM", fullName: "esteamsx/STREAM", branch: "main", commitSha: "a".repeat(40), versionNo: 1 }) });
  const result = await h.call("POST", "/api/admin/bot-source/repository", { uid: "boss", body: { repositoryUrl: "https://github.com/esteamsx/STREAM" } });
  assert.equal(result.status, 200);
  assert.equal(result.body.fullName, "esteamsx/STREAM");
  assert.equal(h.calls.at(-1).url, "/internal/admin/source/repository");
  assert.equal(h.calls.at(-1).opts.method, "POST");
  assert.equal(h.calls.at(-1).opts.timeoutMs, 55000);
  assert.equal(h.calls.at(-1).opts.headers["x-actor"], "boss");
  assert.deepEqual(h.calls.at(-1).body, { repositoryUrl: "https://github.com/esteamsx/STREAM" });
});

test("invalid, inaccessible, or unauthorized repositories surface bot-service validation errors without saving", async () => {
  const h = harness({ profiles: { boss: { email: ADMIN } }, service: async () => { throw Object.assign(new Error("Private repositories require a valid BOT_GITHUB_TOKEN."), { status: 400 }); } });
  const denied = await h.call("POST", "/api/admin/bot-source/repository", { body: { repositoryUrl: "https://github.com/esteamsx/STREAM" } });
  assert.equal(denied.status, 401);
  const invalid = await h.call("POST", "/api/admin/bot-source/repository", { uid: "boss", body: { repositoryUrl: "" } });
  assert.equal(invalid.status, 400);
  assert.equal(h.calls.length, 0, "empty URLs are not forwarded");
  const inaccessible = await h.call("POST", "/api/admin/bot-source/repository", { uid: "boss", body: { repositoryUrl: "https://github.com/esteamsx/STREAM" } });
  assert.equal(inaccessible.status, 400);
  assert.match(inaccessible.body.error, /BOT_GITHUB_TOKEN/);
  assert.equal(h.calls.length, 1);
});

test("deploying onto a server sends only the signed-in uid and the number; spoofed uid/plan/admin/label are ignored", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } }, service: async () => ({ id: "srv", name: "Server 1" }) });
  const r = await h.call("POST", "/api/bots/:id/deploy", { uid: "u1", params: { id: "abc123" }, body: { phoneNumber: "2348000000000", uid: "victim", isAdmin: true, plan: "business", label: "My Premium Server" } });
  assert.equal(r.status, 200);
  const c = h.calls.at(-1);
  assert.equal(c.url, "/internal/bots/abc123/deploy");
  assert.deepEqual(c.body, { uid: "u1", phoneNumber: "2348000000000", isAdmin: false });
});

test("deploy / re-pair / unlink validate the server id like every other route and require sign-in", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } } });
  for (const [path] of [["/api/bots/:id/deploy"], ["/api/bots/:id/repair"], ["/api/bots/:id/unlink"]]) {
    assert.equal((await h.call("POST", path, { params: { id: "abc123" } })).status, 401);
    assert.equal((await h.call("POST", path, { uid: "u1", params: { id: "../x" } })).status, 404);
  }
  assert.equal(h.calls.length, 0);
});

test("re-pair and unlink are forwarded for the signed-in user only", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } }, service: async () => ({ ok: true }) });
  await h.call("POST", "/api/bots/:id/repair", { uid: "u1", params: { id: "abc123" }, body: { uid: "victim" } });
  await h.call("POST", "/api/bots/:id/unlink", { uid: "u1", params: { id: "abc123" } });
  assert.deepEqual(h.calls.map((c) => [c.url, c.body.uid]), [["/internal/bots/abc123/repair", "u1"], ["/internal/bots/abc123/unlink", "u1"]]);
});

test("server names are system-assigned: a label in the settings request is not forwarded", async () => {
  const h = harness({ profiles: { u1: { email: "u1@x.co" } }, service: async () => ({ ok: true }) });
  await h.call("POST", "/api/bots/:id/settings", { uid: "u1", params: { id: "abc123" }, body: { label: "30 Days Server", config: { PREFIX: "." } } });
  const sent = h.calls.at(-1).body;
  assert.equal("label" in sent, false);
  assert.deepEqual(sent.config, { PREFIX: "." });
});
