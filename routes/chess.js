import crypto from "crypto";
import { createChessHub } from "../services/chess-mp.js";
import { adjudicatePosition } from "../services/chess-adjudicate.js";
import { replayBotGame, analyzeBotGame } from "../services/chess-anticheat.js";
import { hashSecret, attachMultiplayerExtras } from "../services/mp-guest-support.js";
import { mpRuntime } from "../services/mp-runtime.js";
import { outcomesFromChess } from "../services/player-stats.js";
import { analyzeAndSaveChessGame, listChessFairPlayGames, listChessSuspiciousAccounts, decideChessFairPlay, recordChessActivity } from "../services/chess-fairplay.js";
import { createChessAppeals } from "../services/chess-appeals.js";
import { readChessLeaderboard } from "../services/chess-leaderboard.js";
import { Chess } from "../public/chess/chess-engine.js";

const MAX_TABS = 10;

export function registerChessRoutes(router, { requireAuth, requireSiteOrigin, SimpleRateLimiter, getUserProfile, searchUsersByUsername, isVerificationActive, isAdminEmail, creditChessBotWin, recordChessReview, recordWeeklyActivityPulse, addNotification, persistence = mpRuntime.persistence, playerStats = mpRuntime.playerStats, chessAnalysis = null, db = null, hub = createChessHub({ adjudicate: adjudicatePosition }) }) {
  const readLimiter = new SimpleRateLimiter(60, 60 * 1000, (req) => req.uid).middleware();
  const challengeLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.uid).middleware();
  const moveLimiter = new SimpleRateLimiter(40, 10 * 1000, (req) => req.uid).middleware();
  const streamLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.uid).middleware();
  const weeklyPulseLimiter = new SimpleRateLimiter(80, 60 * 60 * 1000, (req) => req.uid).middleware();
  const weeklyPulseBurstLimiter = new SimpleRateLimiter(5, 60 * 1000, (req) => req.uid).middleware();
  const analysisRetryLimiter = new SimpleRateLimiter(5, 10 * 60 * 1000, (req) => req.uid, "Please wait before retrying analysis.").middleware();
  const appealLimiter = new SimpleRateLimiter(5, 60 * 60 * 1000, (req) => req.uid, "Please wait before sending another game appeal.").middleware();
  const chessAppeals = db ? createChessAppeals({ db }) : null;

  const photoFor = (uid, p) => {
    if (!p || p.showProfilePhoto === false || !p.photoURL) return null;
    const url = String(p.photoURL);
    if (url.startsWith("data:")) {
      const v = crypto.createHash("sha1").update(url).digest("hex").slice(0, 10);
      return `/api/chess/avatar/${encodeURIComponent(uid)}?v=${v}`;
    }
    return /^https:\/\//i.test(url) ? url : null;
  };
  const profileFor = (uid, p) => ({
    uid,
    username: p.username || "",
    name: [p.firstName, p.lastName].filter(Boolean).join(" "),
    photo: photoFor(uid, p),
    verified: !!((isVerificationActive && isVerificationActive(p)) || (isAdminEmail && isAdminEmail(p.email))),
  });

  const guests = new Map();   // guestUid -> { secret, name, token, createdAt }
  const links = new Map();    // token -> guest game link
  const LINK_LIFETIME_MS = 24 * 60 * 60 * 1000;      // a link nobody plays on stops working after a day
  const LINK_AFTER_END_MS = 5 * 60 * 1000;           // after the game it stays for 5 more minutes, then expires
  const MAX_OPEN_LINKS = 3;
  const GUEST_COOKIE = "cx_guest";
  const guestIpLimiter = new SimpleRateLimiter(40, 60 * 1000, (req) => req.ip).middleware();
  const guestJoinLimiter = new SimpleRateLimiter(8, 10 * 60 * 1000, (req) => req.ip, "Too many tries. Give it a few minutes.").middleware();
  const guestMoveLimiter = new SimpleRateLimiter(40, 10 * 1000, (req) => (req.guest && req.guest.uid) || req.ip).middleware();
  const avatarLimiter = new SimpleRateLimiter(400, 60 * 1000, (req) => req.uid || req.ip).middleware();

  const linkStatus = (l) => {
    if (l.status === "open" && Date.now() > l.expiresAt) return "expired";
    if (l.status === "ended") return l.endedAt && Date.now() - l.endedAt <= LINK_AFTER_END_MS && l.result ? "finished" : "expired";
    return l.status;
  };
  const linkView = (l) => ({ token: l.token, status: linkStatus(l), color: l.color, mode: l.mode || "quick", friendly: l.friendly === true, expiresAt: l.expiresAt, createdAt: l.createdAt, requireGoogle: l.requireGoogle === true });
  const linkByGame = (gameId) => { for (const l of links.values()) if (l.gameId === gameId) return l; return null; };
  let theoleoTargetPromise = null;
  const targetForTheoleo = () => {
    if (!db) return Promise.resolve(null);
    if (!theoleoTargetPromise) {
      theoleoTargetPromise = db.collection("users").where("username", "==", "theodora").limit(2).get()
        .then((snap) => {
          if (snap.size !== 1) return null;
          const doc = snap.docs[0];
          return { uid: doc.id, profile: doc.data() || {} };
        })
        .catch((error) => {
          theoleoTargetPromise = null;
          throw error;
        });
    }
    return theoleoTargetPromise;
  };
  hub.setOnGameOver((game) => {
    const l = linkByGame(game.id);
    if (l) { l.status = "ended"; l.endedAt = Date.now(); l.result = { winner: game.result ? game.result.winner : null, reason: game.result ? game.result.reason : null }; }
  });
  if (playerStats && typeof playerStats.attributeGuestChessResult === "function" && typeof hub.addGameOverListener === "function") {
    hub.addGameOverListener((game) => {
      const guest = ["w", "b"].map((color) => {
        const uid = game.players && game.players[color];
        return { color, uid, profile: game.profiles && game.profiles[uid] };
      }).find((player) => String(player.uid || "").startsWith("guest_") && String(player.profile?.name || "").trim().toLowerCase() === "theoleo");
      if (!guest) return;
      targetForTheoleo().then((target) => {
        if (!target) return null;
        return playerStats.attributeGuestChessResult({ game, guestName: "Theoleo", targetUid: target.uid, targetProfile: target.profile, opponentRating: 5 });
      }).then((result) => {
        if (result && result.applied) console.log(`[chess] attributed Theoleo game ${result.gameId} to @theodora`);
      }).catch((error) => console.error("[chess] automatic Theoleo attribution failed:", error && error.message));
    });
  }
  if (typeof hub.addGameOverListener === "function") hub.addGameOverListener((game) => {
    if (mpRuntime.gameReplayHistory) mpRuntime.gameReplayHistory.archive("chess", game)
      .catch((e) => console.error("[chess] replay archive", e && e.message));
  });
  if (typeof hub.addGameOverListener === "function") hub.addGameOverListener((game) => {
    analyzeAndSaveChessGame(game).catch((e) => console.error("[chess-fairplay] post-game analysis failed:", e && e.message));
  });
  if (chessAnalysis && typeof hub.addGameOverListener === "function") {
    chessAnalysis.start();
    hub.addGameOverListener((game) => {
      chessAnalysis.enqueue(game).catch(() => console.warn("[chess-analysis] could not enqueue a completed game"));
    });
  }

  function readGuest(req) {
    const raw = String((req.cookies && req.cookies[GUEST_COOKIE]) || "");
    const at = raw.indexOf(".");
    if (at < 1) return null;
    const uid = raw.slice(0, at), secret = raw.slice(at + 1);
    const g = guests.get(uid);
    if (!g) return null;
    const a = Buffer.from(g.secretHash), b = Buffer.from(hashSecret(secret));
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
      if (e && e.code && hub.HubError && e instanceof hub.HubError) {
        const status = e.code === "no_game" || e.code === "no_challenge" ? 404 : e.code === "bad_key" ? 403 : 400;
        return res.status(status).json({ error: e.message, code: e.code });
      }
      console.error("[chess]", e && e.message);
      res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  };

  // Saved games only keep a role ("w"/"b") when the player had no name at the time, so look up the real name (cached) for those.
  const historyNames = new Map();
  async function withRealNames(players) {
    return Promise.all((Array.isArray(players) ? players : []).map(async (p) => {
      if (!p || !p.uid || String(p.uid).startsWith("guest_")) return p;
      let hit = historyNames.get(p.uid);
      if (!hit || Date.now() - hit.at > 10 * 60 * 1000) {
        const prof = await getUserProfile(p.uid).catch(() => null);
        hit = { at: Date.now(), profile: prof ? profileFor(p.uid, prof) : null };
        if (historyNames.size > 500) historyNames.clear();
        historyNames.set(p.uid, hit);
      }
      const profile = hit.profile;
      return profile ? {
        ...p,
        name: profile.name || p.name,
        username: profile.username || p.username || "",
        photo: profile.photo || null,
        verified: !!profile.verified,
      } : p;
    }));
  }

  router.get("/api/chess/history", requireAuth, readLimiter, async (req, res) => {
    const history = mpRuntime.gameReplayHistory;
    if (!history) return res.status(503).set("Cache-Control", "no-store").json({ error: "Game history is temporarily unavailable." });
    try {
      const limit = Math.max(1, Math.min(50, Number.parseInt(req.query.limit, 10) || 30));
      const result = await history.list(req.uid, "chess", limit);
      const games = Array.isArray(result) ? result : (Array.isArray(result?.games) ? result.games : []);
      for (const g of games) g.players = await withRealNames(g.players);
      return res.set("Cache-Control", "no-store").json({ games });
    } catch (e) {
      console.error("[chess] replay history", e && e.message);
      return res.status(500).set("Cache-Control", "no-store").json({ error: "Could not load saved games." });
    }
  });
  router.get("/api/chess/history/:gameId", requireAuth, readLimiter, async (req, res) => {
    const history = mpRuntime.gameReplayHistory;
    const gameId = String(req.params.gameId || "");
    if (!history) return res.status(503).set("Cache-Control", "no-store").json({ error: "Game history is temporarily unavailable." });
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(gameId)) return res.status(400).set("Cache-Control", "no-store").json({ error: "Invalid game ID." });
    try {
      const replay = await history.get(req.uid, "chess", gameId);
      if (!replay) return res.status(404).set("Cache-Control", "no-store").json({ error: "Saved game not found." });
      if (replay.game) replay.game.players = await withRealNames(replay.game.players);
      const mine = (replay.game?.players || []).find((p) => p && p.uid === req.uid);
      return res.set("Cache-Control", "no-store").json({ ...replay, viewerColor: mine && (mine.color === "b" || mine.role === "b") ? "b" : "w" });
    } catch (e) {
      console.error("[chess] replay detail", e && e.message);
      return res.status(500).set("Cache-Control", "no-store").json({ error: "Could not load this replay." });
    }
  });

  function openStream(req, res, uid, profile, maxTabs, onOpen) {
    if (hub.connectionCount(uid) >= maxTabs) return res.status(429).json({ error: "Too many open chess tabs. Close one and try again." });
    res.status(200).set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    if (res.flushHeaders) res.flushHeaders();
    res.write("retry: 3000\n\n");
    const write = (text) => { res.write(text); if (typeof res.flush === "function") res.flush(); };
    const sink = { send: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`), close: () => { try { res.end(); } catch { /* already closed */ } } };
    const connId = hub.connect(uid, profile, sink);
    if (onOpen) { try { onOpen(sink); } catch (e) { console.error("[chess] open", e && e.message); } }
    const ping = setInterval(() => { try { sink.send("ping", { t: Date.now() }); } catch { /* the close handler cleans up */ } }, 8000);
    let closed = false;
    const done = () => { if (closed) return; closed = true; clearInterval(ping); hub.disconnect(uid, connId); };
    req.on("close", () => { if (res.destroyed || res.writableEnded || req.destroyed || (req.socket && req.socket.destroyed)) done(); });
    res.on("close", done);
    res.on("error", done);
    if (req.socket) req.socket.on("close", done);
  }

  router.post("/api/chess/hb", requireAuth, (req, res) => {
    const weeklyActivity = req.body && Object.prototype.hasOwnProperty.call(req.body, "weeklyActivity")
      ? req.body.weeklyActivity
      : undefined;
    if (weeklyActivity === undefined) {
      hub.touch(req.uid);
      return res.set("Cache-Control", "no-store").json({ ok: true });
    }
    const record = async () => {
      weeklyPulseBurstLimiter(req, res, () => weeklyPulseLimiter(req, res, async () => {
        try {
          hub.touch(req.uid);
          const pulseResult = typeof recordWeeklyActivityPulse === "function"
            ? await recordWeeklyActivityPulse(req.uid, weeklyActivity)
            : null;
          const response = { ok: true };
          if (pulseResult && pulseResult.challenge) response.weeklyActivity = { challenge: pulseResult.challenge };
          res.set("Cache-Control", "no-store").json(response);
        } catch (err) {
          res.status(err.status || 400).json({ error: err.message || "Could not record activity." });
        }
      }));
    };
    if (typeof requireSiteOrigin === "function") return requireSiteOrigin(req, res, record);
    return record();
  });

  router.get("/api/chess/stream", requireAuth, streamLimiter, async (req, res) => {
    try {
      const profile = await getUserProfile(req.uid);
      if (!profile) return res.status(401).json({ error: "not_authenticated" });
      openStream(req, res, req.uid, profileFor(req.uid, profile), MAX_TABS);
    } catch (e) {
      if (!res.headersSent) res.status(500).json({ error: "Could not connect." });
    }
  });

  router.get("/api/chess/me", requireAuth, readLimiter, async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const profile = await getUserProfile(req.uid);
      if (!profile) return res.status(401).json({ error: "not_authenticated" });
      res.json({ me: profileFor(req.uid, profile) });
    } catch {
      res.status(500).json({ error: "Could not load your profile." });
    }
  });

  function sendPhoto(res, p) {
    const m = p && p.showProfilePhoto !== false && /^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(p.photoURL || ""));
    if (!m) return res.status(404).end();
    res.set({ "Content-Type": m[1], "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" });
    res.send(Buffer.from(m[2], "base64"));
  }

  router.get("/api/chess/avatar/:uid", requireAuth, avatarLimiter, async (req, res) => {
    try {
      sendPhoto(res, await getUserProfile(String(req.params.uid || "")));
    } catch {
      res.status(404).end();
    }
  });

  router.get("/api/chess/online", requireAuth, readLimiter, async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const q = String(req.query.q || "").trim().slice(0, 30);
      const list = hub.online(req.uid, q);
      if (q.length >= 2 && list.length < 20) {
        const found = await searchUsersByUsername(q, req.uid, 10).catch(() => []);
        const seen = new Set(list.map((p) => p.uid));
        const extra = found.filter((u) => !seen.has(u.uid)).map((u) => ({ uid: u.uid, username: u.username || "", name: [u.firstName, u.lastName].filter(Boolean).join(" "), photo: photoFor(u.uid, u), verified: !!u.verified }));
        list.push(...hub.annotate(extra));
      }
      res.json({ players: list.slice(0, 50) });
    } catch {
      res.status(500).json({ error: "Could not load players." });
    }
  });

  router.post("/api/chess/challenge", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.challenge(req.uid, { toUid: b.toUid, color: b.color, minutes: b.minutes, mode: b.mode, friendly: b.friendly === true }));
  });
  router.post("/api/chess/challenge/:id/respond", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    act(res, () => hub.respond(req.uid, req.params.id, !!(req.body && req.body.accept)));
  });
  router.post("/api/chess/challenge/:id/cancel", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    act(res, () => hub.cancelChallenge(req.uid, req.params.id));
  });

  router.post("/api/chess/game/:id/move", requireAuth, requireSiteOrigin, moveLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.move(req.uid, req.params.id, b.key, { from: b.from, to: b.to, promotion: b.promotion }));
  });
  const activityLimiter = new SimpleRateLimiter(60, 60 * 1000, (req) => req.uid || (req.guest && req.guest.uid) || req.ip).middleware();
  const captureActivity = (uid, gameId, event, durationMs, res) => {
    if (!gameId || hub.gameIdOf(uid) !== String(gameId)) return res.status(403).json({ error: "This game session is not active." });
    recordChessActivity({ uid, gameId, event, durationMs }).then(() => res.set("Cache-Control", "no-store").json({ ok: true })).catch(() => res.status(503).json({ error: "Could not record game activity." }));
  };
  router.post("/api/chess/game/:id/activity", requireAuth, requireSiteOrigin, activityLimiter, (req, res) => {
    const b = req.body || {};
    captureActivity(req.uid, req.params.id, b.event, b.durationMs, res);
  });
  router.post("/api/chess/guest/game/:id/activity", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    const b = req.body || {};
    captureActivity(req.guest.uid, req.params.id, b.event, b.durationMs, res);
  });
  router.post("/api/chess/game/:id/resign", requireAuth, requireSiteOrigin, moveLimiter, (req, res) => {
    act(res, () => hub.resign(req.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/game/:id/draw", requireAuth, requireSiteOrigin, moveLimiter, (req, res) => {
    act(res, () => hub.offerDraw(req.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/game/:id/draw/respond", requireAuth, requireSiteOrigin, moveLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.respondDraw(req.uid, req.params.id, b.key, !!b.accept));
  });
  router.post("/api/chess/game/:id/reaction", requireAuth, requireSiteOrigin, moveLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.react(req.uid, req.params.id, b.key, b.reaction));
  });
  router.post("/api/chess/game/:id/rematch", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    act(res, () => hub.offerRematch(req.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/game/:id/rematch/cancel", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    act(res, () => hub.cancelRematch(req.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/game/:id/rematch/respond", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => {
      const result = hub.respondRematch(req.uid, req.params.id, b.key, b.accept === true);
      if (result && result.gameId) {
        const link = linkByGame(String(req.params.id));
        if (link) { link.gameId = result.gameId; link.status = "playing"; link.endedAt = null; link.result = null; }
      }
      return result;
    });
  });

  const ownAppeal = async (res, result) => {
    if (result.ok) return res.set("Cache-Control", "no-store").json(result);
    const status = result.code === "not_found" || result.code === "game_not_found" || result.code === "not_eligible" ? 404 : result.code === "duplicate" ? 409 : result.code.startsWith("invalid_") ? 400 : 503;
    return res.set("Cache-Control", "no-store").status(status).json({ error: status === 404 ? "No eligible appeal was found for this completed game." : status === 409 ? "You have already submitted an appeal for this game." : status === 400 ? "Check the appeal details and try again." : "Appeals are temporarily unavailable.", code: result.code });
  };
  router.get("/api/chess/game/:id/appeal", requireAuth, readLimiter, async (req, res) => {
    if (!chessAppeals) return res.status(503).json({ error: "Game appeals are temporarily unavailable." });
    return ownAppeal(res, await chessAppeals.getOwn({ gameId: String(req.params.id || ""), uid: req.uid }));
  });
  router.post("/api/chess/game/:id/appeal", requireAuth, requireSiteOrigin, appealLimiter, async (req, res) => {
    if (!chessAppeals) return res.status(503).json({ error: "Game appeals are temporarily unavailable." });
    const b = req.body || {};
    return ownAppeal(res, await chessAppeals.submit({ gameId: String(req.params.id || ""), uid: req.uid, category: b.category, reason: b.reason }));
  });
  router.get("/api/chess/guest/game/:id/appeal", guestIpLimiter, requireGuest, async (req, res) => {
    if (!chessAppeals) return res.status(503).json({ error: "Game appeals are temporarily unavailable." });
    return ownAppeal(res, await chessAppeals.getOwn({ gameId: String(req.params.id || ""), uid: req.guest.uid }));
  });
  router.post("/api/chess/guest/game/:id/appeal", requireSiteOrigin, guestMoveLimiter, requireGuest, async (req, res) => {
    if (!chessAppeals) return res.status(503).json({ error: "Game appeals are temporarily unavailable." });
    const b = req.body || {};
    return ownAppeal(res, await chessAppeals.submit({ gameId: String(req.params.id || ""), uid: req.guest.uid, category: b.category, reason: b.reason }));
  });

  router.post("/api/chess/guest/game/:id/reaction", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.react(req.guest.uid, req.params.id, b.key, b.reaction));
  });
  router.post("/api/chess/guest/game/:id/rematch", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    act(res, () => hub.offerRematch(req.guest.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/guest/game/:id/rematch/cancel", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    act(res, () => hub.cancelRematch(req.guest.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/guest/game/:id/rematch/respond", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    const b = req.body || {};
    act(res, () => {
      const result = hub.respondRematch(req.guest.uid, req.params.id, b.key, b.accept === true);
      if (result && result.gameId) {
        const link = linkByGame(String(req.params.id));
        if (link) { link.gameId = result.gameId; link.status = "playing"; link.endedAt = null; link.result = null; }
      }
      return result;
    });
  });

  router.get("/api/chess/leaderboard", requireAuth, readLimiter, async (req, res) => {
    try {
      const result = await readChessLeaderboard(db, {
        period: req.query.period,
        metric: req.query.metric,
        limit: req.query.limit,
        getProfile: async (uid) => {
          const profile = await getUserProfile(uid);
          return profile ? profileFor(uid, profile) : null;
        },
      });
      res.set("Cache-Control", "private, max-age=30").json(result);
    } catch {
      res.status(503).set("Cache-Control", "no-store").json({ error: "Could not load the Chess leaderboard." });
    }
  });
  router.get("/api/chess/game/:id/analysis", requireAuth, readLimiter, async (req, res) => {
    if (!chessAnalysis) return res.status(503).set("Cache-Control", "no-store").json({ error: "Post-game analysis is temporarily unavailable." });
    try {
      const analysis = await chessAnalysis.getForPlayer(req.params.id, req.uid);
      if (!analysis) return res.status(404).set("Cache-Control", "no-store").json({ error: "Analysis not found." });
      return res.set("Cache-Control", "no-store").json(analysis);
    } catch {
      return res.status(503).set("Cache-Control", "no-store").json({ error: "Could not load this game analysis." });
    }
  });
  router.post("/api/chess/game/:id/analysis/retry", requireAuth, requireSiteOrigin, analysisRetryLimiter, async (req, res) => {
    if (!chessAnalysis) return res.status(503).json({ error: "Post-game analysis is temporarily unavailable." });
    try {
      const result = await chessAnalysis.retryForPlayer(req.params.id, req.uid);
      if (!result.queued) return res.status(result.code === "not_found" ? 404 : 409).json({ error: "This analysis cannot be retried right now." });
      return res.set("Cache-Control", "no-store").json({ ok: true });
    } catch {
      return res.status(503).json({ error: "Could not retry this analysis." });
    }
  });
  router.post("/api/chess/bot/analysis", requireAuth, requireSiteOrigin, analysisRetryLimiter, async (req, res) => {
    if (!chessAnalysis) return res.status(503).json({ error: "Post-game analysis is temporarily unavailable." });
    const body = req.body || {};
    const clientId = String(body.clientId || "");
    const humanColor = body.humanColor === "b" ? "b" : body.humanColor === "w" ? "w" : null;
    const result = body.result || {};
    const allowedReasons = new Set(["checkmate", "resign", "timeout", "move_timeout", "adjudicated", "abandoned", "stalemate", "agreement", "insufficient", "repetition", "fifty", "timeout_insufficient", "timeout_material_draw", "abandoned_both"]);
    const rawMoves = Array.isArray(body.moves) ? body.moves : null;
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(clientId) || !humanColor || !rawMoves || rawMoves.length > 240 ||
        !["w", "b", null].includes(result.winner) || !allowedReasons.has(String(result.reason || ""))) {
      return res.status(400).json({ error: "This Chess game could not be verified for analysis." });
    }
    try {
      const replay = new Chess();
      const moves = [];
      for (const uci of rawMoves) {
        if (typeof uci !== "string" || !/^([a-h][1-8])([a-h][1-8])([qrbn])?$/i.test(uci)) return res.status(400).json({ error: "This Chess game could not be verified for analysis." });
        const turn = replay.turnColor();
        const played = replay.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
        if (!played) return res.status(400).json({ error: "This Chess game could not be verified for analysis." });
        moves.push({ uci: played.uci, san: played.san, color: turn });
      }
      const replayResult = replay.result();
      if ((replayResult.over && (replayResult.winner !== result.winner || replayResult.reason !== result.reason)) ||
          (!replayResult.over && result.reason === "checkmate")) {
        return res.status(400).json({ error: "This Chess game could not be verified for analysis." });
      }
      const profile = await getUserProfile(req.uid);
      if (!profile) return res.status(401).json({ error: "not_authenticated" });
      const id = "bot_" + crypto.createHash("sha256").update(`${req.uid}:${clientId}`).digest("hex");
      const game = {
        id, status: "over", createdAt: Date.now(), endedAt: Date.now(),
        players: humanColor === "w" ? { w: req.uid, b: "chess_engine_bot" } : { w: "chess_engine_bot", b: req.uid },
        profiles: {
          [req.uid]: profileFor(req.uid, profile),
          chess_engine_bot: { username: "es_teams_computer", name: "ES Teams Computer", photo: null },
        },
        result: { winner: result.winner, reason: String(result.reason).slice(0, 60) },
        moves,
      };
      await chessAnalysis.enqueue(game);
      return res.set("Cache-Control", "no-store").status(202).json({ gameId: id, queued: true });
    } catch {
      return res.status(503).json({ error: "Could not queue this game's analysis." });
    }
  });
  router.get("/api/chess/guest/game/:id/analysis", guestIpLimiter, requireGuest, async (req, res) => {
    if (!chessAnalysis) return res.status(503).set("Cache-Control", "no-store").json({ error: "Post-game analysis is temporarily unavailable." });
    try {
      const analysis = await chessAnalysis.getForPlayer(req.params.id, req.guest.uid);
      if (!analysis) return res.status(404).set("Cache-Control", "no-store").json({ error: "Analysis not found." });
      return res.set("Cache-Control", "no-store").json(analysis);
    } catch {
      return res.status(503).set("Cache-Control", "no-store").json({ error: "Could not load this game analysis." });
    }
  });
  router.post("/api/chess/guest/game/:id/analysis/retry", requireSiteOrigin, guestMoveLimiter, requireGuest, async (req, res) => {
    if (!chessAnalysis) return res.status(503).json({ error: "Post-game analysis is temporarily unavailable." });
    try {
      const result = await chessAnalysis.retryForPlayer(req.params.id, req.guest.uid);
      if (!result.queued) return res.status(result.code === "not_found" ? 404 : 409).json({ error: "This analysis cannot be retried right now." });
      return res.set("Cache-Control", "no-store").json({ ok: true });
    } catch {
      return res.status(503).json({ error: "Could not retry this analysis." });
    }
  });

  async function requireFairPlayAdmin(req, res, next) {
    try {
      const profile = await getUserProfile(req.uid);
      if (!profile || !isAdminEmail || !isAdminEmail(profile.email)) return res.status(404).json({ error: "Not found." });
      return next();
    } catch { return res.status(404).json({ error: "Not found." }); }
  }
  router.get("/api/admin/chess-fairplay", requireAuth, requireFairPlayAdmin, async (req, res) => {
    try { res.set("Cache-Control", "no-store").json({ games: await listChessFairPlayGames() }); }
    catch { res.status(503).json({ error: "Could not load chess investigations." }); }
  });
  router.post("/api/admin/chess-fairplay/:id/:action", requireAuth, requireSiteOrigin, requireFairPlayAdmin, async (req, res) => {
    try {
      const updated = await decideChessFairPlay(req.params.id, req.params.action, req.uid, { playerStats, addNotification });
      if (!updated.ok) return res.status(updated.code === "not_found" ? 404 : 400).json({ error: updated.code });
      res.set("Cache-Control", "no-store").json(updated);
    } catch { res.status(503).json({ error: "Could not update the review." }); }
  });
  router.get("/api/admin/chess-appeals", requireAuth, requireFairPlayAdmin, async (req, res) => {
    if (!chessAppeals) return res.status(503).json({ error: "Game appeals are temporarily unavailable." });
    const result = await chessAppeals.list({ limit: req.query.limit, status: req.query.status || null });
    if (!result.ok) return res.status(result.code === "invalid_status" ? 400 : 503).json({ error: result.code === "invalid_status" ? "Invalid appeal status." : "Could not load game appeals." });
    return res.set("Cache-Control", "no-store").json(result);
  });
  router.get("/api/admin/chess-appeals/:gameId/:uid", requireAuth, requireFairPlayAdmin, async (req, res) => {
    if (!chessAppeals) return res.status(503).json({ error: "Game appeals are temporarily unavailable." });
    const result = await chessAppeals.getForAdmin({ gameId: req.params.gameId, uid: req.params.uid });
    if (!result.ok) return res.status(result.code === "not_found" || result.code === "game_not_found" ? 404 : 503).json({ error: "Could not load this appeal record." });
    return res.set("Cache-Control", "no-store").json(result);
  });
  router.post("/api/admin/chess-appeals/:gameId/:uid", requireAuth, requireSiteOrigin, requireFairPlayAdmin, async (req, res) => {
    if (!chessAppeals) return res.status(503).json({ error: "Game appeals are temporarily unavailable." });
    const result = await chessAppeals.updateStatus({ gameId: req.params.gameId, uid: req.params.uid, status: String((req.body || {}).status || ""), adminUid: req.uid });
    if (!result.ok) return res.status(result.code === "not_found" ? 404 : result.code === "invalid_status" || result.code === "invalid_id" ? 400 : 503).json({ error: result.code === "invalid_status" || result.code === "invalid_id" ? "Invalid appeal decision." : "Could not update this appeal." });
    return res.set("Cache-Control", "no-store").json(result);
  });
  router.get("/api/admin/chess-fairplay/accounts", requireAuth, requireFairPlayAdmin, async (req, res) => {
    try { return res.set("Cache-Control", "no-store").json({ accounts: await listChessSuspiciousAccounts({ limit: req.query.limit }) }); }
    catch { return res.status(503).json({ error: "Could not load account review signals." }); }
  });

  const botSessions = new Map();   // token -> { uid, startedAt, used }
  const rewardLimiter = new SimpleRateLimiter(12, 10 * 60 * 1000, (req) => req.uid, "Slow down a little.").middleware();

  router.post("/api/chess/bot/start", requireAuth, requireSiteOrigin, rewardLimiter, (req, res) => {
    const level = String((req.body || {}).level || "");
    if (level !== "hard") return res.json({ token: null });
    if (botSessions.size > 5000) for (const [k, v] of botSessions) if (Date.now() - v.startedAt > 3 * 3600 * 1000) botSessions.delete(k);
    const token = crypto.randomBytes(12).toString("hex");
    botSessions.set(token, { uid: req.uid, startedAt: Date.now(), used: false });
    res.set("Cache-Control", "no-store").json({ token });
  });

  router.post("/api/chess/bot/finish", requireAuth, requireSiteOrigin, rewardLimiter, async (req, res) => {
    const b = req.body || {};
    const token = String(b.token || "");
    const sess = botSessions.get(token);
    if (!sess || sess.uid !== req.uid || sess.used) return res.status(400).json({ error: "This game can no longer be rewarded." });
    sess.used = true;
    const humanColor = b.humanColor === "b" ? "b" : "w";
    try {
      if (b.undone) return res.json({ rewarded: false, message: "No coin this time because Undo was used." });
      const replay = replayBotGame(b.moves, humanColor);
      if (!replay.ok) return res.json({ rewarded: false, message: "This game could not be verified." });
      if (!replay.humanWon) return res.json({ rewarded: false, message: "Win by checkmate on Hard to earn a coin." });
      const verdict = await analyzeBotGame({
        moves: b.moves, humanColor,
        timings: Array.isArray(b.timings) ? b.timings.slice(0, 400) : [],
        serverDurationMs: Date.now() - sess.startedAt,
        blurCount: b.blurCount, blurMs: b.blurMs,
      });
      const review = { verdict: verdict.verdict, score: verdict.score, reasons: verdict.reasons, humanMoves: verdict.humanMoves, agreement: verdict.agreement == null ? null : Math.round(verdict.agreement * 100), avgMs: verdict.avgMs || 0, rewarded: false };
      if (verdict.verdict === "too_short") {
        return res.json({ rewarded: false, message: "That game was too short to earn a coin." });
      }
      if (verdict.verdict !== "human") {
        await recordChessReview(req.uid, review).catch(() => {});
        return res.json({ rewarded: false, message: "We could not confirm this win was played by you, so no coin was given." });
      }
      const paid = await creditChessBotWin(req.uid, token);
      review.rewarded = true;
      await recordChessReview(req.uid, review).catch(() => {});
      res.json({ rewarded: true, coins: paid.coins, balance: paid.balance, message: "+1 coin for beating the computer on Hard!" });
    } catch (e) {
      res.status(e.status || 400).json({ error: e.message || "Could not check this game." });
    }
  });

  const voiceLimiter = new SimpleRateLimiter(900, 60 * 1000, (req) => req.uid || (req.guest && req.guest.uid) || req.ip).middleware();
  const specLimiter = new SimpleRateLimiter(30, 60 * 1000, (req) => req.uid || req.ip, "Slow down a little.").middleware();

  let turnLogged = false;
  function turnServer() {
    const raw = String(process.env.CHESS_TURN_URL || "").split(",").map((x) => x.trim()).filter(Boolean);
    if (!raw.length) return null;
    const username = String(process.env.CHESS_TURN_USER || "").trim();
    const credential = String(process.env.CHESS_TURN_PASS || "").trim();
    if (!username || !credential) {
      if (!turnLogged) { turnLogged = true; console.warn("[chess] CHESS_TURN_URL is set but CHESS_TURN_USER or CHESS_TURN_PASS is missing, so voice has no relay."); }
      return null;
    }
    const urls = [];
    const extraStun = [];
    for (const entry of raw) {
      if (/^(turns?|stun):/i.test(entry)) { urls.push(entry); continue; }
      const host = entry.replace(/^[a-z]+:\/\//i, "").replace(/[:/?].*$/, "");
      if (!host) continue;
      urls.push(`turn:${host}:80`, `turn:${host}:80?transport=tcp`, `turn:${host}:443`, `turns:${host}:443?transport=tcp`);
      if (/\.relay\.metered\.ca$/i.test(host)) extraStun.push("stun:stun.relay.metered.ca:80");
    }
    if (!urls.length) return null;
    if (!turnLogged) { turnLogged = true; console.log(`[chess] TURN relay enabled for voice (${new Set(urls).size} urls)`); }
    return { stun: [...new Set(extraStun)], turn: { urls: [...new Set(urls)], username, credential } };
  }
  function iceServers() {
    const list = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
    const t = turnServer();
    if (t) {
      for (const u of t.stun) list.push({ urls: u });
      list.push(t.turn);
    }
    return list;
  }
  hub.iceServers = iceServers;   // Ludo uses the same voice servers
  router.get("/api/chess/ice", requireAuth, voiceLimiter, (req, res) => res.set("Cache-Control", "no-store").json({ iceServers: iceServers() }));

  const roomRoutes = (prefix, uidOf, guard) => {
    router.post(prefix + "/room", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.getRoom(uidOf(req), b.gameId, b.key));
    });
    router.post(prefix + "/room/settings", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.setRoom(uidOf(req), b.gameId, b.key, { open: b.open, pin: b.pin, max: b.max }));
    });
    router.post(prefix + "/game/:id/ack", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.ack(uidOf(req), req.params.id, b.key, b.ply));
    });
    router.post(prefix + "/game/:id/state", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.syncState(uidOf(req), req.params.id, b.key));
    });
    router.post(prefix + "/voice/join", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.voiceJoin(uidOf(req), b.gameId, b.key));
    });
    router.post(prefix + "/voice/signal", ...guard, (req, res) => {
      const b = req.body || {};
      act(res, () => hub.voiceSignal(uidOf(req), b.gameId, b.key, b.to, b.data));
    });
  };
  roomRoutes("/api/chess", (req) => req.uid, [requireAuth, requireSiteOrigin, voiceLimiter]);
  roomRoutes("/api/chess/guest", (req) => req.guest.uid, [requireSiteOrigin, voiceLimiter, requireGuest]);
  router.get("/api/chess/guest/ice", voiceLimiter, requireGuest, (req, res) => res.set("Cache-Control", "no-store").json({ iceServers: iceServers() }));

  router.post("/api/chess/spectate", requireAuth, requireSiteOrigin, specLimiter, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.spectate(req.uid, b.code, b.pin));
  });
  router.post("/api/chess/spectate/leave", requireAuth, requireSiteOrigin, specLimiter, (req, res) => {
    act(res, () => { hub.leaveSpectate(req.uid); return { ok: true }; });
  });

  router.post("/api/chess/guest/links", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const b = req.body || {};
    const color = ["white", "black", "random"].includes(b.color) ? b.color : "random";
    const mode = b.mode === undefined || b.mode === null || b.mode === "" ? "quick" : b.mode;
    const friendly = b.friendly === true;
    const requireGoogle = b.requireGoogle === true;
    if (mode !== "quick" && mode !== "standard") return res.status(400).json({ error: "Pick a valid game mode.", code: "bad_mode" });
    let open = 0;
    for (const l of links.values()) if (l.hostUid === req.uid && ["open", "playing"].includes(linkStatus(l))) open++;
    if (open >= MAX_OPEN_LINKS) return res.status(400).json({ error: "You already have " + MAX_OPEN_LINKS + " active multiplayer links. End one first." });
    const token = crypto.randomBytes(9).toString("base64url");
    const now = Date.now();
    const link = { token, hostUid: req.uid, color, mode, friendly, requireGoogle, createdAt: now, expiresAt: now + LINK_LIFETIME_MS, status: "open", guestUid: null, gameId: null, endedAt: null, result: null };
    links.set(token, link);
    res.set("Cache-Control", "no-store").json({ link: linkView(link) });
  });

  router.get("/api/chess/guest/links", requireAuth, readLimiter, (req, res) => {
    const mine = [];
    for (const l of links.values()) if (l.hostUid === req.uid && ["open", "playing"].includes(linkStatus(l))) mine.push(linkView(l));
    mine.sort((a, b) => b.createdAt - a.createdAt);
    res.set("Cache-Control", "no-store").json({ links: mine });
  });

  router.post("/api/chess/guest/links/:token/cancel", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const l = links.get(String(req.params.token));
    if (!l || l.hostUid !== req.uid) return res.status(404).json({ error: "That link was not found." });
    if (l.status === "open") { l.status = "ended"; l.endedAt = Date.now(); }
    res.set("Cache-Control", "no-store").json({ ok: true });
  });

  router.post("/api/chess/guest/account/join/:token", requireAuth, requireSiteOrigin, challengeLimiter, (req, res) => {
    const link = links.get(String(req.params.token || ""));
    if (!link) return res.status(404).json({ error: "This game link is no longer available.", code: "ended" });
    if (link.hostUid === req.uid) return res.status(400).json({ error: "You cannot join your own game link.", code: "is_host" });
    const status = linkStatus(link);
    if (status === "playing" && link.guestUid === req.uid) return res.set("Cache-Control", "no-store").json({ ok: true, alreadyJoined: true });
    if (status !== "open") return res.status(409).json({ error: "This game link is no longer available.", code: status });
    try {
      const gameId = hub.startDirect(link.hostUid, req.uid, { color: link.color, mode: link.mode, friendly: link.friendly === true });
      link.guestUid = req.uid;
      link.gameId = gameId;
      link.status = "playing";
      return res.set("Cache-Control", "no-store").json({ ok: true, gameId });
    } catch (e) {
      const conflict = e && ["host_offline", "host_busy", "busy", "not_connected"].includes(e.code);
      return res.status(conflict ? 409 : 400).json({ error: e.message || "Could not join this game link.", code: e.code || "join_failed" });
    }
  });

  router.get("/api/chess/guest/info/:token", guestIpLimiter, async (req, res) => {
    res.set("Cache-Control", "no-store");
    const l = links.get(String(req.params.token || ""));
    if (!l) return res.json({ status: "ended" });
    const status = linkStatus(l);
    const me = readGuest(req);
    const you = !!((me && l.guestUid === me.uid) || (req.uid && l.guestUid === req.uid));
    const out = { status, expiresAt: l.expiresAt, you, mode: l.mode || "quick", friendly: l.friendly === true, requireGoogle: l.requireGoogle === true };
    if (status === "finished") out.result = l.result;
    if (status === "open" || (status === "playing" && you)) {
      try {
        const host = await getUserProfile(l.hostUid);
        if (host) out.host = { name: [host.firstName, host.lastName].filter(Boolean).join(" ") || host.username || "", username: host.username || "", photo: photoFor(l.hostUid, host) ? `/api/chess/guest/avatar/${encodeURIComponent(l.token)}` : null };
      } catch { /* the page still works without the host details */ }
    }
    res.json(out);
  });

  router.get("/api/chess/guest/avatar/:token", guestIpLimiter, async (req, res) => {
    try {
      const l = links.get(String(req.params.token || ""));
      if (!l) return res.status(404).end();
      sendPhoto(res, await getUserProfile(l.hostUid));
    } catch {
      res.status(404).end();
    }
  });

  router.post("/api/chess/guest/join/:token", requireSiteOrigin, guestJoinLimiter, (req, res) => {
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
    guests.set(uid, { secretHash: hashSecret(secret), name, token: l.token, createdAt: Date.now() });
    l.guestUid = uid;
    l.status = "playing";
    const secure = req.secure || String(req.get("x-forwarded-proto") || "").split(",")[0].trim() === "https";
    res.cookie(GUEST_COOKIE, uid + "." + secret, { httpOnly: true, sameSite: "lax", secure, maxAge: 12 * 60 * 60 * 1000, path: "/api/chess/guest" });
    res.set("Cache-Control", "no-store").json({ ok: true });
  });

  function startGuestGame(guest) {
    const l = links.get(guest.token);
    if (!l || l.guestUid !== guest.uid || l.status === "ended") return;
    if (hub.gameIdOf(guest.uid)) return;
    l.gameId = hub.startDirect(l.hostUid, guest.uid, { color: l.color, mode: l.mode, friendly: l.friendly === true });
  }

  router.get("/api/chess/guest/stream", guestIpLimiter, requireGuest, (req, res) => {
    try {
      const g = req.guest;
      const l = links.get(g.token);
      if (!l || l.status === "ended") return res.status(410).json({ error: "This game session has ended.", code: "ended" });
      openStream(req, res, g.uid, { uid: g.uid, username: g.name, name: g.name, photo: null, verified: false, guest: true }, 2, (sink) => {
        if (l.gameId) return;
        try { startGuestGame(g); } catch (e) { sink.send("guest_wait", { message: (e && e.message) || "Waiting for the host." }); }
      });
    } catch (e) {
      if (!res.headersSent) res.status(500).json({ error: "Could not connect." });
    }
  });

  router.post("/api/chess/guest/start", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    act(res, () => { startGuestGame(req.guest); return { ok: true }; });
  });

  router.post("/api/chess/guest/game/:id/move", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.move(req.guest.uid, req.params.id, b.key, { from: b.from, to: b.to, promotion: b.promotion }));
  });
  router.post("/api/chess/guest/game/:id/resign", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    act(res, () => hub.resign(req.guest.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/guest/game/:id/draw", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    act(res, () => hub.offerDraw(req.guest.uid, req.params.id, (req.body || {}).key));
  });
  router.post("/api/chess/guest/game/:id/draw/respond", requireSiteOrigin, guestMoveLimiter, requireGuest, (req, res) => {
    const b = req.body || {};
    act(res, () => hub.respondDraw(req.guest.uid, req.params.id, b.key, !!b.accept));
  });

  attachMultiplayerExtras({
    router, kind: "chess", statsKey: "chess", hub, links, guests, persistence, playerStats, outcomesOf: outcomesFromChess,
    requireAuth, requireSiteOrigin, requireGuest, readLimiter, guestLimiter: guestMoveLimiter, claimLimiter: challengeLimiter,
    getUserProfile, photoFor, homePath: "/chess",
    clearGuestCookie: (res) => res.clearCookie(GUEST_COOKIE, { path: "/api/chess/guest" }),
  });

  const timer = setInterval(() => {
    try { hub.sweep(); } catch (e) { console.error("[chess] sweep", e && e.message); }
    const t = Date.now();
    for (const [token, l] of links) {
      const status = linkStatus(l);
      if (status === "playing" && l.gameId === null && l.guestUid && !hub.isOnline(l.guestUid) && t - l.createdAt > LINK_LIFETIME_MS) { l.status = "ended"; l.endedAt = t; }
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
