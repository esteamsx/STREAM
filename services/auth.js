import crypto from "crypto";
import admin from "firebase-admin";
import * as OTPAuth from "otpauth";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { db, auth } from "../config/firebase.js";
import { checkQuotaError } from "../middleware/quota-guard.js";
import { VERIFICATION_ROLLOVER_PRICE_NGN } from "./paystack.js";
import { channelCoinCost, dailyCoinClaimAmount, FREE_CHANNEL_REACTION_COST, FREE_DAILY_COIN_CLAIM_AMOUNT, nextVerificationExpiry } from "./coin-pricing.js";
import { isFirstPremiumPayment, planPremiumReferralAwards } from "./premium-referral-rewards.js";
import { sendVerificationCode, sendBanNotificationEmail, sendWithdrawalRequestEmail, sendNewDeviceLoginAlertEmail } from "./mailer.js";
import { appendCoinLedger, coinLedgerMismatch, verifyCoinLedgerChain } from "./coin-ledger.js";
import { messagingPatch, publicSettings } from "./chat-policy.js";
import { isBusinessActive, BUSINESS_DISCOUNT_RATE, BUSINESS_IDENTITY_KEYS } from "./business-rules.js";
import { finalizeCoinCreditPayment } from "./coin-payment-finalization.js";
import { openDeviceSession, checkDeviceSession, touchDeviceSession, revokeDeviceSession, revokeAllDeviceSessions, TRUSTED_SESSION_TTL_MS } from "./device-sessions.js";
import { createWeeklyActivityService } from "./weekly-activity.js";
import { fetchVisibleFollowingPosts } from "./following-feed-queries.js";
import { resolveCommentTargetPost } from "./post-comment-target.js";
import { fetchCommunityMessagePage } from "./community-chat-queries.js";
import { analyzePromotionalContent, legacyTextLooksPromotional, blockLegacyPromotionalPost } from "./promotional-moderation.js";
import { isFollowSitePromotion, isFollowSiteRuleBlock } from "./promotional-text-signals.js";
import { getMovieApiQuotaStatus } from "./movie-api-quota.js";
import { CODING_PLAN_DEFS, CODING_PURCHASABLE_PLAN_KEYS, resolveCodingPlanForProfile } from "./coding-usage.js";
import { getVerifiedGoogleEmail, normalizeEmail } from "./provider-email.js";
import { DEFAULT_RECENT_AUTH_MAX_AGE_MS, isRecentAuthentication } from "./recent-auth.js";
import { siteOrigin } from "../config/site.js";
import { createFollowGraph } from "./follow-graph.js";
import { createRecentPosts } from "./recent-posts.js";
import { multiplayerWinStreakCoins, nextMultiplayerWinStreak } from "./multiplayer-win-streak.js";
const CODE_TTL_MS = 5 * 60 * 1000;
const CODE_MAX_ATTEMPTS = 5;
const CODE_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_LINK_TTL_MS = 15 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const ADMIN_EMAIL = "etimpaschal95@gmail.com";
function isAdminEmail(email) {
  return String(email || "").trim().toLowerCase() === ADMIN_EMAIL;
}
let adminUidCache = null;
async function getAdminUid() {
  if (adminUidCache) return adminUidCache;
  const snap = await db.collection("users").where("email", "==", ADMIN_EMAIL).limit(1).get();
  if (!snap.empty) adminUidCache = snap.docs[0].id;
  return adminUidCache;
}

function isVerificationActive(data) {
  if (isBusinessActive(data)) return true;
  if (!data || !data.verified) return false;
  if (!data.verifiedExpiresAt) return true;
  return Date.now() < data.verifiedExpiresAt;
}

async function analyzePostPromotion(author, payload) {
  if (isAdminEmail(author?.email) || isVerificationActive(author)) {
    return { score: 0, status: "allow", reasons: [], imageAnalysis: { status: "exempt_verified_author", text: "", confidence: null } };
  }
  return analyzePromotionalContent(payload);
}

const PREMIUM_DISCOUNT_RATE = 0.15;
function discountRateFor(profile) {
  if (isBusinessActive(profile)) return BUSINESS_DISCOUNT_RATE;
  return isVerificationActive(profile) ? PREMIUM_DISCOUNT_RATE : 0;
}
function discountedCashPrice(priceNgn, profile) {
  const price = Math.max(0, Math.round(Number(priceNgn) || 0));
  return Math.round(price * (1 - discountRateFor(profile)));
}
function discountedCoinCost(cost, profile) {
  const coins = Math.max(0, Math.round(Number(cost) || 0));
  return Math.round(coins * (1 - discountRateFor(profile)));
}

async function autoFollowAdmin(newUid, newUserEmail) {
  try {
    if (isAdminEmail(newUserEmail)) return;
    const adminUid = await getAdminUid();
    if (!adminUid) return;
    await followUser(newUid, adminUid);
  } catch {
  }
}

function generateCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function otpDigest(uid, purpose, code) {
  const secret = process.env.OTP_HASH_SECRET || process.env.ALTCHA_SECRET || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!secret) throw Object.assign(new Error("OTP hashing is not configured."), { code: "OTP_HASH_NOT_CONFIGURED", userFacing: "Verification is temporarily unavailable. Please try again later." });
  return crypto.createHmac("sha256", secret).update(`${String(uid)}:${String(purpose)}:${String(code)}`).digest("hex");
}

function otpCooldownId(uid, purpose) {
  return crypto.createHash("sha256").update(`${String(uid)}:${String(purpose)}`).digest("hex");
}

async function reserveOtpCooldown(uid, purpose, now = Date.now()) {
  const ref = db.collection("verification_code_cooldowns").doc(otpCooldownId(uid, purpose));
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const nextAllowedAt = Number(snap.data()?.nextAllowedAt || 0);
    if (snap.exists && nextAllowedAt > now) {
      throw Object.assign(new Error("Please wait before requesting another code."), { status: 429, code: "OTP_RESEND_COOLDOWN", retryAfterMs: nextAllowedAt - now });
    }
    tx.set(ref, { nextAllowedAt: now + CODE_RESEND_COOLDOWN_MS, updatedAt: now });
  });
}

async function issueCode(uid, contact, purpose, channel = "email") {
  await reserveOtpCooldown(uid, purpose);
  const code = generateCode();
  const issuedAt = Date.now();
  const expiresAt = issuedAt + CODE_TTL_MS;
  await db.collection("verification_codes").doc(`${uid}_${purpose}`).set({
    codeHash: otpDigest(uid, purpose, code),
    attempts: 0,
    issuedAt,
    nextResendAt: issuedAt + CODE_RESEND_COOLDOWN_MS,
    email: channel === "email" ? contact : null,
    expiresAt,
  });
  if (channel === "telegram") return sendTelegramCode(contact, code, purpose);
  return sendVerificationCode(contact, code, purpose);
}

async function sendTelegramCode(telegramId, code, purpose) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    const err = new Error("Telegram sign-in isn't configured.");
    err.userFacing = true;
    throw err;
  }
  const actions = { delete_account: "delete your account" };
  const action = actions[purpose] || "verify this request";
  const minutes = Math.round(CODE_TTL_MS / 60000);
  const text = `Your ES TEAMS TV verification code is ${code}\n\nUse this to ${action}. It expires in ${minutes} minutes. If you didn't request this, you can ignore this message.`;
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: telegramId, text }),
  }).catch(() => null);
  const data = res ? await res.json().catch(() => null) : null;
  if (!data || !data.ok) {
    const err = new Error("Could not send the code via Telegram. Make sure you've started a chat with our bot, then try again.");
    err.userFacing = true;
    throw err;
  }
  return { provider: "telegram" };
}

async function checkCode(uid, purpose, code) {
  const ref = db.collection("verification_codes").doc(`${uid}_${purpose}`);
  const now = Date.now();
  let result = { ok: false, reason: "not_found" };
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const data = snap.data();
    if (Number(data.expiresAt || 0) <= now) {
      tx.delete(ref);
      result = { ok: false, reason: "expired" };
      return;
    }
    if (Number(data.attempts || 0) >= CODE_MAX_ATTEMPTS) {
      tx.delete(ref);
      result = { ok: false, reason: "locked" };
      return;
    }
    const input = String(code || "");
    const providedHash = /^\d{6}$/.test(input) ? otpDigest(uid, purpose, input) : "";
    const storedHash = String(data.codeHash || "");
    const matches = !!providedHash && /^[a-f0-9]{64}$/.test(storedHash) && crypto.timingSafeEqual(Buffer.from(providedHash, "hex"), Buffer.from(storedHash, "hex"));
    if (!matches) {
      const attempts = Number(data.attempts || 0) + 1;
      if (attempts >= CODE_MAX_ATTEMPTS) tx.delete(ref);
      else tx.update(ref, { attempts });
      result = { ok: false, reason: attempts >= CODE_MAX_ATTEMPTS ? "locked" : "mismatch" };
      return;
    }
    tx.delete(ref);
    result = { ok: true, email: data.email };
  });
  return result;
}

async function authorizeVerifiedOtpAction(uid, purpose, sid) {
  if (!uid || !purpose || !sid) throw new Error("A valid signed-in session is required.");
  const expiresAt = Date.now() + 5 * 60 * 1000;
  await db.collection("verified_otp_actions").doc(`${uid}_${purpose}`).set({ uid, purpose, sid, expiresAt });
}

async function consumeVerifiedOtpAction(uid, purpose, sid) {
  if (!uid || !purpose || !sid) return false;
  const ref = db.collection("verified_otp_actions").doc(`${uid}_${purpose}`);
  const now = Date.now();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const data = snap.data() || {};
    if (data.uid !== uid || data.purpose !== purpose || data.sid !== sid || Number(data.expiresAt || 0) <= now) {
      tx.delete(ref);
      return false;
    }
    tx.delete(ref);
    return true;
  });
}

async function issueOtpVerificationLink(uid, purpose, sid, details = {}) {
  if (!uid || !purpose || !sid) throw new Error("A valid signed-in session is required.");
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + OTP_LINK_TTL_MS;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await db.collection("otp_verification_links").doc(tokenHash).set({ uid, purpose, sid, details, expiresAt, consumedAt: null });
  return { token, expiresAt };
}

async function validateOtpVerificationLink(token, uid, sid) {
  if (!token || !uid || !sid) return null;
  const tokenHash = crypto.createHash("sha256").update(String(token)).digest("hex");
  const ref = db.collection("otp_verification_links").doc(tokenHash);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const data = snap.data() || {};
  if (data.uid !== uid || data.sid !== sid || data.consumedAt || Number(data.expiresAt || 0) <= Date.now()) {
    if (Number(data.expiresAt || 0) <= Date.now() || data.consumedAt) await ref.delete().catch(() => {});
    return null;
  }
  return data;
}

async function consumeOtpVerificationLink(token) {
  if (!token) return false;
  const tokenHash = crypto.createHash("sha256").update(String(token)).digest("hex");
  const ref = db.collection("otp_verification_links").doc(tokenHash);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  return true;
}

async function createUserAccount({ firstName, lastName, email, password, username }) {
  const userRecord = await auth.createUser({
    email,
    password,
    displayName: `${firstName} ${lastName}`,
    emailVerified: false,
  });
  const referralCode = await generateReferralCode();
  await db.collection("users").doc(userRecord.uid).set({
    firstName,
    lastName,
    email,
    username: username || "",
    provider: "password",
    emailVerified: false,
    followersCount: 0,
    followingCount: 0,
    likesCount: 0,
    createdAt: Date.now(),
    referralCode,
  });
  await autoFollowAdmin(userRecord.uid, email);
  return userRecord.uid;
}

const userByUsernameCache = new Map();
const USERNAME_LOOKUP_CACHE_TTL_MS = 30 * 1000;

async function findUserByUsername(username) {
  if (!username) return null;
  const cached = userByUsernameCache.get(username);
  if (cached && Date.now() - cached.at < USERNAME_LOOKUP_CACHE_TTL_MS) {
    const data = await getUserProfile(cached.uid);
    if (data) return { uid: cached.uid, ...data };
    userByUsernameCache.delete(username);
  }
  const snap = await db.collection("users").where("username", "==", username).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const data = doc.data();
  rememberUserProfile(doc.id, data);
  if (userByUsernameCache.size >= USER_PROFILE_CACHE_MAX) userByUsernameCache.clear();
  userByUsernameCache.set(username, { uid: doc.id, at: Date.now() });
  return { uid: doc.id, ...data };
}

async function isUsernameAvailable(username, excludeUid) {
  if (!username) return false;
  const snap = await db.collection("users").where("username", "==", username).limit(1).get();
  if (!snap.empty) {
    const doc = snap.docs[0];
    if (doc.id !== excludeUid && !doc.data().pendingDeletion) return false;
  }
  const altSnap = await db.collection("users").where("altUsernames", "array-contains", username).limit(1).get();
  if (!altSnap.empty && altSnap.docs[0].id !== excludeUid) return false;
  return true;
}

async function isUsernamePending(username, excludeEmail) {
  if (!username) return false;
  const snap = await db.collection("pending_signups").where("username", "==", username).limit(1).get();
  if (snap.empty) return false;
  const doc = snap.docs[0];
  if (doc.id === excludeEmail) return false;
  const data = doc.data();
  if (Date.now() > data.expiresAt) {
    await doc.ref.delete().catch(() => {});
    return false;
  }
  return true;
}

async function generateUniqueUsername(base) {
  let clean = String(base || "user").toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (!clean) clean = "user";
  if (clean.length > 15) clean = clean.slice(0, 15);
  if (clean.length < 3) clean = clean.padEnd(3, "0");

  if ((await isUsernameAvailable(clean)) && !(await isUsernamePending(clean))) {
    return clean;
  }
  for (let i = 2; i <= 999; i++) {
    const candidate = (clean + i).slice(0, 20);
    if ((await isUsernameAvailable(candidate)) && !(await isUsernamePending(candidate))) {
      return candidate;
    }
  }
  return (clean.slice(0, 14) + Math.floor(1000 + Math.random() * 9000)).slice(0, 20);
}

async function upsertUserProfile(uid, data) {
  const ref = db.collection("users").doc(uid);
  const snap = await ref.get();
  if (snap.exists) await ref.update(data);
  else await ref.set({ ...data, createdAt: Date.now() });
}

async function issuePendingSignup({ firstName, lastName, email, username, password, referredByCode }) {
  await reserveOtpCooldown(email, "signup");
  const code = generateCode();
  const issuedAt = Date.now();
  const expiresAt = issuedAt + CODE_TTL_MS;
  await db.collection("pending_signups").doc(email).set({ firstName, lastName, email, username, password, referredByCode: referredByCode || null, codeHash: otpDigest(email, "signup", code), attempts: 0, issuedAt, nextResendAt: issuedAt + CODE_RESEND_COOLDOWN_MS, expiresAt });
  await sendVerificationCode(email, code, "signup");
}

async function resendPendingSignupCode(email) {
  await reserveOtpCooldown(email, "signup");
  const ref = db.collection("pending_signups").doc(email);
  const snap = await ref.get();
  if (!snap.exists) throw Object.assign(new Error("No pending signup found for this email."), { code: "PENDING_SIGNUP_NOT_FOUND" });
  const data = snap.data();
  const { code: _legacyPlaintextCode, ...safeData } = data;
  const code = generateCode();
  const issuedAt = Date.now();
  const expiresAt = issuedAt + CODE_TTL_MS;
  await ref.set({ ...safeData, codeHash: otpDigest(email, "signup", code), attempts: 0, issuedAt, nextResendAt: issuedAt + CODE_RESEND_COOLDOWN_MS, expiresAt });
  await sendVerificationCode(email, code, "signup");
}

async function checkPendingSignupCode(email, code) {
  const ref = db.collection("pending_signups").doc(email);
  const now = Date.now();
  let result = { ok: false, reason: "not_found" };
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const data = snap.data();
    if (Number(data.expiresAt || 0) <= now) {
      tx.delete(ref);
      result = { ok: false, reason: "expired" };
      return;
    }
    if (Number(data.attempts || 0) >= CODE_MAX_ATTEMPTS) {
      tx.delete(ref);
      result = { ok: false, reason: "locked" };
      return;
    }
    const input = String(code || "");
    const providedHash = /^\d{6}$/.test(input) ? otpDigest(email, "signup", input) : "";
    const storedHash = String(data.codeHash || "");
    const matches = !!providedHash && /^[a-f0-9]{64}$/.test(storedHash) && crypto.timingSafeEqual(Buffer.from(providedHash, "hex"), Buffer.from(storedHash, "hex"));
    if (!matches) {
      const attempts = Number(data.attempts || 0) + 1;
      if (attempts >= CODE_MAX_ATTEMPTS) tx.delete(ref);
      else tx.update(ref, { attempts });
      result = { ok: false, reason: attempts >= CODE_MAX_ATTEMPTS ? "locked" : "mismatch" };
      return;
    }
    tx.delete(ref);
    result = { ok: true, data };
  });
  return result;
}

const userProfileCache = new Map();
const USER_PROFILE_CACHE_TTL_MS = 30 * 1000;
const userProfileInflight = new Map();

function invalidateUserProfileCache(uid) {
  userProfileCache.delete(uid);
  for (const [username, cached] of userByUsernameCache) {
    if (cached.uid === uid) userByUsernameCache.delete(username);
  }
  const pending = userProfileInflight.get(uid);
  if (pending) {
    pending.invalidated = true;
    userProfileInflight.delete(uid);
  }
}

const USER_PROFILE_CACHE_MAX = 3000;

function rememberUserProfile(uid, data) {
  if (userProfileCache.size >= USER_PROFILE_CACHE_MAX) {
    const cutoff = Date.now() - 60 * 1000;
    for (const [k, v] of userProfileCache) if (v.at < cutoff) userProfileCache.delete(k);
    if (userProfileCache.size >= USER_PROFILE_CACHE_MAX) userProfileCache.clear();
  }
  userProfileCache.set(uid, { data, at: Date.now() });
}

async function getUserProfile(uid, maxAgeMs = USER_PROFILE_CACHE_TTL_MS) {
  const cached = userProfileCache.get(uid);
  if (cached && Date.now() - cached.at < maxAgeMs) return cached.data;
  const existing = userProfileInflight.get(uid);
  if (existing) return existing.promise;
  const pending = { invalidated: false, promise: null };
  pending.promise = db.collection("users").doc(uid).get().then((snap) => {
    const data = snap.exists ? snap.data() : null;
    if (!pending.invalidated) rememberUserProfile(uid, data);
    return data;
  }).finally(() => {
    if (userProfileInflight.get(uid) === pending) userProfileInflight.delete(uid);
  });
  userProfileInflight.set(uid, pending);
  return pending.promise;
}

async function loadUserDocsCached(uids, maxAgeMs = 60 * 1000) {
  const out = new Map();
  const missing = [];
  for (const uid of uids) {
    const c = userProfileCache.get(uid);
    if (c && c.data && Date.now() - c.at < maxAgeMs) out.set(uid, c.data);
    else missing.push(uid);
  }
  for (let i = 0; i < missing.length; i += 30) {
    const chunk = missing.slice(i, i + 30);
    const usnap = await db.collection("users").where(admin.firestore.FieldPath.documentId(), "in", chunk).get();
    usnap.forEach((d) => {
      const data = d.data();
      out.set(d.id, data);
      rememberUserProfile(d.id, data);
    });
  }
  return out;
}

let identityChangeHook = null;
function setIdentityChangeHook(fn) { identityChangeHook = typeof fn === "function" ? fn : null; }

async function updateUserProfile(uid, data) {
  let before = null;
  if (identityChangeHook && BUSINESS_IDENTITY_KEYS.some((key) => Object.prototype.hasOwnProperty.call(data || {}, key))) {
    before = await getUserProfile(uid).catch(() => null);
  }
  await db.collection("users").doc(uid).update(data);
  invalidateUserProfileCache(uid);
  if (before && (before.businessBadge === "active" || before.businessBadge === "suspended") && identityChangeHook) {
    try { await identityChangeHook(uid, before, data); } catch (err) { console.error("[business] identity change review failed", err && err.message); }
  }
}

const userActivityTouchInflight = new Map();

function touchUserLastActive(uid, at) {
  const current = userActivityTouchInflight.get(uid);
  if (current) return current;
  const pending = db.collection("users").doc(uid).update({ lastActiveAt: at }).then(() => {
    const cached = userProfileCache.get(uid);
    if (cached?.data) {
      userProfileCache.set(uid, { data: { ...cached.data, lastActiveAt: at }, at: cached.at });
    }
  }).catch(() => {}).finally(() => {
    if (userActivityTouchInflight.get(uid) === pending) userActivityTouchInflight.delete(uid);
  });
  userActivityTouchInflight.set(uid, pending);
  return pending;
}

function watchLaterMovieId(slug) {
  return crypto.createHash("sha256").update(String(slug)).digest("hex");
}

function normalizeWatchLaterMovie(movie) {
  const slug = String(movie?.slug || "").trim();
  const title = String(movie?.title || "").trim().slice(0, 200);
  if (!/^[A-Za-z0-9._-]{1,200}$/.test(slug) || !title) {
    throw Object.assign(new Error("That movie cannot be added to your list."), { status: 400 });
  }
  const poster = String(movie?.poster || "").trim();
  const safePoster = /^https?:\/\//i.test(poster) ? poster.slice(0, 2000) : null;
  const rating = Number(movie?.rating);
  return {
    slug,
    title,
    poster: safePoster,
    year: String(movie?.year || "").slice(0, 12),
    rating: Number.isFinite(rating) ? Math.max(0, Math.min(10, rating)) : null,
    kind: movie?.kind === "tv" ? "tv" : "movie",
    badge: String(movie?.badge || "").slice(0, 40),
  };
}

function watchLaterCollection(uid) {
  return db.collection("users").doc(uid).collection("movie_watch_later");
}

async function listMovieWatchLater(uid) {
  const snap = await watchLaterCollection(uid).orderBy("savedAt", "desc").limit(100).get();
  return snap.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
}

async function getMovieWatchLater(uid, slug) {
  const normalized = normalizeWatchLaterMovie({ slug, title: "check" });
  const snap = await watchLaterCollection(uid).doc(watchLaterMovieId(normalized.slug)).get();
  return snap.exists;
}

async function saveMovieWatchLater(uid, movie) {
  const item = normalizeWatchLaterMovie(movie);
  const ref = watchLaterCollection(uid).doc(watchLaterMovieId(item.slug));
  const existing = await ref.get();
  const savedAt = existing.exists ? (existing.data().savedAt || Date.now()) : Date.now();
  await ref.set({ ...item, savedAt });
  return { ...item, savedAt };
}

async function removeMovieWatchLater(uid, slug) {
  const normalized = normalizeWatchLaterMovie({ slug, title: "check" });
  await watchLaterCollection(uid).doc(watchLaterMovieId(normalized.slug)).delete();
}

function premiumPromoStateRef(uid) {
  return db.collection("users").doc(uid).collection("site_preferences").doc("premium_promotion");
}

async function getPremiumPromoState(uid) {
  const snap = await premiumPromoStateRef(uid).get();
  return snap.exists ? snap.data() : null;
}

async function claimPremiumPromo(uid, now = Date.now()) {
  const ref = premiumPromoStateRef(uid);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const lastShownAt = Number(snap.exists ? snap.data().lastShownAt : 0) || 0;
    if (lastShownAt && now - lastShownAt < 3 * 24 * 60 * 60 * 1000) return false;
    tx.set(ref, { lastShownAt: now }, { merge: true });
    return true;
  });
}

async function markPremiumPromoDismissed(uid, now = Date.now()) {
  await premiumPromoStateRef(uid).set({ lastDismissedAt: now }, { merge: true });
}

const MAX_ALT_USERNAMES = 10;

async function addAltUsername(uid, rawUsername) {
  const username = String(rawUsername || "").trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new Error("Username must be 3-20 characters (letters, numbers, underscore only).");
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  if (username === (profile.username || "").toLowerCase()) throw new Error("That's already your main username.");
  const current = Array.isArray(profile.altUsernames) ? profile.altUsernames : [];
  if (current.includes(username)) throw new Error("That username is already added.");
  if (current.length >= MAX_ALT_USERNAMES) throw new Error(`You can add up to ${MAX_ALT_USERNAMES} extra usernames.`);
  if (!(await isUsernameAvailable(username, uid))) throw new Error("That username is already taken.");
  const updated = [...current, username];
  await db.collection("users").doc(uid).update({ altUsernames: updated });
  return updated;
}

async function removeAltUsername(uid, rawUsername) {
  const username = String(rawUsername || "").trim().toLowerCase();
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  const current = Array.isArray(profile.altUsernames) ? profile.altUsernames : [];
  const updated = current.filter((u) => u !== username);
  await db.collection("users").doc(uid).update({ altUsernames: updated });
  return updated;
}

const PRIVACY_FIELDS = {
  showActiveStatus: (v) => typeof v === "boolean",
  showLastSeen: (v) => typeof v === "boolean",
  lockProfile: (v) => typeof v === "boolean",
  showProfilePhoto: (v) => typeof v === "boolean",
  readReceipts: (v) => typeof v === "boolean",
  followersVisibility: (v) => v === "everyone" || v === "only_me" || v === "friends",
  followingVisibility: (v) => v === "everyone" || v === "only_me" || v === "friends",
};

async function updatePrivacySettings(uid, updates) {
  const data = {};
  for (const key of Object.keys(updates || {})) {
    const validator = PRIVACY_FIELDS[key];
    if (validator && validator(updates[key])) data[key] = updates[key];
  }
  if (Object.keys(data).length === 0) throw new Error("No valid privacy settings provided.");
  await db.collection("users").doc(uid).update(data);
  invalidateUserProfileCache(uid);
  return data;
}

async function updateMessagingSettings(uid, updates) {
  const profile = await getUserProfile(uid);
  if (!profile) throw Object.assign(new Error("Account not found."), { status: 404 });
  const premium = isVerificationActive(profile) || isAdminEmail(profile.email);
  const patch = messagingPatch(profile, updates, premium);
  await db.collection("users").doc(uid).update(patch);
  invalidateUserProfileCache(uid);
  return publicSettings({ ...profile, ...patch }, premium);
}

/* Charges a sender for one chat message and creates the message in the SAME Firestore transaction, so a
   payment can never exist without its message and a message can never exist without its payment.
   The message document id is derived from the sender's client id, so a retry or a double tap finds the
   existing message and is not charged again. */
async function chargeForChatMessage({ senderUid, recipientUid, amount, messageRef, commit }) {
  const cost = Math.floor(Number(amount));
  if (!Number.isInteger(cost) || cost < 1) throw Object.assign(new Error("Invalid message charge."), { status: 400, code: "chat/bad_charge_amount" });
  const senderRef = db.collection("users").doc(senderUid);
  const recipientRef = db.collection("users").doc(recipientUid);
  let balanceAfter = 0;
  let duplicate = false;
  await db.runTransaction(async (tx) => {
    duplicate = false;
    const [senderSnap, recipientSnap, messageSnap] = await Promise.all([tx.get(senderRef), tx.get(recipientRef), tx.get(messageRef)]);
    if (messageSnap.exists) { duplicate = true; return; }
    if (!senderSnap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
    if (!recipientSnap.exists) throw Object.assign(new Error("User not found."), { status: 404 });
    const senderData = senderSnap.data();
    const recipientData = recipientSnap.data();
    if (coinLedgerMismatch(senderData)) {
      throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409, code: "coins/ledger-mismatch" });
    }
    assertCoinsAllowed(senderData);
    const balance = senderData.coinBalance || 0;
    if (balance < cost) {
      throw Object.assign(new Error(`You need ${cost} coins to send this message. You have ${balance}.`), { status: 402, code: "coins/insufficient", need: cost, have: balance });
    }
    balanceAfter = balance - cost;
    const senderLedger = appendCoinLedger(tx, senderRef, senderData, -cost, "chat_message_fee", { toUid: recipientUid, messageId: messageRef.id });
    const recipientLedger = appendCoinLedger(tx, recipientRef, recipientData, cost, "chat_message_income", { fromUid: senderUid, messageId: messageRef.id });
    tx.update(senderRef, { coinBalance: admin.firestore.FieldValue.increment(-cost), ...senderLedger });
    tx.update(recipientRef, { coinBalance: admin.firestore.FieldValue.increment(cost), ...recipientLedger });
    commit(tx);
  });
  if (!duplicate) {
    invalidateUserProfileCache(senderUid);
    invalidateUserProfileCache(recipientUid);
  }
  return { duplicate, spent: duplicate ? 0 : cost, balance: duplicate ? null : balanceAfter };
}

const MAX_WATCH_SYNC_SECONDS = 300;

async function getWatchSeconds(uid) {
  const profile = await getUserProfile(uid);
  return Math.max(0, Math.floor(profile?.watchSeconds || 0));
}

async function addWatchSeconds(uid, deltaSeconds) {
  const delta = Math.max(0, Math.min(MAX_WATCH_SYNC_SECONDS, Math.floor(Number(deltaSeconds) || 0)));
  if (delta === 0) return getWatchSeconds(uid);
  const ref = db.collection("users").doc(uid);
  await ref.set({ watchSeconds: admin.firestore.FieldValue.increment(delta) }, { merge: true });
  const snap = await ref.get();
  return Math.max(0, Math.floor(snap.data()?.watchSeconds || 0));
}

async function seedWatchSecondsIfEmpty(uid, seedSeconds) {
  const seed = Math.max(0, Math.floor(Number(seedSeconds) || 0));
  const profile = await getUserProfile(uid);
  if (profile && (profile.watchSeconds === undefined || profile.watchSeconds === null)) {
    await db.collection("users").doc(uid).set({ watchSeconds: seed }, { merge: true });
    return seed;
  }
  return Math.max(0, Math.floor(profile?.watchSeconds || 0));
}

async function markEmailVerified(uid) {
  await auth.updateUser(uid, { emailVerified: true });
  await db.collection("users").doc(uid).update({
    emailVerified: true,
    emailVerificationSource: "otp",
    emailVerifiedAt: Date.now(),
  });
}

async function isEmailVerifiedForUser(uid, profile = null) {
  if (!uid) return false;
  const currentProfile = profile || await getUserProfile(uid, 0);
  const profileEmail = String(currentProfile?.email || "").trim().toLowerCase();
  if (!profileEmail) return false;
  const provider = String(currentProfile?.provider || "").trim().toLowerCase();
  const verificationSource = String(currentProfile?.emailVerificationSource || "").trim().toLowerCase();
  if (["google", "github"].includes(provider) && !["otp", "google", "github"].includes(verificationSource)) return false;
  const account = await auth.getUser(uid);
  const authEmail = String(account?.email || "").trim().toLowerCase();
  const verified = account?.emailVerified === true && authEmail === profileEmail;
  if (verified && currentProfile.emailVerified !== true) {
    db.collection("users").doc(uid).set({ emailVerified: true }, { merge: true }).catch(() => {});
  }
  return verified;
}

function maskEmailAddress(email) {
  const [local, domain] = String(email || "").trim().split("@");
  if (!local || !domain) return "";
  return `${local.slice(0, 1)}${"•".repeat(Math.min(6, Math.max(3, local.length - 1)))}@${domain}`;
}

async function ensureGoogleUserProfile(decodedToken) {
  const uid = decodedToken.uid;
  const existing = await getUserProfile(uid);
  const email = normalizeEmail(decodedToken.email);
  const verifiedEmail = getVerifiedGoogleEmail(decodedToken);
  if (existing) {
    const authUser = await auth.getUser(uid);
    const authEmail = normalizeEmail(authUser.email);
    const profileEmail = normalizeEmail(existing.email);
    const matchesGoogleEmail = !!email && authEmail === email && (!profileEmail || profileEmail === email);
    const hasTrustedVerification = existing.emailVerificationSource === "otp"
      || existing.emailVerificationSource === "github"
      || existing.emailVerificationSource === "google";
    if (matchesGoogleEmail && !hasTrustedVerification) {
      const emailVerified = verifiedEmail === email;
      if (authUser.emailVerified !== emailVerified) await auth.updateUser(uid, { emailVerified });
      const patch = { email, emailVerified };
      if (emailVerified) {
        patch.emailVerificationSource = "google";
        patch.emailVerifiedAt = Date.now();
      } else {
        patch.emailVerificationSource = "";
        patch.emailVerifiedAt = 0;
      }
      await db.collection("users").doc(uid).set(patch, { merge: true });
      return { ...existing, ...patch, isNew: false };
    }
    if (!profileEmail && email && authEmail === email) {
      const emailVerified = verifiedEmail === email;
      if (authUser.emailVerified !== emailVerified) await auth.updateUser(uid, { emailVerified });
      const patch = {
        email,
        emailVerified,
        emailVerificationSource: emailVerified ? "google" : "",
        emailVerifiedAt: emailVerified ? Date.now() : 0,
      };
      await db.collection("users").doc(uid).set(patch, { merge: true });
      return { ...existing, ...patch, isNew: false };
    }
    return { ...existing, isNew: false };
  }
  const [firstName, ...rest] = String(decodedToken.name || email || "ES Teams User").split(" ");
  const username = await generateUniqueUsername(firstName || email.split("@")[0] || "user");
  const referralCode = await generateReferralCode();
  const profile = {
    firstName: firstName || "",
    lastName: rest.join(" ") || "",
    email,
    username,
    provider: "google",
    photoURL: decodedToken.picture || null,
    emailVerified: verifiedEmail === email && !!email,
    ...(verifiedEmail === email && email ? { emailVerificationSource: "google", emailVerifiedAt: Date.now() } : {}),
    followersCount: 0,
    followingCount: 0,
    likesCount: 0,
    createdAt: Date.now(),
    referralCode,
  };
  await db.collection("users").doc(uid).set(profile);
  await autoFollowAdmin(uid, profile.email);
  return { ...profile, isNew: true };
}

function verifyTelegramLoginPayload(data, botToken) {
  if (!botToken || !data || !data.hash || !data.id) return false;
  const { hash, ...rest } = data;
  const checkString = Object.keys(rest)
    .sort()
    .map((k) => `${k}=${rest[k]}`)
    .join("\n");
  const secret = crypto.createHash("sha256").update(botToken).digest();
  const computedHash = crypto.createHmac("sha256", secret).update(checkString).digest("hex");
  if (computedHash.length !== hash.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(computedHash), Buffer.from(hash))) return false;
  const authAge = Date.now() / 1000 - Number(data.auth_date || 0);
  if (!(authAge >= 0) || authAge > 86400) return false;
  return true;
}

function base64UrlToBuffer(b64url) {
  const b64 = String(b64url).replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  return Buffer.from(b64 + pad, "base64");
}

let telegramJwksCache = null;
let telegramJwksFetchedAt = 0;

async function getTelegramJwks() {
  if (telegramJwksCache && Date.now() - telegramJwksFetchedAt < 3600_000) return telegramJwksCache;
  const res = await fetch("https://oauth.telegram.org/.well-known/jwks.json");
  if (!res.ok) throw new Error("Could not fetch Telegram's signing keys.");
  const data = await res.json();
  telegramJwksCache = data.keys || [];
  telegramJwksFetchedAt = Date.now();
  return telegramJwksCache;
}

const TELEGRAM_JWT_ALGS = {
  RS256: { import: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, verify: { name: "RSASSA-PKCS1-v1_5" } },
  ES256: { import: { name: "ECDSA", namedCurve: "P-256" }, verify: { name: "ECDSA", hash: "SHA-256" } },
};

