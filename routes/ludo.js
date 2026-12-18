import crypto from "crypto";
import { createLudoHub } from "../services/ludo-mp.js";
import { mpRuntime } from "../services/mp-runtime.js";
import { outcomesFromLudo } from "../services/player-stats.js";
import { isBusinessActive } from "../services/business-rules.js";

/* Ludo API. Presence and the event stream are shared with chess (/api/chess/stream), so a
   signed-in player is online for Ludo on every page. Guests get their own stream below. */
export function registerLudoRoutes(router, { requireAuth, requireSiteOrigin, SimpleRateLimiter, getUserProfile, searchUsersByUsername, creditCompetitiveGameWin, chessHub, playerStats = mpRuntime.playerStats, hub = createLudoHub({ chess: chessHub }) }) {
  const photoFor = (uid, p) => {
    if (!p || p.showProfilePhoto === false || !p.photoURL) return null;
    const url = String(p.photoURL);
    if (url.startsWith("data:")) {
      const v = crypto.createHash("sha1").update(url).digest("hex").slice(0, 10);
      return `/api/chess/avatar/${encodeURIComponent(uid)}?v=${v}`;
    }
    return /^https:\/\//i.test(url) ? url : null;
  };
  const voiceLimiter = new SimpleRateLimiter(120, 60 * 1000, (req) => req.uid || (req.guest && req.guest.uid) || req.ip).middleware();
  const specLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.uid).middleware();
  const readLimiter = new SimpleRateLimiter(60, 60 * 1000, (req) => req.uid).middleware();
  const historyProfiles = new Map();
  async function withHistoryProfiles(players) {
    return Promise.all((Array.isArray(players) ? players : []).map(async (player) => {
      if (!player?.uid || String(player.uid).startsWith("guest_")) return player;
      let hit = historyProfiles.get(player.uid);
      if (!hit || Date.now() - hit.at > 10 * 60 * 1000) {
        const profile = await getUserProfile(player.uid).catch(() => null);
        hit = { at: Date.now(), profile: profile ? { name: [profile.firstName, profile.lastName].filter(Boolean).join(" ") || profile.username || "", username: profile.username || "", photo: photoFor(player.uid, profile), verified: !!(profile.verified || isBusinessActive(profile) || profile.isAdmin) } : null };
        historyProfiles.set(player.uid, hit);
      }
      return hit.profile ? { ...player, ...hit.profile } : player;
    }));
  }
  const challengeLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.uid).middleware();
  const moveLimiter = new SimpleRateLimiter(40, 10 * 1000, (req) => req.uid).middleware();
  const rewardLimiter = new SimpleRateLimiter(8, 10 * 60 * 1000, (req) => req.uid, "Slow down a little.").middleware();

  const guests = new Map();   // guestUid -> { secret, name, token, createdAt }
  const links = new Map();    // token -> guest game link
  const LINK_LIFETIME_MS = 24 * 60 * 60 * 1000;
  const LINK_AFTER_END_MS = 5 * 60 * 1000;
  const MAX_OPEN_LINKS = 3;
  const GUEST_COOKIE = "lx_guest";
  const guestIpLimiter = new SimpleRateLimiter(40, 60 * 1000, (req) => req.ip).middleware();
  const guestJoinLimiter = new SimpleRateLimiter(8, 10 * 60 * 1000, (req) => req.ip, "Too many tries. Give it a few minutes.").middleware();
  const guestMoveLimiter = new SimpleRateLimiter(40, 10 * 1000, (req) => (req.guest && req.guest.uid) || req.ip).middleware();

  const linkStatus = (l) => {
    if (l.status === "open" && Date.now() > l.expiresAt) return "expired";
    if (l.status === "ended") return l.endedAt && Date.now() - l.endedAt <= LINK_AFTER_END_MS && l.result ? "finished" : "expired";
    return l.status;
  };
  const linkView = (l) => ({ token: l.token, status: linkStatus(l), color: l.color, expiresAt: l.expiresAt, createdAt: l.createdAt, requireGoogle: l.requireGoogle === true });
  const linkByGame = (gameId) => { for (const l of links.values()) if (l.gameId === gameId) return l; return null; };
  hub.setOnGameOver((game) => {
    const l = linkByGame(game.id);
    if (l) { l.status = "ended"; l.endedAt = Date.now(); l.result = { winner: game.result ? game.result.winner : null, reason: game.result ? game.result.reason : null }; }
    if (mpRuntime.gameReplayHistory) mpRuntime.gameReplayHistory.archive("ludo", game)
      .catch((e) => console.error("[ludo] replay archive", e && e.message));
    if (playerStats) {
      const result = outcomesFromLudo(game);
      if (typeof playerStats.attributeGuestResult === "function") {
        playerStats.attributeGuestResult({ kind: "ludo", game, result })
          .then((attributed) => {
            if (attributed && attributed.applied) console.log(`[ludo] attributed Theoleo game ${attributed.gameId} to @theodora`);
          })
          .catch((e) => console.error("[ludo] automatic Theoleo attribution", e && e.message));
      }
      (async () => {
        const recorded = await playerStats.recordResult(result);
        if (!recorded || (recorded.skipped && recorded.skipped !== "pair_limit") || !mpRuntime.recordMultiplayerStreakResult) return;
        for (const player of result.players || []) {
          if (!player || !player.uid || String(player.uid).startsWith("guest_")) continue;
          const rating = playerStats.getExactRating ? await playerStats.getExactRating(player.uid, "ludo") : (await playerStats.getStats(player.uid, "ludo")).rating;
          await mpRuntime.recordMultiplayerStreakResult(player.uid, "ludo", String(result.gameId), player.outcome, rating);
        }
      })().catch((e) => console.error("[ludo] multiplayer rewards", e && e.message));
    }
  });

  function readGuest(req) {
    const raw = String((req.cookies && req.cookies[GUEST_COOKIE]) || "");
    const at = raw.indexOf(".");
    if (at < 1) return null;
    const uid = raw.slice(0, at), secret = raw.slice(at + 1);
    const g = guests.get(uid);
    if (!g) return null;
    const a = Buffer.from(g.secret), b = Buffer.from(secret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return { uid, ...g };
  }
  function requireGuest(req, res, next) {
    const g = readGuest(req);
    if (!g) return res.status(401).json({ error: "This game session is not valid. Open the game link again.", code: "no_guest" });
    req.guest = g;
    next();
  }

  const act = (res, fn) => {
    try {
      res.set("Cache-Control", "no-store").json(fn() || { ok: true });
    } catch (e) {
      if (e && e.code && e instanceof hub.HubError) {
        const status = e.code === "no_game" || e.code === "no_challenge" ? 404 : e.code === "bad_key" ? 403 : 400;
        return res.status(status).json({ error: e.message, code: e.code });
      }
      console.error("[ludo]", e && e.message);
      res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  };

  router.get("/api/ludo/history", requireAuth, readLimiter, async (req, res) => {
    const history = mpRuntime.gameReplayHistory;
    if (!history) return res.status(503).set("Cache-Control", "no-store").json({ error: "Game history is temporarily unavailable." });
    try {
      const limit = Math.max(1, Math.min(50, Number.parseInt(req.query.limit, 10) || 30));
      const result = await history.list(req.uid, "ludo", limit);
      const games = Array.isArray(result) ? result : (Array.isArray(result?.games) ? result.games : []);
      for (const game of games) game.players = await withHistoryProfiles(game.players);
      return res.set("Cache-Control", "no-store").json({ games });
    } catch (e) {
      console.error("[ludo] replay history", e && e.message);
      return res.status(500).set("Cache-Control", "no-store").json({ error: "Could not load saved games." });
    }
  });
  router.get("/api/ludo/history/:gameId", requireAuth, readLimiter, async (req, res) => {
    const history = mpRuntime.gameReplayHistory;
    const gameId = String(req.params.gameId || "");
    if (!history) return res.status(503).set("Cache-Control", "no-store").json({ error: "Game history is temporarily unavailable." });
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(gameId)) return res.status(400).set("Cache-Control", "no-store").json({ error: "Invalid game ID." });
    try {
      const replay = await history.get(req.uid, "ludo", gameId);
      if (!replay) return res.status(404).set("Cache-Control", "no-store").json({ error: "Saved game not found." });
      if (replay.game) replay.game.players = await withHistoryProfiles(replay.game.players);
      return res.set("Cache-Control", "no-store").json(replay);
    } catch (e) {
      console.error("[ludo] replay detail", e && e.message);
      return res.status(500).set("Cache-Control", "no-store").json({ error: "Could not load this replay." });
    }
  });

  async function sendCard(req, res, uid) {
    try {
      const requester = req.uid || req.guest.uid;
      const target = String(uid || "").slice(0, 80);
      const profile = hub.viewProfile(requester, target);
      const stats = playerStats ? await playerStats.getOverallStats(target) : { played: 0, wins: 0, losses: 0, draws: 0, rating: 5, rated: false, byGame: {} };
      res.set("Cache-Control", "no-store").json({
        profile: { uid: profile.uid || target, username: profile.username || "", name: profile.name || "", photo: profile.photo || null, verified: !!profile.verified || isBusinessActive(profile), guest: !!profile.guest || target.startsWith("guest_") },
        stats, self: target === requester, viewerIsGuest: !!req.guest, game: "ludo",
      });
    } catch (e) {
      if (e && e.code && e instanceof hub.HubError) {
        const status = e.code === "no_game" ? 404 : e.code === "not_together" ? 403 : 400;
        return res.status(status).set("Cache-Control", "no-store").json({ error: e.message, code: e.code });
      }
      console.error("[ludo] profile", e && e.message);
      res.status(500).set("Cache-Control", "no-store").json({ error: "Could not load this profile." });
    }
  }
  router.get("/api/ludo/profile/:uid", requireAuth, readLimiter, (req, res) => sendCard(req, res, req.params.uid));
  router.get("/api/ludo/guest/profile/:uid", guestIpLimiter, requireGuest, (req, res) => sendCard(req, res, req.params.uid));

  /* ---- who is online ---- */
  router.get("/api/ludo/online", requireAuth, readLimiter, async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const q = String(req.query.q || "").trim().slice(0, 30);
      let list = chessHub.online(req.uid, q);
      if (q.length >= 2 && list.length < 20) {
        const found = await searchUsersByUsername(q, req.uid, 10).catch(() => []);
        const seen = new Set(list.map((p) => p.uid));
        const extra = found.filter((u) => !seen.has(u.uid)).map((u) => ({ uid: u.uid, username: u.username || "", name: [u.firstName, u.lastName].filter(Boolean).join(" "), photo: photoFor(u.uid, u), verified: !!u.verified }));
        list.push(...chessHub.annotate(extra));
      }
      list = list.map((p) => ({ ...p, status: p.status === "offline" ? "offline" : hub.isBusy(p.uid) ? "playing" : "available" }));
      res.json({ players: list.slice(0, 50) });
    } catch {
      res.status(500).json({ error: "Could not load players." });
    }
  });

  router.post("/api/ludo/challenge", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.challenge(req.uid, { toUid: String(b.toUid || ""), color: b.color, size: b.size }));
  });
  router.post("/api/ludo/table/start", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => act(res, () => hub.startTableNow(req.uid)));
  router.post("/api/ludo/table/leave", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => act(res, () => hub.leaveTable(req.uid)));
  router.post("/api/ludo/challenge/:id/cancel", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    act(res, () => hub.cancelChallenge(req.uid, req.params.id));
  });
  router.post("/api/ludo/challenge/:id/respond", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    act(res, () => hub.respond(req.uid, req.params.id, !!(req.body || {}).accept));
  });

  const gameRoutes = (prefix, uidOf, guard) => {
    router.post(prefix + "/game/:id/roll", ...guard, (req, res) => act(res, () => hub.roll(uidOf(req), req.params.id, (req.body || {}).key)));
    router.post(prefix + "/game/:id/move", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.move(uidOf(req), req.params.id, b.key, b.token));
    });
    router.post(prefix + "/game/:id/resign", ...guard, (req, res) => act(res, () => hub.resign(uidOf(req), req.params.id, (req.body || {}).key)));
    router.post(prefix + "/game/:id/state", ...guard, (req, res) => act(res, () => hub.syncState(uidOf(req), req.params.id, (req.body || {}).key)));
    router.post(prefix + "/game/:id/room", ...guard, (req, res) => act(res, () => hub.getRoom(uidOf(req), req.params.id, (req.body || {}).key)));
    router.post(prefix + "/game/:id/room/settings", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.setRoom(uidOf(req), req.params.id, b.key, { open: b.open, pin: b.pin, max: b.max }));
    });
    router.post(prefix + "/game/:id/voice/join", ...guard, voiceLimiter, (req, res) => act(res, () => hub.voiceJoin(uidOf(req), req.params.id, (req.body || {}).key)));
    router.post(prefix + "/game/:id/voice/signal", ...guard, voiceLimiter, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.voiceSignal(uidOf(req), req.params.id, b.key, b.to, b.data));
    });
  };
  gameRoutes("/api/ludo", (req) => req.uid, [requireAuth, requireSiteOrigin, moveLimiter]);
  gameRoutes("/api/ludo/guest", (req) => req.guest.uid, [requireSiteOrigin, guestMoveLimiter, requireGuest]);

  router.post("/api/ludo/game/:id/reward", requireAuth, requireSiteOrigin, rewardLimiter, async (req, res) => {
    const proof = hub.rewardableWin(req.uid, req.params.id);
    if (!proof) return res.set("Cache-Control", "no-store").json({ rewarded: false, coins: 0 });
    try {
      const paid = await creditCompetitiveGameWin(req.uid, "ludo", proof.gameId, proof.participantUids);
      res.set("Cache-Control", "no-store").json({ ...paid, message: paid.rewarded ? "+1 coin for your Ludo win!" : "This match is not eligible for another coin reward." });
    } catch (e) {
      console.error("[ludo] reward", e && e.message);
      res.status(e.status || 500).set("Cache-Control", "no-store").json({ error: e.message || "Could not credit this reward." });
    }
  });

  router.get("/api/ludo/ice", requireAuth, voiceLimiter, (req, res) => res.set("Cache-Control", "no-store").json({ iceServers: chessHub.iceServers ? chessHub.iceServers() : [] }));
  router.get("/api/ludo/guest/ice", voiceLimiter, requireGuest, (req, res) => res.set("Cache-Control", "no-store").json({ iceServers: chessHub.iceServers ? chessHub.iceServers() : [] }));
  router.post("/api/ludo/spectate", requireAuth, requireSiteOrigin, specLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.spectate(req.uid, b.code, b.pin));
  });
  router.post("/api/ludo/spectate/leave", requireAuth, requireSiteOrigin, specLimiter, (req, res) => act(res, () => hub.leaveSpectate(req.uid)));

  /* ---- guest links ---- */
  router.post("/api/ludo/guest/links", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const b = req.body || {};
    const color = ["red", "green", "yellow", "blue", "random"].includes(b.color) ? b.color : "random";
    const requireGoogle = b.requireGoogle === true;
    let open = 0;
    for (const l of links.values()) if (l.hostUid === req.uid && ["open", "playing"].includes(linkStatus(l))) open++;
    if (open >= MAX_OPEN_LINKS) return res.status(400).json({ error: "You already have " + MAX_OPEN_LINKS + " active guest links. Cancel one first." });
    const token = crypto.randomBytes(9).toString("base64url");
    const now = Date.now();
    const link = { token, hostUid: req.uid, color, requireGoogle, createdAt: now, expiresAt: now + LINK_LIFETIME_MS, status: "open", guestUid: null, gameId: null, endedAt: null, result: null };
    links.set(token, link);
    res.set("Cache-Control", "no-store").json({ link: linkView(link) });
  });

  router.get("/api/ludo/guest/links", requireAuth, readLimiter, (req, res) => {
    const mine = [];
    for (const l of links.values()) if (l.hostUid === req.uid && ["open", "playing"].includes(linkStatus(l))) mine.push(linkView(l));
    mine.sort((a, b) => b.createdAt - a.createdAt);
    res.set("Cache-Control", "no-store").json({ links: mine });
  });

  router.post("/api/ludo/guest/links/:token/cancel", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const l = links.get(String(req.params.token));
    if (!l || l.hostUid !== req.uid) return res.status(404).json({ error: "That link was not found." });
    if (l.status === "open") { l.status = "ended"; l.endedAt = Date.now(); }
    res.set("Cache-Control", "no-store").json({ ok: true });
  });

  function sendPhoto(res, p) {
    const m = p && p.showProfilePhoto !== false && /^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(p.photoURL || ""));
    if (!m) return res.status(404).end();
    res.set({ "Content-Type": m[1], "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" });
    res.send(Buffer.from(m[2], "base64"));
  }

  router.post("/api/ludo/guest/account/join/:token", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const link = links.get(String(req.params.token || ""));
    if (!link) return res.status(404).json({ error: "This game link is no longer available.", code: "ended" });
    if (link.hostUid === req.uid) return res.status(400).json({ error: "You cannot join your own game link.", code: "is_host" });
    const status = linkStatus(link);
    if (status === "playing" && link.guestUid === req.uid) return res.set("Cache-Control", "no-store").json({ ok: true, alreadyJoined: true });
    if (status !== "open") return res.status(409).json({ error: "This game link is no longer available.", code: status });
    if (!hub.isOnline(link.hostUid)) return res.status(409).json({ error: "The host is not online right now. Try again in a moment.", code: "host_offline" });
    if (hub.isBusy(link.hostUid) || hub.isBusy(req.uid)) return res.status(409).json({ error: "One of the players is already in a game.", code: "busy" });
    try {
      const gameId = hub.startDirect(link.hostUid, req.uid, { color: link.color });
      link.guestUid = req.uid;
      link.gameId = gameId;
      link.status = "playing";
      return res.set("Cache-Control", "no-store").json({ ok: true, gameId });
    } catch (e) {
      const conflict = e && ["host_offline", "host_busy", "busy", "not_connected"].includes(e.code);
      return res.status(conflict ? 409 : 400).json({ error: e.message || "Could not join this game link.", code: e.code || "join_failed" });
    }
  });
  router.get("/api/ludo/guest/info/:token", guestIpLimiter, async (req, res) => {
    res.set("Cache-Control", "no-store");
    const l = links.get(String(req.params.token || ""));
    if (!l) return res.json({ status: "ended" });
    const status = linkStatus(l);
    const me = readGuest(req);
    const you = !!((me && l.guestUid === me.uid) || (req.uid && l.guestUid === req.uid));
    const out = { status, expiresAt: l.expiresAt, you, requireGoogle: l.requireGoogle === true };
    if (status === "finished") out.result = l.result;
    if (status === "open" || (status === "playing" && you)) {
      try {
        const host = await getUserProfile(l.hostUid);
        if (host) {
          const profilePhoto = photoFor(l.hostUid, host);
          const photo = profilePhoto && profilePhoto.startsWith("/api/chess/avatar/")
            ? `/api/ludo/guest/avatar/${encodeURIComponent(l.token)}`
            : profilePhoto;
          out.host = { name: [host.firstName, host.lastName].filter(Boolean).join(" ") || host.username || "", username: host.username || "", photo };
        }
      } catch { /* the page still works without the host details */ }
    }
    res.json(out);
  });

  router.get("/api/ludo/guest/avatar/:token", guestIpLimiter, async (req, res) => {
    try {
      const l = links.get(String(req.params.token || ""));
      if (!l) return res.status(404).end();
      sendPhoto(res, await getUserProfile(l.hostUid));
    } catch {
      res.status(404).end();
    }
  });

  router.post("/api/ludo/guest/join/:token", requireSiteOrigin, guestJoinLimiter, (req, res) => {
    const l = links.get(String(req.params.token || ""));
    if (!l) return res.status(404).json({ error: "This game session has ended.", code: "ended" });
    const status = linkStatus(l);
    if (l.requireGoogle === true) return res.status(403).json({ error: "This invitation requires Google sign-in.", code: "google_sign_in_required" });
    const existing = readGuest(req);
    if (existing && l.guestUid === existing.uid && status === "playing") return res.json({ ok: true });
    if (status !== "open") return res.status(409).json({ error: status === "playing" ? "Someone is already playing on this link." : "This game session has ended.", code: status });
    const name = String((req.body || {}).name || "").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 20);
    if (name.length < 2) return res.status(400).json({ error: "Enter a name (at least 2 letters)." });
    if (!hub.isOnline(l.hostUid)) return res.status(409).json({ error: "The host is not online right now. Try again in a moment.", code: "host_offline" });
    if (hub.isBusy(l.hostUid)) return res.status(409).json({ error: "The host is in another game right now. Try again in a moment.", code: "host_busy" });
    const uid = "guest_" + crypto.randomBytes(8).toString("hex");
    const secret = crypto.randomBytes(18).toString("hex");
    guests.set(uid, { secret, name, token: l.token, createdAt: Date.now() });
    l.guestUid = uid;
    l.status = "playing";
    const secure = req.secure || String(req.get("x-forwarded-proto") || "").split(",")[0].trim() === "https";
    res.cookie(GUEST_COOKIE, uid + "." + secret, { httpOnly: true, sameSite: "lax", secure, maxAge: 12 * 60 * 60 * 1000, path: "/api/ludo/guest" });
    res.set("Cache-Control", "no-store").json({ ok: true });
  });

  function startGuestGame(guest) {
    const l = links.get(guest.token);
    if (!l || l.guestUid !== guest.uid || l.status === "ended") return;
    if (hub.activeGameOf(guest.uid)) return;
    l.gameId = hub.startDirect(l.hostUid, guest.uid, { color: l.color });
  }

  function openGuestStream(req, res, g) {
    if (chessHub.connectionCount(g.uid) >= 2) return res.status(429).json({ error: "Too many open tabs." });
    res.status(200).set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    if (res.flushHeaders) res.flushHeaders();
    res.write("retry: 3000\n\n");
    const write = (text) => { res.write(text); if (typeof res.flush === "function") res.flush(); };
    const sink = { send: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`) };
    const profile = { uid: g.uid, username: g.name, name: g.name, photo: null, verified: false, guest: true };
    const connId = chessHub.connect(g.uid, profile, sink);
    const l = links.get(g.token);
    if (l && !l.gameId) {
      try { startGuestGame(g); } catch (e) { sink.send("ludo_guest_wait", { message: (e && e.message) || "Waiting for the host." }); }
    }
    const ping = setInterval(() => { try { sink.send("ping", { t: Date.now() }); } catch { /* the close handler cleans up */ } }, 8000);
    let closed = false;
    const done = () => { if (closed) return; closed = true; clearInterval(ping); chessHub.disconnect(g.uid, connId); };
    req.on("close", () => { if (res.destroyed || res.writableEnded || req.destroyed || (req.socket && req.socket.destroyed)) done(); });
    res.on("close", done);
    res.on("error", done);
    if (req.socket) req.socket.on("close", done);
  }

  router.get("/api/ludo/guest/stream", guestIpLimiter, requireGuest, (req, res) => {
    try {
      const l = links.get(req.guest.token);
      if (!l || l.status === "ended") return res.status(410).json({ error: "This game session has ended.", code: "ended" });
      openGuestStream(req, res, req.guest);
    } catch (e) {
      if (!res.headersSent) res.status(500).json({ error: "Could not connect." });
    }
  });

  router.post("/api/ludo/guest/start", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    act(res, () => { startGuestGame(req.guest); return { ok: true }; });
  });

  const timer = setInterval(() => {
    try { hub.sweep(); } catch (e) { console.error("[ludo] sweep", e && e.message); }
    const t = Date.now();
    for (const [token, l] of links) {
      const status = linkStatus(l);
      const doneAt = l.status === "ended" ? l.endedAt || t : status === "expired" ? l.expiresAt : 0;
      if (doneAt && t - doneAt > 60 * 60 * 1000) {
        links.delete(token);
        if (l.guestUid) guests.delete(l.guestUid);
      }
    }
  }, 1000);
  if (timer.unref) timer.unref();
  return hub;
}
