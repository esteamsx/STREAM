import crypto from "node:crypto";
import admin from "firebase-admin";
import { db } from "../config/firebase.js";
import { siteOrigin } from "../config/site.js";
import {
  addNotification,
  addNotificationOnce,
  claimPendingPayment,
  getAdminUid,
  getUserProfile,
  invalidateUserProfileCache,
  isAdminEmail,
  normalizeFaceSamples,
  userHasFaceId,
  verifyOwnFaceId,
} from "./auth.js";
import { initializeTransaction, normalizePaymentMethod, verifyTransaction, refundTransaction, NGN_PER_USD } from "./paystack.js";
import { sendBusinessEmail } from "./mailer.js";
import { createAltchaVerifier } from "./altcha-security.js";
import { checkWebsiteActive } from "./business-site-check.js";
import {
  BUSINESS_CHECKOUT_NGN,
  BUSINESS_CRYPTO_USD,
  BUSINESS_DAY_MS,
  BUSINESS_DAYS,
  BUSINESS_DRAFT_TTL_MS,
  BUSINESS_PRICE_NEW_NGN,
  BUSINESS_REMINDER_MS,
  BUSINESS_RENEWAL_NGN,
  fullNameOf,
  identityChangeKey,
  identityChanges,
  identitySnapshot,
  isBusinessActive,
  nextBusinessExpiry,
  normalizeWebsite,
  validateSocial,
} from "./business-rules.js";
import {
  createBusinessCryptoPayment,
  getBusinessCryptoPayment,
  markBusinessCryptoApplicationSubmitted,
  publicBusinessCryptoPayment,
  submitBusinessCryptoHash,
  verifyBusinessCryptoPayment,
  businessCryptoNetworks,
  businessCryptoQuote,
} from "./business-crypto.js";

const APPLICATIONS = "businessApplications";
const DRAFTS = "businessDrafts";
const FACES = "businessFaces";
const PAYMENTS = "businessPayments";
const REVIEWS = "businessReviews";
const SNAPSHOTS = "businessSnapshots";
const AIRTIME = "businessAirtimeRewards";
const verifyCaptcha = createAltchaVerifier({ database: db, key: process.env.ALTCHA_SECRET });
const NETWORKS = new Set(["airtel", "mtn", "glo", "9mobile"]);
const BADGE_DOC = db.collection("businessBadges").doc("index");
const BADGE_CACHE_MS = 5 * 60 * 1000;

function fail(message, status = 400, code) {
  throw Object.assign(new Error(message), { status, code });
}

const userRef = (uid) => db.collection("users").doc(uid);
const money = (n) => "\u20A6" + Number(n).toLocaleString("en-NG");
const dateText = (ms) => new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Number(ms)));

export function businessPrices() {
  return { newNgn: BUSINESS_PRICE_NEW_NGN, checkoutNgn: BUSINESS_CHECKOUT_NGN, renewalNgn: BUSINESS_RENEWAL_NGN, cryptoUsd: BUSINESS_CRYPTO_USD, cryptoNgnEquivalent: Math.round(BUSINESS_CRYPTO_USD * NGN_PER_USD), days: BUSINESS_DAYS };
}

/* ---------- badge index: one small document, so every page can learn who is Business Verified with one cached read ---------- */

let badgeCache = { at: 0, entries: null };

export async function getBusinessBadges() {
  if (badgeCache.entries && Date.now() - badgeCache.at < BADGE_CACHE_MS) return badgeCache.entries;
  const snap = await BADGE_DOC.get();
  const raw = snap.exists ? (snap.data().entries || {}) : {};
  const entries = {};
  for (const [username, e] of Object.entries(raw)) {
    if (e && e.w && Number(e.e) > Date.now()) entries[username] = { w: e.w, e: Number(e.e) };
  }
  badgeCache = { at: Date.now(), entries };
  return entries;
}

async function badgeIndexSet(username, website, expiresAt) {
  const key = String(username || "").toLowerCase();
  if (!/^[a-z0-9_]{1,40}$/.test(key)) return;
  await BADGE_DOC.set({ entries: { [key]: { w: website, e: Number(expiresAt) } } }, { merge: true });
  badgeCache = { at: 0, entries: null };
}

async function badgeIndexRemove(username) {
  const key = String(username || "").toLowerCase();
  if (!/^[a-z0-9_]{1,40}$/.test(key)) return;
  try { await BADGE_DOC.update({ [`entries.${key}`]: admin.firestore.FieldValue.delete() }); } catch { /* the index document may not exist yet */ }
  badgeCache = { at: 0, entries: null };
}

/* ---------- application draft: everything is validated on the server before payment can start ---------- */

function validateLocation(raw) {
  const lat = Number(raw && raw.lat);
  const lng = Number(raw && raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) fail("Share your business location to continue.", 400, "business/bad-location");
  const accuracy = Number(raw && raw.accuracy);
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null, capturedAt: Date.now() };
}

function validatePng(dataUrl) {
  const text = String(dataUrl || "");
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(text) || text.length > 600 * 1024) fail("The face preview could not be read. Retake it.", 400, "business/bad-face");
  return text;
}

async function assertMayApply(uid, profile) {
  if (!profile) fail("Account not found.", 404);
  if (isAdminEmail(profile.email)) fail("Admin accounts are already officially verified.", 400, "business/admin");
  if (!profile.email) fail("Add an email to your account before applying.");
  const appSnap = await db.collection(APPLICATIONS).doc(uid).get();
  if (appSnap.exists) {
    const status = appSnap.data().status;
    if (status === "pending") fail("Your application is already under review.", 409, "business/pending");
    if (status === "approved") fail("Your account is already Business Verified. Use Renew instead.", 409, "business/approved");
  }
  return appSnap.exists ? appSnap.data() : null;
}

