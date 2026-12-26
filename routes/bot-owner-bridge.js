import crypto from "crypto";
import { ownerTokenFor } from "../bot-service/config.js";
import { purchaseServerClaim, publicServerCatalog } from "../services/server-claims.js";

/**
 * A deployed WhatsApp bot is given OWNER_UID + OWNER_TOKEN when it is created (see bot-service/bots.js
 * buildConfigVars). OWNER_TOKEN is an HMAC of OWNER_UID, so the bot can prove whose account it belongs to without
 * ever holding the website's own session cookie or the bot-service's internal key. Nothing here trusts a plain
 * uid on its own -- it must come with the matching token, computed from a secret only the website knows.
 */
function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function registerBotOwnerBridgeRoutes(app, {
  db, botServiceFetch, SimpleRateLimiter, getUserProfile, isAdminEmail, isVerificationActive, isBusinessActive, config,
}) {
  // Keyed by the owner's uid (not just IP): many different users' bots legitimately share one hosting
  // provider's outbound IPs, and keying by IP alone would let one busy bot rate-limit everyone else's.
  const limiter = new SimpleRateLimiter(20, 10_000, (req) => req.body?.uid || req.ip, "Too many requests. Please try again shortly.");
  const write = limiter.middleware ? limiter.middleware() : (req, res, next) => next();

  function auth(req, res, next) {
    const uid = String(req.body?.uid || "").trim();
    const token = String(req.body?.token || "").trim();
    if (!uid || !token) return res.status(401).json({ error: "Missing credentials." });
    if (!safeEqualHex(token, ownerTokenFor(config, uid))) return res.status(401).json({ error: "Invalid credentials." });
    req.ownerUid = uid;
    next();
  }

  async function ownerContext(uid) {
    const profile = await getUserProfile(uid).catch(() => null);
    const isAdmin = isAdminEmail(profile?.email);
    return { profile, isAdmin, entitlements: { isPremium: !!isVerificationActive(profile), isBusiness: !!isBusinessActive(profile) } };
  }

  // Minimal, WhatsApp-friendly shape -- no internal Heroku app names or deployment ids go anywhere near a chat.
  const forChat = (bot) => ({
    id: bot.id, name: bot.name || bot.phoneNumber || bot.id, status: bot.status, mode: bot.mode,
    planLabel: bot.planLabel, phoneNumber: bot.phoneNumber || null,
    pairingCode: bot.pairingCode || null, pairingCodeAt: bot.pairingCodeAt || null,
  });

  app.post("/api/internal/bot-owner/servers", write, auth, async (req, res) => {
    try {
      const { isAdmin } = await ownerContext(req.ownerUid);
      const data = await botServiceFetch(`/internal/bots?${new URLSearchParams({ uid: req.ownerUid, plan: isAdmin ? "admin" : "free" })}`);
      res.json({ servers: (data.bots || data.servers || []).map(forChat) });
    } catch (err) { res.status(err.status || 500).json({ error: "Could not load your servers." }); }
  });

  app.post("/api/internal/bot-owner/plans", write, auth, async (req, res) => {
    try {
      const { entitlements } = await ownerContext(req.ownerUid);
      res.json({ plans: publicServerCatalog(entitlements).filter((p) => p.available && p.automated) });
    } catch { res.status(500).json({ error: "Could not load the plan list." }); }
  });

  app.post("/api/internal/bot-owner/servers/create", write, auth, async (req, res) => {
    const planId = String(req.body?.planId || "").trim();
    try {
      const { isAdmin, entitlements } = await ownerContext(req.ownerUid);
      const claim = await purchaseServerClaim(db, req.ownerUid, planId, entitlements, { isAdmin });
      res.json({ ok: true, claimId: claim.claimId, coinCost: claim.coinCost });
    } catch (err) {
      if (err && Number.isInteger(err.status)) return res.status(err.status).json({ error: err.message });
      res.status(500).json({ error: "Could not create that server." });
    }
  });

  app.post("/api/internal/bot-owner/servers/:id/pair", write, auth, async (req, res) => {
    try {
      const data = await botServiceFetch(`/internal/bots/${encodeURIComponent(req.params.id)}/status?${new URLSearchParams({ uid: req.ownerUid, plan: "free" })}`);
      res.json(forChat(data));
    } catch (err) { res.status(err.status || 500).json({ error: "Could not reach that server." }); }
  });

  // Triggered when the owner taps UPDATE BOT. Reuses the exact same redeploy call the website's own "Redeploy"
  // button already uses (bots.deployToServer / POST /internal/bots/:id/deploy): same env vars, same session
  // handling, same everything -- this never re-implements redeploy, only triggers the proven path.
  app.post("/api/internal/bot-owner/servers/:id/update", write, auth, async (req, res) => {
    try {
      const data = await botServiceFetch(`/internal/bots/${encodeURIComponent(req.params.id)}/deploy`, { method: "POST", body: JSON.stringify({ uid: req.ownerUid, isAdmin: false }) });
      res.json({ ok: true, ...data });
    } catch (err) {
      if (err && Number.isInteger(err.status)) return res.status(err.status).json({ error: err.message });
      res.status(500).json({ error: "The update could not be completed. Nothing was changed." });
    }
  });

  const ACTIONS = new Set(["start", "stop", "restart", "delete"]);
  app.post("/api/internal/bot-owner/servers/:id/:action", write, auth, async (req, res) => {
    const action = String(req.params.action || "");
    if (!ACTIONS.has(action)) return res.status(404).json({ error: "Unknown action." });
    try {
      const path = action === "delete" ? `/internal/bots/${encodeURIComponent(req.params.id)}` : `/internal/bots/${encodeURIComponent(req.params.id)}/${action}`;
      const data = await botServiceFetch(`${path}?${new URLSearchParams({ uid: req.ownerUid })}`, { method: action === "delete" ? "DELETE" : "POST" });
      res.json({ ok: true, ...data });
    } catch (err) { res.status(err.status || 500).json({ error: err.message || "That action could not be completed." }); }
  });
}
