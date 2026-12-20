// Website side of the ES TEAMS bot hosting panel. Every call to the Render bot-service goes through here, with the
// signed-in user's id and plan taken from the SERVER-SIDE profile, never from the browser.
import crypto from "node:crypto";
import express from "express";

const SEGMENT_RE = /^[A-Za-z0-9_-]{1,64}$/;
const segment = (v) => (SEGMENT_RE.test(String(v ?? "")) ? String(v) : null);
const VERSION_RE = /^[a-f0-9]{16}$/;
export const ROLLOVER_CHALLENGE_TTL_MS = 5 * 60 * 1000;

/** Plan entitlement from the authenticated account: Admin > Business Premium > Premium (verified) > Free. */
export function planForProfile(profile, { isAdminEmail, isBusinessActive, isVerificationActive }) {
  if (!profile) return "free";
  if (isAdminEmail(profile.email)) return "admin";
  if (isBusinessActive(profile)) return "business";
  if (isVerificationActive(profile)) return "premium";
  return "free";
}

/** Short, non-reversible tag so the challenge salt can be bound to a user without publishing the uid. */
export const bindingTag = (value) => crypto.createHash("sha256").update(`esteams-bot-bind:${value}`).digest("hex").slice(0, 20);

/** Reads the binding parameters out of an ALTCHA payload's salt. The HMAC check (verifyCaptcha) is what makes them trustworthy. */
export function readAltchaBinding(payload) {
  try {
    const obj = typeof payload === "string" ? JSON.parse(Buffer.from(payload, "base64").toString("utf8")) : payload;
    const salt = String(obj?.salt || "");
    const q = salt.indexOf("?");
    const params = new URLSearchParams(q >= 0 ? salt.slice(q + 1) : "");
    return { u: params.get("u"), s: params.get("s"), a: params.get("a"), e: Number(params.get("expires")) };
  } catch { return null; }
}

export function makeAttestation(internalKey, uid, id, now = Date.now()) {
  const nonce = crypto.randomBytes(18).toString("base64url");
  const sig = crypto.createHmac("sha256", String(internalKey)).update(`rollover|${uid}|${id}|${nonce}|${now}`).digest("hex");
  return { nonce, issuedAt: now, sig };
}