export async function saveDraft(uid, body, deps = {}) {
  const profile = await getUserProfile(uid, 0);
  await assertMayApply(uid, profile);
  const fullName = fullNameOf(profile);
  if (!fullName) fail("Add your name to your account before applying.");
  const location = validateLocation(body && body.location);
  const website = normalizeWebsite(body && body.website);
  const social = validateSocial(body && body.socialPlatform, body && body.socialLink);
  if (!(await userHasFaceId(uid))) fail("Enroll Face ID on your account before applying.", 400, "business/no-faceid");
  const probes = normalizeFaceSamples(body && body.faceSamples);
  if (!probes.length) fail("Complete the Face ID check to continue.", 400, "business/face-required");
  const preview = validatePng(body && body.facePreview);
  const distance = await verifyOwnFaceId(uid, probes);
  const websiteCheck = await (deps.checkWebsite || checkWebsiteActive)(website.url);
  const now = Date.now();
  await db.collection(DRAFTS).doc(uid).set({
    uid, username: String(profile.username || ""), fullName, location, website: website.url,
    websiteCheck: { status: websiteCheck.status, checkedAt: websiteCheck.checkedAt }, social,
    faceVerifiedAt: now, faceDistance: Number(Number(distance).toFixed(3)), createdAt: now, expiresAt: now + BUSINESS_DRAFT_TTL_MS,
  });
  await db.collection(FACES).doc(uid).set({ uid, preview, at: now });
  return { ok: true, fullName, website: website.url, social, location };
}

async function requireDraft(uid) {
  const snap = await db.collection(DRAFTS).doc(uid).get();
  if (!snap.exists) fail("Complete and save your application first.", 400, "business/no-draft");
  const draft = snap.data();
  if (Date.now() > Number(draft.expiresAt)) fail("Your Face ID check expired. Please go through the application again.", 400, "business/draft-expired");
  return draft;
}

export async function checkFaceOnly(uid, body) {
  if (!(await userHasFaceId(uid))) fail("Enroll Face ID on your account before applying.", 400, "business/no-faceid");
  const probes = normalizeFaceSamples(body && body.faceSamples);
  if (!probes.length) fail("Complete the Face ID check to continue.", 400, "business/face-required");
  const preview = body && body.facePreview ? validatePng(body.facePreview) : null;
  await verifyOwnFaceId(uid, probes);
  if (preview) await db.collection(FACES).doc(uid).set({ uid, preview, at: Date.now() });
  return { ok: true, facePreviewSaved: !!preview };
}

/* ---------- Paystack ---------- */

export async function startPaystackPayment(uid, { method, publicKey }) {
  const profile = await getUserProfile(uid, 0);
  await assertMayApply(uid, profile);
  await requireDraft(uid);
  const amountKobo = BUSINESS_CHECKOUT_NGN * 100;
  const data = await initializeTransaction({ method: normalizePaymentMethod(method), email: profile.email, amountKobo, metadata: { uid, purpose: "business_verification", kind: "new" } });
  await db.collection(PAYMENTS).doc(data.reference).set({ uid, kind: "new", amountKobo, status: "pending", createdAt: Date.now() });
  return { reference: data.reference, accessCode: data.access_code, publicKey, method: normalizePaymentMethod(method), email: profile.email, amountKobo, priceNgn: BUSINESS_CHECKOUT_NGN };
}

export async function startRenewalPayment(uid, { method, publicKey }) {
  const profile = await getUserProfile(uid, 0);
  if (!profile) fail("Account not found.", 404);
  if (!profile.businessExpiresAt || !profile.businessApprovedAt) fail("Business Premium renewal is only available after your application is approved.", 400, "business/not-approved");
  if (!profile.email) fail("Add an email to your account before renewing.");
  const amountKobo = BUSINESS_RENEWAL_NGN * 100;
  const data = await initializeTransaction({ method: normalizePaymentMethod(method), email: profile.email, amountKobo, metadata: { uid, purpose: "business_verification", kind: "renewal" } });
  await db.collection(PAYMENTS).doc(data.reference).set({ uid, kind: "renewal", amountKobo, status: "pending", createdAt: Date.now() });
  return { reference: data.reference, accessCode: data.access_code, publicKey, method: normalizePaymentMethod(method), email: profile.email, amountKobo, priceNgn: BUSINESS_RENEWAL_NGN };
}

async function createAirtimeEligibility(uid, reference) {
  const ref = db.collection(AIRTIME).doc(uid);
  let created = false;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists && snap.data().paymentReference) return;
    tx.set(ref, { uid, paymentReference: reference, status: "eligible", createdAt: Date.now(), registration: null, checkins: [] }, { merge: true });
    created = true;
  });
  if (created) await addNotificationOnce(uid, `airtime-eligible:${reference}`, "business_airtime_eligible", "You are eligible for Free Airtime!", { link: "/account?business=1", action: "business_airtime" });
  return created;
}

