import crypto from "crypto";
import { mpRuntime } from "./mp-runtime.js";
import { isBusinessActive } from "./business-rules.js";

const HOUR = 60 * 60 * 1000;

export const hashSecret = (secret) => crypto.createHash("sha256").update(String(secret)).digest("hex");

export function linkDocExpiry(link, t) {
  if (!link) return t + 6 * HOUR;
  if (link.status === "ended") return (Number(link.endedAt) || t) + HOUR;
  if (link.status === "open") return (Number(link.expiresAt) || t) + HOUR;
  return t + 6 * HOUR;
}

export function attachMultiplayerExtras({
  router, kind, statsKey, hub, links, guests, persistence, playerStats, outcomesOf,
  requireAuth, requireSiteOrigin, requireGuest, readLimiter, guestLimiter, claimLimiter,
  getUserProfile, photoFor, clearGuestCookie, homePath,
}) {
  if (persistence) {
    persistence.register(kind, {
      export(t, opts) {
        const out = hub.exportGames(t, opts);
        for (const [token, l] of links) out.push({ type: "link", id: token, data: { ...l }, expiresAt: linkDocExpiry(l, t) });
        for (const [uid, g] of guests) out.push({ type: "guest", id: uid, data: { ...g }, expiresAt: linkDocExpiry(links.get(g.token), t) });
        return out;
      },
      restore(docs, ctx) {
        hub.importGames(docs.filter((d) => d.type === "game"), ctx);
        for (const d of docs) {
          if (d.type === "link" && d.data && d.data.token) links.set(d.data.token, d.data);
          else if (d.type === "guest" && d.data && d.data.secretHash) guests.set(d.id, d.data);
        }
      },
    });
  }

  if (mpRuntime.gameReplayHistory && typeof hub.addGameOverListener === "function") {
    hub.addGameOverListener((game) => {
      mpRuntime.gameReplayHistory.archive(statsKey, game)
        .catch((e) => console.error("[" + kind + "] replay archive", e && e.message));
    });
  }

  const profileCache = new Map();
  async function withHistoryProfiles(players) {
    return Promise.all((Array.isArray(players) ? players : []).map(async (player) => {
      if (!player?.uid || String(player.uid).startsWith("guest_")) return player;
      let cached = profileCache.get(player.uid);
      if (!cached || Date.now() - cached.at > 10 * 60 * 1000) {
        const profile = await getUserProfile(player.uid).catch(() => null);
        cached = { at: Date.now(), profile: profile ? { name: [profile.firstName, profile.lastName].filter(Boolean).join(" ") || profile.username || "", username: profile.username || "", photo: photoFor(player.uid, profile), verified: !!(profile.verified || isBusinessActive(profile) || profile.isAdmin) } : null };
        profileCache.set(player.uid, cached);
      }
      return cached.profile ? { ...player, ...cached.profile } : player;
    }));
  }

  if (playerStats) {
    hub.addGameOverListener((game) => {
      const result = outcomesOf(game);
      if (typeof playerStats.attributeGuestResult === "function") {
        playerStats.attributeGuestResult({ kind: statsKey, game, result })
          .then((attributed) => {
            if (attributed && attributed.applied) console.log(`[${kind}] attributed Theoleo game ${attributed.gameId} to @theodora`);
          })
          .catch((e) => console.error(`[${kind}] automatic Theoleo attribution`, e && e.message));
      }
      (async () => {
        const recorded = await playerStats.recordResult(result);
        if (!recorded || (recorded.skipped && recorded.skipped !== "pair_limit") || !mpRuntime.recordMultiplayerStreakResult) return;
        for (const player of result.players || []) {
          if (!player || !player.uid || String(player.uid).startsWith("guest_")) continue;
          const rating = playerStats.getExactRating ? await playerStats.getExactRating(player.uid, statsKey) : (await playerStats.getStats(player.uid, statsKey)).rating;
          await mpRuntime.recordMultiplayerStreakResult(player.uid, statsKey, String(result.gameId), player.outcome, rating);
        }
      })().catch((e) => console.error("[" + kind + "] multiplayer rewards", e && e.message));
    });
  }

  function sendError(res, e) {
    if (e && e.code && hub.HubError && e instanceof hub.HubError) {
      const status = e.code === "no_game" ? 404 : e.code === "not_together" ? 403 : e.code === "busy" ? 409 : 400;
      return res.status(status).json({ error: e.message, code: e.code });
    }
    console.error("[" + kind + "]", e && e.message);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }

  async function sendCard(res, requesterUid, viewerIsGuest, rawTarget) {
    try {
      const target = String(rawTarget || "").slice(0, 80);
      const p = hub.viewProfile(requesterUid, target);
      const stats = playerStats
        ? await (playerStats.getOverallStats ? playerStats.getOverallStats(target) : playerStats.getStats(target, statsKey))
        : { played: 0, wins: 0, losses: 0, draws: 0, rating: 5, rated: false, byGame: {} };
      res.set("Cache-Control", "no-store").json({
        profile: { uid: p.uid || target, username: p.username || "", name: p.name || "", photo: p.photo || null, verified: !!p.verified, guest: !!p.guest || target.startsWith("guest_") },
        stats,
        self: target === requesterUid,
        viewerIsGuest,
        game: statsKey,
      });
    } catch (e) {
      sendError(res, e);
    }
  }

  router.get("/api/" + kind + "/profile/:uid", requireAuth, readLimiter, (req, res) => sendCard(res, req.uid, false, req.params.uid));
  router.get("/api/" + kind + "/guest/profile/:uid", guestLimiter, requireGuest, (req, res) => sendCard(res, req.guest.uid, true, req.params.uid));

  router.get("/api/" + kind + "/history", requireAuth, readLimiter, async (req, res) => {
    const history = mpRuntime.gameReplayHistory;
    if (!history) return res.status(503).set("Cache-Control", "no-store").json({ error: "Game history is temporarily unavailable." });
    try {
      const requested = Math.max(1, Math.min(50, Number.parseInt(req.query.limit, 10) || 30));
      const result = await history.list(req.uid, statsKey, requested);
      const games = Array.isArray(result) ? result : (Array.isArray(result?.games) ? result.games : []);
      for (const game of games) game.players = await withHistoryProfiles(game.players);
      return res.set("Cache-Control", "no-store").json({ games });
    } catch (e) {
      console.error("[" + kind + "] replay history", e && e.message);
      return res.status(500).set("Cache-Control", "no-store").json({ error: "Could not load saved games." });
    }
  });

  router.get("/api/" + kind + "/history/:gameId", requireAuth, readLimiter, async (req, res) => {
    const history = mpRuntime.gameReplayHistory;
    const gameId = String(req.params.gameId || "");
    if (!history) return res.status(503).set("Cache-Control", "no-store").json({ error: "Game history is temporarily unavailable." });
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(gameId)) return res.status(400).set("Cache-Control", "no-store").json({ error: "Invalid game ID." });
    try {
      const replay = await history.get(req.uid, statsKey, gameId);
      if (!replay) return res.status(404).set("Cache-Control", "no-store").json({ error: "Saved game not found." });
      if (replay.game) replay.game.players = await withHistoryProfiles(replay.game.players);
      return res.set("Cache-Control", "no-store").json(replay);
    } catch (e) {
      console.error("[" + kind + "] replay detail", e && e.message);
      return res.status(500).set("Cache-Control", "no-store").json({ error: "Could not load this replay." });
    }
  });

  router.post("/api/" + kind + "/guest/claim", requireAuth, requireSiteOrigin, claimLimiter, requireGuest, async (req, res) => {
    const guest = req.guest;
    const accountUid = req.uid;
    try {
      const link = links.get(guest.token);
      if (!link || link.guestUid !== guest.uid) return res.status(404).json({ error: "This game session is no longer available.", code: "ended" });
      if (link.hostUid === accountUid) return res.status(400).json({ error: "You are the host of this game.", code: "is_host" });
      const account = await getUserProfile(accountUid);
      if (!account) return res.status(401).json({ error: "not_authenticated" });
      const profile = { uid: accountUid, username: account.username || "", name: [account.firstName, account.lastName].filter(Boolean).join(" "), photo: photoFor(accountUid, account), verified: false };
      let resumed = false;
      if (hub.gameIdOf ? hub.gameIdOf(guest.uid) : hub.activeGameOf(guest.uid)) {
        hub.replacePlayer(guest.uid, accountUid, profile);
        resumed = true;
      }
      link.guestUid = accountUid;
      guests.delete(guest.uid);
      if (playerStats) await playerStats.mergeGuest(guest.uid, accountUid);
      clearGuestCookie(res, guest);
      if (persistence) persistence.requestScan();
      res.set("Cache-Control", "no-store").json({ ok: true, resumed, next: homePath });
    } catch (e) {
      sendError(res, e);
    }
  });
}
