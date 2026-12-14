import express from "express";
import { requireAuth, optionalAuth, getUserProfile } from "../services/auth.js";
import { SimpleRateLimiter, requireSiteOrigin } from "../middleware/security-middleware.js";
import { levelProgress, progressValue, CATEGORIES, METRICS, RARITY_ORDER, DEFAULT_XP, COIN_LIMITS } from "../public/achievements-defs.js";
import { ICON_KEYS } from "../public/achievement-badges.js";
import { leaderboardProfilePhoto } from "../services/leaderboard-profile-photo.js";

const SAFE_ID = /^[a-z0-9_]{3,48}$/;
const SAFE_UID = /^[A-Za-z0-9_-]{6,128}$/;

// Public view of a definition: never exposes admin-only fields.
const publicDef = (d) => ({
  id: d.id, name: d.name, description: d.description, category: d.category, rarity: d.rarity, icon: d.icon,
  badgeUrl: d.badgeUrl || "", xpReward: d.xpReward, coinReward: d.coinReward,
  requirement: { metric: d.requirement.metric, target: d.requirement.target },
});

export function createAchievementRouter({ engine, requireAdmin, searchUsers, loadSharp, isVerificationActive, isAdminEmail }) {
  const router = express.Router();
  const readLimiter = new SimpleRateLimiter(120, 60 * 1000, (req) => req.uid || req.ip, "Too many requests. Slow down.").middleware();
  const writeLimiter = new SimpleRateLimiter(30, 60 * 1000, (req) => req.uid, "Too many changes. Slow down.").middleware();
  const adminLimiter = new SimpleRateLimiter(120, 60 * 1000, (req) => req.uid, "Too many admin actions. Slow down.").middleware();
  const fail = (res, err, fallback) => res.status(err.status || 500).json({ error: err.status ? err.message : fallback });

  // ---- the signed-in player's catalogue and progress ---------------------
  router.get("/api/achievements", requireAuth, readLimiter, async (req, res) => {
    try {
      const [defs, state] = await Promise.all([engine.loadDefinitions(), engine.getState(req.uid)]);
      const unlocked = (state && state.unlocked) || {};
      const progress = (state && state.progress) || {};
      const visible = defs.filter((d) => unlocked[d.id] || (d.enabled !== false && !d.archived));
      const totalXP = state ? state.totalXP : 0;
      res.json({
        level: levelProgress(totalXP),
        unlockedCount: Object.keys(unlocked).length,
        totalCount: defs.filter((d) => d.enabled !== false && !d.archived).length,
        featuredBadgeId: (state && state.featuredBadgeId) || "",
        weekXP: state && state.weekKey ? state.weekXP : 0,
        achievements: visible.map((d) => ({
          ...publicDef(d),
          value: Math.min(progressValue(progress, d.requirement.metric), d.requirement.target),
          unlockedAt: unlocked[d.id] ? unlocked[d.id].at : null,
          earnedXP: unlocked[d.id] ? unlocked[d.id].xp : null,
          earnedCoins: unlocked[d.id] ? unlocked[d.id].coins : null,
          disabled: d.enabled === false || !!d.archived,
        })),
        categories: CATEGORIES,
        xpHistory: ((state && state.xpHistory) || []).slice(-10).reverse(),
      });
    } catch (err) {
      console.error("[achievements] list failed:", err?.message);
      fail(res, err, "Could not load achievements.");
    }
  });

  // ---- public profile data ---------------------------------------------------
  router.get("/api/achievements/user/:uid", optionalAuth, readLimiter, async (req, res) => {
    try {
      const uid = String(req.params.uid || "");
      if (!SAFE_UID.test(uid) || uid.startsWith("guest_")) return res.status(404).json({ error: "Not found." });
      const [defs, state] = await Promise.all([engine.loadDefinitions(), engine.getState(uid)]);
      const unlocked = (state && state.unlocked) || {};
      const byId = new Map(defs.map((d) => [d.id, d]));
      const badges = Object.entries(unlocked)
        .map(([id, entry]) => ({ def: byId.get(id), at: entry.at }))
        .filter((b) => b.def)
        .sort((a, b) => RARITY_ORDER.indexOf(b.def.rarity) - RARITY_ORDER.indexOf(a.def.rarity) || b.at - a.at)
        .slice(0, 120)
        .map((b) => ({ ...publicDef(b.def), unlockedAt: b.at }));
      const featured = state && state.featuredBadgeId ? badges.find((b) => b.id === state.featuredBadgeId) || null : null;
      const level = levelProgress(state ? state.totalXP : 0);
      res.set("Cache-Control", "private, max-age=30");
      res.json({
        level: level.level, totalXP: level.totalXP, nextLevelXP: level.nextLevelXP, percent: level.percent,
        unlockedCount: Object.keys(unlocked).length,
        totalCount: defs.filter((d) => d.enabled !== false && !d.archived).length,
        featured, badges,
      });
    } catch (err) {
      console.error("[achievements] public failed:", err?.message);
      fail(res, err, "Could not load achievements.");
    }
  });

  // ---- featured badge: only a badge the player has unlocked --------------------
  router.post("/api/achievements/featured", requireSiteOrigin, requireAuth, writeLimiter, async (req, res) => {
    try {
      const raw = req.body && req.body.id;
      if (raw !== null && raw !== "" && (typeof raw !== "string" || !SAFE_ID.test(raw))) return res.status(400).json({ error: "Invalid badge." });
      res.json(await engine.setFeatured(req.uid, raw));
    } catch (err) {
      fail(res, err, "Could not update your featured badge.");
    }
  });

  // ---- XP leaderboards, separate from every game rating --------------------------
  router.get("/api/achievements/leaderboard", requireAuth, readLimiter, async (req, res) => {
    try {
      const type = ["global", "weekly", "monthly", "count"].includes(req.query.type) ? req.query.type : "global";
      const rows = await engine.leaderboard({ type, limit: Number(req.query.limit) || 25 });
      const defs = await engine.definitionMap();
      const entries = await Promise.all(rows.map(async (row) => {
        const profile = await getUserProfile(row.uid).catch(() => null);
        if (!profile || profile.banned || profile.pendingDeletion) return null;
        const featured = row.featuredBadgeId ? defs.get(row.featuredBadgeId) : null;
        return {
          rank: row.rank, uid: row.uid, level: row.level, totalXP: row.totalXP, periodXP: row.periodXP, unlockedCount: row.unlockedCount,
          username: String(profile.username || "").slice(0, 40),
          name: `${profile.firstName || ""} ${profile.lastName || ""}`.trim().slice(0, 80),
          photo: leaderboardProfilePhoto(row.uid, profile),
          featured: featured ? publicDef(featured) : null,
          isSelf: row.uid === req.uid,
          // from the profile already loaded for this row - no extra read
          verified: !!((typeof isVerificationActive === "function" && isVerificationActive(profile)) || (typeof isAdminEmail === "function" && isAdminEmail(profile.email))),
        };
      }));
      res.json({ type, entries: entries.filter(Boolean) });
    } catch (err) {
      console.error("[achievements] leaderboard failed:", err?.message);
      fail(res, err, "Could not load the leaderboard.");
    }
  });

  // ---- custom badge artwork uploaded by an admin ---------------------------------
  router.get("/api/achievements/badge/:id", readLimiter, async (req, res) => {
    try {
      if (!SAFE_ID.test(String(req.params.id))) return res.status(404).end();
      const data = await engine.getBadgeArtwork(req.params.id);
      if (!data) return res.status(404).end();
      res.set({ "Content-Type": "image/png", "Cache-Control": "public, max-age=604800", "X-Content-Type-Options": "nosniff" }).send(Buffer.from(data, "base64"));
    } catch {
      res.status(404).end();
    }
  });

  // ---- admin -------------------------------------------------------------------------
  const admin = [requireSiteOrigin, requireAuth, requireAdmin, adminLimiter];

  router.get("/api/admin/achievements", requireAuth, requireAdmin, adminLimiter, async (req, res) => {
    try {
      const [defs, counts, migration] = await Promise.all([engine.loadDefinitions({ force: true }), engine.adminStats(), engine.migrationStatus()]);
      res.json({
        definitions: defs.map((d) => ({ ...publicDef(d), enabled: d.enabled !== false, archived: !!d.archived, order: d.order || 0, builtin: !!d.builtin, unlockedBy: Number(counts[d.id]) || 0 })),
        options: { categories: CATEGORIES, metrics: METRICS, rarities: RARITY_ORDER, icons: ICON_KEYS, defaultXP: DEFAULT_XP, coinLimits: COIN_LIMITS },
        migration,
      });
    } catch (err) {
      fail(res, err, "Could not load achievements.");
    }
  });

  router.post("/api/admin/achievements", ...admin, async (req, res) => {
    try { res.json({ definition: await engine.saveDefinition(req.body || {}, { adminUid: req.uid, creating: true }) }); }
    catch (err) { fail(res, err, "Could not save the achievement."); }
  });

  router.put("/api/admin/achievements/:id", ...admin, async (req, res) => {
    try { res.json({ definition: await engine.saveDefinition({ ...(req.body || {}), id: req.params.id }, { adminUid: req.uid, creating: false }) }); }
    catch (err) { fail(res, err, "Could not save the achievement."); }
  });

  router.post("/api/admin/achievements/:id/archive", ...admin, async (req, res) => {
    try { res.json(await engine.archiveDefinition(String(req.params.id), req.uid)); }
    catch (err) { fail(res, err, "Could not archive the achievement."); }
  });

  router.post("/api/admin/achievements/:id/badge", ...admin, async (req, res) => {
    try {
      if (!SAFE_ID.test(String(req.params.id))) return res.status(400).json({ error: "Invalid achievement." });
      const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body && req.body.dataUrl || ""));
      if (!match) return res.status(400).json({ error: "Upload a PNG, JPEG or WebP image." });
      const input = Buffer.from(match[2], "base64");
      if (input.length > 1_500_000) return res.status(400).json({ error: "Image is too large (max 1.5 MB)." });
      const sharp = await loadSharp();
      const png = await sharp(input, { limitInputPixels: 25_000_000 }).resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toBuffer();
      res.json(await engine.setBadgeArtwork(req.params.id, png.toString("base64"), req.uid));
    } catch (err) {
      fail(res, err, "Could not process that image.");
    }
  });

  router.get("/api/admin/achievements/user", requireAuth, requireAdmin, adminLimiter, async (req, res) => {
    try {
      const q = String(req.query.q || "").trim().slice(0, 40);
      if (q.length < 2) return res.json({ users: [] });
      const found = await searchUsers(q, null, 6);
      const defs = await engine.definitionMap();
      const users = await Promise.all(found.map(async (u) => {
        const state = await engine.getState(u.uid);
        const unlocked = (state && state.unlocked) || {};
        return {
          uid: u.uid, username: u.username, name: `${u.firstName || ""} ${u.lastName || ""}`.trim(),
          level: state ? state.level : 1, totalXP: state ? state.totalXP : 0,
          achievements: Object.entries(unlocked).map(([id, e]) => ({ id, name: defs.get(id) ? defs.get(id).name : id, at: e.at, src: e.src || "auto" })),
        };
      }));
      res.json({ users });
    } catch (err) {
      fail(res, err, "Could not search users.");
    }
  });

  const validUid = (v) => typeof v === "string" && SAFE_UID.test(v) && !v.startsWith("guest_");
  router.post("/api/admin/achievements/award", ...admin, async (req, res) => {
    try {
      const { uid, achievementId, reason, grantRewards } = req.body || {};
      if (!validUid(uid) || !SAFE_ID.test(String(achievementId))) return res.status(400).json({ error: "Invalid request." });
      res.json(await engine.adminAward(req.uid, uid, achievementId, reason, { grantRewards: grantRewards !== false }));
    } catch (err) { fail(res, err, "Could not award the achievement."); }
  });

  router.post("/api/admin/achievements/revoke", ...admin, async (req, res) => {
    try {
      const { uid, achievementId, reason } = req.body || {};
      if (!validUid(uid) || !SAFE_ID.test(String(achievementId))) return res.status(400).json({ error: "Invalid request." });
      res.json(await engine.adminRevoke(req.uid, uid, achievementId, reason));
    } catch (err) { fail(res, err, "Could not revoke the achievement."); }
  });

  router.get("/api/admin/achievements/audit", requireAuth, requireAdmin, adminLimiter, async (req, res) => {
    try { res.json({ entries: await engine.recentAudit(30) }); }
    catch (err) { fail(res, err, "Could not load the audit log."); }
  });

  router.post("/api/admin/achievements/migrate", ...admin, async (req, res) => {
    try { res.json(await engine.migrateBatch({ limit: Number(req.body && req.body.limit) || 25 })); }
    catch (err) { fail(res, err, "Migration batch failed."); }
  });
  router.post("/api/admin/achievements/migrate/reset", ...admin, async (req, res) => {
    try { await engine.resetMigration(); res.json({ ok: true }); }
    catch (err) { fail(res, err, "Could not reset the migration."); }
  });

  return router;
}