async function verifyTelegramIdToken(idToken, expectedBotId) {
  try {
    const parts = String(idToken).split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlToBuffer(headerB64).toString("utf8"));
    const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString("utf8"));
    const algSpec = TELEGRAM_JWT_ALGS[header.alg];
    if (!algSpec) return null;

    const keys = await getTelegramJwks();
    const jwk = keys.find((k) => k.kid === header.kid) || keys.find((k) => k.alg === header.alg);
    if (!jwk) return null;

    const publicKey = await crypto.webcrypto.subtle.importKey("jwk", jwk, algSpec.import, false, ["verify"]);
    const signedData = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");
    const signature = base64UrlToBuffer(sigB64);
    const valid = await crypto.webcrypto.subtle.verify(algSpec.verify, publicKey, signature, signedData);
    if (!valid) return null;

    if (payload.iss !== "https://oauth.telegram.org") return null;
    if (String(payload.aud) !== String(expectedBotId)) return null;
    if (!payload.exp || Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

async function findUserByTelegramId(telegramId) {
  const snap = await db.collection("users").where("telegramId", "==", String(telegramId)).limit(1).get();
  if (snap.empty) return null;
  return { uid: snap.docs[0].id, ...snap.docs[0].data() };
}

async function createOrGetTelegramUser({ id, first_name, last_name, username, photo_url }) {
  const telegramId = String(id);
  const existing = await findUserByTelegramId(telegramId);
  if (existing) return { uid: existing.uid, isNew: false };

  const uid = `tg_${telegramId}`;
  const displayName = [first_name, last_name].filter(Boolean).join(" ") || username || "Telegram User";
  try {
    await auth.createUser({ uid, displayName });
  } catch (err) {
    if (err.code !== "auth/uid-already-exists") throw err;
  }

  const uniqueUsername = await generateUniqueUsername(username || first_name || "user");
  const referralCode = await generateReferralCode();
  const profile = {
    firstName: first_name || "",
    lastName: last_name || "",
    username: uniqueUsername,
    provider: "telegram",
    telegramId,
    telegramUsername: username || "",
    photoURL: photo_url || null,
    emailVerified: false,
    followersCount: 0,
    followingCount: 0,
    likesCount: 0,
    createdAt: Date.now(),
    referralCode,
  };
  await db.collection("users").doc(uid).set(profile, { merge: true });
  await autoFollowAdmin(uid, null);
  return { uid, isNew: true };
}

async function saveTelegramOAuthState(state, codeVerifier) {
  await db.collection("telegram_oauth_state").doc(state).set({
    codeVerifier,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
}

async function consumeTelegramOAuthState(state) {
  const ref = db.collection("telegram_oauth_state").doc(state);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const { codeVerifier, expiresAt } = snap.data();
  await ref.delete();
  if (Date.now() > expiresAt) return null;
  return codeVerifier;
}

async function saveGithubOAuthState(state) {
  await db.collection("github_oauth_state").doc(state).set({
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
}

async function consumeGithubOAuthState(state) {
  const ref = db.collection("github_oauth_state").doc(state);
  const snap = await ref.get();
  if (!snap.exists) return false;
  const { expiresAt } = snap.data();
  await ref.delete();
  return Date.now() <= expiresAt;
}

async function findUserByGithubId(githubId) {
  const snap = await db.collection("users").where("githubId", "==", String(githubId)).limit(1).get();
  if (snap.empty) return null;
  return { uid: snap.docs[0].id, ...snap.docs[0].data() };
}

async function createOrGetGithubUser({ id, login, name, verifiedEmail, avatar_url }) {
  const githubId = String(id);
  const existing = await findUserByGithubId(githubId);
  verifiedEmail = normalizeEmail(verifiedEmail);
  if (existing) {
    const profileEmail = normalizeEmail(existing.email);
    const authUser = await auth.getUser(existing.uid);
    const authEmail = normalizeEmail(authUser.email);
    const trustedSource = ["otp", "google", "github"].includes(existing.emailVerificationSource);
    if (existing.provider === "github" && profileEmail && authEmail === profileEmail && !trustedSource) {
      const emailVerified = verifiedEmail === profileEmail;
      if (authUser.emailVerified !== emailVerified) await auth.updateUser(existing.uid, { emailVerified });
      const patch = { emailVerified };
      if (emailVerified) {
        patch.emailVerificationSource = "github";
        patch.emailVerifiedAt = Date.now();
      } else {
        patch.emailVerificationSource = "";
        patch.emailVerifiedAt = 0;
      }
      await db.collection("users").doc(existing.uid).set(patch, { merge: true });
    }
    return { uid: existing.uid, isNew: false };
  }

  const uid = `gh_${githubId}`;
  const displayName = name || login || "GitHub User";
  try {
    await auth.createUser({ uid, displayName, email: verifiedEmail || undefined, emailVerified: !!verifiedEmail });
  } catch (err) {
    if (err.code !== "auth/uid-already-exists") throw err;
  }

  const uniqueUsername = await generateUniqueUsername(login || name || "user");
  const referralCode = await generateReferralCode();
  const profile = {
    firstName: name || login || "",
    lastName: "",
    email: verifiedEmail || "",
    username: uniqueUsername,
    provider: "github",
    githubId,
    githubLogin: login || "",
    githubLoginLower: (login || "").toLowerCase(),
    photoURL: avatar_url || null,
    emailVerified: !!verifiedEmail,
    ...(verifiedEmail ? { emailVerificationSource: "github", emailVerifiedAt: Date.now() } : {}),
    followersCount: 0,
    followingCount: 0,
    likesCount: 0,
    createdAt: Date.now(),
    referralCode,
  };
  await db.collection("users").doc(uid).set(profile, { merge: true });
  await autoFollowAdmin(uid, email || null);
  return { uid, isNew: true };
}

function hashApiKey(rawKey) {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

function currentUsageMonth() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function getAccountApiUsage(uid, monthlyLimit) {
  const nowMonth = currentUsageMonth();
  const snap = await db.collection("apiUsage").doc(uid).get();
  const data = snap.exists ? snap.data() : null;
  const requestsThisMonth = data && data.usageMonth === nowMonth ? (data.requestsThisMonth || 0) : 0;
  return { requestsThisMonth, monthlyLimit };
}

async function checkAndIncrementAccountApiUsage(uid, monthlyLimit) {
  const nowMonth = currentUsageMonth();
  const ref = db.collection("apiUsage").doc(uid);
  const snap = await ref.get();
  const data = snap.exists ? snap.data() : null;
  const current = data && data.usageMonth === nowMonth ? (data.requestsThisMonth || 0) : 0;
  if (current >= monthlyLimit) {
    return { allowed: false, requestsThisMonth: current, monthlyLimit };
  }
  const requestsThisMonth = current + 1;
  await ref.set({ uid, requestsThisMonth, usageMonth: nowMonth }, { merge: true });
  return { allowed: true, requestsThisMonth, monthlyLimit };
}

function currentUsageDay() {
  return new Date().toISOString().slice(0, 10);
}

async function checkAndIncrementDailyLimit(key, limit) {
  const today = currentUsageDay();
  const docId = crypto.createHash("sha256").update(key).digest("hex");
  const ref = db.collection("dailyLimits").doc(docId);
  const snap = await ref.get();
  const data = snap.exists ? snap.data() : null;
  const current = data && data.day === today ? (data.count || 0) : 0;
  if (current >= limit) {
    return { allowed: false, count: current, limit };
  }
  const count = current + 1;
  await ref.set({ day: today, count, updatedAt: Date.now() }, { merge: true });
  return { allowed: true, count, limit };
}

async function releaseDailyLimit(key) {
  try {
    const today = currentUsageDay();
    const docId = crypto.createHash("sha256").update(key).digest("hex");
    const ref = db.collection("dailyLimits").doc(docId);
    const snap = await ref.get();
    const data = snap.exists ? snap.data() : null;
    if (data && data.day === today && (data.count || 0) > 0) await ref.set({ count: data.count - 1, updatedAt: Date.now() }, { merge: true });
  } catch { /* the quota is a convenience, never block a refund on it */ }
}

async function createApiKey(uid, label) {
  const rawKey = "estv_" + crypto.randomBytes(24).toString("hex");
  const keyHash = hashApiKey(rawKey);
  await db.collection("apiKeys").doc(keyHash).set({
    uid,
    label: (label || "").slice(0, 60) || "Unnamed key",
    last4: rawKey.slice(-4),
    createdAt: Date.now(),
    lastUsedAt: null,
    revoked: false,
  });
  return { id: keyHash, rawKey };
}

async function listApiKeysForUser(uid) {
  const q = await db.collection("apiKeys").where("uid", "==", uid).get();
  return q.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((k) => !k.revoked)
    .sort((a, b) => b.createdAt - a.createdAt);
}

async function revokeApiKey(uid, keyId) {
  const ref = db.collection("apiKeys").doc(keyId);
  const snap = await ref.get();
  if (!snap.exists || snap.data().uid !== uid) throw new Error("Key not found.");
  await ref.update({ revoked: true });
  devApiKeyCache.delete(keyId);
}

async function findApiKeyByRawKey(rawKey) {
  if (!rawKey || typeof rawKey !== "string") return null;
  const keyHash = hashApiKey(rawKey);
  const ref = db.collection("apiKeys").doc(keyHash);
  const snap = await ref.get();
  if (!snap.exists || snap.data().revoked) return null;
  ref.update({ lastUsedAt: Date.now() }).catch(() => {});
  return { id: snap.id, uid: snap.data().uid };
}

async function getApiKeyOwnerUid(keyId) {
  if (!keyId) return null;
  const snap = await db.collection("apiKeys").doc(keyId).get();
  return snap.exists ? snap.data().uid : null;
}

const DEV_API_PLAN_DAYS = 30;
const CODING_PLAN_DAYS = 30;

const DEV_API_PLANS = {
  free: { name: "Free", apiKeys: 1, requestsPerSecond: 6, monthlyRequests: 100, noAds: false, customAdsLink: false, priceNgn: 0 },
  starter: { name: "Starter", apiKeys: 3, requestsPerSecond: 50, monthlyRequests: 500, noAds: false, customAdsLink: false, priceNgn: 0 },
  standard: { name: "Standard", apiKeys: 5, requestsPerSecond: 100, monthlyRequests: 1000, noAds: false, customAdsLink: false, priceNgn: 7500 },
  pro: { name: "Pro", apiKeys: 10, requestsPerSecond: 200, monthlyRequests: 2500, noAds: true, customAdsLink: false, priceNgn: 13500 },
  max: { name: "Max", apiKeys: 15, requestsPerSecond: 250, monthlyRequests: 5000, noAds: true, customAdsLink: true, priceNgn: 20500 },
};

const PURCHASABLE_DEV_API_PLANS = ["standard", "pro", "max"];

function getEffectiveDevApiPlan(data) {
  if (isAdminEmail(data && data.email)) return "max";
  if (!data) return "free";
  if (data.devApiPlanPaid && DEV_API_PLANS[data.devApiPlanPaid] && data.devApiPlanExpiresAt && Date.now() < data.devApiPlanExpiresAt) {
    return data.devApiPlanPaid;
  }
  if (isVerificationActive(data)) return "starter";
  return "free";
}

function getDevApiPlanConfig(data) {
  return DEV_API_PLANS[getEffectiveDevApiPlan(data)];
}

async function createDevApiPlanPayment(uid, reference, amountKobo, plan) {
  await db.collection("devApiPlanPayments").doc(reference).set({
    uid,
    plan,
    amountKobo,
    status: "pending",
    createdAt: Date.now(),
  });
}

async function getDevApiPlanPayment(reference) {
  const snap = await db.collection("devApiPlanPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}

const PAYMENT_CLAIM_STALE_MS = 5 * 60 * 1000;

async function claimPendingPayment(ref, paystackData) {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { notOurs: true };
    const record = snap.data();
    if (record.status === "success") return { alreadyProcessed: true, uid: record.uid };
    if (record.status === "needs_refund") return { alreadyProcessed: true, uid: record.uid };
    if (record.status === "claimed") {
      const fresh = record.claimedAt && Date.now() - record.claimedAt < PAYMENT_CLAIM_STALE_MS;
      if (fresh) return { inProgress: true };
    }
    const currency = String(paystackData.currency || "").toUpperCase();
    if (paystackData.status !== "success" || currency !== "NGN" || paystackData.amount < record.amountKobo) {
      tx.update(ref, { status: "failed", failedAt: Date.now() });
      return { failed: true };
    }
    tx.update(ref, { status: "claimed", claimedAt: Date.now() });
    return { claimed: true, record };
  });
}

async function finalizeDevApiPlanPayment(reference, paystackData) {
  const ref = db.collection("devApiPlanPayments").doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.inProgress) return { alreadyProcessed: true };
  if (claim.failed) throw new Error("Payment was not successful.");

  const record = claim.record;
  const expiresAt = Date.now() + DEV_API_PLAN_DAYS * 24 * 60 * 60 * 1000;
  await db.collection("users").doc(record.uid).update({
    devApiPlanPaid: record.plan,
    devApiPlanPurchasedAt: Date.now(),
    devApiPlanExpiresAt: expiresAt,
  });
  await ref.update({ status: "success", confirmedAt: Date.now() });
  await saveBillingAuthorization(record.uid, paystackData);
  const planName = DEV_API_PLANS[record.plan]?.name || record.plan;
  await addNotification(record.uid, "dev_api_plan", `Your ${planName} Developer API plan is now active`, { plan: record.plan, expiresAt });
  await creditReferralCommission(record.uid, record.amountKobo / 100, "Developer API plan purchase");

  return { alreadyProcessed: false, uid: record.uid, plan: record.plan, expiresAt };
}

async function setDevApiCustomAdsUrl(uid, url) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  if (!getDevApiPlanConfig(profile).customAdsLink) throw new Error("The custom ads link is a Max plan feature.");
  const trimmed = String(url || "").trim();
  if (!trimmed) {
    await db.collection("users").doc(uid).update({ devApiCustomAdsUrl: admin.firestore.FieldValue.delete() });
    return { devApiCustomAdsUrl: null };
  }
  if (!/^https:\/\/[^\s"'<>]{3,300}$/i.test(trimmed)) throw new Error("Enter a valid https:// URL, without spaces or quote characters.");
  await db.collection("users").doc(uid).update({ devApiCustomAdsUrl: trimmed });
  return { devApiCustomAdsUrl: trimmed };
}

const MOVIE_API_PLANS = {
  free: { name: "Free", apiKeys: 1, dailyRequests: 10, weeklyRequests: 50, monthlyRequests: 100, noAds: false, customAdsName: false, customAdsLink: false, priceNgn: 0 },
  starter: { name: "Starter", apiKeys: 3, dailyRequests: 50, weeklyRequests: 250, monthlyRequests: 500, noAds: false, customAdsName: false, customAdsLink: false, priceNgn: 0 },
  standard: { name: "Standard", apiKeys: 5, dailyRequests: 100, weeklyRequests: 500, monthlyRequests: 1000, noAds: true, customAdsName: false, customAdsLink: false, priceNgn: 7500 },
  pro: { name: "Pro", apiKeys: 10, dailyRequests: 300, weeklyRequests: 1300, monthlyRequests: 2300, noAds: true, customAdsName: true, customAdsLink: false, priceNgn: 13500 },
  max: { name: "Max", apiKeys: 15, dailyRequests: 500, weeklyRequests: 2500, monthlyRequests: 5000, noAds: true, customAdsName: true, customAdsLink: true, priceNgn: 20500 },
};
const PURCHASABLE_MOVIE_API_PLANS = ["standard", "pro", "max"];
function getEffectiveMovieApiPlan(data) {
  if (isAdminEmail(data && data.email)) return "max";
  if (!data) return "free";
  if (isBusinessActive(data)) return "max";
  if (data.movieApiPlanGranted && MOVIE_API_PLANS[data.movieApiPlanGranted] && data.movieApiPlanGrantExpiresAt && Date.now() < data.movieApiPlanGrantExpiresAt) return data.movieApiPlanGranted;
  if (data.movieApiPlanPaid && MOVIE_API_PLANS[data.movieApiPlanPaid] && data.movieApiPlanExpiresAt && Date.now() < data.movieApiPlanExpiresAt) return data.movieApiPlanPaid;
  if (isVerificationActive(data)) return "starter";
  return "free";
}
function getEffectiveCodingPlan(data) {
  return resolveCodingPlanForProfile(data || {}, {
    admin: isAdminEmail(data && data.email),
    verifiedActive: isVerificationActive(data),
  });
}
function getMovieApiPlanConfig(data) { return MOVIE_API_PLANS[getEffectiveMovieApiPlan(data)]; }
async function createMovieApiPlanPayment(uid, reference, amountKobo, plan) {
  await db.collection("movieApiPlanPayments").doc(reference).set({ uid, plan, amountKobo, status: "pending", createdAt: Date.now() });
}
async function getMovieApiPlanPayment(reference) {
  const snap = await db.collection("movieApiPlanPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}
async function finalizeMovieApiPlanPayment(reference, paystackData) {
  const ref = db.collection("movieApiPlanPayments").doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.inProgress) return { alreadyProcessed: true };
  if (claim.failed) throw new Error("Payment was not successful.");
  const record = claim.record;
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
  await db.collection("users").doc(record.uid).update({ movieApiPlanPaid: record.plan, movieApiPlanPurchasedAt: Date.now(), movieApiPlanExpiresAt: expiresAt });
  await ref.update({ status: "success", confirmedAt: Date.now() });
  await saveBillingAuthorization(record.uid, paystackData);
  const planName = MOVIE_API_PLANS[record.plan]?.name || record.plan;
  await addNotification(record.uid, "movie_api_plan", `Your ${planName} Movie API plan is now active`, { plan: record.plan, expiresAt });
  await creditReferralCommission(record.uid, record.amountKobo / 100, "Movie API plan purchase");
  return { alreadyProcessed: false, uid: record.uid, plan: record.plan, expiresAt };
}
async function createCodingPlanPayment(uid, reference, amountKobo, plan) {
  await db.collection("codingPlanPayments").doc(reference).set({ uid, plan, amountKobo, status: "pending", createdAt: Date.now() });
}
async function getCodingPlanPayment(reference) {
  const snap = await db.collection("codingPlanPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}
async function finalizeCodingPlanPayment(reference, paystackData) {
  const ref = db.collection("codingPlanPayments").doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.inProgress) return { alreadyProcessed: true };
  if (claim.failed) throw new Error("Payment was not successful.");

  const record = claim.record;
  if (!CODING_PURCHASABLE_PLAN_KEYS.includes(record.plan)) {
    await ref.update({ status: "failed", failedAt: Date.now() });
    throw new Error("COD\\NG plan payment has an invalid plan.");
  }
  const expiresAt = Date.now() + CODING_PLAN_DAYS * 24 * 60 * 60 * 1000;
  await db.collection("users").doc(record.uid).update({
    codingPlanPaid: record.plan,
    codingPlanPurchasedAt: Date.now(),
    codingPlanExpiresAt: expiresAt,
  });
  await ref.update({ status: "success", confirmedAt: Date.now() });
  await saveBillingAuthorization(record.uid, paystackData);
  const planName = CODING_PLAN_DEFS[record.plan]?.name || record.plan;
  await addNotification(record.uid, "coding_plan", `Your ${planName} COD\\NG plan is now active`, { plan: record.plan, expiresAt });
  await creditReferralCommission(record.uid, record.amountKobo / 100, "COD\\NG plan purchase");
  return { alreadyProcessed: false, uid: record.uid, plan: record.plan, expiresAt };
}
async function createMovieApiKey(uid, label) {
  const rawKey = "estv_movie_" + crypto.randomBytes(24).toString("hex");
  const keyHash = hashApiKey(rawKey);
  await db.collection("movieApiKeys").doc(keyHash).set({ uid, label: (label || "").slice(0, 60) || "Unnamed key", last4: rawKey.slice(-4), createdAt: Date.now(), lastUsedAt: null, revoked: false });
  return { id: keyHash, rawKey };
}
async function listMovieApiKeysForUser(uid) {
  const q = await db.collection("movieApiKeys").where("uid", "==", uid).get();
  return q.docs.map((d) => ({ id: d.id, ...d.data() })).filter((k) => !k.revoked).sort((a, b) => b.createdAt - a.createdAt);
}
async function revokeMovieApiKey(uid, keyId) {
  const ref = db.collection("movieApiKeys").doc(keyId); const snap = await ref.get();
  if (!snap.exists || snap.data().uid !== uid) throw new Error("Key not found.");
  await ref.update({ revoked: true });
  devApiKeyCache.delete(keyId);
}
async function findMovieApiKeyByRawKey(rawKey) {
  if (!rawKey || typeof rawKey !== "string") return null;
  const ref = db.collection("movieApiKeys").doc(hashApiKey(rawKey)); const snap = await ref.get();
  if (!snap.exists || snap.data().revoked) return null;
  ref.update({ lastUsedAt: Date.now() }).catch(() => {});
  return { id: snap.id, uid: snap.data().uid };
}
function movieApiPeriodKeys(now = new Date()) {
  const date = new Date(now); const day = date.toISOString().slice(0, 10);
  const year = date.getUTCFullYear(); const weekStart = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()));
  const weekday = weekStart.getUTCDay() || 7; weekStart.setUTCDate(weekStart.getUTCDate() - weekday + 1);
  return { day, week: weekStart.toISOString().slice(0, 10), month: `${year}-${String(date.getUTCMonth() + 1).padStart(2, "0")}` };
}
async function getMovieApiUsage(uid, limits, bonusRequests = 0) {
  const keys = movieApiPeriodKeys(); const snap = await db.collection("movieApiUsage").doc(uid).get(); const data = snap.exists ? snap.data() : {};
  return { dailyRequests: data.dayKey === keys.day ? (data.dailyRequests || 0) : 0, weeklyRequests: data.weekKey === keys.week ? (data.weeklyRequests || 0) : 0, monthlyRequests: data.monthKey === keys.month ? (data.monthlyRequests || 0) : 0, dailyRequestsLimit: limits.dailyRequests, weeklyRequestsLimit: limits.weeklyRequests, monthlyRequestsLimit: limits.monthlyRequests + bonusRequests, bonusRequests };
}
async function checkAndIncrementMovieApiUsage(uid, limits, bonusRequests = 0, { enforceQuota = true } = {}) {
  const keys = movieApiPeriodKeys(); const ref = db.collection("movieApiUsage").doc(uid);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref); const data = snap.exists ? snap.data() : {};
    const dailyRequests = data.dayKey === keys.day ? (data.dailyRequests || 0) : 0;
    const weeklyRequests = data.weekKey === keys.week ? (data.weeklyRequests || 0) : 0;
    const monthlyRequests = data.monthKey === keys.month ? (data.monthlyRequests || 0) : 0;
    const quota = getMovieApiQuotaStatus({ dailyRequests, weeklyRequests, monthlyRequests }, limits, bonusRequests);
    if (enforceQuota && !quota.allowed) return quota;
    const next = { uid, dayKey: keys.day, weekKey: keys.week, monthKey: keys.month, dailyRequests: dailyRequests + 1, weeklyRequests: weeklyRequests + 1, monthlyRequests: monthlyRequests + 1, updatedAt: Date.now() };
    tx.set(ref, next, { merge: true });
    return { ...quota, ...next, allowed: true };
  });
}
async function setMovieApiCustomAds(uid, { name, url }) {
  const profile = await getUserProfile(uid); if (!profile) throw new Error("Account not found.");
  const plan = getMovieApiPlanConfig(profile); if (!plan.customAdsName && !plan.customAdsLink) throw new Error("Custom ads are a Pro or Max plan feature.");
  const data = {};
  if (plan.customAdsName) data.movieApiCustomAdsName = String(name || "").trim().slice(0, 80) || admin.firestore.FieldValue.delete();
  if (plan.customAdsLink) {
    const trimmed = String(url || "").trim();
    if (trimmed && !/^https:\/\/[^\s"'<>]{3,300}$/i.test(trimmed)) throw new Error("Enter a valid https:// URL, without spaces or quote characters.");
    data.movieApiCustomAdsUrl = trimmed || admin.firestore.FieldValue.delete();
  }
  await db.collection("users").doc(uid).update(data);
  return { movieApiCustomAdsName: data.movieApiCustomAdsName || null, movieApiCustomAdsUrl: data.movieApiCustomAdsUrl || null };
}

async function createDevApiKey(uid, label) {
  const rawKey = "estv_" + crypto.randomBytes(24).toString("hex");
  const keyHash = hashApiKey(rawKey);
  await db.collection("devApiKeys").doc(keyHash).set({
    uid,
    label: (label || "").slice(0, 60) || "Unnamed key",
    last4: rawKey.slice(-4),
    createdAt: Date.now(),
    lastUsedAt: null,
    revoked: false,
  });
  return { id: keyHash, rawKey };
}

async function listDevApiKeysForUser(uid) {
  const q = await db.collection("devApiKeys").where("uid", "==", uid).get();
  return q.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((k) => !k.revoked)
    .sort((a, b) => b.createdAt - a.createdAt);
}

async function revokeDevApiKey(uid, keyId) {
  const ref = db.collection("devApiKeys").doc(keyId);
  const snap = await ref.get();
  if (!snap.exists || snap.data().uid !== uid) throw new Error("Key not found.");
  await ref.update({ revoked: true });
  devApiKeyCache.delete(keyId);
}

/* Key lookups are cached briefly so a busy developer does not cost a Firestore read per request.
   Revoking a key clears its entry immediately; invalid keys are remembered for a short time so
   guessing attempts do not turn into Firestore reads. */
const DEV_API_KEY_CACHE_TTL_MS = 60 * 1000;
const DEV_API_KEY_MISS_TTL_MS = 30 * 1000;
const DEV_API_KEY_CACHE_MAX = 2000;
const DEV_API_KEY_TOUCH_INTERVAL_MS = 10 * 60 * 1000;
const devApiKeyCache = new Map();

function devApiKeyCacheSet(keyHash, value, ttlMs) {
  if (devApiKeyCache.size >= DEV_API_KEY_CACHE_MAX) devApiKeyCache.delete(devApiKeyCache.keys().next().value);
  devApiKeyCache.set(keyHash, { value, expires: Date.now() + ttlMs });
}

async function findDevApiKeyByRawKey(rawKey) {
  if (!rawKey || typeof rawKey !== "string") return null;
  const keyHash = hashApiKey(rawKey);
  const cached = devApiKeyCache.get(keyHash);
  if (cached && cached.expires > Date.now()) return cached.value;
  const ref = db.collection("devApiKeys").doc(keyHash);
  const snap = await ref.get();
  if (!snap.exists || snap.data().revoked) {
    devApiKeyCacheSet(keyHash, null, DEV_API_KEY_MISS_TTL_MS);
    return null;
  }
  const data = snap.data();
  if (!data.lastUsedAt || Date.now() - data.lastUsedAt > DEV_API_KEY_TOUCH_INTERVAL_MS) {
    ref.update({ lastUsedAt: Date.now() }).catch(() => {});
  }
  const value = { id: snap.id, uid: data.uid };
  devApiKeyCacheSet(keyHash, value, DEV_API_KEY_CACHE_TTL_MS);
  return value;
}

async function getAccountDevApiUsage(uid, monthlyLimit) {
  const nowMonth = currentUsageMonth();
  const snap = await db.collection("devApiUsage").doc(uid).get();
  const data = snap.exists ? snap.data() : null;
  const requestsThisMonth = data && data.usageMonth === nowMonth ? (data.requestsThisMonth || 0) : 0;
  return { requestsThisMonth, monthlyLimit };
}

async function checkAndIncrementAccountDevApiUsage(uid, monthlyLimit, { enforceQuota = true } = {}) {
  const nowMonth = currentUsageMonth();
  const ref = db.collection("devApiUsage").doc(uid);
  const snap = await ref.get();
  const data = snap.exists ? snap.data() : null;
  const current = data && data.usageMonth === nowMonth ? (data.requestsThisMonth || 0) : 0;
  if (enforceQuota && current >= monthlyLimit) {
    return { allowed: false, requestsThisMonth: current, monthlyLimit };
  }
  const requestsThisMonth = current + 1;
  await ref.set({ uid, requestsThisMonth, usageMonth: nowMonth }, { merge: true });
  return { allowed: true, requestsThisMonth, monthlyLimit };
}

const MAX_ISSUED_LINKS_PER_ACCOUNT = 50;

async function recordIssuedStreamLink(uid, entry) {
  await db.collection("issuedStreamLinks").add({ uid, ...entry });
  db.collection("issuedStreamLinks").where("uid", "==", uid).get().then((snap) => {
    const docs = snap.docs
      .map((d) => ({ ref: d.ref, createdAt: d.data().createdAt || 0 }))
      .sort((a, b) => b.createdAt - a.createdAt);
    docs.slice(MAX_ISSUED_LINKS_PER_ACCOUNT).forEach((d) => d.ref.delete().catch(() => {}));
  }).catch(() => {});
}

async function getIssuedStreamLinks(uid) {
  const snap = await db.collection("issuedStreamLinks").where("uid", "==", uid).get();
  return snap.docs
    .map((d) => d.data())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_ISSUED_LINKS_PER_ACCOUNT);
}

async function issueResetToken(uid) {
  const token = crypto.randomBytes(24).toString("hex");
  await db.collection("reset_tokens").doc(token).set({
    uid,
    expiresAt: Date.now() + RESET_TOKEN_TTL_MS,
  });
  return token;
}

async function consumeResetToken(token) {
  const ref = db.collection("reset_tokens").doc(token);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const data = snap.data();
  await ref.delete();
  if (Date.now() > data.expiresAt) return null;
  return data.uid;
}

const SESSION_SIGNING_KEY = (() => {
  const explicit = process.env.SESSION_SECRET;
  if (explicit) return crypto.createHash("sha256").update(`session-v1:${explicit}`).digest();
  const fallback = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!fallback) throw new Error("Set SESSION_SECRET so session cookies can be signed.");
  return crypto.createHash("sha256").update(`session-v1:${fallback}`).digest();
})();

const LEGACY_SESSION_ID = /^[a-f0-9]{64}$/;

function signSessionToken(payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SIGNING_KEY).update(body).digest("base64url");
  return `v1.${body}.${sig}`;
}

function readSessionToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return null;
  const [, body, sig] = parts;
  const expected = crypto.createHmac("sha256", SESSION_SIGNING_KEY).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return payload && typeof payload.uid === "string" ? payload : null;
  } catch {
    return null;
  }
}

function sessionIssuedAt(token) {
  const payload = readSessionToken(token);
  return payload && typeof payload.iat === "number" ? payload.iat : null;
}

function isSessionRevoked(token, profile) {
  const validFrom = profile?.sessionsValidFrom;
  if (typeof validFrom !== "number") return false;
  const issuedAt = sessionIssuedAt(token);
  if (issuedAt === null) return true;
  return issuedAt < validFrom;
}

async function createSession(uid) {
  const now = Date.now();
  return signSessionToken({ uid, iat: now, authTimeMs: now, exp: now + SESSION_TTL_MS });
}

async function createDeviceSession(uid, req, res, options = {}) {
  const now = Date.now();
  let sid = null;
  let trusted = false;
  let kicked = [];
  let device = null;
  let newDevice = false;
  try {
    ({ sid, trusted, kicked, device, newDevice } = await openDeviceSession({ uid, req, res, trustedOverride: options.trustedOverride === true }));
  } catch (err) {
    console.error("[device-sessions] could not record device session:", err.message);
    throw Object.assign(new Error("Secure device session could not be established."), { status: 503, code: "device/session-unavailable" });
  }
  if (kicked.length) {
    const who = device && device.name ? device.name : "a new device";
    addNotification(uid, "new_login", `Your account was signed in on ${who}${device && device.browser ? " (" + device.browser + ")" : ""}. Other devices were signed out. If this wasn't you, change your password.`, {}).catch(() => {});
  }
  if (newDevice) {
      const profile = await getUserProfile(uid).catch(() => null);
      const loginAt = new Date(now).toISOString();
      const passwordUrl = `${siteOrigin()}/account#password`;
      sendNewDeviceLoginAlertEmail(profile?.email, { username: profile?.username || profile?.handle || "ES TEAMS TV member", loginAt, device: device?.name, browser: device?.browser, os: device?.os, ip: device?.ip, location: "Unavailable", passwordUrl }).catch((err) => console.error("[security-alert] email failed", err?.code || err?.message || err));
  }
  const ttl = trusted ? TRUSTED_SESSION_TTL_MS : SESSION_TTL_MS;
  const authTimeMs = Number.isFinite(Number(options.authTimeMs)) ? Number(options.authTimeMs) : null;
  const token = signSessionToken({ uid, iat: now, authTimeMs, exp: now + ttl, ...(sid ? { sid } : {}) });
  fireAchievementHook("login", uid);
  return { token, trusted, maxAge: ttl };
}

function sessionSid(token) {
  const p = readSessionToken(token);
  return p && typeof p.sid === "string" ? p.sid : null;
}

function reissueSessionToken(oldToken, trusted) {
  const p = readSessionToken(oldToken);
  if (!p) return null;
  const now = Date.now();
  const ttl = trusted ? TRUSTED_SESSION_TTL_MS : SESSION_TTL_MS;
  const exp = trusted ? now + ttl : Math.min(p.exp || now + ttl, now + ttl);
  return { token: signSessionToken({ ...p, exp }), maxAge: ttl };
}

async function verifySession(sessionId, req = null) {
  if (!sessionId) return null;

  const payload = readSessionToken(sessionId);
  if (payload) {
    if (typeof payload.exp !== "number" || Date.now() >= payload.exp) return null;
    if (payload.sid && !(await checkDeviceSession(payload.sid, payload.uid, req?.cookies?.es_did ?? null))) return null;
    return payload.uid;
  }

  if (!LEGACY_SESSION_ID.test(sessionId)) return null;
  try {
    const snap = await db.collection("sessions").doc(sessionId).get();
    if (!snap.exists) return null;
    const data = snap.data();
    if (Date.now() > data.expiresAt) return null;
    return data.uid;
  } catch {
    return null;
  }
}

async function isSessionRecent(sessionId, maxAgeMs = DEFAULT_RECENT_AUTH_MAX_AGE_MS) {
  const now = Date.now();
  const payload = readSessionToken(sessionId);
  if (payload) {
    return Number(payload.exp) > now && isRecentAuthentication(payload, now, maxAgeMs);
  }
  if (!sessionId || !LEGACY_SESSION_ID.test(sessionId)) return false;
  try {
    const snap = await db.collection("sessions").doc(sessionId).get();
    if (!snap.exists) return false;
    const data = snap.data();
    const issuedAt = Number(data.createdAt || data.issuedAt || 0);
    return Number(data.expiresAt || 0) > now && issuedAt > 0 && issuedAt <= now + 30_000 && now - issuedAt <= maxAgeMs;
  } catch {
    return false;
  }
}

async function refreshSession(sessionId) {
  if (!sessionId || !LEGACY_SESSION_ID.test(sessionId)) return;
  await db.collection("sessions").doc(sessionId).update({
    expiresAt: Date.now() + SESSION_TTL_MS,
  }).catch(() => {});
}

async function deleteSession(sessionId) {
  const sid = sessionSid(sessionId);
  if (sid) await revokeDeviceSession(sid, "logout");
  if (!sessionId || !LEGACY_SESSION_ID.test(sessionId)) return;
  await db.collection("sessions").doc(sessionId).delete().catch(() => {});
}

async function revokeAllSessions(uid) {
  await revokeAllDeviceSessions(uid);
  await db.collection("users").doc(uid).update({ sessionsValidFrom: Date.now() }).catch(() => {});
  await db.collection("sessions").where("uid", "==", uid).get().then((snap) => {
    return Promise.all(snap.docs.map((d) => d.ref.delete()));
  }).catch(() => {});
}

const TWOFA_PENDING_TTL_MS = 5 * 60 * 1000;

function buildTotp(base32Secret, email) {
  return new OTPAuth.TOTP({
    issuer: "ES TEAMS TV",
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(base32Secret),
  });
}

async function setupTwoFactor(uid, email) {
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = buildTotp(secret.base32, email);
  await db.collection("users").doc(uid).update({ twoFactorPendingSecret: secret.base32 });
  return { secretBase32: secret.base32, otpauthUrl: totp.toString() };
}

async function verifyTwoFactorSetup(uid, code) {
  const profile = await getUserProfile(uid);
  if (!profile?.twoFactorPendingSecret) return false;
  const totp = buildTotp(profile.twoFactorPendingSecret, profile.email);
  const delta = totp.validate({ token: String(code), window: 1 });
  if (delta === null) return false;
  await db.collection("users").doc(uid).update({
    twoFactorSecret: profile.twoFactorPendingSecret,
    twoFactorPendingSecret: null,
    twoFactorEnabled: true,
  });
  return true;
}

async function setTwoFactorEnabled(uid, enabled) {
  const profile = await getUserProfile(uid);
  if (!profile?.twoFactorSecret) throw new Error("Two-factor authentication isn't set up yet.");
  await db.collection("users").doc(uid).update({ twoFactorEnabled: !!enabled });
}

async function verifyTwoFactorCode(uid, code) {
  const profile = await getUserProfile(uid);
  if (!profile?.twoFactorSecret) return false;
  const totp = buildTotp(profile.twoFactorSecret, profile.email);
  const delta = totp.validate({ token: String(code), window: 1 });
  return delta !== null;
}

async function issueTwoFactorPendingLogin(uid, remember, deviceFaceVerified = false, authTimeMs = null) {
  const token = crypto.randomBytes(24).toString("hex");
  await db.collection("twofa_pending_logins").doc(token).set({
    uid,
    remember: !!remember,
    deviceFaceVerified: deviceFaceVerified === true,
    authTimeMs: Number.isFinite(Number(authTimeMs)) ? Number(authTimeMs) : null,
    expiresAt: Date.now() + TWOFA_PENDING_TTL_MS,
  });
  return token;
}

async function getTwoFactorPendingLogin(token) {
  const snap = await db.collection("twofa_pending_logins").doc(token).get();
  if (!snap.exists) return null;
  const data = snap.data();
  if (Date.now() > data.expiresAt) {
    await db.collection("twofa_pending_logins").doc(token).delete();
    return null;
  }
  return data;
}

async function deleteTwoFactorPendingLogin(token) {
  await db.collection("twofa_pending_logins").doc(token).delete().catch(() => {});
}

async function issueDeviceEmailLogin(uid, remember, authTimeMs = null) {
  const token = crypto.randomBytes(24).toString("hex");
  await db.collection("device_email_logins").doc(token).set({
    uid,
    remember: !!remember,
    deviceFaceVerified: true,
    authTimeMs: Number.isFinite(Number(authTimeMs)) ? Number(authTimeMs) : null,
    email: "",
    expiresAt: Date.now() + TWOFA_PENDING_TTL_MS,
  });
  return token;
}

async function getDeviceEmailLogin(token) {
  if (!/^[a-f0-9]{48}$/.test(String(token || ""))) return null;
  const ref = db.collection("device_email_logins").doc(token);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const data = snap.data();
  if (Date.now() > Number(data.expiresAt || 0)) {
    await ref.delete().catch(() => {});
    return null;
  }
  return data;
}

async function setDeviceEmailLoginEmail(token, email) {
  const pending = await getDeviceEmailLogin(token);
  if (!pending) return false;
  await db.collection("device_email_logins").doc(token).update({ email: String(email || "").trim().toLowerCase() });
  return true;
}

async function deleteDeviceEmailLogin(token) {
  if (!/^[a-f0-9]{48}$/.test(String(token || ""))) return;
  await db.collection("device_email_logins").doc(token).delete().catch(() => {});
}

const DELETION_GRACE_MS = 24 * 60 * 60 * 1000;
const pendingDeletionTimers = new Map();

async function cleanupFollowRelationships(uid) {
  const [asFollower, asTarget] = await Promise.all([
    db.collection("follows").where("followerUid", "==", uid).get(),
    db.collection("follows").where("targetUid", "==", uid).get(),
  ]);

  const docs = [...asFollower.docs, ...asTarget.docs];
  const touched = [uid, ...docs.flatMap((d) => [d.data().followerUid, d.data().targetUid])];
  invalidateFollowCache(...touched);
  const CHUNK = 400;
  for (let i = 0; i < docs.length; i += CHUNK) {
    const batch = db.batch();
    for (const doc of docs.slice(i, i + CHUNK)) {
      const { followerUid, targetUid } = doc.data();
      batch.delete(doc.ref);
      if (followerUid === uid) {
        batch.update(db.collection("users").doc(targetUid), {
          followersCount: admin.firestore.FieldValue.increment(-1),
        });
      } else {
        batch.update(db.collection("users").doc(followerUid), {
          followingCount: admin.firestore.FieldValue.increment(-1),
        });
      }
    }
    await batch.commit().catch(() => {});
  }
  await followGraph.drop(touched).catch(() => {});
  invalidateFollowCache(...touched);
}

