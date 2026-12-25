import crypto from "node:crypto";
import admin from "firebase-admin";
import { appendCoinLedger, coinLedgerMismatch } from "./coin-ledger.js";

export const SERVER_PLANS = Object.freeze({
  "heroku-free": { provider: "heroku", id: "heroku-free", name: "Free Server", tier: "free", durationDays: 5, coinCost: 0, ram: "512 MB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Free access using the existing deployment system. The legacy free-server rollover remains available." },
  "heroku-premium-28": { provider: "heroku", id: "heroku-premium-28", name: "28-day Server", tier: "premium", durationDays: 28, coinCost: 65, ram: "512 MB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Runs for 28 days, then expires and stops. No automatic renewal." },
  "heroku-premium-60": { provider: "heroku", id: "heroku-premium-60", name: "60-day Server", tier: "premium", durationDays: 60, coinCost: 130, ram: "512 MB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Runs for 60 days, then expires and stops. No automatic renewal." },
  "heroku-premium-90": { provider: "heroku", id: "heroku-premium-90", name: "90-day Server", tier: "premium", durationDays: 90, coinCost: 190, ram: "1 GB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Runs for 90 days, then expires and stops. No automatic renewal." },
});

export function coinCostForPlan(plan, { isPremium = false, isBusiness = false } = {}) {
  if (plan.tier === "free") return 0;
  if (isBusiness || (isPremium && plan.durationDays === 28)) return 0;
  return plan.coinCost;
}

const ramLabel = (mb) => (mb >= 1024 ? `${Number((mb / 1024).toFixed(1))} GB` : `${mb} MB`);

export function publicServerCatalog(entitlements = {}, resources = null) {
  return Object.values(SERVER_PLANS).map((plan) => ({
    id: plan.id, name: plan.name, tier: plan.tier, durationDays: plan.durationDays,
    coinCost: coinCostForPlan(plan, entitlements), baseCoinCost: plan.coinCost,
    ram: resources ? ramLabel(plan.durationDays >= 90 ? resources.ninetyDayRamMb : resources.standardRamMb) : plan.ram, storage: plan.storage, cpu: plan.cpu, automated: plan.automated,
    available: plan.available, description: plan.description,
  }));
}

const cleanText = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
// A purchase is one server slot. Each purchase gets its own id; naming ("Server N") and the WhatsApp number come later, from the system and the Deployment step.
const newClaimId = () => crypto.randomBytes(20).toString("hex");

/**
 * Shared by the website route (a logged-in browser) and the WhatsApp bridge (a deployed bot acting for its own owner).
 * Both paths go through this one transaction, so a fix or an admin exemption only has to be made once.
 */
export async function purchaseServerClaim(db, uid, planId, entitlements, { isAdmin = false } = {}) {
  const plan = SERVER_PLANS[planId];
  if (!plan || !plan.available || !plan.automated) throw Object.assign(new Error("That server plan is not available for automated claims."), { status: 409 });
  // Admins already get every paid feature for free elsewhere on the site (verification, business, console access);
  // this was the one purchase path that had never been given the same exemption, so it quietly spent real coins.
  const coinCost = isAdmin ? 0 : coinCostForPlan(plan, entitlements);
  const claimId = newClaimId();
  const claimRef = db.collection("serverClaims").doc(claimId);
  let claim;
  await db.runTransaction(async (tx) => {
    const [existing, userSnap] = await Promise.all([tx.get(claimRef), tx.get(db.collection("users").doc(uid))]);
    if (existing.exists) throw Object.assign(new Error("This purchase was already processed."), { status: 409 });
    if (!userSnap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
    const user = userSnap.data() || {};
    if (coinLedgerMismatch(user)) throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409 });
    const balance = Math.max(0, Number(user.coinBalance) || 0);
    if (balance < coinCost) throw Object.assign(new Error(`You need ${coinCost} coins for this plan. You have ${balance}.`), { status: 402 });
    const now = Date.now();
    const userRef = db.collection("users").doc(uid);
    const ledger = coinCost ? appendCoinLedger(tx, userRef, user, -coinCost, "server_claim", { claimId, planId, durationDays: plan.durationDays }) : {};
    if (coinCost) tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(-coinCost), ...ledger });
    claim = { uid, claimId, planId, tier: plan.tier, durationDays: plan.durationDays, coinCost, status: "reserved", createdAt: now, updatedAt: now, deploymentId: null, error: null };
    tx.create(claimRef, claim);
  });
  return claim;
}

