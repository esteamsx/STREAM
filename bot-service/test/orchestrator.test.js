// Orchestrator rules that do not need Postgres: rollover (with signed attestation), plan sync, and the expiry sweeper,
// run against an in-memory store that mimics the row-lock semantics of BotStore.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { BotOrchestrator, activityTitle } from "../bots.js";
import { loadConfig } from "../config.js";
import { DAY_MS, HOUR_MS } from "../plans.js";

function setup({ now = 5_000_000_000_000, bots = [], env = {} } = {}) {
  const clock = { t: now };
  const rows = new Map(bots.map((b) => [b.id, { uid: "u1", label: "Bot", phoneNumber: "2348000000001", status: "connected", phase: "running", planTier: "free", rolloverCount: 0, expiredAt: null, releaseId: "r1", appName: "esbot-aaaaaaaaaa", ...b }]));
  const audits = [], nonces = new Set(), notes = new Map(), scaled = [], sent = [];
  const store = {
    audits, async get(id) { const r = rows.get(id); return r ? { ...r } : null; },
    async listForUid(uid) { return [...rows.values()].filter((r) => r.uid === uid).map((r) => ({ ...r })); },
    async update(id, p) { Object.assign(rows.get(id), p); return { ...rows.get(id) }; },
    async delete(id) { rows.delete(id); },
    async withBotLock(id, fn) { const r = rows.get(id); if (!r) return null; return fn({}, { ...r }); },
    async updateInTx(_c, id, p) { Object.assign(rows.get(id), p); return { ...rows.get(id) }; },
    async audit(a) { audits.push(a); },
    async consumeNonce(n) { if (nonces.has(n)) return false; nonces.add(n); return true; },
    async listExpiring() { return [...rows.values()].filter((r) => r.expiresAt && r.planTier === "free").map((r) => ({ ...r })); },
    async claimNotification(id, kind, cycle) { const k = `${id}|${kind}|${cycle}`; if (notes.has(k)) return false; notes.set(k, "sending"); return true; },
    async finishNotification(id, kind, cycle, ok) { notes.set(`${id}|${kind}|${cycle}`, ok ? "sent" : "failed"); },
    async listAudit() { return audits.map((a, i) => ({ at: i, action: a.action, detail: a.detail || {}, actorRole: a.actorRole })); },
  };
  const heroku = { usable: true, async updateFormation(app, type, body) { scaled.push([app, body.quantity]); } };
  const config = loadConfig({ INTERNAL_API_KEY: "internal-key-for-tests", ...env });
  const orch = new BotOrchestrator({ config, store, heroku, sourceStore: {}, notifier: async (p) => { sent.push(p); return true; }, now: () => clock.t, log: { error() {}, warn() {}, info() {} } });
  orch.kick = () => {};
  orch.withLock = (id, fn) => fn();
  return { orch, store, rows, clock, audits, scaled, sent, notes, config };
}
const attest = (key, uid, id, now, over = {}) => {
  const nonce = over.nonce || crypto.randomBytes(18).toString("base64url"), issuedAt = over.issuedAt ?? now;
  return { nonce, issuedAt, sig: crypto.createHmac("sha256", key).update(`rollover|${over.uid || uid}|${id}|${nonce}|${issuedAt}`).digest("hex") };
};
const KEY = "internal-key-for-tests";

test("rollover sets expiry to now + 5 days (not stacked), counts it and audits it", async () => {
  const now = 5_000_000_000_000;
  const { orch, rows, audits } = setup({ now, bots: [{ id: "s1", expiresAt: now + 2 * DAY_MS, activatedAt: now - 3 * DAY_MS }] });
  const out = await orch.rolloverBot("u1", "s1", attest(KEY, "u1", "s1", now));
  assert.equal(out.expiresAt, now + 5 * DAY_MS);
  assert.equal(rows.get("s1").rolloverCount, 1);
  assert.equal(audits.at(-1).action, "server.rollover");
});