export async function finalizeBusinessPayment(reference, paystackData) {
  const ref = db.collection(PAYMENTS).doc(reference);
  const claim = await claimPendingPayment(ref, paystackData);
  if (claim.notOurs) return { notOurs: true };
  if (claim.alreadyProcessed || claim.inProgress) return { alreadyProcessed: true, uid: claim.uid };
  if (claim.failed) throw new Error("Payment was not successful.");
  const record = claim.record;
  if (record.kind === "renewal") {
    await applyRenewal(record.uid, reference);
    await ref.update({ status: "success", confirmedAt: Date.now() });
    return { alreadyProcessed: false, uid: record.uid, kind: "renewal" };
  }
  const result = await submitApplication(record.uid, { method: "paystack", reference, amountNgn: record.amountKobo / 100 });
  if (!result.missingDraft) await createAirtimeEligibility(record.uid, reference);
  await ref.update({ status: result.missingDraft ? "needs_refund" : "success", confirmedAt: Date.now() });
  return { alreadyProcessed: false, uid: record.uid, kind: "new", missingDraft: !!result.missingDraft };
}

export async function confirmPaystackPayment(uid, reference) {
  const snap = await db.collection(PAYMENTS).doc(String(reference || "")).get();
  if (!snap.exists || snap.data().uid !== uid) fail("Payment not found.", 404);
  if (snap.data().status === "success") return { ok: true, kind: snap.data().kind };
  const paystackData = await verifyTransaction(reference);
  const result = await finalizeBusinessPayment(reference, paystackData);
  return { ok: true, kind: result.kind || snap.data().kind, missingDraft: !!result.missingDraft };
}

/* ---------- crypto (independent record and lifecycle, see business-crypto.js) ---------- */

export { businessCryptoNetworks, businessCryptoQuote, checkWebsiteActive };

export async function startCryptoPayment(uid, networkId) {
  const profile = await getUserProfile(uid, 0);
  await assertMayApply(uid, profile);
  await requireDraft(uid);
  return createBusinessCryptoPayment(uid, networkId);
}

export async function getCryptoPayment(uid, id) {
  return publicBusinessCryptoPayment(uid, id);
}

export async function submitCryptoHash(uid, id, hash) {
  return submitBusinessCryptoHash(uid, id, hash);
}

export async function verifyCryptoPayment(uid, id) {
  const { payment, settled } = await verifyBusinessCryptoPayment(uid, id);
  if (payment.status === "successful" && !payment.applicationSubmitted) {
    const stored = await getBusinessCryptoPayment(uid, id);
    const result = await submitApplication(uid, { method: "crypto", reference: id, amountNgn: null, amountUsd: BUSINESS_CRYPTO_USD, txHash: stored.txHash || null });
    if (!result.missingDraft) { await markBusinessCryptoApplicationSubmitted(id); await createAirtimeEligibility(uid, id); }
    return { payment: { ...payment, applicationSubmitted: !result.missingDraft }, settled, missingDraft: !!result.missingDraft };
  }
  return { payment, settled };
}

/* ---------- notifications ---------- */

async function notifyAdmin(key, type, title, message, meta) {
  const adminUid = await getAdminUid().catch(() => null);
  if (!adminUid) return false;
  return addNotificationOnce(adminUid, key, type, `${title}: ${message}`, { ...meta, title });
}

async function email(profile, payload) {
  if (!profile || !profile.email) return;
  try { await sendBusinessEmail({ to: profile.email, ...payload }); } catch (err) { console.error("[business] email failed", err && err.message); }
}

/* ---------- paid application ---------- */

async function submitApplication(uid, payment) {
  const draftRef = db.collection(DRAFTS).doc(uid);
  const appRef = db.collection(APPLICATIONS).doc(uid);
  let created = false;
  let missingDraft = false;
  let application = null;
  await db.runTransaction(async (tx) => {
    created = false; missingDraft = false;
    const [draftSnap, appSnap] = await Promise.all([tx.get(draftRef), tx.get(appRef)]);
    const existing = appSnap.exists ? appSnap.data() : null;
    if (existing && existing.payment && existing.payment.reference === payment.reference) return;
    if (existing && (existing.status === "pending" || existing.status === "approved")) { missingDraft = false; return; }
    if (!draftSnap.exists) { missingDraft = true; return; }
    const d = draftSnap.data();
    const now = Date.now();
    application = {
      uid, username: d.username, fullName: d.fullName, location: d.location, website: d.website, websiteCheck: d.websiteCheck, social: d.social,
      face: { verified: true, at: d.faceVerifiedAt, distance: d.faceDistance },
      payment: { method: payment.method, reference: payment.reference, status: "verified", amountNgn: payment.amountNgn || null, amountUsd: payment.amountUsd || null, txHash: payment.txHash || null, verifiedAt: now },
      status: "pending", kind: "new", submittedAt: now, createdAt: now, refund: { status: "none" },
      history: existing && existing.status === "rejected" ? [{ status: "rejected", decidedAt: existing.decidedAt || null, reference: existing.payment && existing.payment.reference }] : [],
    };
    tx.set(appRef, application);
    tx.delete(draftRef);
    created = true;
  });
  if (missingDraft) {
    await notifyAdmin(`bizpaid-nodraft:${payment.reference}`, "business_application", "Business payment needs attention", `A Business Premium payment (${payment.reference}) arrived without a saved application. It needs a manual refund.`, { uid, link: "/admin#business=" + uid });
    return { missingDraft: true };
  }
  if (created && application) {
    await notifyAdmin(`bizapp:${uid}:${payment.reference}`, "business_application", "New Business Verification Request", `${application.username || "A user"} has submitted a Business Premium verification application. Tap to review.`, { uid, kind: "new", link: "/admin#business=" + uid });
    await addNotificationOnce(uid, `bizapp-user:${uid}:${payment.reference}`, "business_received", "Your Business Verification application was received. It may take up to 1 to 3 days to review.", { link: "/account?business=1" });
  }
  return { created };
}