async function purgeUser(uid) {
  pendingDeletionTimers.delete(uid);
  await revokeAllSessions(uid);
  await cleanupFollowRelationships(uid).catch(() => {});
  await db.collection("users").doc(uid).delete().catch(() => {});
  await auth.deleteUser(uid).catch(() => {});
}

async function scheduleAccountDeletion(uid) {
  const deletionAt = Date.now() + DELETION_GRACE_MS;
  await auth.updateUser(uid, { disabled: true });
  await db.collection("users").doc(uid).update({ pendingDeletion: true, deletionAt });
  await revokeAllSessions(uid);
  if (pendingDeletionTimers.has(uid)) clearTimeout(pendingDeletionTimers.get(uid));
  const timer = setTimeout(() => purgeUser(uid), DELETION_GRACE_MS);
  pendingDeletionTimers.set(uid, timer);
}

async function sweepPendingDeletions() {
  const snap = await db.collection("users").where("pendingDeletion", "==", true).get().catch(() => null);
  if (!snap) return;
  const now = Date.now();
  for (const doc of snap.docs) {
    const { deletionAt } = doc.data();
    if (!deletionAt || now >= deletionAt) {
      await purgeUser(doc.id);
    } else {
      clearTimeout(pendingDeletionTimers.get(doc.id));
      const timer = setTimeout(() => purgeUser(doc.id), deletionAt - now);
      pendingDeletionTimers.set(doc.id, timer);
    }
  }
}

async function sweepOrphanedUsers() {
  const PAGE_SIZE = 300;
  let lastDoc = null;
  for (;;) {
    let query = db.collection("users").orderBy(admin.firestore.FieldPath.documentId()).limit(PAGE_SIZE);
    if (lastDoc) query = query.startAfter(lastDoc);
    const snap = await query.get().catch(() => null);
    if (!snap || snap.empty) break;
    for (const doc of snap.docs) {
      const uid = doc.id;
      try {
        await auth.getUser(uid);
      } catch (err) {
        if (err.code === "auth/user-not-found") {
          await cleanupFollowRelationships(uid).catch(() => {});
          await doc.ref.delete().catch(() => {});
        }
      }
    }
    if (snap.docs.length < PAGE_SIZE) break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }
}

const PASSKEY_CHALLENGE_TTL_MS = 5 * 60 * 1000;

async function getMaxPasskeysForUser(uid) {
  const profile = await getUserProfile(uid);
  return isVerificationActive(profile) ? MAX_PASSKEYS_VERIFIED : MAX_PASSKEYS_UNVERIFIED;
}

function toBase64url(value) {
  if (typeof value === "string") return value;
  if (value == null) return value;
  if (Buffer.isBuffer(value)) return value.toString("base64url");
  if (value instanceof Uint8Array) return Buffer.from(value).toString("base64url");
  if (value && value.type === "Buffer" && Array.isArray(value.data)) {
    return Buffer.from(value.data).toString("base64url");
  }
  return value;
}

function toSafeCredentialDescriptor(c, label) {
  const id = toBase64url(c && c.id);
  if (!id || typeof id !== "string") {
    throw new Error(`Server produced an invalid ${label} entry, passkey data may be corrupted.`);
  }
  return { ...c, id };
}

function sanitizePasskeyOptions(options, { isRegistration } = {}) {
  const safe = { ...options };
  safe.challenge = toBase64url(safe.challenge);
  if (!safe.challenge || typeof safe.challenge !== "string") {
    throw new Error("Server failed to generate a valid passkey challenge.");
  }

  if (isRegistration) {
    if (!safe.user || typeof safe.user !== "object") {
      throw new Error("Server failed to generate valid passkey user info.");
    }
    safe.user = { ...safe.user, id: toBase64url(safe.user.id) };
    if (!safe.user.id || typeof safe.user.id !== "string") {
      throw new Error("Server failed to generate a valid passkey user ID.");
    }
    safe.excludeCredentials = Array.isArray(safe.excludeCredentials)
      ? safe.excludeCredentials.map((c) => toSafeCredentialDescriptor(c, "excludeCredentials"))
      : [];
  } else {
    safe.allowCredentials = Array.isArray(safe.allowCredentials)
      ? safe.allowCredentials.map((c) => toSafeCredentialDescriptor(c, "allowCredentials"))
      : [];
  }

  return safe;
}

async function getPasskeysForUser(uid) {
  const snap = await db.collection("passkey_credentials").where("uid", "==", uid).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function beginPasskeyRegistration(uid, email, displayName, rpID) {
  const existing = await getPasskeysForUser(uid);
  const maxPasskeys = await getMaxPasskeysForUser(uid);
  if (existing.length >= maxPasskeys) {
    throw new Error(`You can only have up to ${maxPasskeys} passkey${maxPasskeys === 1 ? "" : "s"}. Delete one to add another, or get verified for more.`);
  }
  const rawOptions = await generateRegistrationOptions({
    rpName: "ES TEAMS TV",
    rpID,
    userID: Buffer.from(uid, "utf8"),
    userName: email,
    userDisplayName: displayName || email,
    attestationType: "none",
    excludeCredentials: existing.map((c) => ({ id: c.id, transports: c.transports || [] })),
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
  const options = sanitizePasskeyOptions(rawOptions, { isRegistration: true });
  await db.collection("webauthn_challenges").doc(`reg_${uid}`).set({
    challenge: options.challenge,
    expiresAt: Date.now() + PASSKEY_CHALLENGE_TTL_MS,
  });
  return options;
}

async function finishPasskeyRegistration(uid, response, rpID, origin, name) {
  try {
    if (!response || typeof response !== 'object') {
      throw new Error("Invalid passkey response format.");
    }

    const ref = db.collection("webauthn_challenges").doc(`reg_${uid}`);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Passkey setup session expired. Try again.");
    const { challenge, expiresAt } = snap.data();
    await ref.delete();
    if (Date.now() > expiresAt) throw new Error("Passkey setup session expired. Try again.");

    const existing = await getPasskeysForUser(uid);
    const maxPasskeys = await getMaxPasskeysForUser(uid);
    if (existing.length >= maxPasskeys) {
      throw new Error(`You can only have up to ${maxPasskeys} passkey${maxPasskeys === 1 ? "" : "s"}. Delete one to add another, or get verified for more.`);
    }

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
      });
    } catch (verifyErr) {
      throw new Error(`Passkey verification failed: ${verifyErr.message}`);
    }

    if (!verification.verified || !verification.registrationInfo) {
      throw new Error("Could not verify passkey. Try again.");
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;

    if (!credential || !credential.id || !credential.publicKey) {
      throw new Error("Invalid credential data from browser.");
    }

    let credentialIdString;
    try {
      if (typeof credential.id === 'string') {
        credentialIdString = credential.id;
      } else if (credential.id instanceof Uint8Array || Buffer.isBuffer(credential.id)) {
        credentialIdString = Buffer.from(credential.id).toString("base64url");
      } else {
        throw new Error("Invalid credential ID format.");
      }
    } catch (idErr) {
      throw new Error(`Failed to process credential ID: ${idErr.message}`);
    }

    const existingCred = await db.collection("passkey_credentials").doc(credentialIdString).get();
    if (existingCred.exists) {
      throw new Error(existingCred.data().uid === uid
        ? "This passkey is already added to your account."
        : "This passkey is already registered to another account.");
    }

    try {
      const publicKeyBuffer = Buffer.isBuffer(credential.publicKey)
        ? credential.publicKey
        : Buffer.from(credential.publicKey);

      await db.collection("passkey_credentials").doc(credentialIdString).set({
        uid,
        name: String((name || "").trim().slice(0, 40)) || "Unnamed Passkey",
        publicKey: publicKeyBuffer.toString("base64url"),
        counter: Number(credential.counter) || 0,
        transports: Array.isArray(response.response?.transports)
          ? response.response.transports.filter(t => typeof t === 'string')
          : [],
        deviceType: credentialDeviceType || null,
        backedUp: !!credentialBackedUp,
        createdAt: Date.now(),
      });
    } catch (storeErr) {
      throw new Error(`Failed to save credential: ${storeErr.message}`);
    }
  } catch (err) {
    throw err;
  }
}

async function deletePasskey(uid, credentialId) {
  const ref = db.collection("passkey_credentials").doc(credentialId);
  const snap = await ref.get();
  if (!snap.exists || snap.data().uid !== uid) throw new Error("Passkey not found.");
  await ref.delete();
}

async function beginPasskeyAuthentication(rpID) {
  const rawOptions = await generateAuthenticationOptions({
    rpID,
    userVerification: "preferred",
    allowCredentials: [],
  });
  const options = sanitizePasskeyOptions(rawOptions, { isRegistration: false });
  const token = crypto.randomBytes(16).toString("hex");
  await db.collection("webauthn_challenges").doc(`auth_${token}`).set({
    challenge: options.challenge,
    expiresAt: Date.now() + PASSKEY_CHALLENGE_TTL_MS,
  });
  return { options, token };
}

async function finishPasskeyAuthentication(token, response, rpID, origin) {
  try {
    if (!response || typeof response !== 'object') {
      throw new Error("Invalid authentication response format.");
    }

    if (!response.id) {
      throw new Error("Missing credential ID in authentication response.");
    }

    const ref = db.collection("webauthn_challenges").doc(`auth_${token}`);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Passkey session expired. Try again.");
    const { challenge, expiresAt } = snap.data();
    await ref.delete();
    if (Date.now() > expiresAt) throw new Error("Passkey session expired. Try again.");

    let credentialIdString;
    try {
      if (typeof response.id === 'string') {
        credentialIdString = response.id;
      } else if (response.id instanceof Uint8Array || Buffer.isBuffer(response.id)) {
        credentialIdString = Buffer.from(response.id).toString("base64url");
      } else {
        throw new Error("Invalid credential ID type.");
      }
    } catch (idErr) {
      throw new Error(`Failed to process credential ID: ${idErr.message}`);
    }

    const credDoc = await db.collection("passkey_credentials").doc(credentialIdString).get();
    if (!credDoc.exists) {
      const err = new Error("No account found with that passkey.");
      err.code = "passkey/not-found";
      throw err;
    }

    const credData = credDoc.data();
    if (!credData || !credData.publicKey) {
      throw new Error("Corrupted credential data in database.");
    }

    let credentialIdBinary;
    try {
      credentialIdBinary = Buffer.from(credentialIdString, "base64url");
    } catch (err) {
      throw new Error(`Failed to decode credential ID: ${err.message}`);
    }

    let publicKeyBinary;
    try {
      publicKeyBinary = Buffer.from(credData.publicKey, "base64url");
    } catch (err) {
      throw new Error(`Failed to decode public key: ${err.message}`);
    }

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
          id: credentialIdString,
          publicKey: publicKeyBinary,
          counter: Number(credData.counter) || 0,
          transports: Array.isArray(credData.transports) ? credData.transports : [],
        },
      });
    } catch (verifyErr) {
      throw new Error(`Authentication verification failed: ${verifyErr.message}`);
    }

    if (!verification.verified) {
      throw new Error("Could not verify passkey authentication.");
    }

    try {
      await credDoc.ref.update({ counter: verification.authenticationInfo.newCounter });
    } catch (updateErr) {
      console.error("Failed to update counter:", updateErr);
    }

    return credData.uid;
  } catch (err) {
    throw err;
  }
}


const FACE_DESCRIPTOR_LENGTH = 128;
// face-api.js's Euclidean distance guidance uses 0.6 as the normal match cutoff.
// The previous 0.55 cutoff rejected valid scans from the same person across
// normal camera, lighting, and pose variation.
const FACE_MATCH_THRESHOLD = 0.6;
const FACE_AMBIGUITY_MARGIN = 0.05;
const FACE_MAX_SAMPLES = 8;

