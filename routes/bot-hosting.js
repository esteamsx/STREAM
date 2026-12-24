// Website side of the ES TEAMS bot hosting panel. Every call to the existing bot service goes through here, with the
// signed-in user's id and plan taken from the SERVER-SIDE profile, never from the browser.
import crypto from "node:crypto";

const SEGMENT_RE = /^[A-Za-z0-9_-]{1,64}$/;
const segment = (v) => (SEGMENT_RE.test(String(v ?? "")) ? String(v) : null);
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
    sendBotServerEmail = null, siteOrigin = () => "",
  } = deps;
  const BOT_SERVICE_URL = deps.botServiceUrl ?? process.env.BOT_SERVICE_URL;
  const lim = (n, ms, key = (req) => req.uid) => new SimpleRateLimiter(n, ms, key).middleware();
  const L = {
    deploy: lim(5, 3600e3), deployNumber: lim(10, 3600e3), status: lim(120, 60e3), action: lim(30, 60e3), settings: lim(20, 60e3),
    challenge: lim(20, 3600e3), rollover: lim(6, 3600e3), settings: lim(20, 60e3), adminRead: lim(60, 60e3),
  };
  const planOf = (req) => planForProfile(req.userProfile, { isAdminEmail, isBusinessActive, isVerificationActive });
  const isAdminReq = (req) => isAdminEmail(req.userProfile?.email);
  // Console output is for Premium (verified), Business Premium and administrators. It is removed here, so it never reaches a Free browser.
  const canUseConsole = (req) => planOf(req) !== "free";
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
      const { phoneNumber } = req.body || {};
      res.json(await botServiceFetch("/internal/bots/deploy", { method: "POST", body: JSON.stringify({ uid: req.uid, phoneNumber, plan: planOf(req), isAdmin: isAdminReq(req) }) }));
    } catch (err) { send(res, err, "Could not create the server."); }
  });

  // Deployment step: put a WhatsApp bot on one of the user's own (purchased) servers. The server decides the name; the browser only sends a number.
  app.post("/api/bots/:id/deploy", requireAuth, requireSiteOrigin, L.deployNumber, withId(async (req, res, id) => {
    const { phoneNumber } = req.body || {};
    res.json(await botServiceFetch(`/internal/bots/${id}/deploy`, { method: "POST", body: JSON.stringify({ uid: req.uid, phoneNumber, isAdmin: isAdminReq(req) }) }));
  }));

  app.get("/api/bots/:id/status", requireAuth, L.status, withId(async (req, res, id) => {
    const data = await botServiceFetch(`/internal/bots/${id}/status?${q({ uid: req.uid, plan: planOf(req) })}`);
    res.set("Cache-Control", "no-store").json(canUseConsole(req) ? data : { ...data, logs: [], consoleLocked: true });
  }));
  app.get("/api/bots/:id/activity", requireAuth, L.status, withId(async (req, res, id) => {
    res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/bots/${id}/activity?${q({ uid: req.uid })}`));
  }));
  app.get("/api/bots/:id/settings", requireAuth, L.status, withId(async (req, res, id) => {
    res.set("Cache-Control", "no-store").json(await botServiceFetch(`/internal/bots/${id}/settings?${q({ uid: req.uid })}`));
  }));
  app.post("/api/bots/:id/settings", requireAuth, requireSiteOrigin, L.settings, withId(async (req, res, id) => {
    const { config } = req.body || {}; // server names are assigned by the system; a "label" from the browser is ignored
    res.json(await botServiceFetch(`/internal/bots/${id}/settings`, { method: "POST", body: JSON.stringify({ uid: req.uid, config }) }));
  }));

  for (const action of ["stop", "start", "restart", "redeploy", "repair", "unlink"]) {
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

  // ------------------------------------------------------------------ admin: GitHub bot source repository
  app.get("/api/admin/bot-source", requireAuth, requireAdmin, L.adminRead, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json(await botServiceFetch("/internal/admin/source")); } catch (err) { send(res, err, "Could not load the bot source repository setting."); }
  });
  app.post("/api/admin/bot-source/repository", requireAuth, requireSiteOrigin, requireAdmin, L.settings, async (req, res) => {
    const repositoryUrl = typeof req.body?.repositoryUrl === "string" ? req.body.repositoryUrl.trim() : "";
    if (!repositoryUrl || repositoryUrl.length > 500) return res.status(400).json({ error: "Enter a GitHub repository URL (up to 500 characters)." });
    try {
      res.set("Cache-Control", "no-store").json(await botServiceFetch("/internal/admin/source/repository", {
        method: "POST", headers: adminHdr(req), body: JSON.stringify({ repositoryUrl }), timeoutMs: 55000,
      }));
    } catch (err) { send(res, err, "Could not validate or save that GitHub repository."); }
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