async function applyRenewal(uid, reference) {
  let expiresAt = 0;
  let renewed = false;
  const ref = userRef(uid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) fail("Account not found.", 404);
    const user = snap.data();
    expiresAt = nextBusinessExpiry(user.businessExpiresAt);
    tx.update(ref, { businessStatus: "active", businessExpiresAt: expiresAt, businessLastRenewedAt: Date.now(), businessLastRenewalRef: reference });
    renewed = true;
  });
  invalidateUserProfileCache(uid);
  const profile = await getUserProfile(uid, 0);
  if (profile && profile.businessBadge === "active" && profile.businessWebsite) await badgeIndexSet(profile.username, profile.businessWebsite, expiresAt);
  await addNotificationOnce(uid, `bizrenew:${uid}:${reference}`, "business_renewed", `Business Premium renewed. It is now active until ${dateText(expiresAt)}.`, { expiresAt, link: "/account?business=1" });
  if (renewed) await email(profile, { subject: "Your Business Premium was renewed", heading: "Business Premium renewed", paragraphs: [`Thank you. Your Business Premium is active until ${dateText(expiresAt)}.`], ctaLabel: "Open your account", ctaUrl: siteOrigin() + "/account?business=1" });
}

/* ---------- status shown to the applicant ---------- */

export async function getAirtimeStatus(uid) {
  const snap = await db.collection(AIRTIME).doc(uid).get();
  if (!snap.exists) return { eligible: false, registered: false };
  const d = snap.data();
  return { eligible: d.status === "eligible", registered: d.status === "registered", phone: d.phone || null, network: d.network || null, completed: Array.isArray(d.checkins) ? d.checkins.length : 0 };
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "").replace(/^0+/, "");
  if (!/^[789]\d{9}$/.test(digits)) fail("Enter a valid Nigerian mobile number after +234.");
  return `+234${digits}`;
}

export async function registerAirtime(uid, { phone, network, altcha }) {
  if (!NETWORKS.has(String(network))) fail("Choose a valid Nigerian network.");
  if (!(await verifyCaptcha.verifyOnly(altcha))) fail("Complete the human verification first.");
  if (!(await verifyCaptcha.consumeVerified(altcha))) fail("This human verification has expired. Try again.");
  const ref = db.collection(AIRTIME).doc(uid);
  const profile = await getUserProfile(uid, 0);
  if (!profile?.email) fail("Add a valid email address before registering.");
  const normalized = normalizePhone(phone);
  let completed = false;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data().status !== "eligible") fail("This reward is not available for your account.", 403);
    tx.update(ref, { status: "pending_email", phone: normalized, network: String(network), updatedAt: Date.now() });
    completed = true;
  });
  return { ok: completed, email: profile.email };
}

export async function confirmAirtimeRegistration(uid) {
  const ref = db.collection(AIRTIME).doc(uid);
  const profile = await getUserProfile(uid, 0);
  let registered = false;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !["eligible", "pending_email"].includes(snap.data().status)) fail("This reward is no longer available.", 409);
    const d = snap.data();
    if (!d.phone || !d.network) fail("Complete the airtime registration first.");
    tx.update(ref, { status: "registered", registeredAt: Date.now(), checkins: [] });
    registered = true;
  });
  if (registered) {
    await addNotificationOnce(uid, `airtime-registered:${uid}`, "business_airtime_registered", "Congratulations! You're now on the list!", { link: "/account?business=1" });
    await notifyAdmin(`airtime-qualified:${uid}`, "business_airtime_qualified", "New Business Premium airtime user", `@${profile?.username || "user"} qualified for the seven-day airtime reward.`, { uid, link: "/admin#business-premium-users" });
    await email(profile, { subject: "You are on the Free Airtime list", heading: "Congratulations! You're now on the list!", paragraphs: ["Your Business Premium free airtime registration is complete. Our team will manually process your seven daily rewards."], ctaLabel: "Open your account", ctaUrl: siteOrigin() + "/account?business=1" });
  }
  return { ok: true };
}

export async function adminAirtimeList() {
  const snap = await db.collection(AIRTIME).where("status", "==", "registered").limit(200).get();
  const rows = await Promise.all(snap.docs.map(async (doc) => { const d = doc.data(); const p = await getUserProfile(doc.id, 0); return { uid: doc.id, username: p?.username || "", fullName: fullNameOf(p || {}), photoURL: p?.photoURL || "", phone: d.phone, network: d.network, checkins: d.checkins || [], registeredAt: d.registeredAt || null }; }));
  return { users: rows };
}

export async function adminAirtimeDetail(uid) {
  const snap = await db.collection(AIRTIME).doc(uid).get();
  if (!snap.exists || snap.data().status !== "registered") fail("Airtime user not found.", 404);
  const p = await getUserProfile(uid, 0); const d = snap.data();
  return { uid, username: p?.username || "", fullName: fullNameOf(p || {}), photoURL: p?.photoURL || "", email: p?.email || "", phone: d.phone, network: d.network, checkins: d.checkins || [], registeredAt: d.registeredAt || null };
}