function isValidFaceDescriptor(descriptor) {
  return (
    Array.isArray(descriptor) &&
    descriptor.length === FACE_DESCRIPTOR_LENGTH &&
    descriptor.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

function normalizeFaceSamples(input) {
  if (isValidFaceDescriptor(input)) return [input];
  if (!Array.isArray(input)) return [];
  const samples = [];
  for (const entry of input) {
    if (isValidFaceDescriptor(entry)) samples.push(entry);
    else if (entry && isValidFaceDescriptor(entry.v)) samples.push(entry.v);
    if (samples.length >= FACE_MAX_SAMPLES) break;
  }
  return samples;
}

function storedFaceSamples(data) {
  const samples = [];
  if (Array.isArray(data?.samples)) {
    for (const entry of data.samples) {
      if (entry && isValidFaceDescriptor(entry.v)) samples.push(entry.v);
    }
  }
  if (isValidFaceDescriptor(data?.descriptor)) samples.push(data.descriptor);
  return samples;
}

function faceEuclideanDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < FACE_DESCRIPTOR_LENGTH; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

function isAmbiguousFaceMatch(bestDistance, runnerUpDistance) {
  return (
    bestDistance <= FACE_MATCH_THRESHOLD &&
    runnerUpDistance <= FACE_MATCH_THRESHOLD &&
    runnerUpDistance - bestDistance < FACE_AMBIGUITY_MARGIN
  );
}

async function getFaceScanForUser(uid) {
  const snap = await db.collection("face_recognition_credentials").doc(uid).get();
  return snap.exists ? { id: snap.id, ...snap.data() } : null;
}

const FACE_ENROLL_DUPLICATE_THRESHOLD = 0.42;
const FACE_ENROLL_MIN_AGREEING = 2;

function faceConsensusDistance(probes, stored) {
  const perProbe = [];
  for (const probe of probes) {
    let best = Infinity;
    for (const one of stored) {
      const d = faceEuclideanDistance(probe, one);
      if (d < best) best = d;
    }
    perProbe.push(best);
  }
  perProbe.sort((a, b) => a - b);
  const need = Math.min(FACE_ENROLL_MIN_AGREEING, perProbe.length);
  return perProbe[need - 1];
}

async function findAccountAlreadyUsingFace(uid, probes) {
  const snap = await db.collection("face_recognition_credentials").get();
  let matchedUid = null;
  let bestDistance = Infinity;
  let scanned = 0;
  snap.forEach((doc) => {
    if (doc.id === uid) return;
    const stored = storedFaceSamples(doc.data());
    if (!stored.length) return;
    scanned++;
    const distance = faceConsensusDistance(probes, stored);
    if (distance < bestDistance) bestDistance = distance;
    if (!matchedUid && distance <= FACE_ENROLL_DUPLICATE_THRESHOLD) matchedUid = doc.id;
  });
  const fmt = (n) => (Number.isFinite(n) ? n.toFixed(3) : "n/a");
  console.log(
    `[facescan-enroll] uid=${uid} scanned=${scanned} best=${fmt(bestDistance)} threshold=${FACE_ENROLL_DUPLICATE_THRESHOLD} duplicateOf=${matchedUid || "none"}`
  );
  return matchedUid;
}

async function enrollFaceScan(uid, descriptor, snapshot) {
  const samples = normalizeFaceSamples(descriptor);
  if (!samples.length) {
    throw new Error("Invalid face scan data. Try again.");
  }
  const existing = await getFaceScanForUser(uid);
  if (existing) {
    throw new Error("Face Scan is already set up for this account. Remove it first to set up a different one.");
  }
  const duplicateUid = await findAccountAlreadyUsingFace(uid, samples);
  if (duplicateUid) {
    throw Object.assign(new Error("Face already used in other account"), {
      status: 400,
      code: "facescan/duplicate",
    });
  }
  const photo = validateImageDataUrl(snapshot, 150 * 1024) ? snapshot : null;
  await db.collection("face_recognition_credentials").doc(uid).set({
    descriptor: samples[0],
    samples: samples.map((v) => ({ v })),
    createdAt: Date.now(),
    ...(photo ? { snapshot: photo, hasSnapshot: true } : {}),
  });
}

async function removeFaceScan(uid) {
  const existing = await getFaceScanForUser(uid);
  if (!existing) throw new Error("Face Scan not found.");
  await db.collection("face_recognition_credentials").doc(uid).delete();
}

async function matchFaceScan(descriptor) {
  const probes = normalizeFaceSamples(descriptor);
  if (!probes.length) {
    throw new Error("Invalid face scan data.");
  }
  const snap = await db.collection("face_recognition_credentials").get();
  let bestUid = null;
  let bestDistance = Infinity;
  let runnerUpDistance = Infinity;
  let enrolled = 0;
  snap.forEach((doc) => {
    const samples = storedFaceSamples(doc.data());
    if (!samples.length) return;
    enrolled++;
    let distance = Infinity;
    for (const stored of samples) {
      for (const probe of probes) {
        const d = faceEuclideanDistance(probe, stored);
        if (d < distance) distance = d;
      }
    }
    if (distance < bestDistance) {
      runnerUpDistance = bestDistance;
      bestDistance = distance;
      bestUid = doc.id;
    } else if (distance < runnerUpDistance) {
      runnerUpDistance = distance;
    }
  });

  if (!enrolled) {
    const err = new Error("No face has been set up yet. Add Face Scan from your account settings first.");
    err.code = "facescan/none-enrolled";
    throw err;
  }

  const fmt = (n) => (Number.isFinite(n) ? n.toFixed(3) : "n/a");
  console.log(
    `[facescan-match] accounts=${enrolled} probes=${probes.length} best=${fmt(bestDistance)} runnerUp=${fmt(runnerUpDistance)} threshold=${FACE_MATCH_THRESHOLD}`
  );

  if (bestUid && bestDistance <= FACE_MATCH_THRESHOLD) {
    if (isAmbiguousFaceMatch(bestDistance, runnerUpDistance)) {
      const err = new Error("Could not tell your face apart from another account. Please sign in with your password.");
      err.code = "facescan/ambiguous";
      throw err;
    }
    return bestUid;
  }
  const err = new Error("No matching face found.");
  err.code = "facescan/not-found";
  throw err;
}

const CLAIM_FACE_THRESHOLD = 0.55;
const CLAIM_FACE_COLLECTION = "claim_face_prints";
const CLAIM_FACE_BLOCK_COLLECTION = "claim_face_blocks";

function multipleFaceError() {
  return Object.assign(new Error("Multiple Face Detected. Try again after 24 hours"), {
    status: 400,
    code: "claim/multiple-face",
  });
}

function faceIdNotSetError() {
  return Object.assign(new Error("Face Id not Set. Go to Face Id and configure."), {
    status: 400,
    code: "claim/no-faceid",
  });
}

function bestDistanceBetween(probes, stored) {
  let best = Infinity;
  for (const one of stored) {
    for (const probe of probes) {
      const d = faceEuclideanDistance(probe, one);
      if (d < best) best = d;
    }
  }
  return best;
}

async function userHasFaceId(uid) {
  const own = await getFaceScanForUser(uid);
  return !!(own && storedFaceSamples(own).length);
}

async function verifyLoginFace(uid, input) {
  const probes = normalizeFaceSamples(input);
  if (!probes.length) throw Object.assign(new Error("Face scan required."), { status: 400, code: "device/face-required" });
  return verifyOwnFaceId(uid, probes);
}

async function verifyOwnFaceId(uid, probes) {
  const own = await getFaceScanForUser(uid);
  if (!own) throw faceIdNotSetError();
  const enrolled = storedFaceSamples(own);
  if (!enrolled.length) throw faceIdNotSetError();
  const distance = bestDistanceBetween(probes, enrolled);
  console.log(
    `[claim-face] uid=${uid} own-faceid distance=${distance.toFixed(3)} threshold=${FACE_MATCH_THRESHOLD}`
  );
  if (distance > FACE_MATCH_THRESHOLD) {
    throw Object.assign(
      new Error("That face does not match the Face Id on this account."),
      { status: 400, code: "claim/face-mismatch" }
    );
  }
  return distance;
}

async function checkClaimFace(uid, descriptor) {
  const probes = normalizeFaceSamples(descriptor);
  if (!probes.length) {
    throw Object.assign(new Error("Face check failed. Please try again."), { status: 400 });
  }
  const today = currentUsageDay();

  await verifyOwnFaceId(uid, probes);

  const blockSnap = await db.collection(CLAIM_FACE_BLOCK_COLLECTION).doc(uid).get();
  if (blockSnap.exists && blockSnap.data().day === today) {
    console.log(`[claim-face] uid=${uid} blocked by stored decision for day=${today}`);
    throw multipleFaceError();
  }

  const snap = await db
    .collection(CLAIM_FACE_COLLECTION)
    .where("lastClaimDay", "==", today)
    .get();
  let matchedUid = null;
  let bestOther = Infinity;
  snap.forEach((doc) => {
    if (doc.id === uid) return;
    const stored = storedFaceSamples(doc.data());
    if (!stored.length) return;
    const distance = bestDistanceBetween(probes, stored);
    if (distance < bestOther) bestOther = distance;
    if (!matchedUid && distance <= CLAIM_FACE_THRESHOLD) matchedUid = doc.id;
  });

  const fmt = (n) => (Number.isFinite(n) ? n.toFixed(3) : "n/a");
  console.log(
    `[claim-face] uid=${uid} day=${today} claimedToday=${snap.size} bestOther=${fmt(bestOther)} threshold=${CLAIM_FACE_THRESHOLD} matched=${matchedUid || "none"}`
  );

  if (matchedUid) {
    await db.collection(CLAIM_FACE_BLOCK_COLLECTION).doc(uid).set({
      day: today,
      matchedUid,
      blockedAt: Date.now(),
    });
    throw multipleFaceError();
  }
  return probes;
}

async function saveClaimFace(uid, probes) {
  const now = Date.now();
  const today = currentUsageDay();
  await db.collection(CLAIM_FACE_COLLECTION).doc(uid).set(
    {
      descriptor: probes[0],
      samples: probes.slice(0, FACE_MAX_SAMPLES).map((v) => ({ v })),
      lastClaimDay: today,
      lastClaimAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
}

function followDocId(followerUid, targetUid) {
  return `${followerUid}_${targetUid}`;
}

async function addNotification(uid, type, message, meta = null) {
  try {
    await db.collection("notifications").add({ uid, type, message, meta, createdAt: Date.now(), read: false });
    invalidateNotifState(uid);
  } catch {
  }
}

async function addNotificationOnce(uid, key, type, message, meta = null) {
  try {
    const id = crypto.createHash("sha256").update(String(key)).digest("hex");
    await db.collection("notifications").doc(id).create({ uid, type, message, meta, createdAt: Date.now(), read: false });
    invalidateNotifState(uid);
    return true;
  } catch {
    return false;
  }
}

async function broadcastNotification(message, meta = null) {
  const usersSnap = await db.collection("users").select().get();
  const uids = usersSnap.docs.map((d) => d.id);
  const createdAt = Date.now();
  const chunkSize = 400;
  let sent = 0;
  for (let i = 0; i < uids.length; i += chunkSize) {
    const chunk = uids.slice(i, i + chunkSize);
    const batch = db.batch();
    chunk.forEach((uid) => {
      const ref = db.collection("notifications").doc();
      batch.set(ref, { uid, type: "broadcast", message, meta, createdAt, read: false });
    });
    await batch.commit();
    sent += chunk.length;
  }
  invalidateNotifState();
  return { sent, total: uids.length };
}

let notifIndexRetryAt = 0;
const NOTIF_LIST_TTL_MS = 30 * 1000;
const notifListCache = new Map();
const notifListInflight = new Map();

function invalidateNotifList(uid) {
  if (uid) {
    for (const key of notifListCache.keys()) if (key.startsWith(`${uid}:`)) notifListCache.delete(key);
    for (const [key, pending] of notifListInflight) {
      if (key.startsWith(`${uid}:`)) pending.invalidated = true;
    }
    return;
  }
  notifListCache.clear();
  for (const pending of notifListInflight.values()) pending.invalidated = true;
}

async function getNotifications(uid, limit = 50) {
  const normalizedLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const cacheKey = `${uid}:${normalizedLimit}`;
  const cached = notifListCache.get(cacheKey);
  if (cached && cached.exp > Date.now()) return cached.value;
  const existing = notifListInflight.get(cacheKey);
  if (existing) return existing.promise;
  const pending = { invalidated: false, promise: null };
  pending.promise = (async () => {
    let value;
    if (Date.now() >= notifIndexRetryAt) {
      try {
        const fast = await db.collection("notifications").where("uid", "==", uid).orderBy("createdAt", "desc").limit(normalizedLimit).get();
        value = fast.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch (err) {
        notifIndexRetryAt = Date.now() + 10 * 60 * 1000;
        console.warn("[quota] notifications are read the slow way until this index exists (open the link in the error): " + String(err.message || err).slice(0, 400));
      }
    }
    if (!value) {
      const snap = await db.collection("notifications").where("uid", "==", uid).limit(500).get();
      value = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      value.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      value = value.slice(0, normalizedLimit);
    }
    if (!pending.invalidated) notifListCache.set(cacheKey, { value, exp: Date.now() + NOTIF_LIST_TTL_MS });
    return value;
  })().finally(() => {
    if (notifListInflight.get(cacheKey) === pending) notifListInflight.delete(cacheKey);
  });
  notifListInflight.set(cacheKey, pending);
  return pending.promise;
}

const NOTIF_STATE_TTL_MS = 3 * 60 * 1000;
const notifStateCache = new Map();
const notifStateInflight = new Map();

function invalidateNotifState(uid) {
  invalidateNotifList(uid);
  if (uid) {
    notifStateCache.delete(uid);
    const pending = notifStateInflight.get(uid);
    if (pending) pending.invalidated = true;
  } else {
    notifStateCache.clear();
    for (const pending of notifStateInflight.values()) pending.invalidated = true;
  }
}

async function unreadNotifState(uid) {
  const hit = notifStateCache.get(uid);
  if (hit && Date.now() - hit.at < NOTIF_STATE_TTL_MS) return hit;
  const existing = notifStateInflight.get(uid);
  if (existing) return existing.promise;
  const pending = { invalidated: false, promise: null };
  pending.promise = (async () => {
    let count;
    try {
      const base = db.collection("notifications").where("uid", "==", uid).where("read", "==", false);
      const [all, comments] = await Promise.all([
        base.limit(100).count().get(),
        base.where("type", "==", "comment").limit(100).count().get(),
      ]);
      count = Math.max(0, all.data().count - comments.data().count);
    } catch {
      const snap = await db.collection("notifications").where("uid", "==", uid).where("read", "==", false).limit(100).get();
      count = snap.docs.filter((d) => d.data().type !== "comment").length;
    }
    const state = { count, at: Date.now() };
    if (!pending.invalidated) {
      if (notifStateCache.size >= 5000) notifStateCache.clear();
      notifStateCache.set(uid, state);
    }
    return state;
  })().finally(() => {
    if (notifStateInflight.get(uid) === pending) notifStateInflight.delete(uid);
  });
  notifStateInflight.set(uid, pending);
  return pending.promise;
}

async function hasUnreadNotifications(uid) {
  return (await unreadNotifState(uid)).count > 0;
}

async function countUnreadNotifications(uid) {
  return (await unreadNotifState(uid)).count;
}

async function markAllNotificationsRead(uid) {
  const snap = await db.collection("notifications")
    .where("uid", "==", uid)
    .where("read", "==", false)
    .limit(500)
    .get();
  const batch = db.batch();
  let any = false;
  snap.docs.forEach((d) => {
    if (!d.data().read) {
      batch.update(d.ref, { read: true });
      any = true;
    }
  });
  if (any) await batch.commit().catch(() => {});
  invalidateNotifState(uid);
}

async function toggleNotificationRead(uid, notifId) {
  const ref = db.collection("notifications").doc(notifId);
  const snap = await ref.get();
  if (!snap.exists || snap.data().uid !== uid) throw new Error("Notification not found.");
  const next = !snap.data().read;
  await ref.update({ read: next });
  invalidateNotifState(uid);
  return { ok: true, read: next };
}

async function deleteNotification(uid, notifId) {
  const ref = db.collection("notifications").doc(notifId);
  const snap = await ref.get();
  if (!snap.exists || snap.data().uid !== uid) throw new Error("Notification not found.");
  await ref.delete();
  invalidateNotifState(uid);
  return { ok: true };
}

const PROFILE_VIEW_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

async function notifyProfileViewed(viewerUid, viewerProfile, targetUid) {
  if (!viewerProfile || viewerUid === targetUid) return;
  try {
    const ref = db.collection("profile_view_notifs").doc(`${viewerUid}_${targetUid}`);
    const snap = await ref.get();
    const now = Date.now();
    if (snap.exists && now - (snap.data().lastNotifiedAt || 0) < PROFILE_VIEW_COOLDOWN_MS) {
      return;
    }
    await ref.set({ viewerUid, targetUid, lastNotifiedAt: now });
    const name = ((viewerProfile.firstName || "") + " " + (viewerProfile.lastName || "")).trim() || `@${viewerProfile.username}`;
    await addNotification(targetUid, "profile_view", `${name} viewed your profile`, {
      viewerUid,
      viewerUsername: viewerProfile.username || "",
    });
  } catch {
  }
}

const followGraph = createFollowGraph({ db });
const FOLLOW_CACHE_TTL_MS = 15 * 60 * 1000;
const FOLLOW_CACHE_MAX = 5000;
const followCache = new Map();
const followInflight = new Map();
const FOLLOW_LIST_MAX = 500;
const FOLLOW_LIST_TTL_MS = 10 * 60 * 1000;   // follow and unfollow clear these lists, so they can live longer
const followListCache = new Map();
const followListInflight = new Map();

function followCached(key, loader) {
  const hit = followCache.get(key);
  if (hit && hit.exp > Date.now()) return Promise.resolve(hit.val);
  const pending = followInflight.get(key);
  if (pending) return pending;
  const p = loader().then((val) => {
    if (followInflight.get(key) === p) {
      if (followCache.size >= FOLLOW_CACHE_MAX) {
        const now = Date.now();
        for (const [k, v] of followCache) if (v.exp <= now) followCache.delete(k);
        if (followCache.size >= FOLLOW_CACHE_MAX) followCache.clear();
      }
      followCache.set(key, { val, exp: Date.now() + FOLLOW_CACHE_TTL_MS });
    }
    return val;
  }).finally(() => {
    if (followInflight.get(key) === p) followInflight.delete(key);
  });
  followInflight.set(key, p);
  return p;
}

function invalidateFollowCache(...uids) {
  const list = uids.filter(Boolean);
  for (const uid of list) {
    followGraph.invalidate(uid);
    for (const key of [`followers:${uid}`, `following:${uid}`]) {
      followListCache.delete(key);
      for (const [inflightKey, pending] of followListInflight) {
        if (!inflightKey.startsWith(`${key}|`)) continue;
        pending.invalidated = true;
        followListInflight.delete(inflightKey);
      }
    }
    for (const k of [`following:${uid}`, `mutual:${uid}`]) {
      followCache.delete(k);
      followInflight.delete(k);
    }
  }
  if (list.length <= 20) {
    for (const a of list) {
      for (const b of list) {
        if (a === b) continue;
        const k = `isf:${a}>${b}`;
        followCache.delete(k);
        followInflight.delete(k);
      }
    }
  }
}


const followAllJobs = new Map();   // uid -> { queue: [uid...], total, at }
const FOLLOW_ALL_BATCH = 200;

async function followAllUsers(uid, restart = false) {
  let job = followAllJobs.get(uid);
  if (!job || restart || Date.now() - job.at > 15 * 60 * 1000) {
    const already = (await followGraph.get(uid)).out;
    const queue = [];
    let last = null;
    for (;;) {
      let q = db.collection("users").orderBy(admin.firestore.FieldPath.documentId()).limit(500).select("username", "banned", "pendingDeletion");
      if (last) q = q.startAfter(last);
      const snap = await q.get();
      if (snap.empty) break;
      for (const d of snap.docs) {
        const u = d.data();
        if (d.id === uid || already.has(d.id) || !u.username || u.banned || u.pendingDeletion) continue;
        queue.push(d.id);
      }
      last = snap.docs[snap.docs.length - 1];
      if (snap.size < 500) break;
    }
    job = { queue, total: queue.length, at: Date.now() };
    followAllJobs.set(uid, job);
  }
  const chunk = job.queue.splice(0, FOLLOW_ALL_BATCH);
  let created = 0;
  if (chunk.length) {
    const now = Date.now();
    try {
      const batch = db.batch();
      for (const t of chunk) {
        batch.create(db.collection("follows").doc(followDocId(uid, t)), { followerUid: uid, targetUid: t, createdAt: now });
        batch.update(db.collection("users").doc(t), { followersCount: admin.firestore.FieldValue.increment(1) });
      }
      batch.update(db.collection("users").doc(uid), { followingCount: admin.firestore.FieldValue.increment(chunk.length) });
      await batch.commit();
      created = chunk.length;
    } catch {
      for (const t of chunk) {
        try { const r = await followUser(uid, t); if (r) created++; } catch { /* skip that account */ }
      }
    }
    for (const t of chunk) {
      followListCache.delete(`followers:${t}`);
      for (const k of [`mutual:${t}`, `isf:${uid}>${t}`]) { followCache.delete(k); followInflight.delete(k); }
    }
    await followGraph.drop([uid, ...chunk]).catch((err) => console.error("[follow-graph] could not reset indexes:", err?.code || err?.message));
    invalidateFollowCache(uid);
    invalidateUserProfileCache(uid);
  }
  if (!job.queue.length) followAllJobs.delete(uid);
  return { followed: created, remaining: job.queue.length, total: job.total, done: job.queue.length === 0 };
}

async function getMutualUids(uid) {
  const graph = await followGraph.get(uid);
  return new Set([...graph.in].filter((other) => graph.out.has(other)));
}

async function primeFollowGraph(uid) {
  if (!uid) return;
  await followGraph.get(uid).catch((err) => console.error("[follow-graph] load failed:", err?.code || err?.message));
}

async function followUser(followerUid, targetUid) {
  if (!targetUid) throw new Error("User not found.");
  if (followerUid === targetUid) throw new Error("You can't follow yourself.");

  const targetProfile = await getUserProfile(targetUid);
  if (!targetProfile) throw new Error("User not found.");

  const ref = db.collection("follows").doc(followDocId(followerUid, targetUid));
  let created = false;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return;
    const applyGraph = await followGraph.prepare(tx, followerUid, targetUid, true);
    created = true;
    tx.set(ref, { followerUid, targetUid, createdAt: Date.now() });
    tx.update(db.collection("users").doc(targetUid), {
      followersCount: admin.firestore.FieldValue.increment(1),
    });
    tx.update(db.collection("users").doc(followerUid), {
      followingCount: admin.firestore.FieldValue.increment(1),
    });
    applyGraph();
  });
  invalidateFollowCache(followerUid, targetUid);
  invalidateUserProfileCache(followerUid);
  invalidateUserProfileCache(targetUid);
  if (created) {
    let followerProfile = await getUserProfile(followerUid).catch(() => null);
    if (!followerProfile) {
      const freshSnap = await db.collection("users").doc(followerUid).get().catch(() => null);
      followerProfile = freshSnap && freshSnap.exists ? freshSnap.data() : null;
    }
    const name = followerProfile ? `${followerProfile.firstName || ""} ${followerProfile.lastName || ""}`.trim() : "";
    const label = name || (followerProfile?.username ? `@${followerProfile.username}` : "Someone");
    await addNotification(targetUid, "follow", `${label} started following you.`, { followerUid });
    fireAchievementHook("follow", followerUid, targetUid);
  }
  return { following: true };
}

async function unfollowUser(followerUid, targetUid) {
  if (!targetUid) throw new Error("User not found.");

  const ref = db.collection("follows").doc(followDocId(followerUid, targetUid));
  let removed = false;
  await db.runTransaction(async (tx) => {
    removed = false;
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const applyGraph = await followGraph.prepare(tx, followerUid, targetUid, false);
    removed = true;
    tx.delete(ref);
    tx.update(db.collection("users").doc(targetUid), {
      followersCount: admin.firestore.FieldValue.increment(-1),
    });
    tx.update(db.collection("users").doc(followerUid), {
      followingCount: admin.firestore.FieldValue.increment(-1),
    });
    applyGraph();
  });
  if (!removed) return { following: false };
  invalidateFollowCache(followerUid, targetUid);
  invalidateUserProfileCache(followerUid);
  invalidateUserProfileCache(targetUid);
  return { following: false };
}

async function isFollowing(followerUid, targetUid) {
  if (!followerUid || !targetUid || followerUid === targetUid) return false;
  const own = followGraph.peek(followerUid);
  if (own) return own.out.has(targetUid);
  const theirs = followGraph.peek(targetUid);
  if (theirs) return theirs.in.has(followerUid);
  return followCached(`isf:${followerUid}>${targetUid}`, async () => {
    const snap = await db.collection("follows").doc(followDocId(followerUid, targetUid)).get();
    return snap.exists;
  });
}

async function getFollowStats(uid) {
  const profile = await getUserProfile(uid);
  return {
    followers: profile?.followersCount || 0,
    following: profile?.followingCount || 0,
    likes: profile?.likesCount || 0,
  };
}

let secondAdminUidCache = null;
async function getSecondAdminUid() {
  if (secondAdminUidCache) return secondAdminUidCache;
  const snap = await db.collection("users").where("username", "==", "es0").limit(1).get();
  if (!snap.empty) secondAdminUidCache = snap.docs[0].id;
  return secondAdminUidCache;
}

async function growAdminFollowerCount() {
  try {
    const adminUid = await getAdminUid();
    if (!adminUid) return;
    await db.collection("users").doc(adminUid).update({ followersCount: admin.firestore.FieldValue.increment(7) });
  } catch {
  }
  // The second official account (@es0) grows on the same hourly timer, same amount.
  try {
    const secondUid = await getSecondAdminUid();
    if (!secondUid) return;
    await db.collection("users").doc(secondUid).update({ followersCount: admin.firestore.FieldValue.increment(7) });
  } catch {
  }
}

const MAX_POST_IMAGE_BYTES = 900 * 1024;

function decodeDataUrlPayload(dataUrl) {
  const match = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)[^,]*;base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;
  try {
    return { mime: match[1].toLowerCase(), buffer: Buffer.from(match[2], "base64") };
  } catch {
    return null;
  }
}

function bufferStartsWith(buf, bytes, offset = 0) {
  if (buf.length < offset + bytes.length) return false;
  for (let i = 0; i < bytes.length; i++) {
    if (buf[offset + i] !== bytes[i]) return false;
  }
  return true;
}

function sniffImageFormat(buf) {
  if (bufferStartsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (bufferStartsWith(buf, [0xff, 0xd8, 0xff])) return "jpeg";
  if (bufferStartsWith(buf, [0x47, 0x49, 0x46, 0x38])) return "gif";
  if (bufferStartsWith(buf, [0x52, 0x49, 0x46, 0x46]) && bufferStartsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

function sniffAudioFormat(buf) {
  if (bufferStartsWith(buf, [0x1a, 0x45, 0xdf, 0xa3])) return "webm";
  if (bufferStartsWith(buf, [0x66, 0x74, 0x79, 0x70], 4)) return "mp4";
  return null;
}

function looksExecutableOrScript(buf) {
  if (bufferStartsWith(buf, [0x4d, 0x5a])) return true;
  if (bufferStartsWith(buf, [0x7f, 0x45, 0x4c, 0x46])) return true;
  if (bufferStartsWith(buf, [0x23, 0x21])) return true;
  const head = buf.slice(0, 512).toString("latin1").toLowerCase();
  if (/^\s*(<!doctype html|<html[\s>]|<\?php|<svg[\s>])/.test(head)) return true;
  return /<script[\s>]/.test(head);
}

function validateImageDataUrl(dataUrl, maxBytes) {
  if (typeof dataUrl !== "string" || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(dataUrl)) return false;
  if (dataUrl.length > maxBytes) return false;
  const decoded = decodeDataUrlPayload(dataUrl);
  return !!(decoded && sniffImageFormat(decoded.buffer));
}

async function resolveTaggedUsers(uid, taggedUsernames) {
  const tagged = [];
  if (Array.isArray(taggedUsernames) && taggedUsernames.length) {
    const seen = new Set();
    for (const raw of taggedUsernames) {
      const uname = String(raw || "").toLowerCase();
      if (!uname || seen.has(uname)) continue;
      seen.add(uname);
      const target = await findUserByUsername(uname);
      if (target && target.uid !== uid) tagged.push(target);
    }
  }
  return tagged;
}

async function createPost(uid, { text, imageDataUrl, taggedUsernames }) {
  const cleanText = (text || "").toString().trim().slice(0, 2000);
  if (!cleanText && !imageDataUrl) throw new Error("Write something or add a photo first.");
  if (imageDataUrl && !validateImageDataUrl(imageDataUrl, MAX_POST_IMAGE_BYTES)) {
    throw new Error("Please attach a valid image.");
  }

  const author = await getUserProfile(uid);
  if (!author) throw new Error("Profile not found.");

  const moderation = await analyzePostPromotion(author, { text: cleanText, imageDataUrl: imageDataUrl || null });
  const tagged = await resolveTaggedUsers(uid, taggedUsernames);

  const post = {
    uid,
    text: cleanText,
    imageDataUrl: imageDataUrl || null,
    hasImage: !!imageDataUrl,
    taggedUids: tagged.map((t) => t.uid),
    likedBy: [],
    visibility: "everyone",
    resharedFrom: null,
    commentsEnabled: true,
    reshareEnabled: true,
    linksEnabled: true,
    reshareCount: 0,
    pinnedAt: null,
    editedAt: null,
    createdAt: Date.now(),
    moderationStatus: moderation.status,
    moderationScore: moderation.score,
    moderationReasons: moderation.reasons,
    moderationImageAnalysis: moderation.imageAnalysis,
    moderationAt: Date.now(),
  };
  if (isAdminEmail(author.email)) {
    post.bonusLikes = 50 + Math.floor(Math.random() * 51);
  }
  const ref = await db.collection("posts").add(post);
  if (moderation.status !== "allow") return { id: ref.id, ...post, moderation };
  if (post.bonusLikes) {
    await db.collection("users").doc(uid).update({
      likesCount: admin.firestore.FieldValue.increment(post.bonusLikes),
    }).catch(() => {});
  }

  const authorName = `${author.firstName || ""} ${author.lastName || ""}`.trim() || `@${author.username}`;
  const postUrl = `/u/${author.username}#post-${ref.id}`;
  for (const t of tagged) {
    await addNotification(t.uid, "tag", `${authorName} tagged you.`, { postId: ref.id, postUrl });
  }

  return { id: ref.id, ...post, likesCount: post.bonusLikes || 0, likedByViewer: false, commentsCount: 0 };
}

async function recalculateUserLikesCount(uid) {
  const [postsSnap, commentsSnap] = await Promise.all([
    db.collection("posts").where("uid", "==", uid).limit(500).get(),
    db.collection("comments").where("uid", "==", uid).limit(1000).get(),
  ]);
  let total = 0;
  postsSnap.forEach((d) => {
    const p = d.data();
    total += (p.likedBy || []).length + (p.bonusLikes || 0);
  });
  commentsSnap.forEach((d) => {
    total += (d.data().likedBy || []).length;
  });
  await db.collection("users").doc(uid).update({ likesCount: total }).catch(() => {});
  return { likesCount: total };
}

async function resolveEffectivePostStats(rawPosts) {
  const originalIds = [...new Set(
    rawPosts.filter((p) => p.resharedFrom && p.resharedFrom.postId).map((p) => p.resharedFrom.postId)
  )];
  const originalsById = new Map();
  const chunks = [];
  for (let i = 0; i < originalIds.length; i += 30) chunks.push(originalIds.slice(i, i + 30));
  const originalSnaps = await Promise.all(chunks.map((chunk) =>
    db.collection("posts").where(admin.firestore.FieldPath.documentId(), "in", chunk).get()
  ));
  originalSnaps.forEach((snap) => snap.forEach((d) => originalsById.set(d.id, d.data())));
  const result = new Map();
  for (const p of rawPosts) {
    const src = (p.resharedFrom && p.resharedFrom.postId && originalsById.get(p.resharedFrom.postId)) || p;
    result.set(p.id, {
      likedBy: src.likedBy || [],
      commentsCount: src.commentsCount || 0,
      commentsEnabled: src.commentsEnabled !== false,
      bonusLikes: src.bonusLikes || 0,
    });
  }
  return result;
}

let postsIndexRetryAt = 0;

async function getPostsByUser(targetUid, viewerUid, { limit = 30, before = null } = {}) {
  let docs = null;
  let nextBefore = null;
  if (Date.now() >= postsIndexRetryAt) {
    try {
      let q = db.collection("posts").where("uid", "==", targetUid).orderBy("createdAt", "desc");
      if (before) q = q.where("createdAt", "<", Number(before));
      const snap = await q.limit(limit + 1).get();
      docs = snap.docs;
      if (docs.length > limit) { docs = docs.slice(0, limit); nextBefore = docs[docs.length - 1].data().createdAt; }
      if (!before) {
        try {
          const pins = await db.collection("posts").where("uid", "==", targetUid).where("pinnedAt", ">", 0).limit(5).get();
          const have = new Set(docs.map((d) => d.id));
          pins.docs.forEach((d) => { if (!have.has(d.id)) docs.push(d); });
        } catch { /* pinned posts need their own index; the first page still works */ }
      }
    } catch (err) {
      postsIndexRetryAt = Date.now() + 10 * 60 * 1000;
      console.warn("[quota] profile posts are read the old way until this index exists (open the link in the error): " + String(err.message || err).slice(0, 400));
      docs = null;
    }
  }
  if (!docs) {
    const snap = await db.collection("posts").where("uid", "==", targetUid).limit(200).get();
    docs = snap.docs;
    nextBefore = null;
  }
  const posts = docs.map((d) => ({ id: d.id, ...d.data() }));
  posts.sort((a, b) => (b.pinnedAt ? 1 : 0) - (a.pinnedAt ? 1 : 0) || b.createdAt - a.createdAt);

  const isOwner = viewerUid === targetUid;
  const ownerProfile = await getUserProfile(targetUid);
  const ownerIsPremium = !!(ownerProfile && (isVerificationActive(ownerProfile) || isAdminEmail(ownerProfile.email)));
  let mutualFollow = false;
  if (!isOwner && viewerUid) {
    await primeFollowGraph(viewerUid);
    const [a, b] = await Promise.all([isFollowing(viewerUid, targetUid), isFollowing(targetUid, viewerUid)]);
    mutualFollow = a && b;
  }

  const visiblePosts = posts.filter((p) => {
    if (p.moderationStatus && p.moderationStatus !== "allow" && !ownerIsPremium && !isFollowSiteRuleBlock(p)) return false;
    if ((!p.moderationStatus || (p.moderationStatus === "allow" && !p.moderationReviewedAt)) && !ownerIsPremium && legacyTextLooksPromotional(p.text)) {
      void blockLegacyPromotionalPost(p);
      return false;
    }
    if (isOwner) return true;
    if (!ownerIsPremium && looksLikePromotionalPost(p.text)) return false;
    const vis = p.visibility || "everyone";
    if (vis === "only_me") return false;
    if (vis === "friends") return mutualFollow;
    return true;
  });

  const statsMap = await resolveEffectivePostStats(visiblePosts);

  const out = visiblePosts.map((p) => {
    const stats = statsMap.get(p.id) || { likedBy: [], commentsCount: 0, commentsEnabled: true };
    return {
      id: p.id,
      text: p.text || "",
      imageDataUrl: p.imageDataUrl || null,
      promoRestrictedForOwner: isOwner && !ownerIsPremium && looksLikePromotionalPost(p.text),
      taggedUids: p.taggedUids || [],
      visibility: p.visibility || "everyone",
      resharedFrom: p.resharedFrom || null,
      commentsEnabled: stats.commentsEnabled,
      reshareEnabled: p.reshareEnabled !== false,
      linksEnabled: p.linksEnabled !== false,
      reshareCount: p.reshareCount || 0,
      pinnedAt: p.pinnedAt || null,
      editedAt: p.editedAt || null,
      createdAt: p.createdAt,
      likesCount: stats.likedBy.length + (stats.bonusLikes || 0),
      likedByViewer: viewerUid ? stats.likedBy.includes(viewerUid) : false,
      commentsCount: stats.commentsCount,
    };
  });
  out.nextBefore = nextBefore;
  return out;
}

async function updatePostVisibility(uid, postId, visibility) {
  if (!["everyone", "friends", "only_me"].includes(visibility)) throw new Error("Invalid option.");
  const ref = db.collection("posts").doc(postId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found.");
  if (snap.data().uid !== uid) throw new Error("You can only manage your own posts.");
  await ref.update({ visibility });
  return { visibility };
}

const POST_SETTINGS_FIELDS = {
  commentsEnabled: (v) => typeof v === "boolean",
  reshareEnabled: (v) => typeof v === "boolean",
  linksEnabled: (v) => typeof v === "boolean",
};

async function updatePostSettings(uid, postId, updates) {
  const ref = db.collection("posts").doc(postId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found.");
  if (snap.data().uid !== uid) throw new Error("You can only manage your own posts.");

  const data = {};
  for (const key of Object.keys(updates || {})) {
    const validator = POST_SETTINGS_FIELDS[key];
    if (validator && validator(updates[key])) data[key] = updates[key];
  }
  if (Object.keys(data).length === 0) throw new Error("No valid setting provided.");
  await ref.update(data);
  return data;
}

async function updatePost(uid, postId, { text, imageDataUrl, taggedUsernames }) {
  const ref = db.collection("posts").doc(postId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found.");
  const post = snap.data();
  if (post.uid !== uid) throw new Error("You can only edit your own posts.");

  const cleanText = (text || "").toString().trim().slice(0, 2000);
  const finalImage = imageDataUrl !== undefined ? imageDataUrl : post.imageDataUrl;
  if (!cleanText && !finalImage) throw new Error("Write something or add a photo first.");
  if (imageDataUrl && !validateImageDataUrl(imageDataUrl, MAX_POST_IMAGE_BYTES)) {
    throw new Error("Please attach a valid image.");
  }

  const author = await getUserProfile(uid);
  const tagged = await resolveTaggedUsers(uid, taggedUsernames);
  const moderation = await analyzePostPromotion(author, { text: cleanText, imageDataUrl: finalImage || null });
  const newUids = tagged.map((t) => t.uid);
  const oldUids = new Set(post.taggedUids || []);
  const newlyTagged = tagged.filter((t) => !oldUids.has(t.uid));

  await ref.update({
    text: cleanText,
    imageDataUrl: finalImage || null,
    hasImage: !!finalImage,
    taggedUids: newUids,
    editedAt: Date.now(),
    moderationStatus: moderation.status,
    moderationScore: moderation.score,
    moderationReasons: moderation.reasons,
    moderationImageAnalysis: moderation.imageAnalysis,
    moderationAt: Date.now(),
    moderationReviewedAt: null,
    moderationReviewedBy: null,
  });

  const authorName = author ? (`${author.firstName || ""} ${author.lastName || ""}`.trim() || `@${author.username}`) : "Someone";
  const postUrl = author ? `/u/${author.username}#post-${postId}` : null;
  for (const t of newlyTagged) {
    await addNotification(t.uid, "tag", `${authorName} tagged you.`, { postId, postUrl });
  }

  const updatedSnap = await ref.get();
  const updated = updatedSnap.data();
  if (moderation.status !== "allow") return { id: postId, moderation };
  return {
    id: postId,
    text: updated.text,
    imageDataUrl: updated.imageDataUrl || null,
    taggedUids: updated.taggedUids || [],
    visibility: updated.visibility || "everyone",
    resharedFrom: updated.resharedFrom || null,
    commentsEnabled: updated.commentsEnabled !== false,
    reshareEnabled: updated.reshareEnabled !== false,
    linksEnabled: updated.linksEnabled !== false,
    reshareCount: updated.reshareCount || 0,
    editedAt: updated.editedAt || null,
    createdAt: updated.createdAt,
    likesCount: (updated.likedBy || []).length + (updated.bonusLikes || 0),
    likedByViewer: (updated.likedBy || []).includes(uid),
    commentsCount: updated.commentsCount || 0,
  };
}

async function deletePost(uid, postId) {
  const ref = db.collection("posts").doc(postId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found.");
  const post = snap.data();
  if (post.uid !== uid) throw new Error("You can only delete your own posts.");

  const likeCount = (post.likedBy || []).length + (post.bonusLikes || 0);
  if (likeCount > 0) {
    await db.collection("users").doc(uid).update({
      likesCount: admin.firestore.FieldValue.increment(-likeCount),
    }).catch(() => {});
  }
  await ref.delete();
  return { ok: true };
}

async function togglePinPost(uid, postId) {
  const ref = db.collection("posts").doc(postId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found.");
  const post = snap.data();
  if (post.uid !== uid) throw new Error("You can only pin your own posts.");

  if (post.pinnedAt) {
    await ref.update({ pinnedAt: null });
    return { pinned: false };
  }

  const existingSnap = await db.collection("posts").where("uid", "==", uid).limit(200).get();
  const batch = db.batch();
  existingSnap.forEach((d) => {
    if (d.id !== postId && d.data().pinnedAt) batch.update(d.ref, { pinnedAt: null });
  });
  batch.update(ref, { pinnedAt: Date.now() });
  await batch.commit();
  return { pinned: true };
}

async function resharePost(uid, postId) {
  const ref = db.collection("posts").doc(postId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found.");
  const original = snap.data();
  if (original.uid === uid) throw new Error("You can't reshare your own post.");
  if (original.resharedFrom) throw new Error("You can't reshare a reshared post.");
  if (original.reshareEnabled === false) throw new Error("Reshare is turned off for this post.");

  const [author, resharer] = await Promise.all([getUserProfile(original.uid), getUserProfile(uid)]);
  if (!author || !resharer) throw new Error("Profile not found.");
  const moderation = await analyzePostPromotion(resharer, { text: original.text || "", imageDataUrl: original.imageDataUrl || null });

  const newPost = {
    uid,
    text: original.text || "",
    imageDataUrl: original.imageDataUrl || null,
    hasImage: !!original.imageDataUrl,
    taggedUids: [],
    likedBy: [],
    visibility: "everyone",
    resharedFrom: { postId, uid: original.uid, username: author.username },
    commentsEnabled: true,
    reshareEnabled: true,
    linksEnabled: true,
    reshareCount: 0,
    pinnedAt: null,
    editedAt: null,
    createdAt: Date.now(),
    moderationStatus: moderation.status,
    moderationScore: moderation.score,
    moderationReasons: moderation.reasons,
    moderationImageAnalysis: moderation.imageAnalysis,
    moderationAt: Date.now(),
  };
  const newRef = await db.collection("posts").add(newPost);
  if (moderation.status !== "allow") return { id: newRef.id, ...newPost, moderation };
  await ref.update({ reshareCount: admin.firestore.FieldValue.increment(1) }).catch(() => {});

  const resharerName = `${resharer.firstName || ""} ${resharer.lastName || ""}`.trim() || `@${resharer.username}`;
  const postUrl = `/u/${resharer.username}#post-${newRef.id}`;
  await addNotification(original.uid, "reshare", `${resharerName} reshared your post.`, { postId: newRef.id, postUrl });

  return { id: newRef.id, ...newPost, likesCount: 0, likedByViewer: false, commentsCount: 0 };
}

async function fetchUsersByUid(uids) {
  const unique = [...new Set(uids)].filter(Boolean);
  // Reuse the shared short-lived profile cache for repeat comment-list opens.
  return Object.fromEntries(await loadUserDocsCached(unique));
}

async function getPostOwner(postId) {
  const snap = await db.collection("posts").doc(postId).get();
  if (!snap.exists) return null;
  let data = snap.data();
  if (data.resharedFrom && data.resharedFrom.postId) {
    const origSnap = await db.collection("posts").doc(data.resharedFrom.postId).get();
    if (origSnap.exists) data = origSnap.data();
  }
  const owner = await getUserProfile(data.uid);
  return owner ? { uid: data.uid, username: owner.username } : { uid: data.uid, username: null };
}

async function getCommentAuthorUid(commentId) {
  const snap = await db.collection("comments").doc(commentId).get();
  if (!snap.exists) return null;
  return snap.data().uid || null;
}

async function addComment(uid, postId, text, taggedUsernames) {
  const cleanText = (text || "").toString().trim().slice(0, 500);
  if (!cleanText) throw new Error("Write something first.");
  const target = await resolveCommentTargetPost(db, postId);
  const targetPostId = target.postId;
  const postRef = db.collection("posts").doc(targetPostId);
  const postSnap = target.snapshot;
  if (!postSnap.exists) throw new Error("Post not found.");
  const postData = postSnap.data();
  if (postData.commentsEnabled === false) throw new Error("Comments are turned off for this post.");
  if (postData.linksEnabled === false && /https?:\/\//i.test(cleanText)) {
    throw new Error("Links are Disabled due to Users Privacy.");
  }

  const tagged = await resolveTaggedUsers(uid, taggedUsernames);
  const comment = { postId: targetPostId, uid, text: cleanText, taggedUids: tagged.map((t) => t.uid), likedBy: [], hidden: false, pinnedAt: null, createdAt: Date.now() };
  const ref = await db.collection("comments").add(comment);
  await postRef.update({ commentsCount: admin.firestore.FieldValue.increment(1) }).catch(() => {});

  const author = await getUserProfile(uid);
  if (tagged.length && author) {
    const authorName = `${author.firstName || ""} ${author.lastName || ""}`.trim() || `@${author.username}`;
    const postUrl = `/u/${author.username}#post-${targetPostId}`;
    for (const t of tagged) {
      if (t.uid === uid) continue;
      await addNotification(t.uid, "tag", `${authorName} tagged you in a comment.`, { postId: targetPostId, postUrl });
    }
  }

  return {
    id: ref.id,
    ...comment,
    likesCount: 0,
    likedByViewer: false,
    author: author ? {
      username: author.username, firstName: author.firstName || "", lastName: author.lastName || "",
      photoURL: author.showProfilePhoto === false ? null : (author.photoURL || null), isAdmin: isAdminEmail(author.email), verified: isVerificationActive(author),
    } : null,
  };
}

async function getComments(postId, viewerUid) {
  const target = await resolveCommentTargetPost(db, postId);
  const targetPostId = target.postId;
  const postSnap = target.snapshot;
  if (!postSnap.exists) throw new Error("Post not found.");
  const postOwnerUid = postSnap.data().uid;

  const snap = await db.collection("comments").where("postId", "==", targetPostId).limit(500).get();
  let comments = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  comments = comments.filter((c) => !c.hidden || c.uid === viewerUid || postOwnerUid === viewerUid);
  comments.sort((a, b) => {
    if (!!a.pinnedAt !== !!b.pinnedAt) return a.pinnedAt ? -1 : 1;
    return b.createdAt - a.createdAt;
  });

  const authors = await fetchUsersByUid(comments.map((c) => c.uid));
  return comments.map((c) => {
    const author = authors[c.uid];
    return {
      id: c.id,
      text: c.text,
      hidden: !!c.hidden,
      pinned: !!c.pinnedAt,
      createdAt: c.createdAt,
      isOwnComment: c.uid === viewerUid,
      likesCount: (c.likedBy || []).length,
      likedByViewer: (c.likedBy || []).includes(viewerUid),
      author: author ? {
        username: author.username, firstName: author.firstName || "", lastName: author.lastName || "",
        photoURL: author.showProfilePhoto === false ? null : (author.photoURL || null), isAdmin: isAdminEmail(author.email), verified: isVerificationActive(author),
      } : null,
    };
  }).map((c) => ({ ...c, canModerate: postOwnerUid === viewerUid }));
}

async function deleteComment(uid, commentId) {
  const ref = db.collection("comments").doc(commentId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Comment not found.");
  const comment = snap.data();
  const postSnap = await db.collection("posts").doc(comment.postId).get();
  if (!postSnap.exists || postSnap.data().uid !== uid) throw new Error("Only the post owner can delete comments.");
  await ref.delete();
  await db.collection("posts").doc(comment.postId).update({ commentsCount: admin.firestore.FieldValue.increment(-1) }).catch(() => {});
  const likeCount = (comment.likedBy || []).length;
  if (likeCount > 0) {
    await db.collection("users").doc(comment.uid).update({
      likesCount: admin.firestore.FieldValue.increment(-likeCount),
    }).catch(() => {});
  }
  return { ok: true };
}

async function toggleCommentHide(uid, commentId) {
  const ref = db.collection("comments").doc(commentId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Comment not found.");
  const comment = snap.data();
  const postSnap = await db.collection("posts").doc(comment.postId).get();
  if (!postSnap.exists || postSnap.data().uid !== uid) throw new Error("Only the post owner can hide comments.");
  const next = !comment.hidden;
  await ref.update({ hidden: next });
  return { hidden: next };
}

async function toggleCommentPin(uid, commentId) {
  const ref = db.collection("comments").doc(commentId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Comment not found.");
  const comment = snap.data();
  const postSnap = await db.collection("posts").doc(comment.postId).get();
  if (!postSnap.exists || postSnap.data().uid !== uid) throw new Error("Only the post owner can pin comments.");
  const next = comment.pinnedAt ? null : Date.now();
  await ref.update({ pinnedAt: next });
  return { pinned: !!next };
}

async function toggleCommentLike(uid, commentId) {
  const ref = db.collection("comments").doc(commentId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Comment not found.");
  const comment = snap.data();
  const likedBy = comment.likedBy || [];
  const alreadyLiked = likedBy.includes(uid);

  if (alreadyLiked) {
    await ref.update({ likedBy: admin.firestore.FieldValue.arrayRemove(uid) });
    await db.collection("users").doc(comment.uid).update({
      likesCount: admin.firestore.FieldValue.increment(-1),
    }).catch(() => {});
    if (comment.uid !== uid) fireAchievementHook("like", comment.uid, uid, -1, `comment:${commentId}`);
  } else {
    await ref.update({ likedBy: admin.firestore.FieldValue.arrayUnion(uid) });
    await db.collection("users").doc(comment.uid).update({
      likesCount: admin.firestore.FieldValue.increment(1),
    }).catch(() => {});
    if (comment.uid !== uid) fireAchievementHook("like", comment.uid, uid, 1, `comment:${commentId}`);
  }

  const updatedSnap = await ref.get();
  const updated = updatedSnap.data();
  return { likesCount: (updated.likedBy || []).length, likedByViewer: (updated.likedBy || []).includes(uid) };
}

async function togglePostLike(uid, postId) {
  const ref = db.collection("posts").doc(postId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Post not found.");
  const post = snap.data();

  const isReshare = !!(post.resharedFrom && post.resharedFrom.postId);
  const targetRef = isReshare ? db.collection("posts").doc(post.resharedFrom.postId) : ref;
  const targetSnap = isReshare ? await targetRef.get() : snap;
  if (!targetSnap.exists) throw new Error("Post not found.");
  const target = targetSnap.data();

  const likedBy = target.likedBy || [];
  const alreadyLiked = likedBy.includes(uid);

  if (alreadyLiked) {
    await targetRef.update({ likedBy: admin.firestore.FieldValue.arrayRemove(uid) });
    await db.collection("users").doc(target.uid).update({
      likesCount: admin.firestore.FieldValue.increment(-1),
    }).catch(() => {});
    if (target.uid !== uid) fireAchievementHook("like", target.uid, uid, -1, targetRef.id);
  } else {
    await targetRef.update({ likedBy: admin.firestore.FieldValue.arrayUnion(uid) });
    await db.collection("users").doc(target.uid).update({
      likesCount: admin.firestore.FieldValue.increment(1),
    }).catch(() => {});
    if (target.uid !== uid) {
      fireAchievementHook("like", target.uid, uid, 1, targetRef.id);
      const [liker, author] = await Promise.all([getUserProfile(uid), getUserProfile(target.uid)]);
      const likerName = liker ? (`${liker.firstName || ""} ${liker.lastName || ""}`.trim() || `@${liker.username}`) : "Someone";
      const postUrl = author ? `/u/${author.username}#post-${targetRef.id}` : null;
      await addNotification(target.uid, "like", `${likerName} liked your post.`, { postId: targetRef.id, postUrl });
    }
  }

  const updatedSnap = await targetRef.get();
  const updated = updatedSnap.data();
  return { likesCount: (updated.likedBy || []).length + (updated.bonusLikes || 0), likedByViewer: (updated.likedBy || []).includes(uid) };
}

async function getFollowList(uid, type, { offset = 0, limit = FOLLOW_LIST_MAX } = {}) {
  const start = Math.max(0, Math.floor(Number(offset) || 0));
  const size = Math.max(1, Math.min(FOLLOW_LIST_MAX, Math.floor(Number(limit) || FOLLOW_LIST_MAX)));
  const key = `${type}:${uid}`;
  const pageKey = `${start}:${size}`;
  const hit = followListCache.get(key);
  if (hit && Date.now() - hit.at < FOLLOW_LIST_TTL_MS && hit.pages.has(pageKey)) return hit.pages.get(pageKey);
  const inflightKey = `${key}|${pageKey}`;
  const existing = followListInflight.get(inflightKey);
  if (existing) return existing.promise;
  const pending = { invalidated: false, promise: null };
  pending.promise = loadFollowList(uid, type, start, size).then((page) => {
    if (!pending.invalidated) {
      if (followListCache.size >= 1000) followListCache.clear();
      let entry = followListCache.get(key);
      if (!entry || Date.now() - entry.at >= FOLLOW_LIST_TTL_MS) {
        entry = { at: Date.now(), pages: new Map() };
        followListCache.set(key, entry);
      }
      entry.pages.set(pageKey, page);
    }
    return page;
  }).finally(() => {
    if (followListInflight.get(inflightKey) === pending) followListInflight.delete(inflightKey);
  });
  followListInflight.set(inflightKey, pending);
  return pending.promise;
}

async function loadFollowList(uid, type, start, size) {
  const graph = await followGraph.get(uid);
  const all = [...(type === "followers" ? graph.in : graph.out)].sort().slice(0, FOLLOW_LIST_MAX);
  const otherUids = all.slice(start, start + size);
  const nextOffset = start + size < all.length ? start + size : null;
  if (!otherUids.length) return { users: [], nextOffset };

  const users = [];
  const docs = await loadUserDocsCached(otherUids);
  for (const id of otherUids) {
    const data = docs.get(id);
    if (!data || data.pendingDeletion) continue;
    users.push({
      uid: id,
      username: data.username || "",
      firstName: data.firstName || "",
      lastName: data.lastName || "",
      photoURL: data.showProfilePhoto === false ? null : (data.photoURL || null),
      isAdmin: isAdminEmail(data.email), verified: isVerificationActive(data),
    });
  }
  return { users, nextOffset };
}

async function getFollowingUids(uid) {
  const graph = await followGraph.get(uid);
  return [...graph.out].sort().slice(0, FOLLOW_LIST_MAX);
}

async function getFollowingFeed(uid, { limit = 20, markSeen = false } = {}) {
  const followingUids = await getFollowingUids(uid);
  if (!followingUids.length) {
    if (markSeen) {
      await updateUserProfile(uid, { lastSeenFeedAt: Date.now() }).catch(() => {});
      unseenFeedCache.delete(uid);
    }
    return [];
  }

  const promoExemptionCache = new Map();
  const visible = await fetchVisibleFollowingPosts(db, followingUids, uid, {
    limit,
    isFollowing: (authorUid, viewerUid) => isFollowing(authorUid, viewerUid),
    isPromotionalExempt: async (authorUid) => {
      if (!promoExemptionCache.has(authorUid)) {
        promoExemptionCache.set(authorUid, getUserProfile(authorUid).then((profile) => !!profile && (isVerificationActive(profile) || isAdminEmail(profile.email))));
      }
      return promoExemptionCache.get(authorUid);
    },
  });

  const authorUids = [...new Set(visible.map((p) => p.uid))];
  const authorsByUid = new Map();
  (await loadUserDocsCached(authorUids)).forEach((data, id) => {
    authorsByUid.set(id, {
      uid: id,
      username: data.username || "",
      firstName: data.firstName || "",
      lastName: data.lastName || "",
      photoURL: data.showProfilePhoto === false ? null : (data.photoURL || null),
      isAdmin: isAdminEmail(data.email), verified: isVerificationActive(data),
    });
  });

  const statsMap = await resolveEffectivePostStats(visible);

  const posts = visible.map((p) => {
    const stats = statsMap.get(p.id) || { likedBy: [], commentsCount: 0, commentsEnabled: true };
    return {
      id: p.id,
      author: authorsByUid.get(p.uid) || { uid: p.uid, username: "", firstName: "", lastName: "", photoURL: null },
      text: p.text || "",
      imageDataUrl: p.imageDataUrl || (p.hasImage ? `/api/posts/${p.id}/image` : null),
      createdAt: p.createdAt,
      likesCount: stats.likedBy.length + (stats.bonusLikes || 0),
      likedByViewer: stats.likedBy.includes(uid),
      commentsCount: stats.commentsCount,
      commentsEnabled: stats.commentsEnabled,
    };
  });

  if (markSeen) {
    await updateUserProfile(uid, { lastSeenFeedAt: Date.now() }).catch(() => {});
    unseenFeedCache.delete(uid);
  }
  return posts;
}

const DISCOVER_SCAN_LIMIT = 60;
const POST_IMAGE_TYPES = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

function looksLikePromotionalPost(text) {
  const value = String(text || "");
  if (isFollowSitePromotion(value)) return true;
  if (/https?:\/\/|www\.|\[[^\]]+\]\(https?:\/\//i.test(value)) return true;
  if (/\b(advertis(?:e|ed|ing|ement)?|promotion|promotional|sponsor(?:ed)?|affiliate|sale|discount|deal|offer|shop|order now|buy now|free trial|link in bio|dm to order)\b/i.test(value)) return true;
  const advertisingMarkers = [
    /\b(?:premium|non[- ]?voip|voip)\b/i,
    /\b(?:verification|verify|otp|rental)\b/i,
    /\b(?:available|instant delivery|replacement|guaranteed)\b/i,
    /\b(?:works for|text me|dm me|contact me)\b/i,
    /\b(?:numbers?|countries|service|product)\b/i,
  ];
  return advertisingMarkers.filter((pattern) => pattern.test(value)).length >= 2;
}

function feedAuthor(id, data) {
  return {
    uid: id,
    username: data.username || "",
    firstName: data.firstName || "",
    lastName: data.lastName || "",
    photoURL: data.showProfilePhoto === false ? null : (data.photoURL || null),
    isAdmin: isAdminEmail(data.email),
    verified: isVerificationActive(data),
  };
}

async function getDiscoverFeed(uid, { limit = 12, before = null } = {}) {
  const BATCH = Math.min(DISCOVER_SCAN_LIMIT, limit + 8);
  const MAX_ROUNDS = Math.ceil(DISCOVER_SCAN_LIMIT / BATCH);
  const visible = [];
  const authorDocs = new Map();
  let cursor = before ? Number(before) : null;
  let lastConsidered = null;
  let more = false;
  let sawAny = false;
  const viewer = await getUserProfile(uid);
  const viewerIsPremium = !!viewer && (isVerificationActive(viewer) || isAdminEmail(viewer.email));

  for (let round = 0; round < MAX_ROUNDS && visible.length < limit; round++) {
    let query = db.collection("posts").orderBy("createdAt", "desc");
    if (cursor != null) query = query.where("createdAt", "<", cursor);
    const snap = await query.limit(BATCH).get();
    const scanned = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!scanned.length) break;
    sawAny = true;

    const newAuthors = [...new Set(scanned.map((p) => p.uid))].filter((a) => !authorDocs.has(a));
    (await loadUserDocsCached(newAuthors)).forEach((data, id) => authorDocs.set(id, data));

    const needsFollowCheck = [...new Set(
      scanned
        .filter((p) => p.uid !== uid)
        .filter((p) => (p.visibility || "everyone") === "friends" || (authorDocs.get(p.uid) || {}).lockProfile)
        .map((p) => p.uid)
    )];
    if (needsFollowCheck.length) await primeFollowGraph(uid);
    const followChecks = await Promise.all(needsFollowCheck.map(async (a) => ({
      a,
      viewerFollows: await isFollowing(uid, a),
      authorFollows: await isFollowing(a, uid),
    })));
    const follow = new Map(followChecks.map((c) => [c.a, c]));

    let stoppedEarly = false;
    for (const p of scanned) {
      lastConsidered = p;
      const author = authorDocs.get(p.uid);
      if (!author || !author.username || author.banned || author.pendingDeletion) continue;
      const authorIsPremium = isVerificationActive(author) || isAdminEmail(author.email);
      if (p.moderationStatus && p.moderationStatus !== "allow" && !authorIsPremium && !isFollowSiteRuleBlock(p)) continue;
      if ((!p.moderationStatus || (p.moderationStatus === "allow" && !p.moderationReviewedAt)) && !authorIsPremium && legacyTextLooksPromotional(p.text)) {
        void blockLegacyPromotionalPost(p);
        continue;
      }
      if (p.uid !== uid) {
        const vis = p.visibility || "everyone";
        const rel = follow.get(p.uid) || { viewerFollows: false, authorFollows: false };
        if (vis === "only_me") continue;
        if (vis === "friends" && !(rel.viewerFollows && rel.authorFollows)) continue;
        if (author.lockProfile && !rel.viewerFollows) continue;
      }
      visible.push(p);
      if (visible.length >= limit) { stoppedEarly = lastConsidered.id !== scanned[scanned.length - 1].id; break; }
    }
    more = stoppedEarly || scanned.length === BATCH;
    cursor = scanned[scanned.length - 1].createdAt;
    if (scanned.length < BATCH) break;
  }
  if (!sawAny) return { posts: [], nextBefore: null };

  const statsMap = await resolveEffectivePostStats(visible);
  const posts = visible.map((p) => {
    const stats = statsMap.get(p.id) || { likedBy: [], commentsCount: 0, commentsEnabled: true, bonusLikes: 0 };
    const authorData = authorDocs.get(p.uid) || {};
    const promotional = looksLikePromotionalPost(p.text);
    const authorIsPremium = isVerificationActive(authorData) || isAdminEmail(authorData.email);
    const promoRestricted = promotional && !viewerIsPremium && !authorIsPremium;
    return {
      id: p.id,
      author: feedAuthor(p.uid, authorDocs.get(p.uid)),
      isOwn: p.uid === uid,
      promotional,
      promoRestricted,
      text: promoRestricted ? "" : (p.text || ""),
      imageUrl: promoRestricted ? null : (p.imageDataUrl ? `/api/posts/${p.id}/image` : null),
      taggedUids: p.taggedUids || [],
      visibility: p.visibility || "everyone",
      resharedFrom: p.resharedFrom || null,
      reshareEnabled: p.reshareEnabled !== false,
      linksEnabled: p.linksEnabled !== false,
      reshareCount: p.reshareCount || 0,
      pinnedAt: p.pinnedAt || null,
      editedAt: p.editedAt || null,
      createdAt: p.createdAt,
      likesCount: stats.likedBy.length + (stats.bonusLikes || 0),
      likedByViewer: stats.likedBy.includes(uid),
      commentsCount: stats.commentsCount,
      commentsEnabled: stats.commentsEnabled,
    };
  });

  return { posts, nextBefore: more && lastConsidered ? lastConsidered.createdAt : null };
}

async function getPostImage(viewerUid, postId) {
  const snap = await db.collection("posts").doc(String(postId || "")).get();
  if (!snap.exists) return null;
  const post = snap.data();
  const author = await getUserProfile(post.uid);
  const authorIsPremium = !!(author && (isVerificationActive(author) || isAdminEmail(author.email)));
  if (post.moderationStatus && post.moderationStatus !== "allow" && !authorIsPremium && !isFollowSiteRuleBlock(post)) return null;
  if ((!post.moderationStatus || (post.moderationStatus === "allow" && !post.moderationReviewedAt)) && !authorIsPremium && legacyTextLooksPromotional(post.text)) {
    await blockLegacyPromotionalPost({ id: snap.id, ...post });
    return null;
  }
  const match = POST_IMAGE_TYPES.exec(String(post.imageDataUrl || ""));
  if (!match) return null;
  if (post.uid !== viewerUid && looksLikePromotionalPost(post.text)) {
    const viewer = await getUserProfile(viewerUid);
    const viewerIsPremium = !!(viewer && (isVerificationActive(viewer) || isAdminEmail(viewer.email)));
    if (!authorIsPremium && !viewerIsPremium) return null;
  }
  if (post.uid !== viewerUid) {
    const vis = post.visibility || "everyone";
    if (vis === "only_me") return null;
    if (vis === "friends" && !(await isFollowing(post.uid, viewerUid))) return null;
  }
  return { mime: match[1], buffer: Buffer.from(match[2], "base64") };
}

const SUGGEST_POOL_TTL_MS = 60 * 60 * 1000;
let suggestPool = { at: 0, docs: null };

async function loadSuggestPool() {
  if (suggestPool.docs && Date.now() - suggestPool.at < SUGGEST_POOL_TTL_MS) return suggestPool.docs;
  const [popular, recent, plain] = await Promise.all([
    db.collection("users").orderBy("followersCount", "desc").limit(30).get().catch(() => null),
    db.collection("users").orderBy("createdAt", "desc").limit(30).get().catch(() => null),
    db.collection("users").limit(40).get().catch(() => null),
  ]);
  if (!popular && !recent && !plain) {
    if (suggestPool.docs) return suggestPool.docs;
    throw new Error("users query failed");
  }
  const seen = new Set();
  const docs = [];
  for (const snap of [popular, recent, plain]) {
    if (!snap) continue;
    for (const d of snap.docs) {
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      docs.push({ id: d.id, data: d.data() });
    }
  }
  suggestPool = { at: Date.now(), docs };
  return docs;
}

async function getSuggestedUsers(uid, limit = 6) {
  const [poolDocs, followingUids] = await Promise.all([
    loadSuggestPool(),
    getFollowingUids(uid).catch(() => []),
  ]);
  const following = new Set(followingUids);
  const seen = new Set();
  const pool = [];
  const docs = poolDocs;
  for (const doc of docs) {
    if (seen.has(doc.id)) continue;
    seen.add(doc.id);
    const u = doc.data;
    if (doc.id === uid || following.has(doc.id)) continue;
    if (!u.username || u.banned || u.pendingDeletion) continue;
    pool.push({ ...feedAuthor(doc.id, u), followersCount: u.followersCount || 0 });
  }
  const top = pool.slice(0, 24);
  for (let i = top.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [top[i], top[j]] = [top[j], top[i]];
  }
  return top.slice(0, limit);
}

const UNSEEN_FEED_TTL_MS = 120 * 1000;
const unseenFeedCache = new Map();
const unseenFeedInflight = new Map();
const recentPosts = createRecentPosts({ db });

async function getFollowingFeedUnseenCount(uid, cachedProfile) {
  const hit = unseenFeedCache.get(uid);
  if (hit && Date.now() - hit.at < UNSEEN_FEED_TTL_MS) return hit.count;
  const current = unseenFeedInflight.get(uid);
  if (current) return current;
  const pending = computeFollowingFeedUnseenCount(uid, cachedProfile).then((count) => {
    if (unseenFeedCache.size >= 5000) unseenFeedCache.clear();
    unseenFeedCache.set(uid, { count, at: Date.now() });
    return count;
  }).finally(() => {
    if (unseenFeedInflight.get(uid) === pending) unseenFeedInflight.delete(uid);
  });
  unseenFeedInflight.set(uid, pending);
  return pending;
}

async function computeFollowingFeedUnseenCount(uid, cachedProfile) {
  const followingUids = await getFollowingUids(uid);
  if (!followingUids.length) return 0;
  const profile = cachedProfile || (await getUserProfile(uid));
  const lastSeenFeedAt = profile?.lastSeenFeedAt || 0;
  const following = new Set(followingUids);

  let count = 0;
  for (const data of await recentPosts.list()) {
    if (!following.has(data.uid) || !(data.createdAt > lastSeenFeedAt)) continue;
    if (data.moderationStatus && data.moderationStatus !== "allow") continue;
    if ((!data.moderationStatus || (data.moderationStatus === "allow" && !data.moderationReviewedAt)) && legacyTextLooksPromotional(data.text)) {
      void blockLegacyPromotionalPost({ ...data });
      data.moderationStatus = "blocked";
      continue;
    }
    if ((data.visibility || "everyone") === "only_me") continue;
    count++;
  }
  return Math.min(count, 99);
}

const SEARCH_CACHE_TTL_MS = 60 * 1000;
const searchCache = new Map();

async function searchUsersByUsername(query, excludeUid, limit = 15) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const cacheKey = q + "|" + limit;
  let found = searchCache.get(cacheKey);
  if (!found || Date.now() - found.at > SEARCH_CACHE_TTL_MS) {
    const [usernameSnap, altSnap] = await Promise.all([
      db.collection("users")
        .where("username", ">=", q)
        .where("username", "<=", q + "\uf8ff")
        .limit(limit)
        .get(),
      db.collection("users")
        .where("altUsernames", "array-contains", q)
        .limit(limit)
        .get(),
    ]);
    const plain = (snap) => snap.docs.map((d) => { const data = d.data(); return { id: d.id, data: () => data }; });
    found = { at: Date.now(), username: plain(usernameSnap), alt: plain(altSnap) };
    if (searchCache.size >= 500) searchCache.clear();
    searchCache.set(cacheKey, found);
  }
  const usernameSnap = { docs: found.username };
  const altSnap = { docs: found.alt };

  const byUid = new Map();
  for (const d of usernameSnap.docs) {
    if (d.id === excludeUid || !d.data().username || d.data().pendingDeletion) continue;
    byUid.set(d.id, { doc: d, matchedAltUsername: null });
  }
  for (const d of altSnap.docs) {
    if (d.id === excludeUid || d.data().pendingDeletion) continue;
    if (!byUid.has(d.id)) byUid.set(d.id, { doc: d, matchedAltUsername: q });
  }

  return Array.from(byUid.values())
    .slice(0, limit)
    .map(({ doc, matchedAltUsername }) => {
      const data = doc.data();
      return {
        uid: doc.id,
        username: data.username,
        matchedAltUsername,
        firstName: data.firstName || "",
        lastName: data.lastName || "",
        photoURL: data.showProfilePhoto === false ? null : (data.photoURL || null),
        isAdmin: isAdminEmail(data.email), verified: isVerificationActive(data),
      };
    });
}

const LAST_ACTIVE_UPDATE_THROTTLE_MS = 2 * 60 * 1000;

const BACKGROUND_POLL_PATHS = ["/api/chess/hb", "/api/chats/stream", "/api/chats/unread", "/api/notifications/unread", "/api/feed/following/unseen-count", "/api/status/unseen-count", "/api/devices/prompt"];
const FRESH_PROFILE_PATHS = new Set(["/api/verification/initialize", "/api/coding/usage", "/api/billing"]);

function requireAuth(req, res, next) {
  const sessionId = req.cookies?.session;
  verifySession(sessionId, req)
    .then(async (uid) => {
      if (!uid) return res.status(401).json({ error: "not_authenticated" });
      const isBackgroundPoll = BACKGROUND_POLL_PATHS.some((p) => req.path.startsWith(p));
      const profileMaxAge = FRESH_PROFILE_PATHS.has(req.path) ? 0 : (isBackgroundPoll ? 60 * 1000 : undefined);
      const profile = await getUserProfile(uid, profileMaxAge);
      if (!profile || profile.pendingDeletion || profile.banned || isSessionRevoked(sessionId, profile)) {
        await deleteSession(sessionId);
        return res.status(401).json({ error: "not_authenticated" });
      }
      req.uid = uid;
      req.userProfile = profile;
      const activeSid = sessionSid(sessionId);
      if (activeSid && !BACKGROUND_POLL_PATHS.some((p) => req.path.startsWith(p))) touchDeviceSession(activeSid);
      if (!profile.lastActiveAt || Date.now() - profile.lastActiveAt > LAST_ACTIVE_UPDATE_THROTTLE_MS) {
        touchUserLastActive(uid, Date.now());
      }
      next();
    })
    .catch((err) => {
      checkQuotaError(err);
      res.status(401).json({ error: "not_authenticated" });
    });
}

async function optionalAuth(req, res, next) {
  try {
    const sessionId = req.cookies?.session;
    const uid = sessionId ? await verifySession(sessionId) : null;
    if (uid) {
      const profile = await getUserProfile(uid);
      if (profile && !profile.pendingDeletion && !profile.banned && !isSessionRevoked(sessionId, profile)) {
        req.uid = uid;
        req.userProfile = profile;
      }
    }
  } catch (err) {
    checkQuotaError(err);
  }
  next();
}

const ADMIN_PAGE_SIZE = 20;

function adminUserView(uid, data) {
  return {
    uid,
    username: data.username || "",
    firstName: data.firstName || "",
    lastName: data.lastName || "",
    email: data.email || "",
    telegramId: data.telegramId || "",
    githubId: data.githubId || "",
    githubLogin: data.githubLogin || "",
    photoURL: data.showProfilePhoto === false ? null : (data.photoURL || null),
    isAdmin: isAdminEmail(data.email),
    banned: !!data.banned,
    verified: isVerificationActive(data),
    verifiedExpiresAt: data.verifiedExpiresAt || null,
    verifiedVia: data.verifiedVia || null,
    coinBalance: data.coinBalance || 0,
  };
}

async function adminListUsers({ cursor } = {}) {
  let q = db.collection("users").orderBy("createdAt", "desc").limit(ADMIN_PAGE_SIZE);
  if (cursor) {
    const cursorSnap = await db.collection("users").doc(cursor).get();
    if (cursorSnap.exists) q = q.startAfter(cursorSnap);
  }
  const snap = await q.get();
  const results = snap.docs
    .filter((d) => !d.data().pendingDeletion && !isAdminEmail(d.data().email) && !d.data().banned)
    .map((d) => adminUserView(d.id, d.data()));
  const last = snap.docs.length === ADMIN_PAGE_SIZE ? snap.docs[snap.docs.length - 1].id : null;
  return { results, nextCursor: last };
}

async function adminSearchUsers(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const usernameSnap = await db.collection("users")
    .where("username", ">=", q)
    .where("username", "<=", q + "\uf8ff")
    .limit(20)
    .get();
  const results = new Map();
  usernameSnap.docs
    .filter((d) => d.data().username && !d.data().pendingDeletion && !isAdminEmail(d.data().email) && !d.data().banned)
    .forEach((d) => results.set(d.id, adminUserView(d.id, d.data())));

  if (/^\d+$/.test(q)) {
    const tgSnap = await db.collection("users").where("telegramId", "==", q).limit(5).get();
    tgSnap.docs
      .filter((d) => !d.data().pendingDeletion && !isAdminEmail(d.data().email) && !d.data().banned)
      .forEach((d) => results.set(d.id, adminUserView(d.id, d.data())));
  }

  if (/^\d+$/.test(q)) {
    const ghIdSnap = await db.collection("users").where("githubId", "==", q).limit(5).get();
    ghIdSnap.docs
      .filter((d) => !d.data().pendingDeletion && !isAdminEmail(d.data().email) && !d.data().banned)
      .forEach((d) => results.set(d.id, adminUserView(d.id, d.data())));
  }
  const ghLoginSnap = await db.collection("users").where("githubLoginLower", "==", q).limit(5).get();
  ghLoginSnap.docs
    .filter((d) => !d.data().pendingDeletion && !isAdminEmail(d.data().email) && !d.data().banned)
    .forEach((d) => results.set(d.id, adminUserView(d.id, d.data())));

  return Array.from(results.values());
}

async function adminListBannedUsers() {
  const snap = await db.collection("users").where("banned", "==", true).get();
  return snap.docs
    .filter((d) => !isAdminEmail(d.data().email))
    .map((d) => adminUserView(d.id, d.data()));
}

async function adminBanUser(uid) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  if (isAdminEmail(profile.email)) throw new Error("You can't ban the admin account.");
  await auth.updateUser(uid, { disabled: true });
  await db.collection("users").doc(uid).update({ banned: true, bannedAt: Date.now(), tempBanUntil: null, tempBanReason: null });
  await revokeAllSessions(uid);

  if (profile.email) {
    try {
      const name = `${profile.firstName || ""} ${profile.lastName || ""}`.trim() || profile.username || "there";
      const logLines = [
        "[Write your appeal message above this line]",
        "",
        "",
        "──── logs.txt ────",
        `Name: ${name}`,
        `Username: ${profile.username || "None"}`,
        `Email address: ${profile.email || "None"}`,
        "Password: None available",
        `Verified: ${profile.verified ? "Yes" : "No"}`,
        `2FA: ${profile.twoFactorEnabled ? "Yes" : "No"}`,
      ];
      const appealMailto =
        `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent("Urgent : Account Deactivation Appeal")}` +
        `&body=${encodeURIComponent(logLines.join("\n"))}`;
      const logFileText = [
        `Name: ${name}`,
        `Username: ${profile.username || "None"}`,
        `Email address: ${profile.email || "None"}`,
        "Password: None available",
        `Verified: ${profile.verified ? "Yes" : "No"}`,
        `2FA: ${profile.twoFactorEnabled ? "Yes" : "No"}`,
      ].join("\n");
      await sendBanNotificationEmail(profile.email, name, appealMailto, logFileText);
    } catch {
    }
  }

  return adminUserView(uid, (await getUserProfile(uid)) || profile);
}

async function tempBanUser(uid, ms, reason) {
  const profile = await getUserProfile(uid);
  if (!profile || isAdminEmail(profile.email)) return false;
  const now = Date.now();
  await auth.updateUser(uid, { disabled: true }).catch(() => {});
  await db.collection("users").doc(uid).update({ banned: true, bannedAt: now, tempBanUntil: now + ms, tempBanReason: String(reason || "") });
  await revokeAllSessions(uid);
  return true;
}

async function liftExpiredTempBans() {
  const snap = await db.collection("users").where("tempBanUntil", "<=", Date.now()).limit(50).get();
  for (const d of snap.docs) {
    const data = d.data();
    if (!data.banned) { await d.ref.update({ tempBanUntil: null, tempBanReason: null }).catch(() => {}); continue; }
    await auth.updateUser(d.id, { disabled: false }).catch(() => {});
    await d.ref.update({ banned: false, bannedAt: null, tempBanUntil: null, tempBanReason: null });
  }
}

async function adminUnbanUser(uid) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  await auth.updateUser(uid, { disabled: false });
  await db.collection("users").doc(uid).update({ banned: false, bannedAt: null, tempBanUntil: null, tempBanReason: null });
  return adminUserView(uid, { ...profile, banned: false });
}

async function adminVerifyUser(uid, opts = {}) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  const verifiedExpiresAt = opts.expiresAt || null;
  const verifiedVia = opts.via || "admin";
  await db.collection("users").doc(uid).update({ verified: true, verifiedAt: Date.now(), verifiedExpiresAt, verifiedVia });
  return adminUserView(uid, { ...profile, verified: true, verifiedExpiresAt, verifiedVia });
}

async function adminUnverifyUser(uid) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  await db.collection("users").doc(uid).update({ verified: false, verifiedAt: null, verifiedExpiresAt: null, verifiedVia: null });
  return adminUserView(uid, { ...profile, verified: false, verifiedExpiresAt: null, verifiedVia: null });
}

const PAID_VERIFICATION_DAYS = 30;

async function createVerificationPayment(uid, reference, amountKobo, rollover = false) {
  await db.collection("verificationPayments").doc(reference).set({
    uid,
    amountKobo,
    rollover: !!rollover,
    status: "pending",
    createdAt: Date.now(),
  });
}

async function getVerificationPayment(reference) {
  const snap = await db.collection("verificationPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}

async function settlePremiumReferralPayment({ uid, eventKey, gatewayReference = null, paymentRef = null, forceRenewal = false, buildUserUpdate }) {
  const now = Date.now();
  const eventId = crypto.createHash("sha256").update(String(eventKey)).digest("hex");
  const eventRef = db.collection("premiumReferralRewards").doc(eventId);
  const buyerRef = db.collection("users").doc(uid);
  const priorPaymentQuery = db.collection("verificationPayments")
    .where("uid", "==", uid)
    .where("status", "==", "success")
    .limit(1);

  const result = await db.runTransaction(async (tx) => {
    const [buyerSnap, eventSnap, paymentSnap] = await Promise.all([
      tx.get(buyerRef),
      tx.get(eventRef),
      paymentRef ? tx.get(paymentRef) : Promise.resolve(null),
    ]);
    if (!buyerSnap.exists) throw new Error("Account not found.");
    const buyer = buyerSnap.data();

    if (paymentRef && paymentSnap?.exists && paymentSnap.data().status === "success") {
      return { alreadyProcessed: true, uid, expiresAt: buyer.verifiedExpiresAt || null };
    }
    if (paymentRef && (!paymentSnap?.exists || paymentSnap.data().status !== "claimed")) {
      throw new Error("Premium payment is not in a claimable state.");
    }
    if (eventSnap.exists) {
      if (paymentRef) tx.update(paymentRef, { status: "success", confirmedAt: now });
      return { alreadyProcessed: true, uid, expiresAt: buyer.verifiedExpiresAt || null };
    }

    let priorPaymentSnap = null;
    if (!buyer.premiumFirstPaymentAt && buyer.verifiedVia !== "payment" && !forceRenewal) {
      priorPaymentSnap = await tx.get(priorPaymentQuery);
    }
    const priorPaymentDoc = priorPaymentSnap && !priorPaymentSnap.empty ? priorPaymentSnap.docs[0] : null;
    const firstPayment = isFirstPremiumPayment({
      hasFirstPaymentMarker: !!buyer.premiumFirstPaymentAt,
      verifiedVia: buyer.verifiedVia || null,
      hasPriorSuccessfulPayment: !!priorPaymentDoc,
      forceRenewal,
    });

    const ancestors = [];
    const seenUids = new Set([uid]);
    let ancestorUid = buyer.referredBy;
    for (let generation = 1; generation <= 3 && ancestorUid; generation += 1) {
      const nextUid = String(ancestorUid);
      if (seenUids.has(nextUid)) break;
      seenUids.add(nextUid);
      const ancestorRef = db.collection("users").doc(nextUid);
      const ancestorSnap = await tx.get(ancestorRef);
      if (!ancestorSnap.exists) break;
      const data = ancestorSnap.data();
      ancestors.push({ uid: nextUid, ref: ancestorRef, data, eligible: isVerificationActive(data), business: isBusinessActive(data) });
      ancestorUid = data.referredBy;
    }

    const mutation = buildUserUpdate(buyer, now);
    const markerAt = buyer.premiumFirstPaymentAt ||
      (priorPaymentDoc && (priorPaymentDoc.data().createdAt || priorPaymentDoc.data().confirmedAt)) ||
      ((buyer.verifiedVia === "payment" || forceRenewal) ? (buyer.verifiedAt || now) : now);
    const markerReference = buyer.premiumFirstPaymentReference ||
      (priorPaymentDoc ? priorPaymentDoc.id :
        ((buyer.verifiedVia === "payment" || forceRenewal) ? "legacy_premium_payment" : String(gatewayReference || eventKey)));
    const marker = {
      premiumFirstPaymentAt: markerAt,
      premiumFirstPaymentReference: markerReference,
    };
    tx.set(buyerRef, { ...mutation.fields, ...marker }, { merge: true });

    const plannedAwards = planPremiumReferralAwards(ancestors, firstPayment);
    const auditedAwards = [];
    const affectedUids = [];
    const notifiedUids = [];
    for (let index = 0; index < plannedAwards.length; index += 1) {
      const planned = plannedAwards[index];
      const ancestor = ancestors[index];
      const audit = { ...planned };
      if (planned.rewardType === "cash") {
        tx.update(ancestor.ref, { nairaBalance: admin.firestore.FieldValue.increment(planned.amountNgn) });
        affectedUids.push(ancestor.uid);
        const notificationId = crypto.createHash("sha256").update(`${eventId}:${ancestor.uid}`).digest("hex");
        const notificationRef = db.collection("notifications").doc(notificationId);
        tx.set(notificationRef, {
          uid: ancestor.uid,
          type: "premium_referral_cash",
          message: `You've received a cash prize of ₦${planned.amountNgn}!`,
          meta: { amountNgn: planned.amountNgn, generation: planned.generation, referredUid: uid, paymentReference: gatewayReference || String(eventKey), actionUrl: "/account" },
          createdAt: now,
          read: false,
        });
        notifiedUids.push(ancestor.uid);
      } else if (planned.rewardType === "coins") {
        if (coinLedgerMismatch(ancestor.data) || isCoinRestricted(ancestor.data)) {
          audit.rewardType = "none";
          audit.coins = 0;
          audit.reason = coinLedgerMismatch(ancestor.data) ? "referrer_coin_ledger_mismatch" : "referrer_coin_balance_restricted";
        } else {
          const ledger = appendCoinLedger(tx, ancestor.ref, ancestor.data, planned.coins, "premium_referral_renewal", {
            referredUid: uid,
            generation: planned.generation,
            paymentReference: gatewayReference || String(eventKey),
          });
          tx.update(ancestor.ref, { coinBalance: admin.firestore.FieldValue.increment(planned.coins), ...ledger });
          affectedUids.push(ancestor.uid);
        }
      }
      auditedAwards.push(audit);
    }

    tx.set(eventRef, {
      eventKey: String(eventKey),
      paymentReference: gatewayReference || String(eventKey),
      uid,
      eventType: firstPayment ? "first_successful_premium_payment" : "premium_renewal_or_rollover",
      firstPayment,
      processedAt: now,
      awards: auditedAwards,
    });
    if (paymentRef) tx.update(paymentRef, { status: "success", confirmedAt: now, referralRewardsProcessedAt: now });
    return { alreadyProcessed: false, uid, expiresAt: mutation.expiresAt || null, firstPayment, affectedUids, notifiedUids };
  });

  if (!result.alreadyProcessed) {
    invalidateUserProfileCache(uid);
    for (const affectedUid of result.affectedUids) invalidateUserProfileCache(affectedUid);
    for (const notifiedUid of result.notifiedUids) invalidateNotifState(notifiedUid);
  }
  return result;
}

async function finalizeVerificationPayment(reference, paystackData) {
  const ref = db.collection("verificationPayments").doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.inProgress) return { alreadyProcessed: true };
  if (claim.failed) throw new Error("Payment was not successful.");

  const record = claim.record;
  const settled = await settlePremiumReferralPayment({
    uid: record.uid,
    eventKey: `verification-payment:${reference}`,
    gatewayReference: reference,
    paymentRef: ref,
    forceRenewal: !!record.rollover,
    buildUserUpdate: (user, now) => {
      const expiresAt = nextVerificationExpiry(user.verifiedExpiresAt, now, PAID_VERIFICATION_DAYS, isVerificationActive(user));
      return {
        fields: { verified: true, verifiedAt: user.verifiedAt || now, verifiedExpiresAt: expiresAt, verifiedVia: "payment" },
        expiresAt,
      };
    },
  });
  if (settled.alreadyProcessed) return { alreadyProcessed: true, uid: record.uid, expiresAt: settled.expiresAt, rollover: !!record.rollover };
  const expiresAt = settled.expiresAt;
  await saveBillingAuthorization(record.uid, paystackData);
  await addNotification(record.uid, "verified", "You are now Verified", { expiresAt });
  await creditReferralCommission(record.uid, record.amountKobo / 100, "account verification");

  return { alreadyProcessed: false, uid: record.uid, expiresAt, rollover: !!record.rollover };
}

const API_PLAN_DAYS = 30;

const API_PLANS = {
  free: { name: "Free", apiKeys: 1, streamHours: 6, watermark: true, customVisitPage: false, priceNgn: 0, monthlyRequests: 100 },
  starter: { name: "Starter", apiKeys: 3, streamHours: 12, watermark: true, customVisitPage: false, priceNgn: 0, monthlyRequests: 500 },
  standard: { name: "Standard", apiKeys: 5, streamHours: 24, watermark: true, customVisitPage: false, priceNgn: 7500, monthlyRequests: 1000 },
  pro: { name: "Pro", apiKeys: 10, streamHours: 72, watermark: false, customVisitPage: false, priceNgn: 13500, monthlyRequests: 500 },
  max: { name: "Max", apiKeys: 15, streamHours: 168, watermark: false, customVisitPage: true, priceNgn: 20500, monthlyRequests: Infinity },
};

const MAX_PASSKEYS_VERIFIED = 3;
const MAX_PASSKEYS_UNVERIFIED = 1;

const PURCHASABLE_API_PLANS = ["standard", "pro", "max"];

const TRADING_PLAN_DAYS = 30;

const TRADING_PLANS = {
  free: { name: "Free", priceNgn: 0, requiresVerification: false, manualTradesPerWeek: 6, maxPositions: 2, aiTrading: false, community: false, coinsOnProfit: 0, instantBonusNgn: 0 },
  starter: { name: "Starter", priceNgn: 0, requiresVerification: true, manualTradesPerWeek: 10, maxPositions: 5, aiTrading: false, community: false, coinsOnProfit: 3, instantBonusNgn: 0 },
  standard: { name: "Standard", priceNgn: 5000, requiresVerification: false, manualTradesPerWeek: 14, maxPositions: 7, aiTrading: false, community: true, coinsOnProfit: 5, instantBonusNgn: 0 },
  pro: { name: "Pro", priceNgn: 10000, requiresVerification: false, manualTradesPerWeek: 30, maxPositions: 15, aiTrading: true, community: true, coinsOnProfit: 10, instantBonusNgn: 0 },
  max: { name: "Max", priceNgn: 15000, requiresVerification: false, manualTradesPerWeek: 50, maxPositions: 20, aiTrading: true, community: true, coinsOnProfit: 25, instantBonusNgn: 500 },
};

const PURCHASABLE_TRADING_PLANS = ["standard", "pro", "max"];
const TRADING_PROFIT_ROI_THRESHOLD = 100;

function getEffectiveTradingPlan(data) {
  if (!data) return "free";
  if (isAdminEmail(data.email)) return "max";
  if (data.tradingPlanPaid && TRADING_PLANS[data.tradingPlanPaid] && data.tradingPlanExpiresAt && Date.now() < data.tradingPlanExpiresAt) {
    return data.tradingPlanPaid;
  }
  if (isVerificationActive(data)) return "starter";
  return "free";
}

function getTradingPlanConfig(data) {
  return TRADING_PLANS[getEffectiveTradingPlan(data)];
}

async function createTradingPlanPayment(uid, reference, amountKobo, plan) {
  await db.collection("tradingPlanPayments").doc(reference).set({
    uid,
    plan,
    amountKobo,
    status: "pending",
    createdAt: Date.now(),
  });
}

async function getTradingPlanPayment(reference) {
  const snap = await db.collection("tradingPlanPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}

async function finalizeTradingPlanPayment(reference, paystackData) {
  const ref = db.collection("tradingPlanPayments").doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.inProgress) return { alreadyProcessed: true };
  if (claim.failed) throw new Error("Payment was not successful.");

  const record = claim.record;
  const plan = TRADING_PLANS[record.plan];
  const expiresAt = Date.now() + TRADING_PLAN_DAYS * 24 * 60 * 60 * 1000;
  await db.collection("users").doc(record.uid).update({
    tradingPlanPaid: record.plan,
    tradingPlanPurchasedAt: Date.now(),
    tradingPlanExpiresAt: expiresAt,
  });
  if (plan.instantBonusNgn) {
    await db.collection("users").doc(record.uid).set({ nairaBalance: admin.firestore.FieldValue.increment(plan.instantBonusNgn) }, { merge: true });
  }
  invalidateUserProfileCache(record.uid);
  await ref.update({ status: "success", confirmedAt: Date.now() });
  await saveBillingAuthorization(record.uid, paystackData);
  await addNotification(record.uid, "trading_plan", `Your ${plan.name} Trading plan is now active`, { plan: record.plan, expiresAt });
  await creditReferralCommission(record.uid, record.amountKobo / 100, "Trading plan purchase");

  return { alreadyProcessed: false, uid: record.uid, plan: record.plan, expiresAt, instantBonusNgn: plan.instantBonusNgn || 0 };
}

function tradingWeekWindow(profile) {
  const start = profile.tradingWeekStart || 0;
  const now = Date.now();
  if (!start || now - start > TRADING_PLAN_DAYS * 24 * 60 * 60 * 1000) {
    return { start: now, count: 0, resetNeeded: true };
  }
  return { start, count: profile.tradingWeekCount || 0, resetNeeded: false };
}

async function checkAndIncrementManualTradeQuota(uid) {
  const ref = db.collection("users").doc(uid);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
    const profile = snap.data();
    const plan = getTradingPlanConfig(profile);
    const window = tradingWeekWindow(profile);
    if (window.count >= plan.manualTradesPerWeek) {
      const resetAt = window.start + TRADING_PLAN_DAYS * 24 * 60 * 60 * 1000;
      throw Object.assign(
        new Error(`You've used all ${plan.manualTradesPerWeek} manual trades on the ${plan.name} plan this period. Resets ${new Date(resetAt).toLocaleString("en-NG")}.`),
        { status: 403 }
      );
    }
    tx.set(ref, { tradingWeekStart: window.start, tradingWeekCount: window.count + 1 }, { merge: true });
    return { remaining: plan.manualTradesPerWeek - (window.count + 1) };
  });
}

async function checkPositionLimit(uid, openPositionCount) {
  const profile = await getUserProfile(uid);
  if (!profile) throw Object.assign(new Error("Account not found."), { status: 404 });
  const plan = getTradingPlanConfig(profile);
  if (openPositionCount >= plan.maxPositions) {
    throw Object.assign(
      new Error(`Your ${plan.name} plan allows up to ${plan.maxPositions} open positions at a time.`),
      { status: 403 }
    );
  }
  return true;
}

async function requireAiTradingAccess(uid) {
  const profile = await getUserProfile(uid);
  if (!profile) throw Object.assign(new Error("Account not found."), { status: 404 });
  const plan = getTradingPlanConfig(profile);
  if (!plan.aiTrading) {
    throw Object.assign(new Error(`Auto Trading is a Pro and Max plan feature. You're on the ${plan.name} plan.`), { status: 403 });
  }
  return true;
}

async function requireCommunityAccess(uid) {
  const profile = await getUserProfile(uid);
  if (!profile) throw Object.assign(new Error("Account not found."), { status: 404 });
  const plan = getTradingPlanConfig(profile);
  if (!plan.community) {
    throw Object.assign(new Error(`The community chat is a Standard plan and above feature. You're on the ${plan.name} plan.`), { status: 403 });
  }
  return { profile, plan };
}

async function creditTradingProfitCoins(uid, roiPercent, isDemo) {
  if (isDemo || roiPercent < TRADING_PROFIT_ROI_THRESHOLD) return { credited: 0 };
  const profile = await getUserProfile(uid);
  if (!profile) return { credited: 0 };
  const plan = getTradingPlanConfig(profile);
  if (!plan.coinsOnProfit) return { credited: 0 };
  const userRef = db.collection("users").doc(uid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const data = snap.exists ? snap.data() : {};
    const ledger = appendCoinLedger(tx, userRef, data, plan.coinsOnProfit, "trading_profit", { roiPercent });
    tx.set(userRef, { coinBalance: admin.firestore.FieldValue.increment(plan.coinsOnProfit), ...ledger }, { merge: true });
  });
  invalidateUserProfileCache(uid);
  await addNotification(uid, "trading_profit_coins", `You earned ${plan.coinsOnProfit} coins for a live trade closed at ${roiPercent.toFixed(0)}% ROI`, { coins: plan.coinsOnProfit, roiPercent });
  return { credited: plan.coinsOnProfit };
}

const COMMUNITY_CHAT_NAME = "ES TEAMS FT SIGNALS";
const COMMUNITY_CHAT_MAX_LEN = 1000;
const COMMUNITY_CHAT_PAGE_SIZE = 50;

async function sendCommunityMessage(uid, text, attachment, replyTo) {
  const { profile } = await requireCommunityAccess(uid);
  const trimmed = String(text || "").trim();
  const cleanAttachment = validateSupportAttachment(attachment);
  if (!trimmed && !cleanAttachment) throw Object.assign(new Error("Type a message first."), { status: 400 });
  if (trimmed.length > COMMUNITY_CHAT_MAX_LEN) throw Object.assign(new Error("Message is too long."), { status: 400 });
  const cleanReplyTo = replyTo && replyTo.id
    ? {
        id: String(replyTo.id),
        username: String(replyTo.username || "Trader").slice(0, 40),
        text: String(replyTo.text || "").slice(0, 140),
        isImage: !!replyTo.isImage,
      }
    : null;
  const now = Date.now();
  const msgRef = db.collection("communityChat").doc();
  const messageDoc = {
    uid,
    username: profile.username || "Trader",
    text: trimmed,
    createdAt: now,
    attachmentDataUrl: cleanAttachment ? cleanAttachment.dataUrl : null,
    attachmentType: cleanAttachment ? cleanAttachment.type : null,
    replyTo: cleanReplyTo,
  };
  await msgRef.set(messageDoc);
  return { id: msgRef.id, ...messageDoc };
}

async function getCommunityMessages(uid, { limit = COMMUNITY_CHAT_PAGE_SIZE, after = null } = {}) {
  await requireCommunityAccess(uid);
  return fetchCommunityMessagePage(db, admin.firestore.FieldPath.documentId(), { limit, after });
}

async function deleteCommunityMessage(uid, msgId) {
  await requireCommunityAccess(uid);
  const ref = db.collection("communityChat").doc(String(msgId || ""));
  const snap = await ref.get();
  if (!snap.exists) throw Object.assign(new Error("Message not found."), { status: 404 });
  const data = snap.data();
  if (data.uid !== uid) throw Object.assign(new Error("You can only delete your own messages."), { status: 403 });
  await ref.delete();
  return { id: ref.id };
}

const RENEW_LOOKAHEAD_MS = 24 * 60 * 60 * 1000;
const RENEW_RETRY_COOLDOWN_MS = 4 * 60 * 60 * 1000;
const RENEW_MAX_ATTEMPTS = 3;

const RENEWABLE_PRODUCTS = {
  verification: {
    autoField: "verificationAutoRenew",
    expiryField: "verifiedExpiresAt",
    days: PAID_VERIFICATION_DAYS,
    label: "Account verification",
    commissionLabel: "account verification",
    priceNgn: () => VERIFICATION_ROLLOVER_PRICE_NGN,
    applyRenewal: (expiresAt) => ({
      verified: true,
      verifiedAt: Date.now(),
      verifiedExpiresAt: expiresAt,
      verifiedVia: "payment",
    }),
  },
  livetv: {
    autoField: "apiPlanAutoRenew",
    expiryField: "apiPlanExpiresAt",
    planField: "apiPlanPaid",
    days: API_PLAN_DAYS,
    label: "Live TV API plan",
    commissionLabel: "Live TV API plan renewal",
    priceNgn: (data) => API_PLANS[data.apiPlanPaid]?.priceNgn || 0,
    applyRenewal: (expiresAt) => ({ apiPlanExpiresAt: expiresAt }),
  },
  devapi: {
    autoField: "devApiPlanAutoRenew",
    expiryField: "devApiPlanExpiresAt",
    planField: "devApiPlanPaid",
    days: DEV_API_PLAN_DAYS,
    label: "Developer API plan",
    commissionLabel: "Developer API plan renewal",
    priceNgn: (data) => DEV_API_PLANS[data.devApiPlanPaid]?.priceNgn || 0,
    applyRenewal: (expiresAt) => ({ devApiPlanExpiresAt: expiresAt }),
  },
  coding: {
    autoField: "codingPlanAutoRenew",
    expiryField: "codingPlanExpiresAt",
    planField: "codingPlanPaid",
    days: CODING_PLAN_DAYS,
    label: "COD\\NG plan",
    commissionLabel: "COD\\NG plan renewal",
    priceNgn: (data) => CODING_PLAN_DEFS[data.codingPlanPaid]?.priceNgn || 0,
    applyRenewal: (expiresAt) => ({ codingPlanExpiresAt: expiresAt }),
  },
};

async function saveBillingAuthorization(uid, paystackData) {
  try {
    const auth = paystackData && paystackData.authorization;
    if (!auth || !auth.authorization_code || auth.reusable === false) return;
    await db.collection("users").doc(uid).set(
      {
        billingAuth: {
          code: auth.authorization_code,
          last4: auth.last4 || "",
          brand: auth.brand || auth.card_type || "",
          bank: auth.bank || "",
          expMonth: auth.exp_month || "",
          expYear: auth.exp_year || "",
          email: (paystackData.customer && paystackData.customer.email) || "",
          savedAt: Date.now(),
        },
      },
      { merge: true }
    );
  } catch (err) {
    console.error("saveBillingAuthorization failed:", err.message);
  }
}

function billingCardSummary(profile) {
  const auth = profile && profile.billingAuth;
  if (!auth || !auth.code) return null;
  return {
    last4: auth.last4 || "",
    brand: auth.brand || "",
    bank: auth.bank || "",
    expMonth: auth.expMonth || "",
    expYear: auth.expYear || "",
    savedAt: auth.savedAt || null,
  };
}

async function removeBillingAuthorization(uid) {
  const update = { billingAuth: admin.firestore.FieldValue.delete() };
  for (const key of Object.keys(RENEWABLE_PRODUCTS)) {
    update[RENEWABLE_PRODUCTS[key].autoField] = false;
  }
  await db.collection("users").doc(uid).update(update);
  return { ok: true };
}

async function setAutoRenew(uid, product, enabled) {
  const config = RENEWABLE_PRODUCTS[product];
  if (!config) throw Object.assign(new Error("Unknown subscription."), { status: 400 });
  const profile = await getUserProfile(uid);
  if (!profile) throw Object.assign(new Error("Account not found."), { status: 404 });
  if (enabled && !billingCardSummary(profile)) {
    throw Object.assign(
      new Error("No saved card yet. Pay for this once and your card is saved for renewals."),
      { status: 400 }
    );
  }
  await db.collection("users").doc(uid).set({ [config.autoField]: !!enabled }, { merge: true });
  return { product, enabled: !!enabled };
}

function renewalDueState(data, product, now) {
  const config = RENEWABLE_PRODUCTS[product];
  const expiresAt = data[config.expiryField] || 0;
  if (!expiresAt) return { due: false };
  if (config.planField && !data[config.planField]) return { due: false };
  if (expiresAt > now + RENEW_LOOKAHEAD_MS) return { due: false };
  return { due: true, expiresAt, lapsed: expiresAt <= now };
}

async function claimRenewalAttempt(uid, product, now) {
  const config = RENEWABLE_PRODUCTS[product];
  const userRef = db.collection("users").doc(uid);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) return null;
    const data = snap.data();
    if (!data[config.autoField]) return null;
    if (!data.billingAuth || !data.billingAuth.code) return null;
    const state = renewalDueState(data, product, now);
    if (!state.due) return null;
    const prev = (data.renewState && data.renewState[product]) || {};
    const sameCycle = prev.cycle === state.expiresAt;
    if (sameCycle && prev.lastAttemptAt && now - prev.lastAttemptAt < RENEW_RETRY_COOLDOWN_MS) return null;
    if (sameCycle && (prev.attempts || 0) >= RENEW_MAX_ATTEMPTS) return null;
    tx.set(
      userRef,
      {
        renewState: {
          [product]: {
            cycle: state.expiresAt,
            attempts: (sameCycle ? prev.attempts || 0 : 0) + 1,
            lastAttemptAt: now,
          },
        },
      },
      { merge: true }
    );
    return { data, expiresAt: state.expiresAt, attempt: (sameCycle ? prev.attempts || 0 : 0) + 1 };
  });
}

async function renewOneSubscription(uid, product, claimed, chargeFn) {
  const config = RENEWABLE_PRODUCTS[product];
  const data = claimed.data;
  const basePriceNgn = config.priceNgn(data);
  const priceNgn = product === "verification" ? basePriceNgn : discountedCashPrice(basePriceNgn, data);
  const userRef = db.collection("users").doc(uid);

  if (!priceNgn) {
    await userRef.set({ [config.autoField]: false }, { merge: true });
    return { uid, product, outcome: "no_price" };
  }

  let charge;
  try {
    charge = await chargeFn({
      email: data.billingAuth.email || data.email,
      amountKobo: priceNgn * 100,
      authorizationCode: data.billingAuth.code,
      metadata: { uid, purpose: "auto_renew", product },
    });
  } catch (err) {
    charge = { status: "failed", gateway_response: err.message };
  }

  if (charge && charge.status === "success") {
    const base = Math.max(Date.now(), claimed.expiresAt);
    const nextExpiry = base + config.days * 24 * 60 * 60 * 1000;
    const renewalFields = {
      ...config.applyRenewal(nextExpiry),
      renewState: { [product]: admin.firestore.FieldValue.delete() },
    };
    if (product === "verification") {
      const settled = await settlePremiumReferralPayment({
        uid,
        eventKey: `auto-renew:verification:${uid}:${claimed.expiresAt}`,
        gatewayReference: charge.reference || null,
        forceRenewal: true,
        buildUserUpdate: () => ({ fields: renewalFields, expiresAt: nextExpiry }),
      });
      if (settled.alreadyProcessed) return { uid, product, outcome: "already_processed", expiresAt: settled.expiresAt };
    } else {
      await userRef.set(renewalFields, { merge: true });
    }
    await addNotification(
      uid,
      "auto_renew",
      `${config.label} renewed. ₦${priceNgn.toLocaleString("en-NG")} was charged to your saved card.`,
      { product, expiresAt: nextExpiry, amountNgn: priceNgn }
    );
    await creditReferralCommission(uid, priceNgn, config.commissionLabel).catch(() => {});
    return { uid, product, outcome: "renewed", expiresAt: nextExpiry };
  }

  const reason = (charge && (charge.gateway_response || charge.message)) || "The charge did not go through.";
  const lapsedNow = claimed.expiresAt <= Date.now();

  if (lapsedNow || claimed.attempt >= RENEW_MAX_ATTEMPTS) {
    await userRef.set({ [config.autoField]: false }, { merge: true });
    await addNotification(
      uid,
      "auto_renew_failed",
      `${config.label} could not be renewed and has now ended. ${reason}`,
      { product, reason }
    );
    return { uid, product, outcome: "ended", reason };
  }

  if (claimed.attempt === 1) {
    await addNotification(
      uid,
      "auto_renew_retry",
      `We could not charge your saved card for your ${config.label}. We will try again before it expires.`,
      { product, reason }
    );
  }
  return { uid, product, outcome: "failed", reason };
}

async function runSubscriptionRenewals(chargeFn) {
  const now = Date.now();
  const results = [];
  for (const product of Object.keys(RENEWABLE_PRODUCTS)) {
    const config = RENEWABLE_PRODUCTS[product];
    let snap;
    try {
      snap = await db.collection("users").where(config.autoField, "==", true).get();
    } catch (err) {
      console.error(`[auto-renew] query failed for ${product}:`, err.message);
      checkQuotaError(err);
      continue;
    }
    for (const doc of snap.docs) {
      const quick = renewalDueState(doc.data(), product, now);
      if (!quick.due) continue;
      let claimed;
      try {
        claimed = await claimRenewalAttempt(doc.id, product, now);
      } catch (err) {
        console.error(`[auto-renew] claim failed for ${doc.id}/${product}:`, err.message);
        continue;
      }
      if (!claimed) continue;
      try {
        results.push(await renewOneSubscription(doc.id, product, claimed, chargeFn));
      } catch (err) {
        console.error(`[auto-renew] charge failed for ${doc.id}/${product}:`, err.message);
        results.push({ uid: doc.id, product, outcome: "error", reason: err.message });
      }
    }
  }
  if (results.length) {
    const summary = results.reduce((acc, r) => {
      acc[r.outcome] = (acc[r.outcome] || 0) + 1;
      return acc;
    }, {});
    console.log("[auto-renew] " + JSON.stringify(summary));
  }
  return results;
}

function getEffectiveApiPlan(data) {
  if (!data) return "free";
  if (isBusinessActive(data)) return "max";
  if (data.apiPlanPaid && API_PLANS[data.apiPlanPaid] && data.apiPlanExpiresAt && Date.now() < data.apiPlanExpiresAt) {
    return data.apiPlanPaid;
  }
  if (isVerificationActive(data)) return "starter";
  return "free";
}

function getApiPlanConfig(data) {
  return API_PLANS[getEffectiveApiPlan(data)];
}

const BONUS_CODE_AMOUNTS = [5, 10, 25, 50, 100];
const BONUS_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateBonusCodeString() {
  const bytes = crypto.randomBytes(8);
  let out = "";
  for (let i = 0; i < 8; i++) out += BONUS_CODE_ALPHABET[bytes[i] % BONUS_CODE_ALPHABET.length];
  return out;
}

async function createBonusCode(adminUid, amount, maxRedemptions) {
  const parsedAmount = Number(amount);
  if (!BONUS_CODE_AMOUNTS.includes(parsedAmount)) {
    throw new Error(`Bonus amount must be one of: ${BONUS_CODE_AMOUNTS.join(", ")}.`);
  }
  const limit = Number(maxRedemptions);
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("Max redemptions must be a positive whole number.");
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateBonusCodeString();
    const ref = db.collection("bonusCodes").doc(code);
    const snap = await ref.get();
    if (snap.exists) continue;
    const entry = {
      code,
      amount: parsedAmount,
      maxRedemptions: limit,
      redemptionsCount: 0,
      createdAt: Date.now(),
      createdBy: adminUid,
    };
    await ref.set(entry);
    return entry;
  }
  throw new Error("Could not generate a unique bonus code. Try again.");
}

async function listBonusCodes() {
  const snap = await db.collection("bonusCodes").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => d.data());
}

function bonusRequestFields(product) {
  const field = product === "devapi" ? "bonusDevApiRequests" : product === "movieapi" ? "bonusMovieApiRequests" : "bonusApiRequests";
  return { field, monthField: `${field}Month` };
}

function getEffectiveBonusRequests(profile, product) {
  if (!profile) return 0;
  const { field, monthField } = bonusRequestFields(product);
  if (profile[monthField] !== currentUsageMonth()) return 0;
  return profile[field] || 0;
}

function addMonthlyBonusRequests(tx, userRef, priorData, product, amount) {
  const { field, monthField } = bonusRequestFields(product);
  const nowMonth = currentUsageMonth();
  const carried = priorData && priorData[monthField] === nowMonth ? (priorData[field] || 0) : 0;
  tx.set(userRef, { [field]: carried + amount, [monthField]: nowMonth }, { merge: true });
}

async function redeemBonusCode(uid, rawCode, product) {
  if (!["devapi", "livetv", "movieapi"].includes(product)) throw Object.assign(new Error("Unknown bonus-code product."), { status: 400 });
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) throw Object.assign(new Error("Enter a bonus code."), { status: 400 });
  if (!/^[A-Z0-9]{1,32}$/.test(code)) {
    throw Object.assign(new Error("That bonus code doesn't exist."), { status: 404 });
  }
  const codeRef = db.collection("bonusCodes").doc(code);
  const redemptionRef = codeRef.collection("redemptions").doc(uid);
  const userRef = db.collection("users").doc(uid);
  const result = await db.runTransaction(async (tx) => {
    const [codeSnap, redemptionSnap, userSnap] = await Promise.all([tx.get(codeRef), tx.get(redemptionRef), tx.get(userRef)]);
    if (!codeSnap.exists) throw Object.assign(new Error("That bonus code doesn't exist."), { status: 404 });
    const data = codeSnap.data();
    if (redemptionSnap.exists) throw Object.assign(new Error("You've already used this bonus code."), { status: 400 });
    if (data.redemptionsCount >= data.maxRedemptions) {
      throw Object.assign(new Error("This bonus code has expired."), { status: 400 });
    }
    tx.set(redemptionRef, { uid, product, redeemedAt: Date.now() });
    tx.update(codeRef, { redemptionsCount: data.redemptionsCount + 1 });
    addMonthlyBonusRequests(tx, userRef, userSnap.exists ? userSnap.data() : {}, product, data.amount);
    return { amount: data.amount, product };
  });
  const productLabel = product === "devapi" ? "Developer API" : product === "movieapi" ? "Movie API" : "Live TV API";
  invalidateUserProfileCache(uid);
  await addNotification(uid, "bonus_code", `You've received +${result.amount} request limit on your ${productLabel}`, { amount: result.amount, product });
  return result;
}

const TRADING_PLAN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateTradingPlanCodeString() {
  const bytes = crypto.randomBytes(8);
  let out = "";
  for (let i = 0; i < 8; i++) out += TRADING_PLAN_CODE_ALPHABET[bytes[i] % TRADING_PLAN_CODE_ALPHABET.length];
  return out;
}

async function createTradingPlanCode(adminUid, plan, durationDays, maxRedemptions) {
  if (!TRADING_PLANS[plan] || !PURCHASABLE_TRADING_PLANS.includes(plan)) {
    throw new Error(`Plan must be one of: ${PURCHASABLE_TRADING_PLANS.join(", ")}.`);
  }
  const days = Number(durationDays);
  if (!Number.isInteger(days) || days < 1) {
    throw new Error("Duration must be a positive whole number of days.");
  }
  const limit = Number(maxRedemptions);
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("Max redemptions must be a positive whole number.");
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateTradingPlanCodeString();
    const ref = db.collection("tradingPlanCodes").doc(code);
    const snap = await ref.get();
    if (snap.exists) continue;
    const entry = {
      code,
      plan,
      durationDays: days,
      maxRedemptions: limit,
      redemptionsCount: 0,
      createdAt: Date.now(),
      createdBy: adminUid,
    };
    await ref.set(entry);
    return entry;
  }
  throw new Error("Could not generate a unique code. Try again.");
}

async function listTradingPlanCodes() {
  const snap = await db.collection("tradingPlanCodes").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => d.data());
}

async function redeemTradingPlanCode(uid, rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) throw Object.assign(new Error("Enter a code."), { status: 400 });
  if (!/^[A-Z0-9]{1,32}$/.test(code)) {
    throw Object.assign(new Error("That code doesn't exist."), { status: 404 });
  }
  const codeRef = db.collection("tradingPlanCodes").doc(code);
  const redemptionRef = codeRef.collection("redemptions").doc(uid);
  const userRef = db.collection("users").doc(uid);
  const result = await db.runTransaction(async (tx) => {
    const [codeSnap, redemptionSnap] = await Promise.all([tx.get(codeRef), tx.get(redemptionRef)]);
    if (!codeSnap.exists) throw Object.assign(new Error("That code doesn't exist."), { status: 404 });
    const data = codeSnap.data();
    if (redemptionSnap.exists) throw Object.assign(new Error("You've already used this code."), { status: 400 });
    if (data.redemptionsCount >= data.maxRedemptions) {
      throw Object.assign(new Error("This code has expired."), { status: 400 });
    }
    const expiresAt = Date.now() + data.durationDays * 24 * 60 * 60 * 1000;
    tx.set(redemptionRef, { uid, redeemedAt: Date.now() });
    tx.update(codeRef, { redemptionsCount: data.redemptionsCount + 1 });
    tx.set(userRef, {
      tradingPlanPaid: data.plan,
      tradingPlanPurchasedAt: Date.now(),
      tradingPlanExpiresAt: expiresAt,
    }, { merge: true });
    return { plan: data.plan, expiresAt };
  });
  const planName = TRADING_PLANS[result.plan].name;
  await addNotification(uid, "trading_plan_code", `You've received a ${planName} Trading Plan`, { plan: result.plan, expiresAt: result.expiresAt });
  return result;
}

async function createMovieApiPlanCode(adminUid, plan, durationDays, maxRedemptions, bonusRequests = 0) {
  if (!Object.hasOwn(MOVIE_API_PLANS, plan)) throw new Error(`Plan must be one of: ${Object.keys(MOVIE_API_PLANS).join(", ")}.`);
  const days = Number(durationDays);
  if (!Number.isInteger(days) || days < 1 || days > 3650) throw new Error("Duration must be between 1 and 3650 whole days.");
  const limit = Number(maxRedemptions);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100000) throw new Error("Max redemptions must be between 1 and 100,000.");
  const bonus = Number(bonusRequests || 0);
  if (!Number.isInteger(bonus) || bonus < 0 || bonus > 1000000) throw new Error("Monthly bonus requests must be between 0 and 1,000,000.");
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = generateTradingPlanCodeString();
    const ref = db.collection("movieApiPlanCodes").doc(code);
    if ((await ref.get()).exists) continue;
    const entry = { code, product: "movieapi", plan, durationDays: days, bonusRequests: bonus, maxRedemptions: limit, redemptionsCount: 0, createdAt: Date.now(), createdBy: adminUid };
    await ref.set(entry);
    return entry;
  }
  throw new Error("Could not generate a unique Movie API code. Try again.");
}

