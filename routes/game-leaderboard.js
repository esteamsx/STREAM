import crypto from "crypto";
import { readGameLeaderboard, LEADERBOARD_GAMES } from "../services/game-leaderboard.js";

export function registerGameLeaderboardRoutes(router, { requireAuth, SimpleRateLimiter, db, getUserProfile, isVerificationActive, isAdminEmail }) {
  const readLimiter = new SimpleRateLimiter(60, 60 * 1000, (req) => req.uid).middleware();
  router.get("/api/games/:game/leaderboard", requireAuth, readLimiter, async (req, res) => {
    const game = String(req.params.game || "");
    if (!LEADERBOARD_GAMES.includes(game)) return res.status(404).set("Cache-Control", "no-store").json({ error: "Game leaderboard not found." });
    try {
      const result = await readGameLeaderboard(db, {
        game,
        limit: req.query.limit,
        getProfile: async (uid) => {
          const profile = await getUserProfile(uid);
          if (!profile) return null;
          let photo = null;
          const photoURL = String(profile.photoURL || "");
          if (profile.showProfilePhoto !== false && photoURL.startsWith("data:")) {
            const version = crypto.createHash("sha1").update(photoURL).digest("hex").slice(0, 10);
            photo = `/api/chess/avatar/${encodeURIComponent(uid)}?v=${version}`;
          } else if (profile.showProfilePhoto !== false && /^https:\/\//i.test(photoURL)) photo = photoURL;
          return {
            username: profile.username || "",
            name: [profile.firstName, profile.lastName].filter(Boolean).join(" "),
            photo,
            // Computed from the profile this route already loaded - no extra read.
            verified: !!((typeof isVerificationActive === "function" && isVerificationActive(profile)) || (typeof isAdminEmail === "function" && isAdminEmail(profile.email))),
          };
        },
      });
      return res.set("Cache-Control", "private, max-age=30").json(result);
    } catch {
      return res.status(503).set("Cache-Control", "no-store").json({ error: "Could not load the game leaderboard." });
    }
  });
  return router;
}