export async function adminCompleteAirtimeCheckin(uid, day) {
  const n = Number(day); if (!Number.isInteger(n) || n < 1 || n > 7) fail("Choose a check-in day from 1 to 7.");
  const ref = db.collection(AIRTIME).doc(uid); let done = false;
  await db.runTransaction(async (tx) => { const snap = await tx.get(ref); if (!snap.exists || snap.data().status !== "registered") fail("Airtime user not found.", 404); const d = snap.data(); const days = Array.isArray(d.checkins) ? d.checkins.map(Number) : []; if (days.includes(n)) return; days.push(n); days.sort((a,b) => a-b); tx.update(ref, { checkins: days, updatedAt: Date.now(), ...(days.length >= 7 ? { status: "completed", completedAt: Date.now() } : {}) }); done = true; });
  return { ok: true, completed: done };
}

export async function getBusinessStatus(uid) {
  const [profile, appSnap, reviewSnap, draftSnap] = await Promise.all([
    getUserProfile(uid, 0),
    db.collection(APPLICATIONS).doc(uid).get(),
    db.collection(REVIEWS).doc(uid).get(),
    db.collection(DRAFTS).doc(uid).get(),
  ]);
  const app = appSnap.exists ? appSnap.data() : null;
  const review = reviewSnap.exists ? reviewSnap.data() : null;
  const active = isBusinessActive(profile);
  return {
    prices: businessPrices(),
    hasFaceId: await userHasFaceId(uid).catch(() => false),
    draft: draftSnap.exists && Date.now() < Number(draftSnap.data().expiresAt) ? { website: draftSnap.data().website, social: draftSnap.data().social } : null,
    subscription: {
      active,
      expiresAt: profile && profile.businessExpiresAt ? Number(profile.businessExpiresAt) : null,
      expired: !!(profile && profile.businessExpiresAt && !active),
      canRenew: !!(profile && profile.businessApprovedAt),
    },
    badge: profile && profile.businessBadge ? profile.businessBadge : null,
    website: profile && profile.businessWebsite ? profile.businessWebsite : null,
    certificateAvailable: !!(profile && profile.businessCertRef && profile.businessBadge === "active"),
    application: app ? {
      status: app.status,
      submittedAt: app.submittedAt,
      decidedAt: app.decidedAt || null,
      paymentMethod: app.payment && app.payment.method,
      paymentStatus: app.payment && app.payment.status,
      refund: app.refund || { status: "none" },
    } : null,
    review: review ? { status: review.status, changed: review.changed || [], changedAt: review.changedAt } : null,
  };
}

/* ---------- admin ---------- */

function applicantRow(a) {
  return {
    uid: a.uid, username: a.username, fullName: a.fullName, website: a.website, submittedAt: a.submittedAt,
    paymentMethod: a.payment && a.payment.method, paymentStatus: a.payment && a.payment.status,
    status: a.status, refundStatus: a.refund && a.refund.status, kind: "application",
  };
}

export async function adminList() {
  const [apps, reviews] = await Promise.all([
    db.collection(APPLICATIONS).orderBy("submittedAt", "desc").limit(100).get(),
    db.collection(REVIEWS).orderBy("changedAt", "desc").limit(50).get(),
  ]);
  return {
    applications: apps.docs.map((d) => applicantRow(d.data())),
    reviews: reviews.docs.map((d) => {
      const r = d.data();
      return { uid: r.uid, username: r.updated && r.updated.username, approvedUsername: r.approved && r.approved.username, changed: r.changed || [], changedAt: r.changedAt, status: r.status, website: r.website || null, kind: "review" };
    }),
  };
}

export async function adminDetail(uid) {
  const [appSnap, reviewSnap, faceSnap, profile] = await Promise.all([
    db.collection(APPLICATIONS).doc(uid).get(),
    db.collection(REVIEWS).doc(uid).get(),
    db.collection(FACES).doc(uid).get(),
    getUserProfile(uid, 0),
  ]);
  if (!appSnap.exists && !reviewSnap.exists) fail("No Business Verification record for this user.", 404);
  const app = appSnap.exists ? appSnap.data() : null;
  const review = reviewSnap.exists ? reviewSnap.data() : null;
  return {
    application: app,
    review,
    facePreview: faceSnap.exists ? faceSnap.data().preview : null,
    current: profile ? { username: profile.username, fullName: fullNameOf(profile), email: profile.email, website: profile.businessWebsite || null, expiresAt: profile.businessExpiresAt || null, badge: profile.businessBadge || null, subscriptionActive: isBusinessActive(profile) } : null,
  };
}

function dataUrlToImage(dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  return m ? { contentType: m[1], buffer: Buffer.from(m[2], "base64") } : null;
}

