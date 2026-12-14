import { Router } from "express";
import { levelProgress } from "../public/achievements-defs.js";
import { isPerfectTen } from "../public/rating-tiers.js";

const TTL_MS = 10 * 60 * 1000;
const UID = /^[A-Za-z0-9_-]{1,128}$/;

export function injectProfileBadges(req, res, next) {
  if (req.method !== "GET") return next();
  const send = res.send.bind(res);
  res.send = (body) => {
    if (typeof body === "string" && body.includes("</body>") && !body.includes('src="/profile-badge-ring.js?v=9"')) {
      const at = body.lastIndexOf("</body>");
      const nonce = res.locals.nonce ? ` nonce="${res.locals.nonce}"` : "";
      body = body.slice(0, at) + `<script type="module" src="/profile-badge-ring.js?v=9"${nonce}></script>` + body.slice(at);
    }
    return send(body);
  };
  next();
}

export function createProfileBadgeRouter({ requireAuth, achievements, playerStats }) {
  const router = Router();
  const cache = new Map();
  async function load(uid) {
    const hit = cache.get(uid);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
    const value = Promise.all([achievements.getState(uid), playerStats.getOverallStats(uid)]).then(([state, stats]) => ({
      level: levelProgress(state ? state.totalXP : 0).level,
      tier: stats && stats.rated ? stats.tier : null,
      // Same stats object, so the aura's perfect-10 rule costs no extra read.
      perfect: !!(stats && stats.rated && isPerfectTen(stats.ratingExact)),
    }));
    if (cache.size >= 5000) cache.clear();
    cache.set(uid, { at: Date.now(), value });
    value.catch(() => cache.delete(uid));
    return value;
  }
  router.get("/api/profile-badges", requireAuth, async (req, res) => {
    const ids = [...new Set(String(req.query.ids || "").split(",").slice(0, 50))].filter((id) => UID.test(id));
    const badges = {};
    await Promise.all(ids.map(async (id) => {
      const uid = id === "me" ? req.uid : id;
      if (uid.startsWith("guest_")) return;
      try { badges[id] = await load(uid); } catch (err) { console.error("[profile-badges]", err && err.message); }
    }));
    res.set("Cache-Control", "private, no-store").json({ badges });
  });
  // Called when a rating or XP value changes, so the next badge request shows
  // the new aura tier instead of waiting for the cache to expire.
  router.invalidate = (uid) => { if (uid) cache.delete(String(uid)); };
  return router;
}