async function listMovieApiPlanCodes() {
  const snap = await db.collection("movieApiPlanCodes").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => d.data());
}

async function redeemMovieApiPlanCode(uid, rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) throw Object.assign(new Error("Enter a code."), { status: 400 });
  if (!/^[A-Z0-9]{1,32}$/.test(code)) throw Object.assign(new Error("That code doesn't exist."), { status: 404 });
  const codeRef = db.collection("movieApiPlanCodes").doc(code);
  const redemptionRef = codeRef.collection("redemptions").doc(uid);
  const userRef = db.collection("users").doc(uid);
  const result = await db.runTransaction(async (tx) => {
    const [codeSnap, redemptionSnap, userSnap] = await Promise.all([tx.get(codeRef), tx.get(redemptionRef), tx.get(userRef)]);
    if (!codeSnap.exists) throw Object.assign(new Error("That code doesn't exist."), { status: 404 });
    if (!userSnap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
    const data = codeSnap.data();
    if (redemptionSnap.exists) throw Object.assign(new Error("You've already used this code."), { status: 400 });
    if (data.redemptionsCount >= data.maxRedemptions) throw Object.assign(new Error("This code has expired."), { status: 400 });
    if (!Object.hasOwn(MOVIE_API_PLANS, data.plan)) throw Object.assign(new Error("This Movie API code is invalid."), { status: 400 });
    const now = Date.now();
    const expiresAt = now + data.durationDays * 24 * 60 * 60 * 1000;
    const bonusRequests = Math.max(0, Number(data.bonusRequests) || 0);
    const userPatch = { movieApiPlanGranted: data.plan, movieApiPlanGrantExpiresAt: expiresAt, movieApiPlanGrantedBy: "plan-code", movieApiPlanGrantedAt: now };
    if (bonusRequests) {
      const profile = userSnap.data();
      const month = currentUsageMonth();
      const existingBonus = profile.bonusMovieApiRequestsMonth === month ? Number(profile.bonusMovieApiRequests) || 0 : 0;
      userPatch.bonusMovieApiRequests = existingBonus + bonusRequests;
      userPatch.bonusMovieApiRequestsMonth = month;
    }
    tx.set(redemptionRef, { uid, redeemedAt: now });
    tx.update(codeRef, { redemptionsCount: data.redemptionsCount + 1 });
    tx.set(userRef, userPatch, { merge: true });
    return { plan: data.plan, expiresAt, bonusRequests };
  });
  invalidateUserProfileCache(uid);
  const planName = MOVIE_API_PLANS[result.plan].name;
  await addNotification(uid, "movie_api_plan_code", `You've received the ${planName} Movie API plan`, { plan: result.plan, expiresAt: result.expiresAt, bonusRequests: result.bonusRequests });
  return { type: "plan", ...result, planName };
}

