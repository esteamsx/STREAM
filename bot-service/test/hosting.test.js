import test from "node:test";
import assert from "node:assert/strict";
import { DAY_MS, HOUR_MS, serverLimitFor, normalizePlan, expiryInfo, rolloverDecision, sweepAction, freeExpiryFrom, planHasExpiry } from "../plans.js";
import { toUserLines, scrubForUser, makeRedactor } from "../log-status.js";

// ---------------------------------------------------------------- plans and expiry
test("plan limits: Free 1, Premium 5, Business Premium 15, admin unlimited, unknown plans fall back to Free", () => {
  assert.equal(serverLimitFor("free"), 1); assert.equal(serverLimitFor("premium"), 5); assert.equal(serverLimitFor("business"), 15);
  assert.equal(serverLimitFor("admin"), null); assert.equal(serverLimitFor("platinum"), 1); assert.equal(normalizePlan(undefined), "free");
  assert.equal(planHasExpiry("free"), true); assert.equal(planHasExpiry("premium"), false); assert.equal(planHasExpiry("business"), false);
});

test("expiry labels and warning levels follow the 3/2/1-day and under-24-hour rules", () => {
  const now = 1_000_000_000_000, mk = (ms) => expiryInfo({ planTier: "free", expiresAt: now + ms }, now);
  assert.deepEqual([mk(5 * DAY_MS).label, mk(5 * DAY_MS).level], ["5 days remaining", "none"]);
  assert.deepEqual([mk(3 * DAY_MS).label, mk(3 * DAY_MS).level], ["3 days remaining", "amber"]);
  assert.deepEqual([mk(2.5 * DAY_MS).label, mk(2.5 * DAY_MS).level], ["3 days remaining", "amber"]);
  assert.deepEqual([mk(2 * DAY_MS).label, mk(2 * DAY_MS).level], ["2 days remaining", "strong"]);
  assert.deepEqual([mk(1 * DAY_MS).label, mk(1 * DAY_MS).level], ["1 day remaining", "red"]);
  assert.deepEqual([mk(23 * HOUR_MS + 30 * 60000).label, mk(23 * HOUR_MS).level], ["23h 30m remaining", "urgent"]);
  assert.equal(mk(-1).state, "expired");
  assert.equal(expiryInfo({ planTier: "premium", expiresAt: null }, now).state, "exempt");
  assert.equal(expiryInfo({ planTier: "free", expiresAt: null }, now).state, "pending");
});

test("rollover opens at 3 days, never stacks, is refused for exempt plans, and reactivation works only inside retention", () => {
  const now = 2_000_000_000_000, s = (ms, extra = {}) => ({ planTier: "free", expiresAt: now + ms, ...extra });
  assert.equal(rolloverDecision(s(4 * DAY_MS), now).code, "too_early");
  const d = rolloverDecision(s(3 * DAY_MS), now);
  assert.equal(d.ok, true); assert.equal(d.newExpiresAt, now + 5 * DAY_MS, "always now + 5 days, never remaining + 5");
  assert.equal(rolloverDecision(s(1000), now).newExpiresAt, now + 5 * DAY_MS);
  assert.equal(rolloverDecision({ planTier: "premium", expiresAt: null }, now).code, "exempt");
  assert.equal(rolloverDecision({ planTier: "free", expiresAt: null }, now).code, "not_started");
  const expired = s(-2 * DAY_MS, { expiredAt: now - 2 * DAY_MS });
  assert.equal(rolloverDecision(expired, now).reactivation, true);
  assert.equal(rolloverDecision(s(-8 * DAY_MS), now, { retentionMs: 7 * DAY_MS }).code, "expired_removed");
});

test("sweep actions: remind once inside 24h, expire after the deadline, delete after retention, ignore exempt plans", () => {
  const now = 3_000_000_000_000, o = { retentionMs: 7 * DAY_MS };
  const f = (ms, x = {}) => ({ planTier: "free", expiresAt: now + ms, ...x });
  assert.equal(sweepAction(f(2 * DAY_MS), now, o), "none");
  assert.equal(sweepAction(f(23 * HOUR_MS), now, o), "remind");
  assert.equal(sweepAction(f(-1), now, o), "expire");
  assert.equal(sweepAction(f(-1, { expiredAt: now }), now, o), "none");
  assert.equal(sweepAction(f(-8 * DAY_MS, { expiredAt: now }), now, o), "delete");
  assert.equal(sweepAction(f(-8 * DAY_MS, { expiredAt: now }), now, { retentionMs: 0 }), "none");
  assert.equal(sweepAction({ planTier: "premium", expiresAt: now - 1 }, now, o), "none");
  assert.equal(freeExpiryFrom(now), now + 5 * DAY_MS);
});

// ---------------------------------------------------------------- user-facing console
test("user console hides platform audit events, router lines, e-mails, IPs, app names and tokens", () => {
  const redact = makeRedactor(["tok-123456"]);
  const raw = [
    "2026-01-01T10:00:00.000000+00:00 app[api]: Release v4 created by user owner@example.com",
    "2026-01-01T10:00:00.000000+00:00 app[api]: Set ES_TEAMS_API_KEY config vars by owner@example.com",
    "2026-01-01T10:00:01.000000+00:00 heroku[router]: at=info method=GET host=esbot-abcdef1234.herokuapp.com fwd=\"41.2.3.4\"",
    "2026-01-01T10:00:02.000000+00:00 heroku[web.1]: Starting process with command `node x`",
    "2026-01-01T10:00:03.000000+00:00 heroku[web.1]: Process exited with status 1",
    "2026-01-01T10:00:04.000000+00:00 app[web.1]: Connected as 2348012345678@s.whatsapp.net key tok-123456 from 10.1.2.3 mail a@b.co",
  ];
  const lines = toUserLines(raw, { redact, literals: ["esbot-abcdef1234"] }).map((l) => l.l);
  const all = lines.join("\n");
  assert.doesNotMatch(all, /owner@example|Release v4|config vars|router|herokuapp|41\.2\.3\.4|10\.1\.2\.3|tok-123456|a@b\.co/);
  assert.match(all, /Starting your bot/); assert.match(all, /exit code 1/); assert.match(all, /2348012345678@s\.whatsapp\.net/, "WhatsApp ids are the owner's own data and stay");
  assert.equal(scrubForUser("see esbot-0123456789 now"), "see [server] now");
});

test("paid terms stop at expiry, wait for the enforcement date, and are never auto-deleted", () => {
  const now = 1_000 * DAY_MS, server = { planTier: "premium", durationDays: 60, expiresAt: now - 30 * DAY_MS };
  assert.equal(sweepAction(server, now, { paidExpiryFrom: now + DAY_MS }), "none");
  assert.equal(sweepAction(server, now, { paidExpiryFrom: now }), "expire");
  assert.equal(sweepAction({ ...server, expiredAt: now }, now), "none");
  assert.equal(expiryInfo(server, now).deleteAt, null);
});