export async function adminAvatar(uid, which) {
  let photo = null;
  if (which === "approved" || which === "updated") {
    const snap = await db.collection(SNAPSHOTS).doc(`${uid}_${which}`).get();
    photo = snap.exists ? snap.data().photoURL : null;
  } else {
    const profile = await getUserProfile(uid, 0);
    photo = profile && profile.photoURL;
  }
  if (!photo) return null;
  const image = dataUrlToImage(photo);
  if (image) return image;
  if (/^https:\/\//i.test(photo)) return { redirect: photo };
  return null;
}

function newCertRef() {
  return "ESBV-" + Date.now().toString(36).toUpperCase() + "-" + crypto.randomBytes(3).toString("hex").toUpperCase();
}

export async function adminApprove(adminUid, uid) {
  const appRef = db.collection(APPLICATIONS).doc(uid);
  const ref = userRef(uid);
  let expiresAt = 0;
  let app = null;
  let userData = null;
  await db.runTransaction(async (tx) => {
    const [appSnap, userSnap] = await Promise.all([tx.get(appRef), tx.get(ref)]);
    if (!appSnap.exists) fail("Application not found.", 404);
    if (!userSnap.exists) fail("User not found.", 404);
    app = appSnap.data();
    if (app.status === "approved") fail("This application is already approved.", 409);
    if (app.status !== "pending") fail("Only pending applications can be approved.", 409);
    userData = userSnap.data();
    const now = Date.now();
    expiresAt = nextBusinessExpiry(userData.businessExpiresAt, now);
    const certRef = userData.businessCertRef || newCertRef();
    tx.update(appRef, { status: "approved", decidedAt: now, decidedBy: adminUid, approvedAt: now, expiresAt, certificateRef: certRef });
    tx.set(ref, { businessStatus: "active", businessActivatedAt: userData.businessActivatedAt || now, businessExpiresAt: expiresAt, businessApprovedAt: now, businessBadge: "active", businessWebsite: app.website, businessVerifiedName: app.fullName, businessCertRef: certRef, businessSocial: app.social || null }, { merge: true });
    tx.delete(db.collection(REVIEWS).doc(uid));
  });
  invalidateUserProfileCache(uid);
  const profile = await getUserProfile(uid, 0);
  const snapshot = identitySnapshot(profile);
  await db.collection(SNAPSHOTS).doc(`${uid}_approved`).set({ ...snapshot, photoURL: profile.photoURL || "", at: Date.now() });
  await badgeIndexSet(profile.username, app.website, expiresAt);
  await addNotification(uid, "business_approved", "Congratulations! Your account is now Business Verified on ES TEAMS TV.", { expiresAt, link: "/account?business=1" });
  await email(profile, {
    subject: "You are now Business Verified on ES TEAMS TV",
    heading: "Congratulations, you are Business Verified",
    paragraphs: [
      `Your account (@${profile.username}) is now officially Business Verified on ES TEAMS TV.`,
      `Verified website: ${app.website}`,
      "Your Business Premium benefits: the Business Verified badge, unlimited use of every free tool, +7 daily coins, a downloadable Business Verification Certificate, no ads, free bot deployment, the Cod\\NG AI coding agent, 75% off other eligible paid services, and free Live TV and Movie API services.",
      `Your subscription lasts ${BUSINESS_DAYS} days and expires on ${dateText(expiresAt)}.`,
    ],
    ctaLabel: "Open your account",
    ctaUrl: siteOrigin() + "/account?business=1",
  });
  return { ok: true, expiresAt };
}

export async function adminReject(adminUid, uid, reason) {
  const appRef = db.collection(APPLICATIONS).doc(uid);
  let app = null;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(appRef);
    if (!snap.exists) fail("Application not found.", 404);
    app = snap.data();
    if (app.status !== "pending") fail("Only pending applications can be rejected.", 409);
    tx.update(appRef, { status: "rejected", decidedAt: Date.now(), decidedBy: adminUid, rejectionNote: String(reason || "").slice(0, 300), refund: { status: "pending", method: app.payment && app.payment.method, reference: app.payment && app.payment.reference, requestedAt: Date.now() } });
  });
  let refundNote = "";
  if (app.payment && app.payment.method === "paystack" && app.payment.reference) {
    try {
      const refund = await refundTransaction(app.payment.reference);
      await appRef.update({ "refund.status": "processing", "refund.gatewayStatus": String((refund && refund.status) || "pending"), "refund.initiatedAt": Date.now() });
    } catch (err) {
      refundNote = String((err && err.message) || "Refund request failed").slice(0, 200);
      await appRef.update({ "refund.note": refundNote });
    }
  } else {
    await appRef.update({ "refund.note": "Crypto payments are refunded manually by an administrator." });
  }
  const profile = await getUserProfile(uid, 0);
  await addNotification(uid, "business_rejected", "Your Business Verification application was not approved. A refund will be processed within 2 to 3 working days.", { link: "/account?business=1" });
  await email(profile, {
    subject: "Your Business Verification application",
    heading: "Your application was not approved",
    paragraphs: [
      "Thank you for applying for Business Verification on ES TEAMS TV. After review, the information provided did not meet our verification requirements, so your application was not approved.",
      "A refund will be processed within 2 to 3 working days. You can apply again at any time with updated details.",
      "If you have questions, contact customer care from your account page.",
    ],
    ctaLabel: "Contact customer care",
    ctaUrl: siteOrigin() + "/account",
  });
  return { ok: true, refundNote };
}

export async function adminSetRefund(adminUid, uid, status, note) {
  if (!["processed", "failed"].includes(status)) fail("Choose processed or failed.");
  const appRef = db.collection(APPLICATIONS).doc(uid);
  const snap = await appRef.get();
  if (!snap.exists || snap.data().status !== "rejected") fail("Only rejected applications have refunds.", 409);
  const wasProcessed = snap.data().refund && snap.data().refund.status === "processed";
  await appRef.update({ "refund.status": status, "refund.note": String(note || "").slice(0, 300), "refund.updatedAt": Date.now(), "refund.updatedBy": adminUid, ...(status === "processed" ? { "refund.processedAt": Date.now() } : {}) });
  if (status === "processed" && !wasProcessed) await addNotificationOnce(uid, `bizrefund:${uid}:${snap.data().payment.reference}`, "business_refund", "Your Business Verification refund has been processed.", { link: "/account?business=1" });
  return { ok: true };
}

