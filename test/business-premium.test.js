import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BUSINESS_CHECKOUT_NGN, BUSINESS_CRYPTO_USD, BUSINESS_DAYS, BUSINESS_PRICE_NEW_NGN, BUSINESS_RENEWAL_NGN,
  identityChanges, identityChangeKey, identitySnapshot, isBusinessActive, isBusinessBadgeActive, nextBusinessExpiry, normalizeWebsite, validateSocial,
} from "../services/business-rules.js";
import { checkWebsiteActive } from "../services/business-site-check.js";
import { dailyCoinClaimAmount } from "../services/coin-pricing.js";
import { planPremiumReferralAwards } from "../services/premium-referral-rewards.js";

const DAY = 86400000;

test("Business pricing aligns advertised, Paystack and crypto amounts", () => {
  assert.equal(BUSINESS_PRICE_NEW_NGN, 10900);
  assert.equal(BUSINESS_CHECKOUT_NGN, 10900);
  assert.equal(BUSINESS_RENEWAL_NGN, 8700);
  assert.equal(BUSINESS_CRYPTO_USD, 7.2667);
  assert.equal(Math.round(BUSINESS_CRYPTO_USD * 1500), BUSINESS_PRICE_NEW_NGN);
  assert.equal(BUSINESS_DAYS, 31);
});

test("subscription status is independent of normal Premium and expires by time", () => {
  const now = 1_000_000;
  assert.equal(isBusinessActive({ businessStatus: "active", businessExpiresAt: now + 1 }, now), true);
  assert.equal(isBusinessActive({ businessStatus: "active", businessExpiresAt: now - 1 }, now), false);
  assert.equal(isBusinessActive({ verified: true, verifiedExpiresAt: now + DAY }, now), false);
  assert.equal(isBusinessActive(null, now), false);
  assert.equal(isBusinessBadgeActive({ businessStatus: "active", businessExpiresAt: now + 5, businessBadge: "suspended", businessWebsite: "https://a.com" }, now), false);
  assert.equal(isBusinessBadgeActive({ businessStatus: "active", businessExpiresAt: now + 5, businessBadge: "active", businessWebsite: "https://a.com" }, now), true);
});

test("expiry is 31 days from activation and renewal stacks on remaining time", () => {
  assert.equal(nextBusinessExpiry(null, 0), 31 * DAY);
  assert.equal(nextBusinessExpiry(10 * DAY, 0), 41 * DAY);
  assert.equal(nextBusinessExpiry(-5 * DAY, 0), 31 * DAY);
});

test("website validation accepts real domains and rejects unsafe ones", () => {
  assert.equal(normalizeWebsite("Example.com/shop#x").url, "https://example.com/shop");
  for (const bad of ["", "localhost", "http://127.0.0.1", "https://a b.com", "ftp://x.com", "https://user:pw@x.com", "https://x.com:8080", "nodots"]) {
    assert.throws(() => normalizeWebsite(bad), (e) => e.status === 400, bad);
  }
});

test("social links: exactly one platform with a matching, valid link", () => {
  assert.equal(validateSocial("whatsapp", "wa.me/2348012345678").platform, "whatsapp");
  assert.equal(validateSocial("telegram", "https://t.me/esteamstv").platform, "telegram");
  assert.equal(validateSocial("youtube", "https://youtube.com/@EsTeamsTV").platform, "youtube");
  assert.throws(() => validateSocial("telegram", "https://wa.me/2348012345678"));
  assert.throws(() => validateSocial("youtube", "https://youtube.com/watch?v=abc123"));
  assert.throws(() => validateSocial("instagram", "https://instagram.com/x"));
  assert.throws(() => validateSocial("whatsapp", "https://wa.me/1 https://wa.me/2"));
});