async function redeemMovieApiCode(uid, rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) throw Object.assign(new Error("Enter a code."), { status: 400 });
  if (!/^[A-Z0-9]{1,32}$/.test(code)) throw Object.assign(new Error("That code doesn't exist."), { status: 404 });
  const planCode = await db.collection("movieApiPlanCodes").doc(code).get();
  if (planCode.exists) return redeemMovieApiPlanCode(uid, code);
  return { type: "bonus", ...(await redeemBonusCode(uid, code, "movieapi")) };
}

const REFERRAL_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const REFERRAL_SIGNUP_COINS = 3;
const REFERRAL_COMMISSION_RATE = 0.15;
const MIN_WITHDRAWAL_NGN = 3500;
const MAX_WITHDRAWAL_NGN = 100000;
const WITHDRAWAL_TAX_RATE = 0.15;
const MIN_COIN_TRANSFER = 5;
const MAX_COIN_TRANSFER = 100;

const COIN_STORE_ITEMS = {
  boost30: { label: "+30 request limit", coinCost: 90, bonusAmount: 30 },
  boost50: { label: "+50 request limit", coinCost: 180, bonusAmount: 50 },
  boost100: { label: "+100 request limit", coinCost: 360, bonusAmount: 100 },
  verify3d: { label: "3-day account verification", coinCost: 495 },
};
const COIN_PACKAGES = {
  pack25: { coins: 25, priceNgn: 550 },
  pack50: { coins: 50, priceNgn: 1100 },
  pack150: { coins: 150, priceNgn: 2750 },
  pack350: { coins: 350, priceNgn: 4950 },
  pack500: { coins: 500, priceNgn: 6600 },
  pack1000: { coins: 1000, priceNgn: 11000 },
  pack2000: { coins: 2000, priceNgn: 18700 },
  pack3000: { coins: 3000, priceNgn: 28050 },
};

async function generateReferralCode() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const bytes = crypto.randomBytes(7);
    let code = "";
    for (let i = 0; i < 7; i++) code += REFERRAL_CODE_ALPHABET[bytes[i] % REFERRAL_CODE_ALPHABET.length];
    const existing = await db.collection("users").where("referralCode", "==", code).limit(1).get();
    if (existing.empty) return code;
  }
  return "R" + crypto.randomBytes(6).toString("hex").toUpperCase();
}

async function ensureReferralCode(uid, profile) {
  if (profile && profile.referralCode) return profile.referralCode;
  const code = await generateReferralCode();
  await db.collection("users").doc(uid).update({ referralCode: code });
  return code;
}

async function findUserByReferralCode(code) {
  if (!code) return null;
  const snap = await db.collection("users").where("referralCode", "==", code).limit(1).get();
  if (snap.empty) return null;
  return { uid: snap.docs[0].id, ...snap.docs[0].data() };
}

async function applyReferral(newUid, rawReferredByCode) {
  const code = String(rawReferredByCode || "").trim().toUpperCase();
  if (!code || !/^[A-Z0-9]{4,16}$/.test(code)) return;
  const referrer = await findUserByReferralCode(code);
  if (!referrer || referrer.uid === newUid) return;
  const newProfile = await getUserProfile(newUid);
  const referralRef = db.collection("referrals").doc(newUid);
  const newUserRef = db.collection("users").doc(newUid);
  const referrerRef = db.collection("users").doc(referrer.uid);
  const applied = await db.runTransaction(async (tx) => {
    const existing = await tx.get(referralRef);
    if (existing.exists) return false;
    const referrerSnap = await tx.get(referrerRef);
    const referrerData = referrerSnap.exists ? referrerSnap.data() : {};
    tx.set(referralRef, {
      referrerUid: referrer.uid,
      referredUid: newUid,
      referredUsername: (newProfile && newProfile.username) || "",
      referredAt: Date.now(),
      totalCommissionNgn: 0,
    });
    tx.update(newUserRef, { referredBy: referrer.uid });
    const ledger = appendCoinLedger(tx, referrerRef, referrerData, REFERRAL_SIGNUP_COINS, "referral_signup", { referredUid: newUid });
    tx.set(referrerRef, { coinBalance: admin.firestore.FieldValue.increment(REFERRAL_SIGNUP_COINS), ...ledger }, { merge: true });
    return true;
  });
  if (!applied) return;
  fireAchievementHook("referral", referrer.uid, newUid);
  invalidateUserProfileCache(referrer.uid);
  invalidateUserProfileCache(newUid);
  await addNotification(
    referrer.uid,
    "referral_signup",
    `You earned +${REFERRAL_SIGNUP_COINS} coins - someone joined using your referral link`,
    { amount: REFERRAL_SIGNUP_COINS }
  );
}

async function getReferralsForUser(uid) {
  const snap = await db.collection("referrals").where("referrerUid", "==", uid).get();
  const rows = snap.docs.map((d) => d.data()).sort((a, b) => b.referredAt - a.referredAt);
  const live = new Map();
  for (let i = 0; i < rows.length; i += 300) {
    const refs = rows.slice(i, i + 300).filter((r) => r.referredUid).map((r) => db.collection("users").doc(r.referredUid));
    if (!refs.length) continue;
    (await db.getAll(...refs)).forEach((u) => { if (u.exists) live.set(u.id, u.data()); });
  }
  return rows.map((r) => {
    const u = live.get(r.referredUid) || {};
    const name = [u.firstName, u.lastName].filter(Boolean).join(" ");
    return { ...r, referredUsername: u.username || r.referredUsername || "", referredName: name };
  });
}

const DAILY_CLAIM_FEE_NGN = 0;

function hasClaimedDailyToday(profile) {
  return !!profile && profile.lastDailyCoinClaimDay === currentUsageDay();
}

async function createClaimPayment(uid, reference, amountKobo) {
  await db.collection("claimPayments").doc(reference).set({ uid, amountKobo, status: "pending", used: false, createdAt: Date.now() });
}

async function getClaimPayment(reference) {
  const snap = await db.collection("claimPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}

async function findUnusedClaimPayment(uid) {
  const snap = await db.collection("claimPayments").where("uid", "==", uid).where("status", "==", "success").where("used", "==", false).limit(1).get();
  return snap.empty ? null : snap.docs[0].id;
}

async function finalizeClaimPayment(reference, paystackData) {
  const ref = db.collection("claimPayments").doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.inProgress) return { alreadyProcessed: true };
  if (claim.failed) throw new Error("Payment was not successful.");
  await ref.update({ status: "success", confirmedAt: Date.now() });
  return { alreadyProcessed: false, uid: claim.record.uid };
}

async function claimDailyCoins(uid, faceDescriptor, paymentReference) {
  const reference = String(paymentReference || "").trim();
  if (DAILY_CLAIM_FEE_NGN > 0) {
    const pre = await getUserProfile(uid);
    const prePay = reference ? await getClaimPayment(reference) : null;
    if (!(pre && isAdminEmail(pre.email)) && (!prePay || prePay.uid !== uid || prePay.status !== "success" || prePay.used)) {
      throw Object.assign(new Error(`Pay \u20A6${DAILY_CLAIM_FEE_NGN} to claim your daily coins.`), { status: 402 });
    }
  }
  const probes = await checkClaimFace(uid, faceDescriptor);
  const today = currentUsageDay();
  const ref = db.collection("users").doc(uid);
  let amount = FREE_DAILY_COIN_CLAIM_AMOUNT;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("Account not found.");
    const data = snap.data();
    const isAdmin = isAdminEmail(data.email);
    const free = isAdmin || DAILY_CLAIM_FEE_NGN <= 0;
    let payRef = null;
    let paySnap = null;
    if (!free) {
      if (!reference) {
        throw Object.assign(new Error(`Pay \u20A6${DAILY_CLAIM_FEE_NGN} to claim your daily coins.`), { status: 402 });
      }
      payRef = db.collection("claimPayments").doc(reference);
      paySnap = await tx.get(payRef);
    }
    if (data.lastDailyCoinClaimDay === today) {
      throw Object.assign(new Error("You've already claimed today's coins. Come back tomorrow."), { status: 400 });
    }
    if (!free) {
      const pay = paySnap.exists ? paySnap.data() : null;
      if (!pay || pay.uid !== uid || pay.status !== "success") {
        throw Object.assign(new Error("Payment not confirmed yet. Please try again in a moment."), { status: 402 });
      }
      if (pay.used) {
        throw Object.assign(new Error("That payment was already used for a claim."), { status: 400 });
      }
    }
    amount = dailyCoinClaimAmount({ isAdmin, isPremium: isVerificationActive(data), isBusiness: isBusinessActive(data) });
    assertCoinsAllowed(data);
    const ledger = appendCoinLedger(tx, ref, data, amount, "daily_claim", { day: today, ...(free ? {} : { reference }) });
    tx.set(ref, { coinBalance: admin.firestore.FieldValue.increment(amount), lastDailyCoinClaimDay: today, ...ledger }, { merge: true });
    if (payRef) tx.update(payRef, { used: true, usedAt: Date.now() });
  });
  invalidateUserProfileCache(uid);
  await saveClaimFace(uid, probes);
  await addNotification(uid, "daily_claim", "You have successfully claimed daily coins", {
    amount,
  });
  return { amount };
}

const CHANNEL_REACT_COIN_COST = FREE_CHANNEL_REACTION_COST;

async function spendCoins(uid, amount, reason) {
  const baseCost = Math.max(0, Math.floor(Number(amount) || 0));
  if (!baseCost) return { spent: 0, balance: null };
  let cost = baseCost;
  const userRef = db.collection("users").doc(uid);
  let remaining = 0;
  let spenderData = null;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
    const data = snap.data();
    spenderData = data;
    if (coinLedgerMismatch(data)) {
      throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409, code: "coins/ledger-mismatch" });
    }
    assertCoinsAllowed(data);
    cost = reason === "channel-react"
      ? channelCoinCost("react", isVerificationActive(data))
      : reason === "channel-poll"
        ? channelCoinCost("poll", isVerificationActive(data))
        : discountedCoinCost(baseCost, data);
    const balance = data.coinBalance || 0;
    if (balance < cost) {
      throw Object.assign(
        new Error(`You need ${cost} coins for this. You have ${balance}.`),
        { status: 402, code: "coins/insufficient" }
      );
    }
    remaining = balance - cost;
    const ledger = appendCoinLedger(tx, userRef, data, -cost, reason || "spend", {});
    tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(-cost), ...ledger });
  });
  invalidateUserProfileCache(uid);
  creditAdminFromSpend(uid, spenderData && spenderData.email, spenderData && spenderData.username, cost).catch(() => {});
  return { spent: cost, balance: remaining, reason: reason || "" };
}

async function refundCoins(uid, amount) {
  const cost = Math.max(0, Math.floor(Number(amount) || 0));
  if (!cost) return;
  const ref = db.collection("users").doc(uid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : {};
    const ledger = appendCoinLedger(tx, ref, data, cost, "refund", {});
    tx.set(ref, { coinBalance: admin.firestore.FieldValue.increment(cost), ...ledger }, { merge: true });
  });
  invalidateUserProfileCache(uid);
}

async function creditAdminFromSpend(spenderUid, spenderEmail, spenderUsername, amount, opts = {}) {
  if (!amount || isAdminEmail(spenderEmail)) return;
  try {
    const adminUid = await getAdminUid();
    if (!adminUid) return;
    const adminDoc = { id: adminUid, ref: db.collection("users").doc(adminUid) };
    if (adminDoc.id === spenderUid) return;
    await db.runTransaction(async (tx) => {
      const adminSnap = await tx.get(adminDoc.ref);
      const data = adminSnap.exists ? adminSnap.data() : {};
      const ledgerMeta = { ...(opts.meta && typeof opts.meta === "object" ? opts.meta : {}), fromUid: spenderUid };
      const ledger = appendCoinLedger(tx, adminDoc.ref, data, amount, opts.reason || "channel_react_income", ledgerMeta);
      tx.set(adminDoc.ref, { coinBalance: admin.firestore.FieldValue.increment(amount), ...ledger }, { merge: true });
    });
    invalidateUserProfileCache(adminDoc.id);
    const handle = spenderUsername ? `@${spenderUsername}` : "A user";
    if (opts.popup) {
      await addNotification(adminDoc.id, "coin_gift", opts.message ? opts.message(handle, amount) : `${handle} sent you ${amount} coins`, { fromUid: spenderUid, from: handle, amount, popupShown: false });
      giftPendingCache.delete(adminDoc.id);
    } else {
      await addNotification(adminDoc.id, "coin_income", opts.message ? opts.message(handle, amount) : `${handle} paid +${amount} coins`, { fromUid: spenderUid, amount });
    }
  } catch {
  }
}

async function redeemCoinsForLimit(uid, itemKey, product) {
  const item = COIN_STORE_ITEMS[itemKey];
  if (!item || !item.bonusAmount) throw Object.assign(new Error("Unknown reward."), { status: 400 });
  const userRef = db.collection("users").doc(uid);
  let spenderData = null;
  let cost = item.coinCost;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw new Error("Account not found.");
    const data = snap.data();
    spenderData = data;
    if (coinLedgerMismatch(data)) {
      throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409, code: "coins/ledger-mismatch" });
    }
    assertCoinsAllowed(data);
    cost = discountedCoinCost(item.coinCost, data);
    const balance = data.coinBalance || 0;
    if (balance < cost) throw Object.assign(new Error("Not enough coins for that reward."), { status: 400 });
    const ledger = appendCoinLedger(tx, userRef, data, -cost, "store_redeem", { itemKey, product });
    tx.update(userRef, {
      coinBalance: admin.firestore.FieldValue.increment(-cost),
      ...ledger,
    });
    addMonthlyBonusRequests(tx, userRef, data, product, item.bonusAmount);
  });
  invalidateUserProfileCache(uid);
  creditAdminFromSpend(uid, spenderData && spenderData.email, spenderData && spenderData.username, cost, {
    meta: { source: "api_request_limit", product, itemKey },
  }).catch(() => {});
  const productLabel = product === "devapi" ? "Developer API" : "Live TV API";
  await addNotification(uid, "coin_redeem", `Redeemed ${cost} coins for ${item.label} on your ${productLabel}`, { itemKey, product });
  return { amount: item.bonusAmount, coinCost: cost };
}


function isCoinRestricted(data) {
  if (!data) return false;
  if (data.coinRestricted === true) return true;
  return (data.coinRestrictedUntil || 0) > Date.now();
}
function assertCoinsAllowed(data) {
  if (isCoinRestricted(data)) {
    throw Object.assign(new Error("Coins are restricted on this account while it is being reviewed. Contact support."), { status: 400, code: "coins/restricted" });
  }
}
const GIFT_AMOUNTS = [1, 2, 5, 10];
const GIFT_DAILY_CAP = 10;
const GIFT_WINDOW_MS = 24 * 60 * 60 * 1000;

function usageMonthOf(ts) {
  const d = new Date(ts);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function adminGiftCoins(adminUid, targetUid, rawAmount) {
  const amount = Number(rawAmount);
  if (!GIFT_AMOUNTS.includes(amount)) throw Object.assign(new Error("Pick 1, 2, 5 or 10 coins."), { status: 400 });
  const targetRef = db.collection("users").doc(String(targetUid || ""));
  let target = null;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(targetRef);
    if (!snap.exists) throw Object.assign(new Error("That account was not found."), { status: 404 });
    const data = snap.data();
    if (coinLedgerMismatch(data)) throw Object.assign(new Error("That account's coin balance failed a security check."), { status: 409 });
    target = data;
    const now = Date.now();
    const win = data.adminGiftWindow && now - (data.adminGiftWindow.since || 0) < GIFT_WINDOW_MS ? data.adminGiftWindow : { since: now, total: 0 };
    if (win.total + amount > GIFT_DAILY_CAP) {
      const left = Math.max(0, GIFT_DAILY_CAP - win.total);
      const hrs = Math.max(1, Math.ceil((win.since + GIFT_WINDOW_MS - now) / 3600000));
      throw Object.assign(new Error(left > 0
        ? `You can send this person ${left} more coin${left === 1 ? "" : "s"} in the next 24 hours.`
        : `This person already got ${GIFT_DAILY_CAP} coins from you. You can send more in about ${hrs} hour${hrs === 1 ? "" : "s"}.`), { status: 400 });
    }
    const ledger = appendCoinLedger(tx, targetRef, data, amount, "admin_gift", { byUid: adminUid });
    tx.update(targetRef, { coinBalance: admin.firestore.FieldValue.increment(amount), adminGiftWindow: { since: win.since, total: win.total + amount }, ...ledger });
  });
  invalidateUserProfileCache(targetRef.id);
  const adminSnap = await db.collection("users").doc(adminUid).get();
  const handle = adminSnap.exists && adminSnap.data().username ? `@${adminSnap.data().username}` : "The admin";
  await addNotification(targetRef.id, "coin_gift", `${handle} gifted you ${amount} coins`, { amount, from: handle, popupShown: false });
  giftPendingCache.delete(targetRef.id);
  return { amount, username: target.username || "", newBalance: (target.coinBalance || 0) + amount };
}

const giftPendingCache = new Map();
const GIFT_CACHE_TTL_MS = 5 * 60 * 1000;

async function getPendingCoinGift(uid) {
  const hit = giftPendingCache.get(uid);
  if (hit && Date.now() - hit.at < GIFT_CACHE_TTL_MS) return hit.gift;
  const ask = (type) => db.collection("notifications").where("uid", "==", uid).where("type", "==", type).where("meta.popupShown", "==", false).limit(1).get();
  const [a, b] = await Promise.all([ask("coin_gift"), ask("coin_transfer_received")]);
  const doc = !a.empty ? a.docs[0] : !b.empty ? b.docs[0] : null;
  let gift = null;
  if (doc) gift = { id: doc.id, amount: doc.data().meta.amount, from: doc.data().meta.from || "Someone", message: doc.data().message };
  if (giftPendingCache.size >= 5000) giftPendingCache.clear();
  giftPendingCache.set(uid, { gift, at: Date.now() });
  return gift;
}

async function markCoinGiftSeen(uid, id) {
  const ref = db.collection("notifications").doc(String(id));
  const snap = await ref.get();
  if (!snap.exists || snap.data().uid !== uid || !["coin_gift", "coin_transfer_received"].includes(snap.data().type)) return;
  await ref.update({ "meta.popupShown": true });
  giftPendingCache.delete(uid);
  invalidateNotifState(uid);
}

async function adminListStorePurchases(uid) {
  const ref = db.collection("users").doc(String(uid || ""));
  const [userSnap, ledgerSnap, refundSnap] = await Promise.all([
    ref.get(),
    ref.collection("coinLedger").orderBy("seq", "desc").limit(200).get(),
    ref.collection("coinRefunds").get(),
  ]);
  if (!userSnap.exists) throw Object.assign(new Error("That account was not found."), { status: 404 });
  const data = userSnap.data();
  const refunded = new Set(refundSnap.docs.map((d) => d.id));
  const month = currentUsageMonth();
  const purchases = [];
  for (const d of ledgerSnap.docs) {
    const e = d.data();
    const meta = e.meta || {};
    const item = COIN_STORE_ITEMS[meta.itemKey];
    if (e.type !== "store_redeem" || !item || !item.bonusAmount) continue;
    const product = meta.product === "devapi" ? "devapi" : "livetv";
    let reason = null;
    if (refunded.has(String(e.seq))) reason = "Already refunded";
    else if (usageMonthOf(e.timestamp) !== month) reason = "Those requests already reset at the end of that month";
    else if (getEffectiveBonusRequests(data, product === "devapi" ? "devapi" : "livetv") < item.bonusAmount) reason = "Some of those requests were already used";
    purchases.push({ seq: e.seq, label: item.label, product, coins: -e.delta, bonusAmount: item.bonusAmount, timestamp: e.timestamp, refundable: !reason, reason });
    if (purchases.length >= 20) break;
  }
  return { user: { uid: ref.id, username: data.username || "", coinBalance: data.coinBalance || 0 }, purchases };
}