export async function markRefundProcessedByReference(reference) {
  const snap = await db.collection(APPLICATIONS).where("payment.reference", "==", String(reference)).limit(1).get();
  if (snap.empty) return { notOurs: true };
  const doc = snap.docs[0];
  if (doc.data().refund && doc.data().refund.status === "processed") return { alreadyProcessed: true };
  await doc.ref.update({ "refund.status": "processed", "refund.processedAt": Date.now(), "refund.updatedAt": Date.now() });
  await addNotificationOnce(doc.id, `bizrefund:${doc.id}:${reference}`, "business_refund", "Your Business Verification refund has been processed.", { link: "/account?business=1" });
  return { ok: true };
}

/* ---------- identity changes: suspend only the badge, keep the subscription ---------- */

export async function onIdentityChange(uid, before, patch) {
  if (!before || (before.businessBadge !== "active" && before.businessBadge !== "suspended")) return;
  const after = { ...before, ...patch };
  const current = identitySnapshot(after);
  const approvedSnap = await db.collection(SNAPSHOTS).doc(`${uid}_approved`).get();
  const approved = approvedSnap.exists ? approvedSnap.data() : identitySnapshot(before);
  const changed = identityChanges(approved, current);
  if (!changed.length) return;
  const key = identityChangeKey(uid, current);
  const reviewRef = db.collection(REVIEWS).doc(uid);
  const ref = userRef(uid);
  let proceed = false;
  let newlySuspended = false;
  await db.runTransaction(async (tx) => {
    proceed = false; newlySuspended = false;
    const [reviewSnap, userSnap] = await Promise.all([tx.get(reviewRef), tx.get(ref)]);
    const user = userSnap.data() || {};
    if (user.businessBadge !== "active" && user.businessBadge !== "suspended") return;
    if (reviewSnap.exists && reviewSnap.data().changeKey === key && reviewSnap.data().status !== "restored") return;
    newlySuspended = user.businessBadge === "active";
    if (newlySuspended) tx.update(ref, { businessBadge: "suspended", businessSuspendedAt: Date.now() });
    tx.set(reviewRef, {
      uid, status: "pending", changeKey: key, changed, changedAt: Date.now(), website: user.businessWebsite || before.businessWebsite || null,
      approved: { username: approved.username, fullName: approved.fullName, photoHash: approved.photoHash },
      updated: { username: current.username, fullName: current.fullName, photoHash: current.photoHash },
    });
    proceed = true;
  });
  if (!proceed) return;
  await db.collection(SNAPSHOTS).doc(`${uid}_updated`).set({ ...current, photoURL: after.photoURL || "", at: Date.now() });
  invalidateUserProfileCache(uid);
  await badgeIndexRemove(approved.username);
  await badgeIndexRemove(before.username);
  await notifyAdmin(`bizreview:${key}`, "business_reverify", "Business Verification Review Required", `${current.username || approved.username} has updated their account information. Their Business Verified badge has been temporarily suspended pending your review.`, { uid, kind: "review", link: "/admin#business=" + uid + "&review=1" });
  if (newlySuspended) {
    await addNotificationOnce(uid, `bizsuspend:${key}`, "business_suspended", "Your account information changed. Your Business Verified badge is temporarily suspended while our team reviews it. Your Business Premium benefits remain active.", { link: "/account?business=1" });
    await email(after, { subject: "Your Business Verified badge is under review", heading: "Badge temporarily suspended", paragraphs: ["Your account information changed, so your Business Verified badge is temporarily suspended while our team reviews your updated details.", "Your Business Premium subscription and benefits remain active, and you do not need to pay again."], ctaLabel: "Check your status", ctaUrl: siteOrigin() + "/account?business=1" });
  }
}

export async function adminRestoreBadge(adminUid, uid) {
  const reviewRef = db.collection(REVIEWS).doc(uid);
  const ref = userRef(uid);
  await db.runTransaction(async (tx) => {
    const [reviewSnap, userSnap] = await Promise.all([tx.get(reviewRef), tx.get(ref)]);
    if (!reviewSnap.exists) fail("No re-verification request for this user.", 404);
    if (!userSnap.exists) fail("User not found.", 404);
    tx.update(ref, { businessBadge: "active", businessSuspendedAt: admin.firestore.FieldValue.delete() });
    tx.delete(reviewRef);
  });
  const updatedSnap = await db.collection(SNAPSHOTS).doc(`${uid}_updated`).get();
  if (updatedSnap.exists) await db.collection(SNAPSHOTS).doc(`${uid}_approved`).set({ ...updatedSnap.data(), at: Date.now() });
  invalidateUserProfileCache(uid);
  const profile = await getUserProfile(uid, 0);
  if (profile && profile.businessWebsite) await badgeIndexSet(profile.username, profile.businessWebsite, profile.businessExpiresAt);
  await addNotification(uid, "business_restored", "Your Business Verification has been restored.", { link: "/account?business=1" });
  await email(profile, { subject: "Your Business Verification was restored", heading: "Business Verified badge restored", paragraphs: ["Our team reviewed your updated details and restored your Business Verified badge."], ctaLabel: "Open your account", ctaUrl: siteOrigin() + "/account?business=1" });
  return { ok: true };
}