test("website reachability: ok, error status, redirects and blocked addresses", async () => {
  const ok = { assertUrl: async () => {}, fetch: async () => ({ status: 200, headers: new Headers(), body: null }) };
  assert.equal((await checkWebsiteActive("https://biz.com", ok)).status, 200);
  const notFound = { assertUrl: async () => {}, fetch: async () => ({ status: 404, headers: new Headers(), body: null }) };
  await assert.rejects(() => checkWebsiteActive("https://biz.com", notFound), (e) => e.code === "business/site-unreachable");
  const blocked = { assertUrl: async () => { throw new Error("no"); }, fetch: async () => { throw new Error("must not fetch"); } };
  await assert.rejects(() => checkWebsiteActive("https://internal.biz", blocked), (e) => e.code === "business/site-unreachable");
  let hops = 0;
  const redirect = { assertUrl: async () => {}, fetch: async () => (hops++ === 0 ? { status: 301, headers: new Headers({ location: "https://www.biz.com/" }), body: null } : { status: 200, headers: new Headers(), body: null }) };
  assert.equal((await checkWebsiteActive("https://biz.com", redirect)).finalUrl, "https://www.biz.com/");
  const downgrade = { assertUrl: async () => {}, fetch: async () => ({ status: 302, headers: new Headers({ location: "http://insecure.com" }), body: null }) };
  await assert.rejects(() => checkWebsiteActive("https://biz.com", downgrade), (e) => e.status === 400);
  const loop = { assertUrl: async () => {}, fetch: async () => ({ status: 302, headers: new Headers({ location: "https://biz.com/a" }), body: null }) };
  await assert.rejects(() => checkWebsiteActive("https://biz.com", loop));
  await assert.rejects(() => checkWebsiteActive("http://biz.com", ok), (e) => e.code === "business/bad-website");
});

test("identity changes capture only real changes and dedupe per change set", () => {
  const approved = identitySnapshot({ username: "Acme", firstName: "Ada", lastName: "Obi", photoURL: "data:a" });
  assert.deepEqual(identityChanges(approved, identitySnapshot({ username: "acme", firstName: "Ada", lastName: "Obi", photoURL: "data:a" })), []);
  assert.deepEqual(identityChanges(approved, identitySnapshot({ username: "acme2", firstName: "Ada", lastName: "Obi", photoURL: "data:b" })), ["username", "photo"]);
  const a = identitySnapshot({ username: "acme2", firstName: "Ada", lastName: "Obi", photoURL: "data:b" });
  assert.equal(identityChangeKey("u1", a), identityChangeKey("u1", { ...a }));
  assert.notEqual(identityChangeKey("u1", a), identityChangeKey("u1", { ...a, fullName: "Other" }));
});

test("Business daily claim is 7 coins and other tiers are unchanged", () => {
  assert.equal(dailyCoinClaimAmount({ isBusiness: true, isPremium: true }), 7);
  assert.equal(dailyCoinClaimAmount({ isPremium: true }), dailyCoinClaimAmount({ isPremium: true, isBusiness: false }));
  assert.ok(dailyCoinClaimAmount({ isPremium: false }) < dailyCoinClaimAmount({ isPremium: true }));
});

test("referral cash is boosted only for Business referrers", () => {
  const normal = planPremiumReferralAwards([{ uid: "a", eligible: true }], true)[0].amountNgn;
  const biz = planPremiumReferralAwards([{ uid: "a", eligible: true, business: true }], true)[0].amountNgn;
  assert.equal(biz, Math.round(normal * 2.5));
  assert.equal(planPremiumReferralAwards([{ uid: "a", eligible: false, business: true }], true)[0].amountNgn, 0);
});

test("the Business badge reuses the existing platinum badge: one shape, one gradient, no new badge", () => {
  const src = readFileSync(new URL("../public/es-badges.js", import.meta.url), "utf8");
  assert.equal((src.match(/M12 2l2\.2 1\.8/g) || []).length, 1);
  assert.equal((src.match(/id="esvbPlatinumGrad"/g) || []).length, 1);
  assert.match(src, /data-es-vb="' \+ kind/);
  assert.match(src, /This account is an official account of/);
  assert.match(src, /Learn More/);
  assert.match(src, /This account is officially verified by/);
  assert.match(src, /esvb-back/);
});

test("server-side discount and benefit wiring is present in the charging code", () => {
  const auth = readFileSync(new URL("../services/auth.js", import.meta.url), "utf8");
  assert.match(auth, /function discountRateFor\(profile\)[\s\S]*isBusinessActive\(profile\)\) return BUSINESS_DISCOUNT_RATE/);
  assert.match(auth, /function discountedCashPrice[\s\S]*discountRateFor\(profile\)/);
  assert.match(auth, /function discountedCoinCost[\s\S]*discountRateFor\(profile\)/);
  assert.match(auth, /function getEffectiveApiPlan\(data\) \{\s*if \(!data\) return "free";\s*if \(isBusinessActive\(data\)\) return "max";/);
  assert.match(auth, /function getEffectiveMovieApiPlan[\s\S]*isBusinessActive\(data\)\) return "max"/);
  assert.match(auth, /function isVerificationActive\(data\) \{\s*if \(isBusinessActive\(data\)\) return true;/);
});