async function adminRefundStorePurchase(adminUid, uid, rawSeq) {
  const seq = Number(rawSeq);
  if (!Number.isInteger(seq) || seq < 1) throw Object.assign(new Error("Pick a purchase to refund."), { status: 400 });
  const ref = db.collection("users").doc(String(uid || ""));
  const entryRef = ref.collection("coinLedger").doc(String(seq));
  const refundRef = ref.collection("coinRefunds").doc(String(seq));
  let result = null;
  let spenderEmail = "";
  await db.runTransaction(async (tx) => {
    const [snap, entrySnap, refundSnap] = await Promise.all([tx.get(ref), tx.get(entryRef), tx.get(refundRef)]);
    if (!snap.exists) throw Object.assign(new Error("That account was not found."), { status: 404 });
    const data = snap.data();
    const e = entrySnap.exists ? entrySnap.data() : null;
    const item = e && e.type === "store_redeem" ? COIN_STORE_ITEMS[(e.meta || {}).itemKey] : null;
    if (!item || !item.bonusAmount) throw Object.assign(new Error("That purchase cannot be refunded."), { status: 400 });
    if (refundSnap.exists) throw Object.assign(new Error("That purchase was already refunded."), { status: 400 });
    if (coinLedgerMismatch(data)) throw Object.assign(new Error("That account's coin balance failed a security check."), { status: 409 });
    if (usageMonthOf(e.timestamp) !== currentUsageMonth()) throw Object.assign(new Error("Those requests already reset at the end of that month, so they cannot be taken back."), { status: 400 });
    const product = e.meta.product === "devapi" ? "devapi" : "livetv";
    const { field } = bonusRequestFields(product);
    const available = getEffectiveBonusRequests(data, product);
    if (available < item.bonusAmount) throw Object.assign(new Error("Some of those requests were already used, so this cannot be refunded."), { status: 400 });
    const coins = -e.delta;
    const ledger = appendCoinLedger(tx, ref, data, coins, "store_refund", { itemKey: e.meta.itemKey, product, refundOfSeq: seq, byUid: adminUid });
    tx.update(ref, { coinBalance: admin.firestore.FieldValue.increment(coins), [field]: available - item.bonusAmount, ...ledger });
    tx.set(refundRef, { seq, coins, at: Date.now(), byUid: adminUid });
    spenderEmail = data.email || "";
    result = { coins, label: item.label, bonusAmount: item.bonusAmount, product };
  });
  invalidateUserProfileCache(ref.id);
  if (!isAdminEmail(spenderEmail)) {
    try {
      const adminUid = await getAdminUid();
      if (adminUid && adminUid !== ref.id) {
        const aRef = db.collection("users").doc(adminUid);
        await db.runTransaction(async (tx) => {
          const a = await tx.get(aRef);
          const ad = a.data() || {};
          const take = Math.min(result.coins, ad.coinBalance || 0);
          if (take <= 0) return;
          const ledger = appendCoinLedger(tx, aRef, ad, -take, "store_refund_reversal", { fromUid: ref.id, refundOfSeq: seq });
          tx.update(aRef, { coinBalance: admin.firestore.FieldValue.increment(-take), ...ledger });
        });
        invalidateUserProfileCache(aRef.id);
      }
    } catch { /* the refund itself already went through */ }
  }
  await addNotification(ref.id, "coin_refund", `Refunded ${result.coins} coins for ${result.label}`, { coins: result.coins });
  return result;
}


const CHESS_REWARD_DAILY_MAX = 3;
const CHESS_REWARD_WINDOW_MS = 24 * 60 * 60 * 1000;

async function creditChessBotWin(uid, token) {
  const userRef = db.collection("users").doc(uid);
  const rewardRef = db.collection("chessBotRewards").doc(String(token));
  let balance = 0;
  await db.runTransaction(async (tx) => {
    const [snap, rewardSnap] = await Promise.all([tx.get(userRef), tx.get(rewardRef)]);
    if (!snap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
    const data = snap.data();
    if (rewardSnap.exists) throw Object.assign(new Error("That game was already rewarded."), { status: 400 });
    if (coinLedgerMismatch(data)) throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409 });
    assertCoinsAllowed(data);
    const now = Date.now();
    if ((data.chessRewardBlockedUntil || 0) > now) throw Object.assign(new Error("Coins for beating the computer are paused on your account for now."), { status: 400, code: "chess/paused" });
    const win = data.chessRewardWindow && now - (data.chessRewardWindow.since || 0) < CHESS_REWARD_WINDOW_MS ? data.chessRewardWindow : { since: now, count: 0 };
    if (win.count >= CHESS_REWARD_DAILY_MAX) throw Object.assign(new Error(`You can earn up to ${CHESS_REWARD_DAILY_MAX} coins a day from the computer. Come back later.`), { status: 400, code: "chess/daily-limit" });
    const ledger = appendCoinLedger(tx, userRef, data, 1, "chess_bot_win", { token: String(token) });
    tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(1), chessRewardWindow: { since: win.since, count: win.count + 1 }, ...ledger });
    tx.set(rewardRef, { uid, at: now });
    balance = (data.coinBalance || 0) + 1;
  });
  invalidateUserProfileCache(uid);
  return { coins: 1, balance };
}

const GAME_COIN_REWARD_DAILY_MAX = 3;
const GAME_COIN_REWARD_WINDOW_MS = 24 * 60 * 60 * 1000;
async function creditCompetitiveGameWin(uid, gameType, gameId, participantUids) {
  const type = String(gameType || "");
  const id = String(gameId || "");
  const participants = [...new Set((Array.isArray(participantUids) ? participantUids : []).map((v) => String(v || "")))].sort();
  if (!uid || !["ludo", "snakes_ladders"].includes(type) || !/^[A-Za-z0-9_-]{1,100}$/.test(id)
    || participants.length < 2 || !participants.includes(uid)) {
    throw Object.assign(new Error("This game is not eligible for a coin reward."), { status: 400 });
  }
  const user = await db.collection("users").doc(uid).get();
  return { rewarded: false, coins: 0, balance: user.exists ? (Number(user.data()?.coinBalance) || 0) : 0 };
}

const MULTIPLAYER_STREAK_GAMES = new Set(["chess", "ludo", "snakes", "ttt", "whot"]);
function multiplayerResultRewardRef(uid, gameType, gameId) {
  const id = crypto.createHash("sha256").update(`${uid}:${gameType}:${gameId}`).digest("hex");
  return db.collection("multiplayerStreakRewards").doc(id);
}
async function recordMultiplayerStreakResult(uid, gameType, gameId, outcome, rating) {
  const accountUid = String(uid || "");
  const type = String(gameType || "");
  const id = String(gameId || "");
  const resultType = String(outcome || "");
  if (!accountUid || accountUid.startsWith("guest_") || !MULTIPLAYER_STREAK_GAMES.has(type)
    || !/^[A-Za-z0-9_-]{1,100}$/.test(id) || !["win", "loss", "draw"].includes(resultType)) {
    return { rewarded: false, coins: 0, streak: 0 };
  }
  const userRef = db.collection("users").doc(accountUid);
  const eventRef = multiplayerResultRewardRef(accountUid, type, id);
  let result = { rewarded: false, coins: 0, streak: 0 };
  await db.runTransaction(async (tx) => {
    const [userSnap, eventSnap] = await Promise.all([tx.get(userRef), tx.get(eventRef)]);
    if (eventSnap.exists) { result = eventSnap.data() || result; return; }
    if (!userSnap.exists) return;
    const data = userSnap.data() || {};
    const streak = nextMultiplayerWinStreak(data.multiplayerWinStreak, resultType);
    const ratingValue = Number(rating);
    const amount = multiplayerWinStreakCoins(streak, ratingValue, isAdminEmail(data.email));
    const now = Date.now();
    const event = {
      uid: accountUid, gameType: type, gameId: id, outcome: resultType,
      rating: Number.isFinite(ratingValue) ? ratingValue : null, streak,
      rewarded: amount > 0, coins: amount,
      balance: (Number(data.coinBalance) || 0) + amount, at: now,
    };
    if (amount > 0) {
      if (coinLedgerMismatch(data)) throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409 });
      assertCoinsAllowed(data);
      const ledger = appendCoinLedger(tx, userRef, data, amount, "multiplayer_win_streak", { gameType: type, gameId: id, streak });
      tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(amount), multiplayerWinStreak: streak, ...ledger });
    } else {
      tx.update(userRef, { multiplayerWinStreak: streak });
    }
    tx.set(eventRef, event);
    result = event;
  });
  if (result.rewarded) invalidateUserProfileCache(accountUid);
  return result;
}
// Achievement events are delivered through hooks registered by server.js.
// They never throw into login, follow, like, or referral flows.
const achievementHooks = {};
function setAchievementHooks(hooks) { Object.assign(achievementHooks, hooks || {}); }
function fireAchievementHook(name, ...args) {
  const fn = achievementHooks[name];
  if (typeof fn !== "function") return;
  Promise.resolve().then(() => fn(...args)).catch((err) => console.error(`[achievements] ${name} hook failed:`, err?.code || err?.message || err));
}

function creditAchievementCoinsTx(tx, userRef, data, amount, meta = {}) {
  const coins = Math.floor(Number(amount));
  if (!Number.isFinite(coins) || coins <= 0 || coinLedgerMismatch(data)) return false;
  try { assertCoinsAllowed(data); } catch { return false; }
  const ledger = appendCoinLedger(tx, userRef, data, coins, "achievement_reward", meta);
  tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(coins), ...ledger });
  return true;
}

const RATING_PERFECT_TEN_COINS = 25;
// One-time reward for reaching a perfect 10.00 global rating. The marker
// document makes this idempotent, so repeated calls can never pay twice.
async function creditRatingPerfectTen(uid) {
  const accountUid = String(uid || "");
  if (!accountUid || accountUid.startsWith("guest_")) return { credited: false, coins: 0 };
  const userRef = db.collection("users").doc(accountUid);
  const eventRef = db.collection("ratingMilestoneRewards").doc(`${accountUid}_perfect10`);
  let result = { credited: false, coins: 0 };
  await db.runTransaction(async (tx) => {
    const [userSnap, eventSnap] = await Promise.all([tx.get(userRef), tx.get(eventRef)]);
    if (eventSnap.exists || !userSnap.exists) return;
    const data = userSnap.data() || {};
    if (coinLedgerMismatch(data)) return;
    try { assertCoinsAllowed(data); } catch { return; }
    const ledger = appendCoinLedger(tx, userRef, data, RATING_PERFECT_TEN_COINS, "rating_perfect_10", { milestone: "perfect10" });
    tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(RATING_PERFECT_TEN_COINS), ...ledger });
    tx.set(eventRef, { uid: accountUid, milestone: "perfect10", coins: RATING_PERFECT_TEN_COINS, at: Date.now() });
    result = { credited: true, coins: RATING_PERFECT_TEN_COINS };
  });
  if (result.credited) invalidateUserProfileCache(accountUid);
  return result;
}
async function getMultiplayerGameReward(uid, gameType, gameId) {
  const accountUid = String(uid || "");
  const type = String(gameType || "");
  const id = String(gameId || "");
  if (!accountUid || accountUid.startsWith("guest_") || !MULTIPLAYER_STREAK_GAMES.has(type) || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) return null;
  const snap = await multiplayerResultRewardRef(accountUid, type, id).get();
  if (!snap.exists) return null;
  const { uid: owner, gameType: savedType, gameId: savedId, rewarded, coins, streak, rating } = snap.data() || {};
  if (owner !== accountUid || savedType !== type || savedId !== id) return null;
  return { rewarded: !!rewarded, coins: Number(coins) || 0, streak: Number(streak) || 0, rating: Number.isFinite(Number(rating)) ? Number(rating) : null };
}

async function recordChessReview(uid, review) {
  const profile = await getUserProfile(uid).catch(() => null);
  const username = (profile && profile.username) || "";
  await db.collection("chessBotReviews").add({ uid, username, ...review, at: Date.now() });
  if (review.verdict !== "ai" && review.verdict !== "suspicious") return;
  const ref = db.collection("users").doc(uid);
  let strikes = 0;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    strikes = (snap.data().chessCheatStrikes || 0) + 1;
    const patch = { chessCheatStrikes: strikes };
    if (strikes >= 3) { patch.chessRewardBlockedUntil = Date.now() + 7 * 24 * 60 * 60 * 1000; patch.chessCheatStrikes = 0; }
    tx.update(ref, patch);
  });
  if (strikes >= 3) {
    const adminUid = await getAdminUid();
    if (adminUid) await addNotification(adminUid, "fake_coins", `@${username || "A user"} looks like they are using an AI to win chess games. Computer-win coins are paused for 7 days.`, { accounts: 1, coins: 0, chess: true });
  }
}

async function listChessReviews() {
  const snap = await db.collection("chessBotReviews").orderBy("at", "desc").limit(30).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function redeemCoinsForVerification(uid) {
  const item = COIN_STORE_ITEMS.verify3d;
  const userRef = db.collection("users").doc(uid);
  let spenderData = null;
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw new Error("Account not found.");
    const data = snap.data();
    spenderData = data;
    if (coinLedgerMismatch(data)) {
      throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409, code: "coins/ledger-mismatch" });
    }
    assertCoinsAllowed(data);
    const balance = data.coinBalance || 0;
    if (balance < item.coinCost) throw Object.assign(new Error("Not enough coins for that reward."), { status: 400 });
    const base = Math.max(Date.now(), data.verifiedExpiresAt || 0);
    const expiresAt = base + 3 * 24 * 60 * 60 * 1000;
    const ledger = appendCoinLedger(tx, userRef, data, -item.coinCost, "store_redeem", { itemKey: "verify3d" });
    tx.update(userRef, {
      coinBalance: admin.firestore.FieldValue.increment(-item.coinCost),
      verified: true,
      verifiedAt: data.verified ? data.verifiedAt || Date.now() : Date.now(),
      verifiedExpiresAt: expiresAt,
      verifiedVia: "coins",
      ...ledger,
    });
    return { expiresAt };
  });
  invalidateUserProfileCache(uid);
  creditAdminFromSpend(uid, spenderData && spenderData.email, spenderData && spenderData.username, item.coinCost).catch(() => {});
  await addNotification(uid, "coin_redeem", `Redeemed ${item.coinCost} coins for 3-day account verification`, { itemKey: "verify3d" });
  return { expiresAt: result.expiresAt };
}

const SPIN_COST = 10;
const SPIN_SEGMENTS = [
  { type: "livetv", label: "+5 Live TV API requests" },
  { type: "nothing", label: "Nothing" },
  { type: "devapi", label: "+5 Developer API requests" },
  { type: "nothing", label: "Nothing" },
  { type: "verify1d", label: "1 day verification" },
  { type: "nothing", label: "Nothing" },
  { type: "devapi", label: "+5 Developer API requests" },
  { type: "nothing", label: "Nothing" },
  { type: "livetv", label: "+5 Live TV API requests" },
  { type: "nothing", label: "Nothing" },
  { type: "naira", label: "₦100" },
  { type: "nothing", label: "Nothing" },
];
const SPIN_API_BONUS = 5;
const SPIN_NAIRA_PRIZE = 100;
const SPIN_VERIFY_MS = 24 * 60 * 60 * 1000;
const SPIN_ODDS = { livetv: 0.17, devapi: 0.17, verify1d: 0.02, naira: 0.005 };
const SPIN_NOTHING_PITY = 3;    // after 3 nothings in a row, the next spin is one of the API wins
const SPIN_VERIFY_PITY = 40;    // a day of verification at least once in 40 spins
const SPIN_NAIRA_PITY = 50;     // and the 100 naira at least once in 50 spins

function pickSpinOutcome(stats, canWinVerify) {
  const st = stats || {};
  const sinceNaira = (st.sinceNaira || 0) + 1;
  const sinceVerify = (st.sinceVerify || 0) + 1;
  if (sinceNaira >= SPIN_NAIRA_PITY) return "naira";
  if (canWinVerify && sinceVerify >= SPIN_VERIFY_PITY) return "verify1d";
  if ((st.nothingRun || 0) >= SPIN_NOTHING_PITY) return crypto.randomInt(2) === 0 ? "livetv" : "devapi";
  const roll = crypto.randomInt(1000000) / 1000000;
  let acc = 0;
  for (const type of ["livetv", "devapi", "verify1d", "naira"]) {
    if (type === "verify1d" && !canWinVerify) continue;
    acc += SPIN_ODDS[type];
    if (roll < acc) return type;
  }
  return "nothing";
}

async function getSpinStatus(uid) {
  const snap = await db.collection("users").doc(uid).get();
  const data = snap.exists ? snap.data() : {};
  return {
    cost: discountedCoinCost(SPIN_COST, data),
    coinBalance: data.coinBalance || 0,
    segments: SPIN_SEGMENTS.map((x) => ({ type: x.type, label: x.label })),
  };
}

async function spinTheWheel(uid) {
  const userRef = db.collection("users").doc(uid);
  let spenderData = null;
  let outcome = "nothing";
  let balanceAfter = 0;
  let verifiedUntil = 0;
  let cost = SPIN_COST;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
    const data = snap.data();
    spenderData = data;
    if (coinLedgerMismatch(data)) {
      throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409, code: "coins/ledger-mismatch" });
    }
    assertCoinsAllowed(data);
    cost = discountedCoinCost(SPIN_COST, data);
    const balance = data.coinBalance || 0;
    if (balance < cost) {
      throw Object.assign(new Error(`You need ${cost} coins to spin. You have ${balance}.`), { status: 402, code: "coins/insufficient" });
    }
    const canWinVerify = !(data.verified && !data.verifiedExpiresAt);
    const stats = data.spinStats || {};
    outcome = pickSpinOutcome(stats, canWinVerify);
    const ledger = appendCoinLedger(tx, userRef, data, -cost, "spin_wheel", { outcome });
    const update = {
      coinBalance: admin.firestore.FieldValue.increment(-cost),
      spinStats: {
        total: (stats.total || 0) + 1,
        nothingRun: outcome === "nothing" ? (stats.nothingRun || 0) + 1 : 0,
        sinceNaira: outcome === "naira" ? 0 : (stats.sinceNaira || 0) + 1,
        sinceVerify: outcome === "verify1d" ? 0 : (stats.sinceVerify || 0) + 1,
        lastAt: Date.now(),
      },
      ...ledger,
    };
    if (outcome === "naira") update.nairaBalance = admin.firestore.FieldValue.increment(SPIN_NAIRA_PRIZE);
    if (outcome === "verify1d") {
      verifiedUntil = Math.max(Date.now(), data.verifiedExpiresAt || 0) + SPIN_VERIFY_MS;
      update.verified = true;
      update.verifiedAt = data.verified ? data.verifiedAt || Date.now() : Date.now();
      update.verifiedExpiresAt = verifiedUntil;
      update.verifiedVia = data.verified && data.verifiedVia ? data.verifiedVia : "spin";
    }
    tx.update(userRef, update);
    if (outcome === "livetv") addMonthlyBonusRequests(tx, userRef, data, "livetv", SPIN_API_BONUS);
    if (outcome === "devapi") addMonthlyBonusRequests(tx, userRef, data, "devapi", SPIN_API_BONUS);
    balanceAfter = balance - cost;
  });
  invalidateUserProfileCache(uid);
  creditAdminFromSpend(uid, spenderData && spenderData.email, spenderData && spenderData.username, cost, {
    reason: "spin_wheel_income",
    popup: true,
    message: (handle, amount) => `${handle} sent you ${amount} coins on the spin wheel`,
  }).catch(() => {});
  const slots = SPIN_SEGMENTS.map((x, i) => (x.type === outcome ? i : -1)).filter((i) => i >= 0);
  const segment = slots[crypto.randomInt(slots.length)];
  const prize = SPIN_SEGMENTS[segment];
  if (outcome !== "nothing") {
    const text = outcome === "naira" ? `You won ₦${SPIN_NAIRA_PRIZE} on the spin wheel` : `You won ${prize.label} on the spin wheel`;
    await addNotification(uid, "spin_win", text, { outcome }).catch(() => {});
  }
  return { ok: true, segment, outcome, label: prize.label, coinBalance: balanceAfter, cost, verifiedUntil: verifiedUntil || null };
}

async function findUserByAnyUsername(username) {
  const clean = String(username || "").trim().toLowerCase();
  if (!clean) return null;
  const primary = await db.collection("users").where("username", "==", clean).limit(1).get();
  if (!primary.empty) {
    const doc = primary.docs[0];
    if (!doc.data().pendingDeletion) return { uid: doc.id, ...doc.data() };
  }
  const alt = await db.collection("users").where("altUsernames", "array-contains", clean).limit(1).get();
  if (!alt.empty) {
    const doc = alt.docs[0];
    if (!doc.data().pendingDeletion) return { uid: doc.id, ...doc.data() };
  }
  return null;
}

async function transferCoins(uid, targetUsername, rawAmount) {
  const amount = Math.floor(Number(rawAmount));
  if (!Number.isFinite(amount) || amount < MIN_COIN_TRANSFER || amount > MAX_COIN_TRANSFER) {
    throw Object.assign(
      new Error(`Enter an amount between ${MIN_COIN_TRANSFER} and ${MAX_COIN_TRANSFER} coins.`),
      { status: 400 },
    );
  }

  const recipient = await findUserByAnyUsername(targetUsername);
  if (!recipient) throw Object.assign(new Error("That username does not exist."), { status: 404 });
  if (recipient.uid === uid) {
    throw Object.assign(new Error("You cannot send coins to yourself."), { status: 400 });
  }

  const senderRef = db.collection("users").doc(uid);
  const recipientRef = db.collection("users").doc(recipient.uid);

  const result = await db.runTransaction(async (tx) => {
    const [senderSnap, recipientSnap] = await Promise.all([tx.get(senderRef), tx.get(recipientRef)]);
    if (!senderSnap.exists) throw new Error("Account not found.");
    if (!recipientSnap.exists) {
      throw Object.assign(new Error("That username does not exist."), { status: 404 });
    }
    const senderData = senderSnap.data();
    const recipientData = recipientSnap.data();
    if (coinLedgerMismatch(senderData)) {
      throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409, code: "coins/ledger-mismatch" });
    }
    assertCoinsAllowed(senderData);
    const balance = senderData.coinBalance || 0;
    if (balance < amount) {
      throw Object.assign(new Error("You do not have enough coins for that transfer."), { status: 400 });
    }
    const senderLedger = appendCoinLedger(tx, senderRef, senderData, -amount, "transfer_out", { toUid: recipient.uid });
    const recipientLedger = appendCoinLedger(tx, recipientRef, recipientData, amount, "transfer_in", { fromUid: uid });
    tx.update(senderRef, { coinBalance: admin.firestore.FieldValue.increment(-amount), ...senderLedger });
    tx.update(recipientRef, { coinBalance: admin.firestore.FieldValue.increment(amount), ...recipientLedger });
    return {
      senderUsername: senderData.username || "a user",
      newBalance: balance - amount,
    };
  });
  invalidateUserProfileCache(uid);
  invalidateUserProfileCache(recipient.uid);

  const recipientUsername = recipient.username || String(targetUsername || "").trim().toLowerCase();

  try {
    await db.collection("coinTransfers").add({
      fromUid: uid,
      fromUsername: result.senderUsername,
      toUid: recipient.uid,
      toUsername: recipientUsername,
      amount,
      createdAt: Date.now(),
    });
  } catch {
  }

  await Promise.all([
    addNotification(uid, "coin_transfer_sent", `You sent ${amount} coins to @${recipientUsername}`, {
      toUsername: recipientUsername,
      amount,
    }),
    addNotification(recipient.uid, "coin_transfer_received", `@${result.senderUsername} sent you ${amount} coins`, {
      fromUsername: result.senderUsername,
      from: `@${result.senderUsername}`,
      amount,
      popupShown: false,
    }),
  ]);
  giftPendingCache.delete(recipient.uid);

  return { amount, toUsername: recipientUsername, newBalance: result.newBalance };
}

async function createCoinPurchasePayment(uid, reference, amountKobo, packageKey) {
  await db.collection("coinPurchasePayments").doc(reference).set({ uid, packageKey, amountKobo, status: "pending", createdAt: Date.now() });
}

async function getCoinPurchasePayment(reference) {
  const snap = await db.collection("coinPurchasePayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}

async function finalizeCoinPurchasePayment(reference, paystackData) {
  const result = await finalizeCoinCreditPayment({
    db,
    reference,
    paystackData,
    paymentCollection: "coinPurchasePayments",
    ledgerType: "coin_purchase",
    getCoins: (record) => COIN_PACKAGES[record.packageKey]?.coins || 0,
    getLedgerMeta: (record, paymentReference) => ({ packageKey: record.packageKey, reference: paymentReference }),
    increment: (coins) => admin.firestore.FieldValue.increment(coins),
    appendCoinLedger,
    invalidateProfileCache: invalidateUserProfileCache,
  });
  if (result.notOurs) return { notOurs: true };
  if (result.alreadyProcessed) return { alreadyProcessed: true, uid: result.uid };
  await addNotification(result.uid, "coin_purchase", `+${result.coins} coins added to your balance`, { coins: result.coins });
  return { alreadyProcessed: false, uid: result.uid, coins: result.coins };
}

const COIN_REQUEST_NGN_PER_COIN = 62.5;
const MIN_COIN_REQUEST = 20;
const MAX_COIN_REQUEST = 5000;
const COIN_REQUEST_LINK_TTL_MS = 60 * 60 * 1000;
const COIN_REQUEST_TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

function coinRequestNairaFor(coins) {
  return coins * COIN_REQUEST_NGN_PER_COIN;
}

function normalizeRequestCoins(rawCoins) {
  const coins = Math.floor(Number(rawCoins));
  if (!Number.isFinite(coins) || coins < MIN_COIN_REQUEST || coins > MAX_COIN_REQUEST) {
    throw Object.assign(
      new Error(`Enter between ${MIN_COIN_REQUEST} and ${MAX_COIN_REQUEST} coins.`),
      { status: 400 }
    );
  }
  return coins;
}

async function createCoinRequestLink(uid, rawCoins) {
  const coins = normalizeRequestCoins(rawCoins);
  const profile = await getUserProfile(uid);
  if (!profile) throw Object.assign(new Error("Account not found."), { status: 404 });
  const token = crypto.randomBytes(18).toString("base64url");
  const now = Date.now();
  const amountNgn = coinRequestNairaFor(coins);
  const displayName = String(profile.firstName || profile.username || "a user").trim().slice(0, 40);
  const photoURL = profile.showProfilePhoto === false ? null : (profile.photoURL || null);
  await db.collection("coinRequestLinks").doc(token).set({
    uid,
    coins,
    amountNgn,
    displayName,
    photoURL,
    username: profile.username || "",
    createdAt: now,
    expiresAt: now + COIN_REQUEST_LINK_TTL_MS,
    paid: false,
  });
  return { token, coins, amountNgn, expiresAt: now + COIN_REQUEST_LINK_TTL_MS, displayName };
}

async function getCoinRequestLink(token) {
  if (!COIN_REQUEST_TOKEN_RE.test(String(token || ""))) return null;
  const snap = await db.collection("coinRequestLinks").doc(String(token)).get();
  if (!snap.exists) return null;
  const data = snap.data();
  const expired = !!data.paid || Date.now() >= (data.expiresAt || 0);
  return { token: snap.id, ...data, expired };
}

async function createCoinRequestPayment(token, reference, amountKobo, payerEmail) {
  const link = await getCoinRequestLink(token);
  if (!link || link.expired) {
    throw Object.assign(new Error("This payment link is no longer valid."), { status: 410 });
  }
  await db.collection("coinRequestPayments").doc(reference).set({
    token: link.token,
    uid: link.uid,
    coins: link.coins,
    amountKobo,
    payerEmail: String(payerEmail || "").slice(0, 120),
    status: "pending",
    createdAt: Date.now(),
  });
  return link;
}

async function getCoinRequestPayment(reference) {
  const snap = await db.collection("coinRequestPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}

async function finalizeCoinRequestPayment(reference, paystackData) {
  const result = await finalizeCoinCreditPayment({
    db,
    reference,
    paystackData,
    paymentCollection: "coinRequestPayments",
    ledgerType: "coin_request_payment",
    getCoins: (record) => record.coins,
    getLedgerMeta: (record, paymentReference) => ({ token: record.token, reference: paymentReference }),
    increment: (coins) => admin.firestore.FieldValue.increment(coins),
    appendCoinLedger,
    invalidateProfileCache: invalidateUserProfileCache,
    linkedCollection: "coinRequestLinks",
    getLinkedId: (record) => record.token,
  });
  if (result.notOurs) return { notOurs: true };
  if (result.alreadyProcessed) return { alreadyProcessed: true, uid: result.uid };
  await addNotification(
    result.uid,
    "coin_request_paid",
    `Someone paid your payment link. +${result.coins} coins added to your balance`,
    { coins: result.coins }
  );
  return { alreadyProcessed: false, uid: result.uid, coins: result.coins };
}

async function creditReferralCommission(uid, amountNgn, sourceLabel) {
  if (!amountNgn || amountNgn <= 0) return;
  const profile = await getUserProfile(uid);
  if (!profile || !profile.referredBy) return;
  const referrerUid = profile.referredBy;
  const commission = Math.round(amountNgn * REFERRAL_COMMISSION_RATE);
  if (commission <= 0) return;
  await db.collection("users").doc(referrerUid).set({ nairaBalance: admin.firestore.FieldValue.increment(commission) }, { merge: true });
  invalidateUserProfileCache(referrerUid);
  db.collection("referrals").doc(uid).set({ totalCommissionNgn: admin.firestore.FieldValue.increment(commission) }, { merge: true }).catch(() => {});
  await addNotification(
    referrerUid,
    "referral_commission",
    `You earned ₦${commission.toLocaleString("en-NG")} commission from a referral's ${sourceLabel}`,
    { amount: commission, sourceLabel }
  );
}

function isValidBankAccountNumber(v) {
  return /^[0-9]{10}$/.test(String(v || "").trim());
}

async function setBankDetails(uid, { bankName, accountNumber, accountName }) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  if (profile.bankDetails) {
    throw Object.assign(new Error("You already have a saved card. Delete it before adding a new one."), { status: 400 });
  }
  const cleanBankName = String(bankName || "").trim().slice(0, 80);
  const cleanAccountName = String(accountName || "").trim().slice(0, 80);
  const cleanAccountNumber = String(accountNumber || "").trim();
  if (!cleanBankName) throw new Error("Enter your bank name.");
  if (!cleanAccountName) throw new Error("Enter the account name.");
  if (!isValidBankAccountNumber(cleanAccountNumber)) throw new Error("Enter a valid 10-digit account number.");
  const bankDetails = { bankName: cleanBankName, accountName: cleanAccountName, accountNumber: cleanAccountNumber };
  await db.collection("users").doc(uid).update({ bankDetails });
  invalidateUserProfileCache(uid);
  return bankDetails;
}

async function deleteBankDetails(uid) {
  await db.collection("users").doc(uid).update({ bankDetails: admin.firestore.FieldValue.delete() });
  invalidateUserProfileCache(uid);
  return { ok: true };
}

async function requestWithdrawal(uid, amountNgn) {
  const amount = Math.floor(Number(amountNgn) || 0);
  if (amount < MIN_WITHDRAWAL_NGN) {
    throw Object.assign(new Error(`Minimum withdrawal is ₦${MIN_WITHDRAWAL_NGN.toLocaleString("en-NG")}.`), { status: 400 });
  }
  if (amount > MAX_WITHDRAWAL_NGN) {
    throw Object.assign(new Error(`Maximum withdrawal is ₦${MAX_WITHDRAWAL_NGN.toLocaleString("en-NG")}.`), { status: 400 });
  }
  const userRef = db.collection("users").doc(uid);
  const withdrawalRef = db.collection("withdrawalRequests").doc();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw new Error("Account not found.");
    const data = snap.data();
    if (!isAdminEmail(data.email) && !isVerificationActive(data)) {
      throw Object.assign(new Error("You must be a verified account to withdraw."), { status: 403 });
    }
    if (!data.bankDetails || !data.bankDetails.accountNumber) {
      throw Object.assign(new Error("Add your bank details before requesting a withdrawal."), { status: 400 });
    }
    const balance = data.nairaBalance || 0;
    if (balance < amount) {
      throw Object.assign(new Error("You don't have enough balance for that withdrawal."), { status: 400 });
    }
    const payoutAmountNgn = Math.round(amount * (1 - WITHDRAWAL_TAX_RATE));
    tx.update(userRef, { nairaBalance: admin.firestore.FieldValue.increment(-amount) });
    tx.set(withdrawalRef, { uid, amountNgn: amount, payoutAmountNgn, bankDetails: data.bankDetails, status: "pending", requestedAt: Date.now() });
    return { id: withdrawalRef.id, bankDetails: data.bankDetails };
  }).then(async (result) => {
    invalidateUserProfileCache(uid);
    notifyAdminOfWithdrawalRequest(uid, amount, result.bankDetails, result.id).catch((err) => {
      console.error("[requestWithdrawal] admin notify failed:", err.message);
    });
    return { id: result.id };
  });
}

async function notifyAdminOfWithdrawalRequest(uid, amountNgn, bankDetails, withdrawalId) {
  const [adminSnap, profile] = await Promise.all([
    db.collection("users").where("email", "==", ADMIN_EMAIL).limit(1).get(),
    getUserProfile(uid).catch(() => null),
  ]);
  const username = (profile && profile.username) || "user";
  if (!adminSnap.empty) {
    const adminUid = adminSnap.docs[0].id;
    await addNotification(
      adminUid,
      "withdrawal_request",
      `New withdrawal request: ₦${amountNgn.toLocaleString("en-NG")} from @${username}`,
      { uid, amountNgn, withdrawalId }
    );
  }
  await sendWithdrawalRequestEmail(ADMIN_EMAIL, username, amountNgn, bankDetails).catch((err) => {
    console.error("[requestWithdrawal] admin email failed:", err.message);
  });
}

async function listWithdrawalRequestsForUser(uid) {
  const snap = await db.collection("withdrawalRequests").where("uid", "==", uid).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.requestedAt - a.requestedAt);
}

async function adminListWithdrawalRequests() {
  const snap = await db.collection("withdrawalRequests").where("status", "==", "pending").get();
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.requestedAt - b.requestedAt);
  return Promise.all(
    list.map(async (w) => {
      const profile = await getUserProfile(w.uid).catch(() => null);
      return { ...w, username: (profile && profile.username) || "", email: (profile && profile.email) || "" };
    })
  );
}

const CHANNEL_REACT_EXPIRY_MS = 6 * 60 * 60 * 1000;
const CHANNEL_REACT_USER_CACHE_MS = 60 * 1000;
const CHANNEL_REACT_ADMIN_CACHE_MS = 20 * 1000;
const channelReactHistoryCache = new Map();
let channelReactAdminCache = { at: 0, rows: null };

function invalidateChannelReactCaches() {
  channelReactHistoryCache.clear();
  channelReactAdminCache = { at: 0, rows: null };
}

async function logChannelJob(uid, username, link, charged, extra = {}) {
  try {
    const now = Date.now();
    const ref = await db.collection("channelReactLog").add({
      uid, username: username || "", link, charged: charged || 0, createdAt: now, expiresAt: now,
      status: "confirmed", lastResendAt: null, decidedAt: now, auto: true,
      kind: extra.kind === "vote" ? "vote" : "react", sent: Number(extra.sent) || 0,
      detail: String(extra.detail || "").slice(0, 120),
    });
    invalidateChannelReactCaches();
    return ref.id;
  } catch {
    return null;
  }
}

async function logChannelReactUse(uid, username, link, charged) {
  try {
    const ref = await db.collection("channelReactLog").add({
      uid,
      username: username || "",
      link,
      charged: charged || 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + CHANNEL_REACT_EXPIRY_MS,
      status: "pending",
      lastResendAt: null,
      decidedAt: null,
    });
    invalidateChannelReactCaches();
    return ref.id;
  } catch {
    return null;
  }
}

function withComputedStatus(entry) {
  if (entry.status === "pending" && entry.expiresAt && Date.now() > entry.expiresAt) {
    return { ...entry, status: "expired" };
  }
  return entry;
}

async function expireStalePendingRows(rows) {
  const stale = rows.filter((r) => r.status === "pending" && r.expiresAt && Date.now() > r.expiresAt);
  if (!stale.length) return;
  const batch = db.batch();
  stale.forEach((r) => batch.update(db.collection("channelReactLog").doc(r.id), { status: "expired" }));
  await batch.commit().catch(() => {});
}

let channelReactIndexWarned = false;

async function getChannelReactHistory(uid) {
  const hit = channelReactHistoryCache.get(uid);
  if (hit && Date.now() - hit.at < CHANNEL_REACT_USER_CACHE_MS) return hit.rows.map(withComputedStatus);
  let docs;
  try {
    const snap = await db.collection("channelReactLog").where("uid", "==", uid).orderBy("createdAt", "desc").limit(5).get();
    docs = snap.docs;
  } catch (err) {
    if (!channelReactIndexWarned) {
      channelReactIndexWarned = true;
      console.error(`channelReactLog history query failed, using fallback. Create the uid + createdAt index in Firestore: ${err && err.message ? err.message : err}`);
    }
    const snap = await db.collection("channelReactLog").where("uid", "==", uid).get();
    docs = snap.docs.sort((a, b) => (b.data().createdAt || 0) - (a.data().createdAt || 0)).slice(0, 5);
  }
  const rows = docs.map((d) => ({ id: d.id, ...d.data() }));
  await expireStalePendingRows(rows);
  if (channelReactHistoryCache.size >= 2000) channelReactHistoryCache.clear();
  channelReactHistoryCache.set(uid, { rows, at: Date.now() });
  return rows.map(withComputedStatus);
}

