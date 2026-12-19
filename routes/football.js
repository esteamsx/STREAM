import { getFootballMatches } from "../services/pakidev-football.js";
import { assertPublicHttpUrl } from "../services/url-safety.js";

export function registerFootballRoutes(router, deps = {}) {
  const { requireSiteOrigin, verifyCaptcha } = deps;
  router.get("/api/football/matches", async (req, res) => {
    try {
      const data = await getFootballMatches();
      res.set("Cache-Control", "no-store, no-cache, must-revalidate, private").json(data);
    } catch (err) {
      console.error("PakiDev football route failed:", err?.message || err);
      res.status(err?.status || 503).json({ error: "Football data is temporarily unavailable. Please try again shortly." });
    }
  });

  router.get("/api/football/logo", async (req, res) => {
    try {
      const parsed = await assertPublicHttpUrl(req.query.url);
      const response = await fetch(parsed, { headers: { "User-Agent": "ESTeamsTV-Football/1.0" } });
      const type = response.headers.get("content-type") || "";
      if (!response.ok || !/^image\//i.test(type)) return res.status(404).end();
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > 1000000) return res.status(404).end();
      res.set({ "Content-Type": type, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" }).send(buffer);
    } catch {
      res.status(404).end();
    }
  });

  if (typeof requireSiteOrigin === "function" && typeof verifyCaptcha === "function") {
    router.post("/api/football/verify", requireSiteOrigin, async (req, res) => {
      try {
        if (!(await verifyCaptcha(String(req.body?.altcha || "")))) return res.status(400).json({ ok: false, error: "Verification failed. Please try again." });
        res.set("Cache-Control", "no-store").json({ ok: true });
      } catch {
        res.status(400).json({ ok: false, error: "Verification failed. Please try again." });
      }
    });
  }
}