export function registerServerClaimRoutes(app, { db, requireAuth, requireSiteOrigin, SimpleRateLimiter, botServiceFetch, isVerificationActive, isBusinessActive, isAdminEmail = () => false }) {
  const read = new SimpleRateLimiter(60, 60_000, (req) => req.uid).middleware();
  const write = new SimpleRateLimiter(8, 60 * 60_000, (req) => req.uid).middleware();

  const entitlementsFor = (req) => ({ isPremium: !!isVerificationActive(req.userProfile), isBusiness: !!isBusinessActive(req.userProfile) });

  // The hosting service knows the real dyno sizes. Cached so opening the page does not call it every time.
  let resources = null, resourcesAt = 0;
  async function serverResources() {
    if (Date.now() - resourcesAt < 10 * 60_000) return resources;
    try {
      const data = await botServiceFetch("/internal/server-resources", { timeoutMs: 4000 });
      if (Number(data?.standardRamMb) > 0 && Number(data?.ninetyDayRamMb) > 0) resources = data;
    } catch { /* keep the last known sizes (or the plan defaults) */ }
    resourcesAt = Date.now();
    return resources;
  }

  app.get("/api/server-plans", requireAuth, read, async (req, res) => {
    const entitlements = entitlementsFor(req);
    res.set("Cache-Control", "private, no-store").json({ plans: publicServerCatalog(entitlements, await serverResources()), entitlements });
  });

  app.get("/api/server-claims", requireAuth, read, async (req, res) => {
    const snap = await db.collection("serverClaims").where("uid", "==", req.uid).limit(50).get();
    res.set("Cache-Control", "private, no-store").json({ claims: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  });

  app.post("/api/server-claims", requireAuth, requireSiteOrigin, write, async (req, res) => {
    const planId = cleanText(req.body?.planId, 64);
    let claim;
    const plan = SERVER_PLANS[planId];
    const isAdmin = isAdminEmail(req.userProfile?.email);
    const coinCost = plan ? (isAdmin ? 0 : coinCostForPlan(plan, entitlementsFor(req))) : null;
    try {
      claim = await purchaseServerClaim(db, req.uid, planId, entitlementsFor(req), { isAdmin });
    } catch (err) {
      // Express 4 does not catch async errors: without this a failed check (not enough coins, ...) left the request hanging.
      if (err && Number.isInteger(err.status)) return res.status(err.status).json({ error: err.message });
      console.error("[server-claims] purchase failed:", err && err.message);
      return res.status(500).json({ error: "Could not complete the purchase. No coins were charged." });
    }

    const claimRef = db.collection("serverClaims").doc(claim.claimId);
    try {
      const slot = await botServiceFetch("/internal/bots/slots", { method: "POST", body: JSON.stringify({ uid: req.uid, plan: plan.tier, durationDays: plan.durationDays, isAdmin: false }) });
      await claimRef.update({ status: "ready", deploymentId: slot.id, serverNo: slot.serverNo, updatedAt: Date.now() });
      return res.status(201).json({ claim: { ...claim, status: "ready", deploymentId: slot.id, serverNo: slot.serverNo }, server: { id: slot.id, name: slot.name } });
    } catch (err) {
      // 4xx answers from the hosting service are written for users (plan limit reached, ...). Anything else stays generic.
      const userFacing = [400, 403, 409, 429].includes(err.status) ? String(err.message || "").slice(0, 200) : "";
      const deploymentError = userFacing || "The server could not be added.";
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(claimRef);
        if (!snap.exists || snap.data().status !== "reserved") return;
        const userRef = db.collection("users").doc(req.uid);
        const userSnap = await tx.get(userRef);
        const user = userSnap.data() || {};
        if (coinCost) {
          const ledger = appendCoinLedger(tx, userRef, user, coinCost, "server_claim_refund", { claimId: claim.claimId, planId, durationDays: plan.durationDays });
          tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(coinCost), ...ledger });
        }
        tx.update(claimRef, { status: "failed", error: `${deploymentError} Coins were refunded.`, updatedAt: Date.now() });
      });
      const status = userFacing ? err.status : err.status === 503 ? 503 : 502;
      return res.status(status).json({ error: `${deploymentError} Any coins charged were refunded.`, coinsRefunded: true });
    }
  });
}