export function registerBotHostingRoutes(app, deps) {
  const {
    requireAuth, requireSiteOrigin, requireAdmin, SimpleRateLimiter, botServiceFetch, getUserProfile,
    isAdminEmail, isBusinessActive, isVerificationActive, verifyCaptcha, createChallenge, altchaKey, internalKey,
    sendBotServerEmail = null, siteOrigin = () => "", maxUploadMB = Number(process.env.BOT_SOURCE_MAX_MB) || 60,
  } = deps;
  const BOT_SERVICE_URL = deps.botServiceUrl ?? process.env.BOT_SERVICE_URL;
  const lim = (n, ms, key = (req) => req.uid) => new SimpleRateLimiter(n, ms, key).middleware();
  const L = {
    deploy: lim(5, 3600e3), status: lim(120, 60e3), action: lim(30, 60e3), settings: lim(20, 60e3),
    challenge: lim(20, 3600e3), rollover: lim(6, 3600e3), upload: lim(10, 3600e3), files: lim(90, 60e3), adminRead: lim(60, 60e3),
  };
  const planOf = (req) => planForProfile(req.userProfile, { isAdminEmail, isBusinessActive, isVerificationActive });
  const isAdminReq = (req) => isAdminEmail(req.userProfile?.email);
  const q = (obj) => new URLSearchParams(Object.fromEntries(Object.entries(obj).filter(([, v]) => v != null))).toString();
  const send = (res, err, fallback) => res.status(err.status || 400).json({ error: err.message || fallback });
  const withId = (fn) => async (req, res) => {
    const id = segment(req.params.id);
    if (!id) return res.status(404).json({ error: "Server not found." });
    try { await fn(req, res, id); } catch (err) { send(res, err, "Something went wrong."); }
  };

  // ------------------------------------------------------------------ user: servers
  app.get("/api/bots/cap", requireAuth, async (req, res) => {
    try { res.json(await botServiceFetch(`/internal/bots/cap?${q({ uid: req.uid, plan: planOf(req), isAdmin: isAdminReq(req) })}`)); }
    catch (err) { res.status(err.status || 500).json({ error: "Could not load your plan limits." }); }
  });

  app.get("/api/bots", requireAuth, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/bots?${q({ uid: req.uid, plan: planOf(req) })}`)); }
    catch (err) { res.status(err.status || 500).json({ error: "Could not load your servers." }); }
  });

  app.post("/api/bots/deploy", requireAuth, requireSiteOrigin, L.deploy, async (req, res) => {
    try {
      // The plan is resolved here from the account record. Anything the browser sends as "plan" is ignored.
      const { label, phoneNumber } = req.body || {};
      res.json(await botServiceFetch("/internal/bots/deploy", { method: "POST", body: JSON.stringify({ uid: req.uid, label, phoneNumber, plan: planOf(req), isAdmin: isAdminReq(req) }) }));
    } catch (err) { send(res, err, "Could not create the server."); }
  });

  app.get("/api/bots/:id/status", requireAuth, L.status, withId(async (req, res, id) => {
    res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/bots/${id}/status?${q({ uid: req.uid, plan: planOf(req) })}`));
  }));
  app.get("/api/bots/:id/activity", requireAuth, L.status, withId(async (req, res, id) => {
    res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/bots/${id}/activity?${q({ uid: req.uid })}`));
  }));
  app.get("/api/bots/:id/settings", requireAuth, L.status, withId(async (req, res, id) => {
    res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/bots/${id}/settings?${q({ uid: req.uid })}`));
  }));
  app.post("/api/bots/:id/settings", requireAuth, requireSiteOrigin, L.settings, withId(async (req, res, id) => {
    const { label, config } = req.body || {};
    res.json(await botServiceFetch(`/internal/bots/${id}/settings`, { method: "POST", body: JSON.stringify({ uid: req.uid, label, config }) }));
  }));

  for (const action of ["stop", "start", "restart", "redeploy"]) {
    app.post(`/api/bots/:id/${action}`, requireAuth, requireSiteOrigin, L.action, withId(async (req, res, id) => {
      res.json(await botServiceFetch(`/internal/bots/${id}/${action}`, { method: "POST", body: JSON.stringify({ uid: req.uid }) }));
    }));
  }
  app.delete("/api/bots/:id", requireAuth, requireSiteOrigin, L.action, withId(async (req, res, id) => {
    res.json(await botServiceFetch(`/internal/bots/${id}?${q({ uid: req.uid })}`, { method: "DELETE" }));
  }));

  // ------------------------------------------------------------------ user: free-server rollover (ALTCHA-gated)
  // 1) The challenge is minted only for the owner of an eligible server and is bound to (user, server, "rollover") and a 5 minute expiry.
  app.get("/api/bots/:id/rollover/challenge", requireAuth, L.challenge, withId(async (req, res, id) => {
    const st = await botServiceFetch(`/internal/bots/${id}/rollover?${q({ uid: req.uid })}`);
    if (!st.eligible) return res.status(409).json({ error: st.message || "Rollover is not available for this server." });
    const challenge = await createChallenge({
      hmacKey: altchaKey, maxNumber: 50000, expires: new Date(Date.now() + ROLLOVER_CHALLENGE_TTL_MS),
      params: { u: bindingTag(req.uid), s: bindingTag(id), a: "rollover" },
    });
    res.set("Cache-Control", "no-store").json(challenge);
  }));

  // 2) The solution is verified server-side: binding match, HMAC + expiry, then single-use consumption; the service re-checks
  //    ownership and eligibility inside a row lock and demands a signed one-time attestation of this verification.
  app.post("/api/bots/:id/rollover", requireAuth, requireSiteOrigin, L.rollover, withId(async (req, res, id) => {
    const payload = req.body?.altcha;
    const bind = payload ? readAltchaBinding(payload) : null;
    if (!bind || bind.u !== bindingTag(req.uid) || bind.s !== bindingTag(id) || bind.a !== "rollover") {
      return res.status(400).json({ error: "Captcha not completed for this server. Please try again." });
    }
    if (!Number.isFinite(bind.e) || bind.e * 1000 < Date.now()) return res.status(400).json({ error: "The captcha expired. Please try again." });
    const st = await botServiceFetch(`/internal/bots/${id}/rollover?${q({ uid: req.uid })}`);
    if (!st.eligible) return res.status(409).json({ error: st.message || "Rollover is not available for this server." });
    if (!(await verifyCaptcha(payload))) return res.status(400).json({ error: "Captcha verification failed or was already used. Please try again." });
    const attestation = makeAttestation(internalKey, req.uid, id);
    res.json(await botServiceFetch(`/internal/bots/${id}/rollover`, { method: "POST", body: JSON.stringify({ uid: req.uid, attestation }) }));
  }));

  // ------------------------------------------------------------------ service -> site: expiry emails
  const keyOk = (given) => {
    const a = Buffer.from(String(given || "")), b = Buffer.from(String(internalKey || ""));
    return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  app.post("/api/internal/bot-notify", async (req, res) => {
    if (!keyOk(req.get("x-internal-key"))) return res.status(401).json({ error: "Unauthorized." });
    const { uid, kind, serverName, expiresAt, deleteAt } = req.body || {};
    if (!segment(uid) && !/^[A-Za-z0-9_-]{1,128}$/.test(String(uid || ""))) return res.status(400).json({ error: "Bad request." });
    if (!["expiry_reminder", "expired"].includes(kind)) return res.status(400).json({ error: "Bad request." });
    try {
      const profile = await getUserProfile(uid);
      const email = String(profile?.email || "").trim();
      if (!profile || !email) return res.json({ sent: false, reason: "no_address" });
      // A server's owner may have become Premium since the service last looked; never mail those users a free-plan notice.
      if (planForProfile(profile, { isAdminEmail, isBusinessActive, isVerificationActive }) !== "free") return res.json({ sent: false, reason: "not_free" });
      if (!sendBotServerEmail) return res.json({ sent: false, reason: "mailer_unavailable" });
      await sendBotServerEmail({ email, name: profile.firstName || profile.username || "", kind, serverName: String(serverName || "Your server").slice(0, 60), expiresAt: Number(expiresAt), deleteAt: deleteAt ? Number(deleteAt) : null, manageUrl: `${siteOrigin()}/deploy-bot` });
      res.json({ sent: true });
    } catch (err) {
      console.error("[bot-notify] email failed", err?.code || err?.name || "ERROR");
      res.status(502).json({ error: "Could not send." });
    }
  });

  // ------------------------------------------------------------------ admin: servers
  app.get("/api/admin/bots/users", requireAuth, requireAdmin, L.adminRead, async (req, res) => {
    try {
      const { users: rows } = await botServiceFetch("/internal/admin/bots/users");
      const enriched = await Promise.all(rows.map(async (r) => {
        const profile = await getUserProfile(r.uid).catch(() => null);
        return {
          ...r, username: profile?.username || null, firstName: profile?.firstName || "", lastName: profile?.lastName || "", email: profile?.email || "",
          photoURL: profile?.showProfilePhoto === false ? null : (profile?.photoURL || null),
          verified: profile ? isVerificationActive(profile) : false, isAdmin: isAdminEmail(profile?.email),
          plan: planForProfile(profile, { isAdminEmail, isBusinessActive, isVerificationActive }),
        };
      }));
      res.json({ users: enriched });
    } catch (err) { res.status(err.status || 500).json({ error: "Could not load deploying users." }); }
  });
  app.get("/api/admin/bots/users/:uid", requireAuth, requireAdmin, L.adminRead, async (req, res) => {
    const uid = segment(req.params.uid);
    if (!uid) return res.status(404).json({ error: "User not found." });
    try { res.json(await botServiceFetch(`/internal/admin/bots/users/${uid}`)); } catch (err) { res.status(err.status || 500).json({ error: "Could not load that user's servers." }); }
  });
  const adminHdr = (req) => ({ "x-actor": String(req.uid).slice(0, 128) });
  for (const [action, method] of [["stop", "POST"], ["restart", "POST"]]) {
    app.post(`/api/admin/bots/:id/${action}`, requireAuth, requireSiteOrigin, requireAdmin, L.action, withId(async (req, res, id) => {
      res.json(await botServiceFetch(`/internal/admin/bots/${id}/${action}`, { method, headers: adminHdr(req) }));
    }));
  }
  app.delete("/api/admin/bots/:id", requireAuth, requireSiteOrigin, requireAdmin, L.action, withId(async (req, res, id) => {
    res.json(await botServiceFetch(`/internal/admin/bots/${id}`, { method: "DELETE", headers: adminHdr(req) }));
  }));
  app.get("/api/admin/bots/:id/logs", requireAuth, requireAdmin, L.adminRead, withId(async (req, res, id) => {
    res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/admin/bots/${id}/logs`));
  }));
  app.get("/api/admin/bots/api-key", requireAuth, requireAdmin, async (req, res) => {
    try { const d = await botServiceFetch("/internal/admin/deploy-api-key"); res.set("Cache-Control", "no-store").json({ configured: !!d.configured }); }
    catch { res.status(500).json({ error: "Could not check the deploy bot API key setting." }); }
  });
  app.post("/api/admin/bots/api-key", requireAuth, requireSiteOrigin, requireAdmin, async (req, res) => {
    const apiKey = typeof req.body?.apiKey === "string" ? req.body.apiKey.trim() : "";
    if (apiKey.length < 8 || apiKey.length > 512 || /[\u0000-\u001f\u007f]/.test(apiKey)) return res.status(400).json({ error: "Enter a valid developer API key." });
    try { await botServiceFetch("/internal/admin/deploy-api-key", { method: "POST", body: JSON.stringify({ apiKey, updatedBy: req.uid }) }); res.set("Cache-Control", "no-store").json({ configured: true }); }
    catch { res.status(500).json({ error: "Could not save the deploy bot API key." }); }
  });
  app.get("/api/admin/bots/heroku-status", requireAuth, requireAdmin, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await botServiceFetch("/internal/admin/heroku/status")); }
    catch (err) { res.status(err.status || 500).json({ error: "Could not load the hosting status." }); }
  });
  app.get("/api/admin/system/storage", requireAuth, requireAdmin, async (req, res) => {
    try { res.json(await botServiceFetch("/internal/system/storage")); } catch (err) { res.status(err.status || 500).json({ error: "Could not load bot hosting storage." }); }
  });

  // ------------------------------------------------------------------ admin: bot source ZIP + file manager
  app.get("/api/admin/bot-source", requireAuth, requireAdmin, L.adminRead, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await botServiceFetch("/internal/admin/source")); } catch (err) { send(res, err, "Could not load bot source versions."); }
  });

  // The ZIP is streamed on to the Render service as-is (never written to this dyno's disk, never parsed here).
  app.post("/api/admin/bot-source/upload", requireAuth, requireSiteOrigin, requireAdmin, L.upload,
    express.raw({ type: () => true, limit: `${maxUploadMB + 1}mb` }), async (req, res) => {
      const body = req.body;
      if (!Buffer.isBuffer(body) || !body.length) return res.status(400).json({ error: "Choose a ZIP file to upload." });
      if (body.length < 4 || body.readUInt32LE(0) !== 0x04034b50) return res.status(400).json({ error: "That file is not a ZIP archive." });
      if (!BOT_SERVICE_URL || !internalKey) return res.status(503).json({ error: "Bot service is not configured." });
      const name = String(req.get("x-file-name") || "source.zip").replace(/[^\w.\- ]+/g, "_").slice(0, 120);
      try {
        const resp = await fetch(`${BOT_SERVICE_URL}/internal/admin/source/upload`, {
          method: "POST", body,
          headers: { "Content-Type": "application/zip", "x-internal-key": internalKey, "x-actor": String(req.uid).slice(0, 128), "x-file-name": name, "x-activate": req.get("x-activate") === "true" ? "true" : "false" },
          signal: AbortSignal.timeout(120000),
        });
        const data = await resp.json().catch(() => ({}));
        res.status(resp.ok ? 200 : (resp.status >= 400 && resp.status < 600 ? resp.status : 502)).json(resp.ok ? data : { error: data.error || "The bot service rejected that ZIP." });
      } catch { res.status(502).json({ error: "Could not reach the bot service to store that ZIP." }); }
    });

  const versionId = (req) => (VERSION_RE.test(String(req.params.versionId)) ? req.params.versionId : null);
  for (const [path, method, svc] of [["activate", "POST", "activate"], ["reset", "POST", "reset"]]) {
    app.post(`/api/admin/bot-source/versions/:versionId/${path}`, requireAuth, requireSiteOrigin, requireAdmin, L.files, async (req, res) => {
      const v = versionId(req); if (!v) return res.status(404).json({ error: "Source version not found." });
      try { res.json(await botServiceFetch(`/internal/admin/source/versions/${v}/${svc}`, { method, headers: adminHdr(req) })); } catch (err) { send(res, err, "Could not update that version."); }
    });
  }
  app.delete("/api/admin/bot-source/versions/:versionId", requireAuth, requireSiteOrigin, requireAdmin, L.files, async (req, res) => {
    const v = versionId(req); if (!v) return res.status(404).json({ error: "Source version not found." });
    try { res.json(await botServiceFetch(`/internal/admin/source/versions/${v}`, { method: "DELETE", headers: adminHdr(req) })); } catch (err) { send(res, err, "Could not delete that version."); }
  });
  app.get("/api/admin/bot-source/files", requireAuth, requireAdmin, L.files, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/admin/source/files?${q({ path: String(req.query.path || "").slice(0, 500) })}`)); } catch (err) { send(res, err, "Could not list those files."); }
  });
  app.post("/api/admin/bot-source/files/delete", requireAuth, requireSiteOrigin, requireAdmin, L.files, async (req, res) => {
    const paths = Array.isArray(req.body?.paths) ? req.body.paths.filter((p) => typeof p === "string" && p.length <= 500).slice(0, 500) : [];
    try { res.json(await botServiceFetch("/internal/admin/source/files/delete", { method: "POST", headers: adminHdr(req), body: JSON.stringify({ paths }) })); } catch (err) { send(res, err, "Could not delete those files."); }
  });
  app.post("/api/admin/bot-source/files/delete-all", requireAuth, requireSiteOrigin, requireAdmin, L.files, async (req, res) => {
    if (req.body?.confirm !== "DELETE ALL") return res.status(400).json({ error: "Type DELETE ALL to confirm." });
    try { res.json(await botServiceFetch("/internal/admin/source/files/delete-all", { method: "POST", headers: adminHdr(req), body: "{}" })); } catch (err) { send(res, err, "Could not clear the source files."); }
  });
  app.get("/api/admin/bot-source/audit", requireAuth, requireAdmin, L.adminRead, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/admin/audit?${q({ type: req.query.type === "server" ? "server" : "source", limit: 40 })}`)); } catch (err) { send(res, err, "Could not load the audit log."); }
  });
}

/**
 * Periodically tells the bot service each server owner's current plan, so a lapsed Premium account's servers start the free
 * five-day clock even if the owner never opens the site, and an upgrade removes it. Reads only the profiles of users who own servers.
 */
export function startBotPlanSync({ botServiceFetch, getUserProfile, planFor, intervalMs = 6 * 3600e3, log = console }) {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const { users = [] } = await botServiceFetch("/internal/admin/bots/users");
      const plans = {};
      for (const u of users.slice(0, 1000)) {
        const profile = await getUserProfile(u.uid).catch(() => null);
        if (profile) plans[u.uid] = planFor(profile);
      }
      if (Object.keys(plans).length) await botServiceFetch("/internal/plans/sync", { method: "POST", body: JSON.stringify({ plans }) });
    } catch (err) { log.warn?.("[bot-plan-sync] skipped:", err?.message || "error"); }
    finally { running = false; }
  };
  setTimeout(run, 2 * 60 * 1000).unref?.();
  const t = setInterval(run, intervalMs); t.unref?.();
  return run;
}
