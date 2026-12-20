import crypto from "node:crypto";
import admin from "firebase-admin";
import { appendCoinLedger, coinLedgerMismatch } from "./coin-ledger.js";

export const SERVER_PLANS = Object.freeze({
  "heroku-free": { provider: "heroku", id: "heroku-free", name: "Free Server", tier: "free", durationDays: 5, coinCost: 0, ram: "512 MB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Free access using the existing deployment system. The legacy free-server rollover remains available." },
  "heroku-premium-28": { provider: "heroku", id: "heroku-premium-28", name: "28-day Server", tier: "premium", durationDays: 28, coinCost: 65, ram: "1 GB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Runs for 28 days, then expires and stops. No automatic renewal." },
  "heroku-premium-60": { provider: "heroku", id: "heroku-premium-60", name: "60-day Server", tier: "premium", durationDays: 60, coinCost: 150, ram: "1 GB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Runs for 60 days, then expires and stops. No automatic renewal." },
  "heroku-premium-90": { provider: "heroku", id: "heroku-premium-90", name: "90-day Server", tier: "premium", durationDays: 90, coinCost: 210, ram: "1 GB", storage: "Ephemeral", cpu: "Shared", automated: true, available: true, description: "Runs for 90 days, then expires and stops. No automatic renewal." },
});

export function publicServerCatalog() {
  return Object.values(SERVER_PLANS).map(({ id, name, tier, durationDays, coinCost, ram, storage, cpu, automated, available, description }) => ({ id, name, tier, durationDays, coinCost, ram, storage, cpu, automated, available, description }));
}

const cleanText = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
const claimIdFor = (uid, planId, phoneNumber) => crypto.createHash("sha256").update(`${uid}|${planId}|${phoneNumber}`).digest("hex").slice(0, 40);

export function registerServerClaimRoutes(app, { db, requireAuth, requireSiteOrigin, SimpleRateLimiter, botServiceFetch }) {
  const read = new SimpleRateLimiter(60, 60_000, (req) => req.uid).middleware();
  const write = new SimpleRateLimiter(8, 60 * 60_000, (req) => req.uid).middleware();

  app.get("/api/server-plans", requireAuth, read, (req, res) => {
    res.set("Cache-Control", "private, no-store").json({ plans: publicServerCatalog() });
  });

  app.get("/api/server-claims", requireAuth, read, async (req, res) => {
    const snap = await db.collection("serverClaims").where("uid", "==", req.uid).limit(50).get();
    res.set("Cache-Control", "private, no-store").json({ claims: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  });

  app.post("/api/server-claims", requireAuth, requireSiteOrigin, write, async (req, res) => {
    const planId = cleanText(req.body?.planId, 64);
    const plan = SERVER_PLANS[planId];
    const label = cleanText(req.body?.label || "My Server", 60) || "My Server";
    const phoneNumber = cleanText(req.body?.phoneNumber, 20).replace(/[^0-9]/g, "");
    if (!plan || !plan.available || !plan.automated) return res.status(409).json({ error: "That server plan is not available for automated claims." });
    if (!/^\d{7,15}$/.test(phoneNumber)) return res.status(400).json({ error: "Enter a valid phone number with country code, digits only." });

    const claimId = claimIdFor(req.uid, planId, phoneNumber);
    const claimRef = db.collection("serverClaims").doc(claimId);
    let claim;
    await db.runTransaction(async (tx) => {
      const [existing, userSnap] = await Promise.all([tx.get(claimRef), tx.get(db.collection("users").doc(req.uid))]);
      if (existing.exists) throw Object.assign(new Error("You already claimed this plan for that number."), { status: 409 });
      if (!userSnap.exists) throw Object.assign(new Error("Account not found."), { status: 404 });
      const user = userSnap.data() || {};
      if (coinLedgerMismatch(user)) throw Object.assign(new Error("Your coin balance failed a security check. Contact support."), { status: 409 });
      const balance = Math.max(0, Number(user.coinBalance) || 0);
      if (balance < plan.coinCost) throw Object.assign(new Error(`You need ${plan.coinCost} coins for this plan. You have ${balance}.`), { status: 402 });
      const now = Date.now();
      const ledger = plan.coinCost ? appendCoinLedger(tx, db.collection("users").doc(req.uid), user, -plan.coinCost, "server_claim", { claimId, planId, durationDays: plan.durationDays }) : {};
      if (plan.coinCost) tx.update(db.collection("users").doc(req.uid), { coinBalance: admin.firestore.FieldValue.increment(-plan.coinCost), ...ledger });
      claim = { uid: req.uid, claimId, planId, tier: plan.tier, durationDays: plan.durationDays, label, phoneNumber, coinCost: plan.coinCost, status: "reserved", createdAt: now, updatedAt: now, deploymentId: null, error: null };
      tx.create(claimRef, claim);
    });

    try {
      const deployment = await botServiceFetch("/internal/bots/deploy", { method: "POST", body: JSON.stringify({ uid: req.uid, label, phoneNumber, plan: plan.tier, durationDays: plan.durationDays, isAdmin: false }) });
      await claimRef.update({ status: "provisioning", deploymentId: deployment.id, updatedAt: Date.now() });
      return res.status(201).json({ claim: { ...claim, status: "provisioning", deploymentId: deployment.id } });
    } catch (err) {
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(claimRef);
        if (!snap.exists || snap.data().status !== "reserved") return;
        const userRef = db.collection("users").doc(req.uid);
        const userSnap = await tx.get(userRef);
        const user = userSnap.data() || {};
        if (plan.coinCost) {
          const ledger = appendCoinLedger(tx, userRef, user, plan.coinCost, "server_claim_refund", { claimId, planId, durationDays: plan.durationDays });
          tx.update(userRef, { coinBalance: admin.firestore.FieldValue.increment(plan.coinCost), ...ledger });
        }
        tx.update(claimRef, { status: "failed", error: "Deployment could not be started. Coins were refunded.", updatedAt: Date.now() });
      });
      const status = err.status === 503 ? 503 : 502;
      return res.status(status).json({ error: "Deployment could not be started. Any coins charged were refunded." });
    }
  });
}
