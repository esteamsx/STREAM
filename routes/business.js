import express from "express";
import {
  adminApprove,
  adminAvatar,
  adminDetail,
  adminKeepSuspended,
  adminList,
  adminReject,
  adminRestoreBadge,
  adminSetRefund,
  businessCryptoNetworks,
  businessCryptoQuote,
  businessPrices,
  certificateFor,
  checkFaceOnly,
  checkWebsiteActive,
  confirmPaystackPayment,
  getBusinessBadges,
  getBusinessStatus,
  getAirtimeStatus, registerAirtime, confirmAirtimeRegistration, adminAirtimeList, adminAirtimeDetail, adminCompleteAirtimeCheckin,
  getCryptoPayment,
  renderCertificate,
  saveDraft,
  startCryptoPayment,
  startPaystackPayment,
  startRenewalPayment,
  submitCryptoHash,
  verifyCryptoPayment,
} from "../services/business-verification.js";

const PAYSTACK_PUBLIC_KEY = process.env.PAYSTACK_PUBLIC_KEY || "";

function sendError(res, err, fallback) {
  const status = err && err.status ? err.status : 500;
  if (status >= 500) console.error("[business]", err && err.message);
  res.set("Cache-Control", "no-store").status(status).json({ error: status < 500 && err && err.message ? err.message : fallback, code: err && err.code });
}

const UID = /^[A-Za-z0-9_-]{6,128}$/;