async function adminListChannelReactLog() {
  if (channelReactAdminCache.rows && Date.now() - channelReactAdminCache.at < CHANNEL_REACT_ADMIN_CACHE_MS) {
    return channelReactAdminCache.rows.map(withComputedStatus);
  }
  const snap = await db.collection("channelReactLog").orderBy("createdAt", "desc").limit(300).get();
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  await expireStalePendingRows(rows);
  channelReactAdminCache = { at: Date.now(), rows };
  return rows.map(withComputedStatus);
}

async function adminMarkChannelReactResent(logId) {
  await db.collection("channelReactLog").doc(logId).update({ lastResendAt: Date.now() }).catch(() => {});
  invalidateChannelReactCaches();
}

async function adminDecideChannelReact(logId, approved) {
  const ref = db.collection("channelReactLog").doc(logId);
  const snap = await ref.get();
  if (!snap.exists) throw Object.assign(new Error("Reaction request not found."), { status: 404 });
  const data = snap.data();
  const status = approved ? "confirmed" : "declined";
  await ref.update({ status, decidedAt: Date.now() });
  invalidateChannelReactCaches();
  return { uid: data.uid, link: data.link, status };
}

function generateCertificateSerial() {
  return "WD-" + crypto.randomBytes(6).toString("hex").toUpperCase();
}

async function adminConfirmWithdrawalPaid(withdrawalId) {
  const ref = db.collection("withdrawalRequests").doc(withdrawalId);
  const certificateSerial = generateCertificateSerial();
  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("Withdrawal request not found.");
    const data = snap.data();
    if (data.status === "completed") return { alreadyProcessed: true, certificateSerial: data.certificateSerial };
    tx.update(ref, { status: "completed", completedAt: Date.now(), certificateSerial });
    return { data };
  });
  if (claim.alreadyProcessed) return { ok: true, certificateSerial: claim.certificateSerial };
  const data = claim.data;
  await addNotification(
    data.uid,
    "withdrawal_paid",
    `Your ₦${data.amountNgn.toLocaleString("en-NG")} withdrawal has been paid`,
    { amountNgn: data.amountNgn, withdrawalId, certificateSerial }
  );
  return { ok: true, certificateSerial };
}

async function createApiPlanPayment(uid, reference, amountKobo, plan) {
  await db.collection("apiPlanPayments").doc(reference).set({
    uid,
    plan,
    amountKobo,
    status: "pending",
    createdAt: Date.now(),
  });
}

async function getApiPlanPayment(reference) {
  const snap = await db.collection("apiPlanPayments").doc(reference).get();
  return snap.exists ? snap.data() : null;
}

async function finalizeApiPlanPayment(reference, paystackData) {
  const ref = db.collection("apiPlanPayments").doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.inProgress) return { alreadyProcessed: true };
  if (claim.failed) throw new Error("Payment was not successful.");

  const record = claim.record;
  const expiresAt = Date.now() + API_PLAN_DAYS * 24 * 60 * 60 * 1000;
  await db.collection("users").doc(record.uid).update({
    apiPlanPaid: record.plan,
    apiPlanPurchasedAt: Date.now(),
    apiPlanExpiresAt: expiresAt,
  });
  await ref.update({ status: "success", confirmedAt: Date.now() });
  await saveBillingAuthorization(record.uid, paystackData);
  const planName = API_PLANS[record.plan]?.name || record.plan;
  await addNotification(record.uid, "api_plan", `Your ${planName} API plan is now active`, { plan: record.plan, expiresAt });
  await creditReferralCommission(record.uid, record.amountKobo / 100, "Live TV API plan purchase");

  return { alreadyProcessed: false, uid: record.uid, plan: record.plan, expiresAt };
}

async function setCustomVisitPageUrl(uid, url) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  if (getEffectiveApiPlan(profile) !== "max") throw new Error("The custom visit page link is a Max plan feature.");
  const trimmed = String(url || "").trim();
  if (!trimmed) throw new Error("Enter a link first.");
  if (!/^https:\/\/[^\s"'<>]{3,300}$/i.test(trimmed)) throw new Error("Enter a valid https:// URL, without spaces or quote characters.");
  await db.collection("users").doc(uid).update({ customVisitPageUrl: trimmed });
  return { customVisitPageUrl: trimmed };
}

async function adminDeleteUser(uid) {
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  if (isAdminEmail(profile.email)) throw new Error("You can't delete the admin account.");
  await purgeUser(uid);
  return { ok: true };
}

async function adminResetPassword(uid, newPassword) {
  if (!newPassword || newPassword.length < 6) throw new Error("Password must be at least 6 characters.");
  const profile = await getUserProfile(uid);
  if (!profile) throw new Error("Account not found.");
  await auth.updateUser(uid, { password: newPassword });
  return { ok: true };
}

const MAINTENANCE_CACHE_TTL_MS = 5 * 60 * 1000;
let maintenanceCache = null;
let maintenanceCacheExpiry = 0;
let maintenanceInflight = null;

async function readMaintenanceStatus() {
  const snap = await db.collection("settings").doc("site").get();
  const data = snap.exists ? snap.data() : null;
  const enabled = !!(data && data.maintenanceMode);
  const until = (data && data.maintenanceUntil) || null;
  const startedAt = (data && data.maintenanceModeUpdatedAt) || null;

  if (enabled && until && Date.now() >= until) {
    clearExpiredMaintenance().catch(() => {});
    return { maintenanceMode: false, updatedAt: startedAt, until: null, startedAt: null };
  }

  return {
    maintenanceMode: enabled,
    updatedAt: startedAt,
    until: enabled ? until : null,
    startedAt: enabled ? startedAt : null,
  };
}

async function clearExpiredMaintenance() {
  await db.collection("settings").doc("site").set(
    { maintenanceMode: false, maintenanceUntil: null, maintenanceModeUpdatedAt: Date.now() },
    { merge: true }
  );
}

function primeMaintenanceCache(status) {
  maintenanceCache = status;
  maintenanceCacheExpiry = Date.now() + MAINTENANCE_CACHE_TTL_MS;
  if (status && status.until) maintenanceCacheExpiry = Math.min(maintenanceCacheExpiry, Math.max(Date.now() + 500, status.until + 250));
  return status;
}

const LOCKABLE_PAGES = {
  "/login": { label: "/login", apiPrefixes: ["/api/session", "/api/2fa", "/api/resolve-login-identifier", "/api/passkey", "/api/telegram-auth", "/api/github-auth"] },
  "/main": { label: "/main", pagePaths: ["/", "/live"], apiPrefixes: ["/api/channels", "/api/notifications"] },
  "/account": { label: "/account", pagePaths: ["/account"], apiPrefixes: ["/api/account", "/api/support", "/api/plan", "/api/coins", "/api/withdraw", "/api/referral"] },
  "/profile": { label: "/profile", pagePaths: ["/profile", "/u"], apiPrefixes: [] },
  "/api": { label: "/api", pagePaths: ["/developers/api"], apiPrefixes: ["/api/dev"] },
  "/tools": { label: "/tools", pagePaths: ["/tools"], apiPrefixes: ["/api/tools"] },
  "/bots": { label: "/bots", pagePaths: ["/deploy-bot"], apiPrefixes: ["/api/bots", "/api/deploy-bot"] },
  "/chreact": { label: "/chreact", pagePaths: ["/channel-react"], apiPrefixes: ["/api/channel-react"] },
};

const PAGE_LOCK_CACHE_TTL_MS = 5 * 60 * 1000;
let pageLockCache = null;
let pageLockCacheExpiry = 0;
let pageLockInflight = null;

async function readPageLockStatus() {
  const snap = await db.collection("settings").doc("pageLocks").get();
  const data = snap.exists ? snap.data() : {};
  const now = Date.now();
  const active = {};
  const expiredKeys = [];
  for (const key of Object.keys(LOCKABLE_PAGES)) {
    const entry = data[key];
    if (entry && entry.enabled) {
      if (entry.until && now >= entry.until) {
        expiredKeys.push(key);
        continue;
      }
      active[key] = { enabled: true, until: entry.until || null, updatedAt: entry.updatedAt || null };
    }
  }
  if (expiredKeys.length) {
    clearExpiredPageLocks(expiredKeys).catch(() => {});
  }
  return active;
}

async function clearExpiredPageLocks(keys) {
  const updates = {};
  for (const key of keys) {
    updates[key] = { enabled: false, until: null, updatedAt: Date.now() };
  }
  await db.collection("settings").doc("pageLocks").set(updates, { merge: true });
}

function primePageLockCache(status) {
  pageLockCache = status;
  pageLockCacheExpiry = Date.now() + PAGE_LOCK_CACHE_TTL_MS;
  for (const k of Object.keys(status || {})) {
    const until = status[k] && status[k].until;
    if (until) pageLockCacheExpiry = Math.min(pageLockCacheExpiry, Math.max(Date.now() + 500, until + 250));
  }
  return status;
}

async function getPageLockStatus() {
  if (pageLockCache && Date.now() < pageLockCacheExpiry) return pageLockCache;
  if (pageLockInflight) return pageLockInflight;

  pageLockInflight = readPageLockStatus()
    .then(primePageLockCache)
    .catch((err) => {
      if (pageLockCache) return pageLockCache;
      throw err;
    })
    .finally(() => {
      pageLockInflight = null;
    });

  return pageLockInflight;
}

async function setPageLock(pageKey, enabled, untilInput) {
  if (!LOCKABLE_PAGES[pageKey]) {
    throw Object.assign(new Error("Unknown page."), { status: 400 });
  }
  const updatedAt = Date.now();
  const on = !!enabled;
  let until = null;

  if (on) {
    const parsed = Number(untilInput);
    if (!Number.isFinite(parsed)) {
      throw Object.assign(new Error("Pick the date and time this lock should end."), { status: 400 });
    }
    const span = parsed - updatedAt;
    if (span < MAINTENANCE_MIN_MS) {
      throw Object.assign(new Error("That end time is in the past. Pick a time at least a minute from now."), { status: 400 });
    }
    if (span > MAINTENANCE_MAX_MS) {
      throw Object.assign(new Error("A page lock cannot be scheduled more than 30 days out."), { status: 400 });
    }
    until = Math.round(parsed);
  }

  await db.collection("settings").doc("pageLocks").set(
    { [pageKey]: { enabled: on, until, updatedAt } },
    { merge: true }
  );

  pageLockCache = null;
  pageLockCacheExpiry = 0;
  return { pageKey, enabled: on, until, updatedAt };
}

function findLockedPageForPath(activeLocks, pathname) {
  for (const key of Object.keys(activeLocks)) {
    const config = LOCKABLE_PAGES[key];
    if (!config) continue;
    const pagePaths = config.pagePaths || [key];
    const apiPrefixes = config.apiPrefixes || [];
    const matchesPage = pagePaths.some((p) => (p === "/" ? pathname === "/" : (pathname === p || pathname.startsWith(p + "/"))));
    const matchesApi = apiPrefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
    if (matchesPage || matchesApi) return key;
  }
  return null;
}

async function getMaintenanceStatus() {
  if (maintenanceCache && Date.now() < maintenanceCacheExpiry) return maintenanceCache;
  if (maintenanceInflight) return maintenanceInflight;

  maintenanceInflight = readMaintenanceStatus()
    .then(primeMaintenanceCache)
    .catch((err) => {
      if (maintenanceCache) return maintenanceCache;
      throw err;
    })
    .finally(() => {
      maintenanceInflight = null;
    });

  return maintenanceInflight;
}

async function getMaintenanceMode() {
  const status = await getMaintenanceStatus();
  return status.maintenanceMode;
}

const MAINTENANCE_MIN_MS = 60 * 1000;
const MAINTENANCE_MAX_MS = 30 * 24 * 60 * 60 * 1000;

async function setMaintenanceMode(enabled, untilInput) {
  const updatedAt = Date.now();
  const on = !!enabled;
  let until = null;

  if (on) {
    const parsed = Number(untilInput);
    if (!Number.isFinite(parsed)) {
      throw Object.assign(new Error("Pick the date and time maintenance should end."), { status: 400 });
    }
    const span = parsed - updatedAt;
    if (span < MAINTENANCE_MIN_MS) {
      throw Object.assign(new Error("That end time is in the past. Pick a time at least a minute from now."), { status: 400 });
    }
    if (span > MAINTENANCE_MAX_MS) {
      throw Object.assign(new Error("Maintenance cannot be scheduled more than 30 days out."), { status: 400 });
    }
    until = Math.round(parsed);
  }

  await db.collection("settings").doc("site").set(
    { maintenanceMode: on, maintenanceUntil: until, maintenanceModeUpdatedAt: updatedAt },
    { merge: true }
  );
  const status = { maintenanceMode: on, updatedAt, until, startedAt: on ? updatedAt : null };
  primeMaintenanceCache(status);
  return status;
}

const SUPPORT_MESSAGE_MAX_LEN = 2000;
const SUPPORT_MESSAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SUPPORT_MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000;
const SUPPORT_MESSAGE_DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;
const SUPPORT_ATTACHMENT_MAX_BYTES = 900 * 1024;
const SUPPORT_ATTACHMENT_TYPES = ["image", "file", "voice"];
const ATTACHMENT_PREVIEW_LABEL = { image: "Photo", file: "File", voice: "Voice message" };

function validateSupportAttachment(attachment) {
  if (!attachment) return null;
  const { dataUrl, type, name } = attachment;
  if (!SUPPORT_ATTACHMENT_TYPES.includes(type)) throw new Error("Unsupported attachment type.");
  if (typeof dataUrl !== "string" || !/^data:[a-z0-9.+-]+\/[a-z0-9.+-]+(?:;[a-z0-9.+-]+=[a-z0-9.+-]+)*;base64,/i.test(dataUrl)) {
    throw new Error("That attachment couldn't be read.");
  }
  if (dataUrl.length > SUPPORT_ATTACHMENT_MAX_BYTES) throw new Error("That attachment is too large.");
  const decoded = decodeDataUrlPayload(dataUrl);
  if (!decoded) throw new Error("That attachment couldn't be read.");
  if (type === "image" && !sniffImageFormat(decoded.buffer)) {
    throw new Error("That doesn't look like a valid image file.");
  }
  if (type === "voice" && !sniffAudioFormat(decoded.buffer)) {
    throw new Error("That doesn't look like a valid voice recording.");
  }
  if (type === "file" && looksExecutableOrScript(decoded.buffer)) {
    throw new Error("That file type isn't allowed as an attachment.");
  }
  return { dataUrl, type, name: type === "file" ? String(name || "file").slice(0, 200) : null };
}

async function purgeExpiredSupportMessages(uid) {
  const cutoff = Date.now() - SUPPORT_MESSAGE_TTL_MS;
  const threadRef = db.collection("supportThreads").doc(uid);
  const oldSnap = await threadRef.collection("messages").where("createdAt", "<", cutoff).get();
  if (oldSnap.empty) return;
  const batch = db.batch();
  oldSnap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  invalidateSupportThread(uid);
  const remainingSnap = await threadRef.collection("messages").orderBy("createdAt", "desc").limit(1).get();
  if (remainingSnap.empty) {
    await threadRef.update({ lastMessageText: "", lastMessageAt: null }).catch(() => {});
  } else {
    const last = remainingSnap.docs[0].data();
    const preview = last.text || ATTACHMENT_PREVIEW_LABEL[last.attachmentType] || "";
    await threadRef.update({
      lastMessageText: preview,
      lastMessageType: last.text ? "" : (last.attachmentType || ""),
      lastMessageAt: last.createdAt,
    }).catch(() => {});
  }
}

const SUPPORT_SWEEP_GAP_MS = 12 * 60 * 60 * 1000;

async function sweepExpiredSupportMessages() {
  const stateRef = db.collection("_system").doc("supportSweepState");
  const state = await stateRef.get().catch(() => null);
  const lastRunAt = state && state.exists ? Number(state.data().lastRunAt) || 0 : 0;
  if (Date.now() - lastRunAt < SUPPORT_SWEEP_GAP_MS) return;
  await stateRef.set({ lastRunAt: Date.now() }).catch(() => {});
  const snap = await db.collection("supportThreads").select("lastMessageAt").get();
  for (const doc of snap.docs) {
    if (doc.data().lastMessageAt === null) continue;
    await purgeExpiredSupportMessages(doc.id).catch(() => {});
  }
}

async function sendSupportMessage(uid, text, fromAdmin, attachment, replyTo) {
  const trimmed = String(text || "").trim();
  const cleanAttachment = validateSupportAttachment(attachment);
  if (!trimmed && !cleanAttachment) throw new Error("Type a message first.");
  if (trimmed.length > SUPPORT_MESSAGE_MAX_LEN) throw new Error("Message is too long.");
  const now = Date.now();
  const threadRef = db.collection("supportThreads").doc(uid);
  const msgRef = threadRef.collection("messages").doc();

  let cleanReplyTo = null;
  if (replyTo && replyTo.id) {
    const repliedSnap = await threadRef.collection("messages").doc(replyTo.id).get();
    if (repliedSnap.exists) {
      const replied = repliedSnap.data();
      cleanReplyTo = {
        id: replyTo.id,
        text: (replied.text || (replied.attachmentType ? ATTACHMENT_PREVIEW_LABEL[replied.attachmentType] : "")).slice(0, 200),
        fromAdmin: !!replied.fromAdmin,
      };
    }
  }

  const messageDoc = {
    text: trimmed,
    fromAdmin: !!fromAdmin,
    createdAt: now,
    editedAt: null,
    replyTo: cleanReplyTo,
    attachmentDataUrl: cleanAttachment ? cleanAttachment.dataUrl : null,
    attachmentType: cleanAttachment ? cleanAttachment.type : null,
    attachmentName: cleanAttachment ? cleanAttachment.name : null,
  };
  await msgRef.set(messageDoc);
  const preview = trimmed || (cleanAttachment ? ATTACHMENT_PREVIEW_LABEL[cleanAttachment.type] : "");
  await threadRef.set(
    {
      uid,
      lastMessageText: preview,
      lastMessageType: trimmed ? "" : ((cleanAttachment && cleanAttachment.type) || ""),
      lastMessageAt: now,
      updatedAt: now,
      unreadForAdmin: admin.firestore.FieldValue.increment(fromAdmin ? 0 : 1),
      unreadForUser: admin.firestore.FieldValue.increment(fromAdmin ? 1 : 0),
    },
    { merge: true }
  );
  invalidateSupportThread(uid);
  return { id: msgRef.id, ...messageDoc };
}

async function editSupportMessage(threadUid, messageId, actorIsAdmin, newText) {
  const trimmed = String(newText || "").trim();
  if (!trimmed) throw Object.assign(new Error("Message can't be empty."), { status: 400 });
  if (trimmed.length > SUPPORT_MESSAGE_MAX_LEN) throw Object.assign(new Error("Message is too long."), { status: 400 });

  const threadRef = db.collection("supportThreads").doc(threadUid);
  const msgRef = threadRef.collection("messages").doc(messageId);
  const snap = await msgRef.get();
  if (!snap.exists) throw Object.assign(new Error("Message not found."), { status: 404 });
  const msg = snap.data();

  if (!!msg.fromAdmin !== !!actorIsAdmin) {
    throw Object.assign(new Error("You can only edit your own messages."), { status: 403 });
  }
  if (Date.now() - msg.createdAt > SUPPORT_MESSAGE_EDIT_WINDOW_MS) {
    throw Object.assign(new Error("This message can no longer be edited."), { status: 400 });
  }

  const editedAt = Date.now();
  await msgRef.update({ text: trimmed, editedAt });
  invalidateSupportThread(threadUid);

  const threadSnap = await threadRef.get();
  if (threadSnap.exists && threadSnap.data().lastMessageAt === msg.createdAt) {
    await threadRef.update({ lastMessageText: trimmed }).catch(() => {});
  }

  return { id: messageId, text: trimmed, editedAt };
}

async function deleteSupportMessage(threadUid, messageId, actorIsAdmin) {
  const threadRef = db.collection("supportThreads").doc(threadUid);
  const msgRef = threadRef.collection("messages").doc(messageId);
  const snap = await msgRef.get();
  if (!snap.exists) throw Object.assign(new Error("Message not found."), { status: 404 });
  const msg = snap.data();

  if (!!msg.fromAdmin !== !!actorIsAdmin) {
    throw Object.assign(new Error("You can only delete your own messages."), { status: 403 });
  }
  if (Date.now() - msg.createdAt > SUPPORT_MESSAGE_DELETE_WINDOW_MS) {
    throw Object.assign(new Error("This message can no longer be deleted."), { status: 400 });
  }

  await msgRef.delete();
  invalidateSupportThread(threadUid);

  const remainingSnap = await threadRef.collection("messages").orderBy("createdAt", "desc").limit(1).get();
  if (remainingSnap.empty) {
    await threadRef.update({ lastMessageText: "", lastMessageAt: null }).catch(() => {});
  } else {
    const last = remainingSnap.docs[0].data();
    const preview = last.text || (last.attachmentType ? ATTACHMENT_PREVIEW_LABEL[last.attachmentType] : "");
    await threadRef.update({ lastMessageText: preview, lastMessageAt: last.createdAt }).catch(() => {});
  }

  return { ok: true };
}

const supportMsgCache = new Map();
const supportMsgLoads = new Map();
const SUPPORT_MSG_CACHE_TTL_MS = 10 * 60 * 1000;

const supportUnreadCache = new Map();
let adminUnreadCache = null;
const SUPPORT_UNREAD_TTL_MS = 2 * 60 * 1000;

function invalidateSupportThread(uid) {
  supportMsgCache.delete(uid);
  supportMsgLoads.delete(uid);
  supportUnreadCache.delete(uid);
  adminUnreadCache = null;
}

async function getSupportMessages(uid, asAdmin) {
  const now = Date.now();
  const threadRef = db.collection("supportThreads").doc(uid);
  let entry = supportMsgCache.get(uid);
  if (!entry || now - entry.at > SUPPORT_MSG_CACHE_TTL_MS) {
    let pending = supportMsgLoads.get(uid);
    if (!pending) {
      pending = (async () => {
        await purgeExpiredSupportMessages(uid).catch(() => {});
        const [msgSnap, threadSnap] = await Promise.all([
          threadRef.collection("messages").orderBy("createdAt", "asc").limit(500).get(),
          threadRef.get(),
        ]);
        return {
          at: Date.now(),
          messages: msgSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
          threadExists: threadSnap.exists,
          adminSeenAt: threadSnap.exists ? threadSnap.data().adminSeenAt || 0 : 0,
          cleared: { admin: false, user: false },
          lastAdminWrite: 0,
        };
      })();
      supportMsgLoads.set(uid, pending);
    }
    try {
      entry = await pending;
      if (supportMsgLoads.get(uid) === pending) {
        if (supportMsgCache.size >= 300) supportMsgCache.clear();
        supportMsgCache.set(uid, entry);
      }
    } finally {
      if (supportMsgLoads.get(uid) === pending) supportMsgLoads.delete(uid);
    }
  }
  if (entry.threadExists) {
    if (asAdmin) {
      entry.adminSeenAt = now;
      if (!entry.cleared.admin || now - entry.lastAdminWrite > 15000) {
        await threadRef.update({ unreadForAdmin: 0, adminSeenAt: now }).catch(() => {});
        adminUnreadCache = null;
        entry.cleared.admin = true;
        entry.lastAdminWrite = now;
      }
    } else if (!entry.cleared.user) {
      await threadRef.update({ unreadForUser: 0 }).catch(() => {});
      supportUnreadCache.set(uid, { at: Date.now(), count: 0 });
      entry.cleared.user = true;
    }
  }
  const cutoff = now - SUPPORT_MESSAGE_TTL_MS;
  return entry.messages
    .filter((m) => !m.createdAt || m.createdAt >= cutoff)
    .map((m) => ({
      ...m,
      seenByAdmin: !m.fromAdmin && !!m.createdAt && m.createdAt <= (asAdmin ? now : entry.adminSeenAt),
    }));
}

async function getSupportUnreadCountForUser(uid) {
  const hit = supportUnreadCache.get(uid);
  if (hit && Date.now() - hit.at < SUPPORT_UNREAD_TTL_MS) return hit.count;
  const snap = await db.collection("supportThreads").doc(uid).get();
  const count = snap.exists ? snap.data().unreadForUser || 0 : 0;
  if (supportUnreadCache.size >= 5000) supportUnreadCache.clear();
  supportUnreadCache.set(uid, { at: Date.now(), count });
  return count;
}

async function getSupportUnreadCountForAdmin() {
  if (adminUnreadCache && Date.now() - adminUnreadCache.at < SUPPORT_UNREAD_TTL_MS) return adminUnreadCache.total;
  const snap = await db.collection("supportThreads").where("unreadForAdmin", ">", 0).select("unreadForAdmin").limit(500).get();
  let total = 0;
  snap.forEach((d) => { total += d.data().unreadForAdmin || 0; });
  adminUnreadCache = { at: Date.now(), total };
  return total;
}

async function getSupportThreadsForAdmin() {
  const snap = await db.collection("supportThreads").orderBy("updatedAt", "desc").limit(200).get();
  const threads = snap.docs.map((d) => {
    const data = d.data();
    return { ...data, uid: d.id };
  });
  // A stale or deleted account profile must not make every support conversation fail to load.
  const profiles = await Promise.all(threads.map((t) => t.isVisitor ? null : getUserProfile(t.uid).catch(() => null)));
  return threads.map((t, i) => {
    if (t.isVisitor) {
      return {
        uid: t.uid,
        username: null,
        firstName: "Visitor",
        lastName: t.visitorNumber ? `#${t.visitorNumber}` : "",
        photoURL: null,
        verified: false,
        lastActiveAt: t.lastMessageAt || null,
        lastMessageText: t.lastMessageText || "",
        lastMessageType: t.lastMessageType || "",
        lastMessageAt: t.lastMessageAt || null,
        unread: t.unreadForAdmin || 0,
      };
    }
    const p = profiles[i] || {};
    return {
      uid: t.uid,
      username: p.username || null,
      firstName: p.firstName || "",
      lastName: p.lastName || "",
      photoURL: p.photoURL || null,
      verified: isVerificationActive(p),
      lastActiveAt: p.lastActiveAt || null,
      lastMessageText: t.lastMessageText || "",
      lastMessageType: t.lastMessageType || "",
      lastMessageAt: t.lastMessageAt || null,
      unread: t.unreadForAdmin || 0,
    };
  });
}

const weeklyActivityService = createWeeklyActivityService({
  db,
  increment: admin.firestore.FieldValue.increment,
  appendCoinLedger,
  coinLedgerMismatch,
  assertCoinsAllowed,
  getUserProfile,
  isAdminEmail,
  invalidateProfileCache: invalidateUserProfileCache,
  onAbuse: ({ uid, code, at, weekKey }) => {
    console.warn("[weekly-activity] suspicious event", { uid, code, at, weekKey });
  },
});
const getWeeklyActivitySummary = (...args) => weeklyActivityService.getSummary(...args);
const recordWeeklyActivityPulse = (...args) => weeklyActivityService.recordPulse(...args);
const claimWeeklyActivity = (...args) => weeklyActivityService.claim(...args);
const adminListWeeklyActivityAbuse = (...args) => weeklyActivityService.listAbuseEvents(...args);

export {
  adminListUsers,
  adminSearchUsers,
  adminListBannedUsers,
  adminBanUser,
  adminUnbanUser,
  adminVerifyUser,
  adminUnverifyUser,
  adminDeleteUser,
  adminResetPassword,
  getMaintenanceMode,
  getMaintenanceStatus,
  setMaintenanceMode,
  LOCKABLE_PAGES,
  getPageLockStatus,
  setPageLock,
  findLockedPageForPath,
  createVerificationPayment,
  getVerificationPayment,
  finalizeVerificationPayment,
  createApiPlanPayment,
  getApiPlanPayment,
  finalizeApiPlanPayment,
  setCustomVisitPageUrl,
  sendSupportMessage,
  editSupportMessage,
  deleteSupportMessage,
  getSupportMessages,
  getSupportUnreadCountForUser,
  getSupportUnreadCountForAdmin,
  getSupportThreadsForAdmin,
  sweepExpiredSupportMessages,
};

export {
  issueCode,
  checkCode,
  authorizeVerifiedOtpAction,
  consumeVerifiedOtpAction,
  issueOtpVerificationLink,
  validateOtpVerificationLink,
  consumeOtpVerificationLink,
  createUserAccount,
  upsertUserProfile,
  findUserByUsername,
  isUsernameAvailable,
  isUsernamePending,
  generateUniqueUsername,
  issuePendingSignup,
  resendPendingSignupCode,
  checkPendingSignupCode,
  getUserProfile,
  updateUserProfile,
  listMovieWatchLater,
  getMovieWatchLater,
  saveMovieWatchLater,
  removeMovieWatchLater,
  getPremiumPromoState,
  claimPremiumPromo,
  markPremiumPromoDismissed,
  addAltUsername,
  removeAltUsername,
  updatePrivacySettings,
  updateMessagingSettings,
  chargeForChatMessage,
  discountRateFor,
  setIdentityChangeHook,
  addNotificationOnce,
  invalidateNotifState,
  saveBillingAuthorization,
  getWatchSeconds,
  addWatchSeconds,
  seedWatchSecondsIfEmpty,
  markEmailVerified,
  isEmailVerifiedForUser,
  maskEmailAddress,
  ensureGoogleUserProfile,
  verifyTelegramLoginPayload,
  verifyTelegramIdToken,
  createOrGetTelegramUser,
  saveTelegramOAuthState,
  consumeTelegramOAuthState,
  createOrGetGithubUser,
  saveGithubOAuthState,
  consumeGithubOAuthState,
  createApiKey,
  listApiKeysForUser,
  revokeApiKey,
  findApiKeyByRawKey,
  getApiKeyOwnerUid,
  getAccountApiUsage,
  checkAndIncrementAccountApiUsage,
  DEV_API_PLANS,
  PURCHASABLE_DEV_API_PLANS,
  getEffectiveDevApiPlan,
  getEffectiveCodingPlan,
  getDevApiPlanConfig,
  createDevApiPlanPayment,
  getDevApiPlanPayment,
  finalizeDevApiPlanPayment,
  setDevApiCustomAdsUrl,
  MOVIE_API_PLANS,
  PURCHASABLE_MOVIE_API_PLANS,
  getEffectiveMovieApiPlan,
  getMovieApiPlanConfig,
  createMovieApiKey,
  listMovieApiKeysForUser,
  revokeMovieApiKey,
  findMovieApiKeyByRawKey,
  getMovieApiUsage,
  checkAndIncrementMovieApiUsage,
  setMovieApiCustomAds,
  createMovieApiPlanPayment,
  getMovieApiPlanPayment,
  finalizeMovieApiPlanPayment,
  createCodingPlanPayment,
  getCodingPlanPayment,
  finalizeCodingPlanPayment,
  createDevApiKey,
  listDevApiKeysForUser,
  revokeDevApiKey,
  findDevApiKeyByRawKey,
  getAccountDevApiUsage,
  checkAndIncrementAccountDevApiUsage,
  checkAndIncrementDailyLimit,
  spendCoins,
  refundCoins,
  PREMIUM_DISCOUNT_RATE,
  discountedCashPrice,
  discountedCoinCost,
  CHANNEL_REACT_COIN_COST,
  COIN_STORE_ITEMS,
  COIN_PACKAGES,
  MIN_WITHDRAWAL_NGN,
  MAX_WITHDRAWAL_NGN,
  WITHDRAWAL_TAX_RATE,
  MIN_COIN_TRANSFER,
  MAX_COIN_TRANSFER,
  findUserByAnyUsername,
  transferCoins,
  applyReferral,
  ensureReferralCode,
  findUserByReferralCode,
  getReferralsForUser,
  claimDailyCoins,
  userHasFaceId,
  verifyLoginFace,
  issueDeviceEmailLogin,
  getDeviceEmailLogin,
  setDeviceEmailLoginEmail,
  deleteDeviceEmailLogin,
  createDeviceSession,
  sessionSid,
  reissueSessionToken,
  DAILY_CLAIM_FEE_NGN,
  hasClaimedDailyToday,
  createClaimPayment,
  getClaimPayment,
  findUnusedClaimPayment,
  finalizeClaimPayment,
  redeemCoinsForLimit,
  redeemCoinsForVerification,
  spinTheWheel,
  getSpinStatus,
  adminGiftCoins,
  followAllUsers,
  creditChessBotWin,
  creditCompetitiveGameWin,
  recordMultiplayerStreakResult,
  creditRatingPerfectTen,
  creditAchievementCoinsTx,
  setAchievementHooks,
  getMultiplayerGameReward,
  recordChessReview,
  listChessReviews,
  getWeeklyActivitySummary,
  recordWeeklyActivityPulse,
  claimWeeklyActivity,
  adminListWeeklyActivityAbuse,
  isCoinRestricted,
  getPendingCoinGift,
  markCoinGiftSeen,
  adminListStorePurchases,
  adminRefundStorePurchase,
  GIFT_AMOUNTS,
  createCoinPurchasePayment,
  getCoinPurchasePayment,
  finalizeCoinPurchasePayment,
  COIN_REQUEST_NGN_PER_COIN,
  MIN_COIN_REQUEST,
  MAX_COIN_REQUEST,
  COIN_REQUEST_LINK_TTL_MS,
  coinRequestNairaFor,
  createCoinRequestLink,
  getCoinRequestLink,
  createCoinRequestPayment,
  getCoinRequestPayment,
  finalizeCoinRequestPayment,
  billingCardSummary,
  removeBillingAuthorization,
  setAutoRenew,
  runSubscriptionRenewals,
  RENEWABLE_PRODUCTS,
  creditReferralCommission,
  setBankDetails,
  deleteBankDetails,
  requestWithdrawal,
  listWithdrawalRequestsForUser,
  adminListWithdrawalRequests,
  adminConfirmWithdrawalPaid,
  logChannelReactUse,
  logChannelJob,
  releaseDailyLimit,
  tempBanUser,
  liftExpiredTempBans,
  getChannelReactHistory,
  adminListChannelReactLog,
  adminMarkChannelReactResent,
  adminDecideChannelReact,
  recordIssuedStreamLink,
  getIssuedStreamLinks,
  issueResetToken,
  consumeResetToken,
  createSession,
  verifySession,
  isSessionRecent,
  readSessionToken,
  refreshSession,
  deleteSession,
  revokeAllSessions,
  isSessionRevoked,
  scheduleAccountDeletion,
  sweepPendingDeletions,
  sweepOrphanedUsers,
  setupTwoFactor,
  verifyTwoFactorSetup,
  setTwoFactorEnabled,
  verifyTwoFactorCode,
  issueTwoFactorPendingLogin,
  getTwoFactorPendingLogin,
  deleteTwoFactorPendingLogin,
  getPasskeysForUser,
  getMaxPasskeysForUser,
  beginPasskeyRegistration,
  finishPasskeyRegistration,
  deletePasskey,
  beginPasskeyAuthentication,
  finishPasskeyAuthentication,
  getFaceScanForUser,
  enrollFaceScan,
  removeFaceScan,
  matchFaceScan,
  followUser,
  unfollowUser,
  isFollowing,
  primeFollowGraph,
  getMutualUids,
  getFollowStats,
  growAdminFollowerCount,
  validateImageDataUrl,
  createPost,
  getPostsByUser,
  togglePostLike,
  updatePostVisibility,
  updatePostSettings,
  updatePost,
  deletePost,
  resharePost,
  togglePinPost,
  recalculateUserLikesCount,
  getPostOwner,
  getCommentAuthorUid,
  addComment,
  getComments,
  deleteComment,
  toggleCommentHide,
  toggleCommentPin,
  toggleCommentLike,
  toggleNotificationRead,
  deleteNotification,
  getFollowList,
  getFollowingFeed,
  getFollowingFeedUnseenCount,
  getDiscoverFeed,
  getPostImage,
  getSuggestedUsers,
  addNotification,
  invalidateUserProfileCache,
  claimPendingPayment,
  broadcastNotification,
  getNotifications,
  hasUnreadNotifications,
  countUnreadNotifications,
  markAllNotificationsRead,
  notifyProfileViewed,
  searchUsersByUsername,
  requireAuth,
  optionalAuth,
  isAdminEmail,
  getAdminUid,
  isVerificationActive,
  API_PLANS,
  PURCHASABLE_API_PLANS,
  getEffectiveApiPlan,
  TRADING_PLANS,
  PURCHASABLE_TRADING_PLANS,
  getEffectiveTradingPlan,
  getTradingPlanConfig,
  createTradingPlanPayment,
  getTradingPlanPayment,
  finalizeTradingPlanPayment,
  checkAndIncrementManualTradeQuota,
  checkPositionLimit,
  requireAiTradingAccess,
  requireCommunityAccess,
  creditTradingProfitCoins,
  sendCommunityMessage,
  getCommunityMessages,
  deleteCommunityMessage,
  COMMUNITY_CHAT_NAME,
  getApiPlanConfig,
  SESSION_TTL_MS,
  BONUS_CODE_AMOUNTS,
  createBonusCode,
  listBonusCodes,
  redeemBonusCode,
  getEffectiveBonusRequests,
  createTradingPlanCode,
  listTradingPlanCodes,
  redeemTradingPlanCode,
  createMovieApiPlanCode,
  listMovieApiPlanCodes,
  redeemMovieApiCode,
};

export {
  normalizeFaceSamples,
  storedFaceSamples,
  bestDistanceBetween,
  faceConsensusDistance,
  verifyOwnFaceId,
  CLAIM_FACE_THRESHOLD,
};