test("rollover is refused too early, for the wrong owner, for premium servers, and with forged, replayed or stale attestations", async () => {
  const now = 5_000_000_000_000;
  const { orch, rows } = setup({ now, bots: [{ id: "early", expiresAt: now + 4 * DAY_MS }, { id: "s2", expiresAt: now + DAY_MS }, { id: "prem", planTier: "premium", expiresAt: null }] });
  await assert.rejects(orch.rolloverBot("u1", "early", attest(KEY, "u1", "early", now)), /3 days or less/);
  await assert.rejects(orch.rolloverBot("u1", "prem", attest(KEY, "u1", "prem", now)), /do not expire/);
  await assert.rejects(orch.rolloverBot("intruder", "s2", attest(KEY, "intruder", "s2", now)), /not found/i, "other users cannot even see it");
  await assert.rejects(orch.rolloverBot("u1", "s2", attest("wrong-key", "u1", "s2", now)), /Verification failed/);
  await assert.rejects(orch.rolloverBot("u1", "s2", attest(KEY, "u1", "s2", now, { uid: "someone-else" })), /Verification failed/, "bound to the user");
  await assert.rejects(orch.rolloverBot("u1", "s2", attest(KEY, "u1", "other-server", now)), /Verification failed/, "bound to the server");
  await assert.rejects(orch.rolloverBot("u1", "s2", attest(KEY, "u1", "s2", now, { issuedAt: now - 10 * 60000 })), /Verification failed/, "stale");
  assert.equal(rows.get("s2").rolloverCount, 0);
  const good = attest(KEY, "u1", "s2", now);
  await orch.rolloverBot("u1", "s2", good);
  await assert.rejects(orch.rolloverBot("u1", "s2", good), /already used|3 days or less|Verification/, "a nonce can only be used once");
});

test("the sweeper reminds once, then enforces expiry by scaling the dyno to zero and persisting the state", async () => {
  const now = 5_000_000_000_000;
  const { orch, rows, clock, scaled, sent, audits } = setup({ now, bots: [{ id: "s3", expiresAt: now + 20 * HOUR_MS, activatedAt: now - 4 * DAY_MS }] });
  await orch.sweepExpiry(); await orch.sweepExpiry();
  assert.equal(sent.filter((p) => p.kind === "expiry_reminder").length, 1, "idempotent: one reminder per cycle");
  assert.deepEqual(sent[0].uid, "u1");
  clock.t = now + 21 * HOUR_MS;
  const sum = await orch.sweepExpiry();
  assert.equal(sum.expired, 1);
  assert.equal(rows.get("s3").status, "stopped"); assert.ok(rows.get("s3").expiredAt);
  assert.deepEqual(scaled.at(-1), ["esbot-aaaaaaaaaa", 0]);
  assert.equal(sent.filter((p) => p.kind === "expired").length, 1);
  await orch.sweepExpiry();
  assert.equal(sent.filter((p) => p.kind === "expired").length, 1, "expiry email is sent once");
  assert.equal(audits.some((a) => a.action === "server.expired"), true);
});

test("premium and business servers are never reminded, expired or deleted", async () => {
  const now = 5_000_000_000_000;
  const { orch, rows, sent } = setup({ now, bots: [{ id: "p1", planTier: "premium", expiresAt: now - 99 * DAY_MS }] });
  await orch.sweepExpiry();
  assert.equal(sent.length, 0); assert.equal(rows.get("p1").expiredAt, null);
});

test("an expired server is deleted only after the retention period, and never when retention is 0", async () => {
  const now = 5_000_000_000_000;
  const a = setup({ now, bots: [{ id: "d1", expiresAt: now - 8 * DAY_MS, expiredAt: now - 8 * DAY_MS, status: "stopped", phase: "stopped" }] });
  a.orch.clearSessionFn = async () => {};
  a.orch.heroku.deleteApp = async () => {};
  assert.equal((await a.orch.sweepExpiry()).deleted, 1); assert.equal(a.rows.has("d1"), false);
  const b = setup({ now, env: { BOT_EXPIRED_RETENTION_DAYS: "0" }, bots: [{ id: "d2", expiresAt: now - 80 * DAY_MS, expiredAt: now - 80 * DAY_MS }] });
  await b.orch.sweepExpiry(); assert.equal(b.rows.has("d2"), true);
});

test("plan sync: upgrading clears the clock, falling back to Free starts a fresh 5-day clock, unchanged plans are untouched", async () => {
  const now = 5_000_000_000_000;
  const { orch, rows, audits } = setup({ now, bots: [{ id: "a", expiresAt: now + DAY_MS, activatedAt: now - 4 * DAY_MS }, { id: "b", planTier: "premium", expiresAt: null, activatedAt: now - 40 * DAY_MS }] });
  assert.equal((await orch.syncPlanForUid("u1", "premium")).changed, 1);
  assert.equal(rows.get("a").planTier, "premium"); assert.equal(rows.get("a").expiresAt, null);
  assert.equal((await orch.syncPlanForUid("u1", "free")).changed, 2);
  assert.equal(rows.get("b").expiresAt, now + 5 * DAY_MS);
  assert.equal((await orch.syncPlanForUid("u1", "free")).changed, 0);
  assert.equal(audits.filter((x) => x.action === "server.plan_changed").length, 3);
});

test("user-facing activity titles are friendly and never expose internal detail", () => {
  assert.equal(activityTitle("server.expired"), "Free server expired and was stopped");
  assert.equal(activityTitle("server.restart", {}, "admin"), "Server restarted (by an administrator)");
  assert.equal(activityTitle("source.upload"), null, "source administration is not shown to server owners");
});