export function registerBusinessRoutes(app, { requireAuth, requireSiteOrigin, requireAdmin, SimpleRateLimiter }) {
  const router = express.Router();
  const byUser = (req) => req.uid || req.ip;
  const light = new SimpleRateLimiter(120, 60 * 60 * 1000, byUser).middleware();
  const heavy = new SimpleRateLimiter(12, 60 * 60 * 1000, byUser).middleware();
  const pay = new SimpleRateLimiter(20, 60 * 60 * 1000, byUser).middleware();
  const adminLimiter = new SimpleRateLimiter(300, 60 * 60 * 1000, byUser).middleware();
  const publicLimiter = new SimpleRateLimiter(120, 60 * 60 * 1000, (req) => req.ip).middleware();

  router.get("/api/business/badges", publicLimiter, async (req, res) => {
    try {
      const badges = await getBusinessBadges();
      res.set("Cache-Control", "public, max-age=300").json({ badges });
    } catch (err) { sendError(res, err, "Could not load badges."); }
  });

  router.get("/api/business/airtime", requireAuth, light, async (req, res) => { try { res.set("Cache-Control", "no-store").json(await getAirtimeStatus(req.uid)); } catch (err) { sendError(res, err, "Could not load the airtime reward."); } });

  router.post("/api/business/airtime/register", requireAuth, requireSiteOrigin, heavy, async (req, res) => { try { res.set("Cache-Control", "no-store").json(await registerAirtime(req.uid, req.body || {})); } catch (err) { sendError(res, err, "Could not register for airtime."); } });

  router.post("/api/business/airtime/confirm", requireAuth, requireSiteOrigin, heavy, async (req, res) => { try { res.set("Cache-Control", "no-store").json(await confirmAirtimeRegistration(req.uid)); } catch (err) { sendError(res, err, "Could not complete airtime registration."); } });

  router.get("/api/business/status", requireAuth, light, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await getBusinessStatus(req.uid)); } catch (err) { sendError(res, err, "Could not load your Business Verification."); }
  });

  router.post("/api/business/face-check", requireAuth, requireSiteOrigin, heavy, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await checkFaceOnly(req.uid, req.body || {})); } catch (err) { sendError(res, err, "Face ID check failed."); }
  });

  router.post("/api/business/website-check", requireAuth, requireSiteOrigin, heavy, async (req, res) => {
    try {
      const result = await checkWebsiteActive(req.body && req.body.website);
      res.set("Cache-Control", "no-store").json({ ok: true, status: result.status });
    } catch (err) { sendError(res, err, "We could not check that website."); }
  });

  router.post("/api/business/draft", requireAuth, requireSiteOrigin, heavy, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await saveDraft(req.uid, req.body || {})); } catch (err) { sendError(res, err, "Could not save your application."); }
  });

  router.post("/api/business/pay/paystack", requireAuth, requireSiteOrigin, pay, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await startPaystackPayment(req.uid, { method: req.body && req.body.method, publicKey: PAYSTACK_PUBLIC_KEY })); } catch (err) { sendError(res, err, "Could not start the payment."); }
  });

  router.post("/api/business/pay/paystack/confirm", requireAuth, requireSiteOrigin, pay, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await confirmPaystackPayment(req.uid, req.body && req.body.reference)); } catch (err) { sendError(res, err, "Could not confirm the payment."); }
  });

  router.post("/api/business/renew", requireAuth, requireSiteOrigin, pay, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await startRenewalPayment(req.uid, { method: req.body && req.body.method, publicKey: PAYSTACK_PUBLIC_KEY })); } catch (err) { sendError(res, err, "Could not start the renewal."); }
  });

  router.get("/api/business/crypto/networks", requireAuth, light, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json({ networks: businessCryptoNetworks() }); } catch (err) { sendError(res, err, "Could not load networks."); }
  });

  router.get("/api/business/crypto/quote", requireAuth, light, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await businessCryptoQuote(String(req.query.network || ""))); } catch (err) { sendError(res, err, "Could not get a quote."); }
  });

  router.post("/api/business/crypto", requireAuth, requireSiteOrigin, pay, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json({ payment: await startCryptoPayment(req.uid, String((req.body && req.body.networkId) || "")) }); } catch (err) { sendError(res, err, "Could not start the crypto payment."); }
  });

  router.get("/api/business/crypto/:id", requireAuth, light, async (req, res) => {
    try {
      const payment = await getCryptoPayment(req.uid, req.params.id);
      if (!payment) return res.status(404).json({ error: "Payment not found." });
      res.set("Cache-Control", "no-store").json({ payment });
    } catch (err) { sendError(res, err, "Could not load the payment."); }
  });

  router.post("/api/business/crypto/:id/hash", requireAuth, requireSiteOrigin, pay, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json({ payment: await submitCryptoHash(req.uid, req.params.id, req.body && req.body.txHash) }); } catch (err) { sendError(res, err, "Could not save the hash."); }
  });

  router.post("/api/business/crypto/:id/verify", requireAuth, requireSiteOrigin, pay, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await verifyCryptoPayment(req.uid, req.params.id)); } catch (err) { sendError(res, err, "Could not verify the payment."); }
  });

  router.get("/api/business/certificate", requireAuth, light, async (req, res) => {
    try {
      const html = renderCertificate(await certificateFor(req.uid));
      res.set({ "Content-Type": "text/html; charset=utf-8", "Content-Disposition": 'attachment; filename="ES-TEAMS-Business-Verification-Certificate.html"', "Cache-Control": "no-store" }).send(html);
    } catch (err) { sendError(res, err, "Could not create your certificate."); }
  });

  router.get("/api/admin/business-premium-users", requireAuth, requireAdmin, adminLimiter, async (req, res) => { try { res.set("Cache-Control", "no-store").json(await adminAirtimeList()); } catch (err) { sendError(res, err, "Could not load Business Premium Users."); } });

  router.get("/api/admin/business-premium-users/:uid", requireAuth, requireAdmin, adminLimiter, async (req, res) => { try { if (!UID.test(req.params.uid)) return res.status(400).json({ error: "Invalid user." }); res.set("Cache-Control", "no-store").json(await adminAirtimeDetail(req.params.uid)); } catch (err) { sendError(res, err, "Could not load this airtime user."); } });

  router.post("/api/admin/business-premium-users/:uid/checkin", requireAuth, requireSiteOrigin, requireAdmin, adminLimiter, async (req, res) => { try { if (!UID.test(req.params.uid)) return res.status(400).json({ error: "Invalid user." }); res.set("Cache-Control", "no-store").json(await adminCompleteAirtimeCheckin(req.params.uid, req.body?.day)); } catch (err) { sendError(res, err, "Could not save the check-in."); } });

  router.get("/api/admin/business", requireAuth, requireAdmin, adminLimiter, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await adminList()); } catch (err) { sendError(res, err, "Could not load Business Verification."); }
  });

  router.get("/api/admin/business/avatar/:uid/:which", requireAuth, requireAdmin, adminLimiter, async (req, res) => {
    try {
      if (!UID.test(req.params.uid)) return res.status(400).end();
      const which = ["current", "approved", "updated"].includes(req.params.which) ? req.params.which : "current";
      const image = await adminAvatar(req.params.uid, which);
      if (!image) return res.status(404).end();
      if (image.redirect) return res.redirect(image.redirect);
      res.set({ "Content-Type": image.contentType, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" }).send(image.buffer);
    } catch (err) { sendError(res, err, "Could not load the picture."); }
  });

  router.get("/api/admin/business/:uid", requireAuth, requireAdmin, adminLimiter, async (req, res) => {
    try {
      if (!UID.test(req.params.uid)) return res.status(400).json({ error: "Invalid user." });
      res.set("Cache-Control", "no-store").json(await adminDetail(req.params.uid));
    } catch (err) { sendError(res, err, "Could not load this application."); }
  });

  const decision = (path, run) => router.post(path, requireAuth, requireSiteOrigin, requireAdmin, adminLimiter, async (req, res) => {
    try {
      if (!UID.test(req.params.uid)) return res.status(400).json({ error: "Invalid user." });
      res.set("Cache-Control", "no-store").json(await run(req));
    } catch (err) { sendError(res, err, "That action could not be completed."); }
  });
  decision("/api/admin/business/:uid/approve", (req) => adminApprove(req.uid, req.params.uid));
  decision("/api/admin/business/:uid/reject", (req) => adminReject(req.uid, req.params.uid, req.body && req.body.reason));
  decision("/api/admin/business/:uid/refund", (req) => adminSetRefund(req.uid, req.params.uid, req.body && req.body.status, req.body && req.body.note));
  decision("/api/admin/business/:uid/restore", (req) => adminRestoreBadge(req.uid, req.params.uid));
  decision("/api/admin/business/:uid/keep-suspended", (req) => adminKeepSuspended(req.uid, req.params.uid, req.body && req.body.note));

  app.use(router);
  return router;
}

export { businessPrices };
