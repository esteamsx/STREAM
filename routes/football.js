import { getFootballMatches } from "../services/pakidev-football.js";

export function registerFootballRoutes(router, deps = {}) {
  router.get("/api/football/matches", async (req, res) => {
    try {
      const data = await getFootballMatches();
      res.set("Cache-Control", "private, max-age=20").json(data);
    } catch (err) {
      console.error("PakiDev football route failed:", err?.message || err);
      res.status(err?.status || 503).json({ error: "Football data is temporarily unavailable. Please try again shortly." });
    }
  });
}