export async function adminKeepSuspended(adminUid, uid, note) {
  const reviewRef = db.collection(REVIEWS).doc(uid);
  const snap = await reviewRef.get();
  if (!snap.exists) fail("No re-verification request for this user.", 404);
  if (snap.data().status === "kept_suspended") return { ok: true };
  await reviewRef.update({ status: "kept_suspended", decidedAt: Date.now(), decidedBy: adminUid, note: String(note || "").slice(0, 300) });
  await addNotificationOnce(uid, `bizkeep:${uid}:${snap.data().changeKey}`, "business_still_suspended", "Your Business Verified badge remains suspended while our team continues reviewing your updated details. Your Business Premium benefits stay active.", { link: "/account?business=1" });
  return { ok: true };
}

/* ---------- certificate ---------- */

export async function certificateFor(uid) {
  const profile = await getUserProfile(uid, 0);
  if (!profile || !profile.businessCertRef || profile.businessBadge !== "active") fail("A certificate is only available for approved Business Verified accounts.", 403, "business/no-certificate");
  return { name: profile.businessVerifiedName || fullNameOf(profile), website: profile.businessWebsite, ref: profile.businessCertRef, date: profile.businessApprovedAt, username: profile.username };
}

export function renderCertificate({ name, website, ref, date, username }) {
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const origin = siteOrigin();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Business Verification Certificate ${esc(ref)}</title>
<style>
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box}body{margin:0;background:#0b0e16;font-family:Georgia,'Times New Roman',serif;color:#e8ecf5;display:flex;justify-content:center;padding:24px}
.cert{width:1000px;max-width:100%;aspect-ratio:1.414;padding:44px 56px;border-radius:18px;background:linear-gradient(145deg,#161b2b,#0e121d);border:2px solid #cbd5e1;box-shadow:0 0 0 8px #0e121d,0 0 0 9px #64748b;text-align:center;display:flex;flex-direction:column;justify-content:space-between}
.brand{display:flex;align-items:center;justify-content:center;gap:12px;font:700 20px Arial,sans-serif;letter-spacing:3px;color:#cbd5e1}
.brand img{width:34px;height:34px}
h1{margin:14px 0 4px;font-size:34px;letter-spacing:2px;color:#f1f5f9}
.sub{font:13px Arial,sans-serif;letter-spacing:3px;color:#94a3b8}
.name{font-size:38px;margin:10px 0;color:#fff}
.line{font:15px/1.7 Arial,sans-serif;color:#c1c8d8}
.site{color:#00e0ff;font-weight:700}
.grid{display:flex;justify-content:space-between;gap:20px;font:13px Arial,sans-serif;color:#94a3b8;border-top:1px solid #334155;padding-top:16px}
.grid b{display:block;color:#e2e8f0;font-size:14px;margin-top:3px}
@media print{body{background:#fff;padding:0}.cert{box-shadow:none}}
</style></head><body><div class="cert">
<div><div class="brand"><img src="${esc(origin)}/favicon.svg" alt=""><span>ES TEAMS TV</span></div>
<h1>Business Verification Certificate</h1><div class="sub">OFFICIAL BUSINESS VERIFIED ACCOUNT</div></div>
<div><div class="line">This certifies that</div><div class="name">${esc(name)}</div>
<div class="line">(@${esc(username)}) is an officially verified business account on ES TEAMS TV and represents the website<br><span class="site">${esc(website)}</span></div></div>
<div class="grid"><div>Status<b>Business Verified</b></div><div>Verification date<b>${esc(dateText(date))}</b></div><div>Certificate reference<b>${esc(ref)}</b></div><div>Issued by<b>ES TEAMS TV</b></div></div>
</div></body></html>`;
}

/* ---------- expiry reminders (same 3 day lead as normal Premium, separate records) ---------- */

export async function runBusinessReminders(now = Date.now()) {
  const soon = await db.collection("users").where("businessExpiresAt", ">", now).where("businessExpiresAt", "<=", now + BUSINESS_REMINDER_MS).get();
  const lapsed = await db.collection("users").where("businessExpiresAt", ">", now - BUSINESS_REMINDER_MS).where("businessExpiresAt", "<=", now).get();
  const summary = { reminded: 0, expired: 0 };
  for (const doc of soon.docs) {
    const u = doc.data();
    const exp = Number(u.businessExpiresAt);
    const created = await addNotificationOnce(doc.id, `bizexp3:${doc.id}:${exp}`, "business_expiring", `Your Business Premium expires on ${dateText(exp)}. Renew for ${money(BUSINESS_RENEWAL_NGN)} to keep your benefits.`, { expiresAt: exp, link: "/account?business=1&renew=1" });
    if (created) { summary.reminded += 1; await email(u, { subject: "Your Business Premium expires in 3 days", heading: "Business Premium expires soon", paragraphs: [`Your Business Premium expires on ${dateText(exp)}.`, `Renew for ${money(BUSINESS_RENEWAL_NGN)} to keep your Business Verified badge and benefits.`], ctaLabel: "Renew Business Premium", ctaUrl: siteOrigin() + "/account?business=1&renew=1" }); }
  }
  for (const doc of lapsed.docs) {
    const u = doc.data();
    const exp = Number(u.businessExpiresAt);
    const created = await addNotificationOnce(doc.id, `bizexp0:${doc.id}:${exp}`, "business_expired", `Your Business Premium has expired. Renew for ${money(BUSINESS_RENEWAL_NGN)} to restore your benefits.`, { expiresAt: exp, link: "/account?business=1&renew=1" });
    if (created) summary.expired += 1;
  }
  return summary;
}
