import { getStatus, getHome, getCatalog, getSearch, getSuggest, getDetail, getStreams, proxyStream, MovieError } from "../services/moviebox.js";
import { createMovieDownload, listMovieDownloads, getMovieDownload, retryMovieDownload, pauseMovieDownload, resumeMovieDownload, cancelMovieDownload, streamMovieDownload } from "../services/movie-download-manager.js";
import { normalizedSelection, signMoviePlaybackGrant, verifyMoviePlaybackGrant } from "../services/movie-access-grants.js";
import { streamWithIdleTimeout } from "../services/movie-stream-pipeline.js";

const TEMP_480P_UNLOCK_DATE_NG = "2026-12-17";
const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const TEMP_480P_UNLOCK_START_MINUTE = 18 * 60;

export function isTemporary480pUnlockActive(now = Date.now()) {
  const lagos = new Date(Number(now) + LAGOS_OFFSET_MS);
  const lagosDate = lagos.toISOString().slice(0, 10);
  const lagosMinute = lagos.getUTCHours() * 60 + lagos.getUTCMinutes();
  return lagosDate === TEMP_480P_UNLOCK_DATE_NG && lagosMinute >= TEMP_480P_UNLOCK_START_MINUTE;
}

/* Movies API for the /movies page. Browsing needs a signed-in account; playback and download actions additionally require
   a server-verified ALTCHA proof. Data comes from the Moviebox-API through services/moviebox.js. */
export function registerMovieRoutes(router, { requireAuth, requireSiteOrigin, SimpleRateLimiter, getUserProfile, isVerificationActive, isAdminEmail, listMovieWatchLater, getMovieWatchLater, saveMovieWatchLater, removeMovieWatchLater, verifyCaptcha, movieAccessKey = process.env.ALTCHA_SECRET }) {
  if (typeof requireSiteOrigin !== "function") throw new TypeError("The Movies routes require the site's origin guard.");
  const limiter = new SimpleRateLimiter(90, 60 * 1000, (req) => req.uid || req.ip).middleware();
  const requireMovieSiteOrigin = (req, res, next) => {
    const expectedOrigin = String(process.env.MOVIEBOX_SITE_ORIGIN || process.env.SITE_ORIGIN || "https://esteamstv.devs.surf").trim().replace(/\/+$/, "");
    const origin = req.get("origin");
    if (origin === expectedOrigin) return next();
    const referer = req.get("referer");
    let refererOrigin = "";
    try { refererOrigin = new URL(referer || "").origin; } catch {}
    const requestHost = String(req.get("host") || "").toLowerCase().replace(/:443$/, "");
    const sameSiteBrowserRequest = !origin && req.get("sec-fetch-site") === "same-origin"
      && requestHost === new URL(expectedOrigin).host
      && (!referer || refererOrigin === expectedOrigin);
    if (sameSiteBrowserRequest) return next();
    return res.status(403).json({ error: "This movie service is available only from ES Teams TV.", code: "site_origin_required" });
  };

  const send = async (res, work, cache = "private, max-age=60") => {
    try {
      res.set("Cache-Control", cache).json(await work());
    } catch (e) {
      if (e instanceof MovieError) return res.status(e.status).json({ error: e.message, code: e.code });
      console.error("[movies]", e && e.message);
      res.status(500).json({ error: "Something went wrong. Please try again.", code: "server" });
    }
  };

  router.get("/api/movies/status", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => res.set("Cache-Control", "no-store").json(getStatus()));
  router.get("/api/movies/home", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => send(res, () => getHome()));
  router.get("/api/movies/catalog/:kind", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => send(res, () => getCatalog(String(req.params.kind), req.query.page, String(req.query.sort || ""))));
  router.get("/api/movies/search", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => send(res, () => getSearch(req.query.q, req.query.page)));
  router.get("/api/movies/suggest", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => send(res, () => getSuggest(req.query.q)));
  router.get("/api/movies/watch-later", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => send(res, async () => ({ items: await listMovieWatchLater(req.uid) }), "no-store"));
  router.get("/api/movies/watch-later/:slug", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => send(res, async () => ({ saved: await getMovieWatchLater(req.uid, String(req.params.slug || "")) }), "no-store"));
  router.post("/api/movies/watch-later", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    try {
      const item = await saveMovieWatchLater(req.uid, req.body?.movie || {});
      res.set("Cache-Control", "no-store").json({ ok: true, item });
    } catch (e) {
      if (e.status) return res.status(e.status).json({ error: e.message || "Could not save that title." });
      console.error("[movies-watch-later] save failed", e && e.message);
      res.status(500).json({ error: "Could not save that title." });
    }
  });
  router.delete("/api/movies/watch-later/:slug", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    try {
      await removeMovieWatchLater(req.uid, String(req.params.slug || ""));
      res.set("Cache-Control", "no-store").json({ ok: true });
    } catch (e) {
      if (e.status) return res.status(e.status).json({ error: e.message || "Could not remove that title." });
      console.error("[movies-watch-later] remove failed", e && e.message);
      res.status(500).json({ error: "Could not remove that title." });
    }
  });
  async function premiumFor(req) {
    const profile = req.userProfile || (getUserProfile ? await getUserProfile(req.uid) : null);
    return !!(profile && ((isVerificationActive && isVerificationActive(profile)) || (isAdminEmail && isAdminEmail(profile.email))));
  }
  function temporary480pFor(resolution) {
    return String(resolution || "").replace(/p$/i, "") === "480" && isTemporary480pUnlockActive();
  }
  async function consumeMovieAltcha(req, res) {
    if (typeof verifyCaptcha !== "function") {
      res.status(503).json({ error: "Movie verification is not available right now. Please try again later.", code: "verification_unavailable" });
      return false;
    }
    if (!(await verifyCaptcha(req.body?.altcha))) {
      res.status(400).json({ error: "Complete the human verification before continuing.", code: "verification_required" });
      return false;
    }
    return true;
  }
  function selectionFrom(req, useBody = false) {
    const source = useBody ? (req.body || {}) : (req.query || {});
    return normalizedSelection({
      subjectId: useBody ? source.subjectId : req.params.subjectId,
      slug: source.slug,
      season: source.se ?? source.season,
      episode: source.ep ?? source.episode,
      resolution: source.res ?? source.resolution,
    });
  }
  function movieGrantValid(req, action) {
    if (!movieAccessKey) return false;
    const selection = selectionFrom(req);
    return !!selection && verifyMoviePlaybackGrant(req.query?.movieAccess, { uid: req.uid, selection, action, key: movieAccessKey });
  }
  router.post("/api/movies/download-jobs", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    try {
      const premium = await premiumFor(req);
      const resolution = String(req.body?.res || req.body?.resolution || "").replace(/p$/i, "");
      if (!premium && resolution !== "360" && !temporary480pFor(resolution)) return res.status(403).json({ error: "Higher resolutions require Premium.", code: "premium_required" });
      if (!(await consumeMovieAltcha(req, res))) return;
      const { altcha, ...downloadRequest } = req.body || {};
      const job = await createMovieDownload(req.uid, { ...downloadRequest, resolution });
      res.status(202).set("Cache-Control", "no-store").json(job);
    } catch (e) {
      const status = Number(e?.status) || (e instanceof MovieError ? e.status : 500);
      res.status(status).json({ error: e?.message || "Could not start that download.", code: status === 429 ? "download_limit" : "download_unavailable" });
    }
  });
  router.get("/api/movies/download-jobs", requireAuth, requireMovieSiteOrigin, limiter, async (req, res) => res.set("Cache-Control", "no-store").json({ jobs: await listMovieDownloads(req.uid) }));
  router.get("/api/movies/download-jobs/:id", requireAuth, requireMovieSiteOrigin, limiter, async (req, res) => {
    const job = await getMovieDownload(req.uid, req.params.id);
    return job ? res.set("Cache-Control", "no-store").json(job) : res.status(404).json({ error: "Download job not found.", code: "not_found" });
  });
  router.post("/api/movies/download-jobs/:id/retry", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    if (!(await consumeMovieAltcha(req, res))) return;
    const job = await retryMovieDownload(req.uid, req.params.id);
    return job ? res.set("Cache-Control", "no-store").json(job) : res.status(404).json({ error: "Download job not found.", code: "not_found" });
  });
  router.post("/api/movies/download-jobs/:id/pause", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    const job = await pauseMovieDownload(req.uid, req.params.id);
    return job ? res.set("Cache-Control", "no-store").json(job) : res.status(404).json({ error: "Download job not found.", code: "not_found" });
  });
  router.post("/api/movies/download-jobs/:id/resume", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    const job = await resumeMovieDownload(req.uid, req.params.id);
    return job ? res.set("Cache-Control", "no-store").json(job) : res.status(404).json({ error: "Download job not found.", code: "not_found" });
  });
  router.delete("/api/movies/download-jobs/:id", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    const job = await cancelMovieDownload(req.uid, req.params.id);
    return job ? res.set("Cache-Control", "no-store").json(job) : res.status(404).json({ error: "Download job not found.", code: "not_found" });
  });
  // Native browser download managers may omit Origin, Referer, and sec-fetch-site after the
  // anchor click. The session check still restricts this completed file to its owner; unlike
  // the state-changing endpoints, this read-only transfer does not need the CSRF origin gate.
  router.get("/api/movies/download-jobs/:id/file", requireAuth, limiter, async (req, res) => {
    const ok = await streamMovieDownload(req.uid, req.params.id, res, req.get("range"));
    if (!ok && !res.headersSent) return res.status(409).json({ error: "That download is not ready yet.", code: "download_not_ready" });
  });
  router.get("/api/movies/detail/:slug", requireAuth, requireMovieSiteOrigin, limiter, (req, res) => send(res, () => getDetail(String(req.params.slug))));
  router.post("/api/movies/playback-access", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    const selection = selectionFrom(req, true);
    if (!selection || !movieAccessKey) return res.status(400).set("Cache-Control", "no-store").json({ error: "That playback selection is not valid.", code: "playback_unavailable" });
    const premium = await premiumFor(req);
    if (!premium && selection.resolution !== "360" && !temporary480pFor(selection.resolution)) return res.status(403).set("Cache-Control", "no-store").json({ error: "Higher resolutions require Premium.", code: "premium_required" });
    if (!(await consumeMovieAltcha(req, res))) return;
    const movieAccess = signMoviePlaybackGrant({ uid: req.uid, selection, action: "play", key: movieAccessKey });
    if (!movieAccess) return res.status(400).set("Cache-Control", "no-store").json({ error: "That playback selection is not valid.", code: "playback_unavailable" });
    return res.set("Cache-Control", "no-store").json({ ok: true, movieAccess });
  });
  router.post("/api/movies/download-access", requireAuth, requireSiteOrigin, limiter, async (req, res) => {
    const selection = selectionFrom(req, true);
    if (!selection || !movieAccessKey) return res.status(400).set("Cache-Control", "no-store").json({ error: "That download selection is not valid.", code: "download_unavailable" });
    const premium = await premiumFor(req);
    if (!premium && selection.resolution !== "360" && !temporary480pFor(selection.resolution)) return res.status(403).set("Cache-Control", "no-store").json({ error: "Higher resolutions require Premium.", code: "premium_required" });
    if (!(await consumeMovieAltcha(req, res))) return;
    const movieAccess = signMoviePlaybackGrant({ uid: req.uid, selection, action: "download", key: movieAccessKey });
    if (!movieAccess) return res.status(400).set("Cache-Control", "no-store").json({ error: "That download selection is not valid.", code: "download_unavailable" });
    return res.set("Cache-Control", "no-store").json({ ok: true, movieAccess });
  });
  router.get("/api/movies/probe/:subjectId", requireAuth, requireMovieSiteOrigin, limiter, async (req, res) => {
    try {
      const premium = await premiumFor(req);
      const resolution = String(req.query.res || "").replace(/p$/i, "");
      if (!premium && resolution !== "360" && !temporary480pFor(resolution)) return res.status(403).json({ error: "Higher resolutions require Premium.", code: "premium_required" });
      const response = await proxyStream(String(req.params.subjectId), String(req.query.slug || ""), req.query.se, req.query.ep, resolution, "bytes=0-0");
      const statusOk = response.status === 200 || response.status === 206;
      const media = /^(video\/mp4|application\/octet-stream)(?:;|$)/i.test(response.headers.get("content-type") || "") || /\.mp4(?:$|\?)/i.test(String(response.url || ""));
      if (response.body) await response.body.cancel().catch(() => {});
      if (!statusOk || !media) return res.status(502).set("Cache-Control", "no-store").json({ error: "The video source is not ready.", code: "playback_unavailable" });
      return res.set("Cache-Control", "no-store").json({ ok: true });
    } catch (e) {
      if (e instanceof MovieError) return res.status(e.status).set("Cache-Control", "no-store").json({ error: e.message, code: e.code });
      return res.status(502).set("Cache-Control", "no-store").json({ error: "The video source is not ready.", code: "playback_unavailable" });
    }
  });
  router.get("/api/movies/streams/:subjectId", requireAuth, requireMovieSiteOrigin, limiter, async (req, res) => {
    try {
      const premium = await premiumFor(req);
      const subjectId = String(req.params.subjectId), slug = String(req.query.slug || "");
      const se = req.query.se, ep = req.query.ep;
      const data = await getStreams(subjectId, slug, se, ep);
      const sources = (data.sources || []).map((source) => {
        const resolution = String(source.resolution || "").replace(/p$/i, "");
        const free = resolution === "360" || temporary480pFor(resolution);
        const allowed = premium || free;
        return {
          resolution: source.resolution, format: source.format, size: source.size,
          premium: !free, available: allowed,
          playUrl: allowed ? "/api/movies/play/" + encodeURIComponent(subjectId) + "?slug=" + encodeURIComponent(slug) + "&se=" + encodeURIComponent(se || data.season || 1) + "&ep=" + encodeURIComponent(ep || data.episode || 1) + "&res=" + encodeURIComponent(resolution) : null,
          downloadUrl: allowed ? "/api/movies/download/" + encodeURIComponent(subjectId) + "?slug=" + encodeURIComponent(slug) + "&se=" + encodeURIComponent(se || data.season || 1) + "&ep=" + encodeURIComponent(ep || data.episode || 1) + "&res=" + encodeURIComponent(resolution) : null,
        };
      });
      res.set("Cache-Control", "private, max-age=30").json({ ...data, premium, sources });
    } catch (e) { return send(res, () => Promise.reject(e)); }
  });
  router.get("/api/movies/play/:subjectId", requireAuth, requireMovieSiteOrigin, limiter, async (req, res) => {
    try {
      if (!movieGrantValid(req, "play")) return res.status(403).json({ error: "Complete verification before playback.", code: "verification_required" });
      const premium = await premiumFor(req);
      const resolution = String(req.query.res || "").replace(/p$/i, "");
      if (!premium && resolution !== "360" && !temporary480pFor(resolution)) return res.status(403).json({ error: "Higher resolutions require Premium.", code: "premium_required" });
      const response = await proxyStream(String(req.params.subjectId), String(req.query.slug || ""), req.query.se, req.query.ep, resolution, req.get("range"));
      res.status(response.status);
      ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"].forEach((key) => { const value = response.headers.get(key); if (value) res.set(key, value); });
      res.set("Content-Type", "video/mp4");
      res.set("Cache-Control", "private, no-store");
      res.set("Content-Disposition", "inline; filename=\"movie-" + resolution + "p.mp4\"");
      if (!response.body) return res.end();
      // pipeline() (unlike .pipe) stops the Moviebox transfer when the viewer seeks, switches quality or closes the player,
      // so abandoned requests no longer stay open against the Moviebox API/CDN.
      return streamWithIdleTimeout(response, res, "playback");
    } catch (e) {
      if (e instanceof MovieError) {
        if (e.code === "rate_limited") return res.status(429).json({ error: "ES Teams TV is preparing playback. Please try again shortly.", code: "playback_busy" });
        if (e.code === "api_access_denied") return res.status(502).json({ error: e.message, code: "movie_api_access_denied" });
        if (e.code === "source_forbidden" || e.code === "no_source") return res.status(e.status).json({ error: e.message, code: e.code });
        if (e.code === "upstream" || e.code === "upstream_unavailable" || e.code === "not_configured") return res.status(e.code === "upstream_unavailable" ? 503 : 502).json({ error: "ES Teams TV could not start playback right now. Please try again shortly.", code: "playback_unavailable" });
        if (e.code === "bad_request") return res.status(400).json({ error: "That playback selection is not available.", code: "playback_unavailable" });
      }
      return res.status(502).json({ error: "ES Teams TV could not start playback right now. Please try again shortly.", code: "playback_unavailable" });
    }
  });
  router.get("/api/movies/download/:subjectId", requireAuth, requireMovieSiteOrigin, limiter, async (req, res) => {
    try {
      if (!movieGrantValid(req, "download")) return res.status(403).json({ error: "Complete verification before downloading.", code: "verification_required" });
      const premium = await premiumFor(req);
      const resolution = String(req.query.res || "").replace(/p$/i, "");
      if (!premium && resolution !== "360" && !temporary480pFor(resolution)) return res.status(403).json({ error: "Higher resolutions require Premium.", code: "premium_required" });
      const response = await proxyStream(String(req.params.subjectId), String(req.query.slug || ""), req.query.se, req.query.ep, resolution, req.get("range"));
      res.status(response.status);
      ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"].forEach((key) => { const value = response.headers.get(key); if (value) res.set(key, value); });
      const requestedName = String(req.query.filename || "").replace(/[^\w .()\-]/g, "_").trim().slice(0, 140);
      const filename = requestedName && /\.mp4$/i.test(requestedName) ? requestedName : "es-teams-movie-" + resolution + "p.mp4";
      res.set("Content-Disposition", 'attachment; filename="' + filename + '"');
      if (!response.body) return res.end();
      // pipeline() (unlike .pipe) stops the Moviebox transfer when the viewer seeks, switches quality or closes the player,
      // so abandoned requests no longer stay open against the Moviebox API/CDN.
      return streamWithIdleTimeout(response, res, "download");
    } catch (e) {
      if (e instanceof MovieError) {
        if (e.code === "rate_limited") return res.status(429).json({ error: "ES Teams TV is preparing your download. Please try again shortly.", code: "download_busy" });
        if (e.code === "api_access_denied") return res.status(502).json({ error: e.message, code: "movie_api_access_denied" });
        if (e.code === "source_forbidden" || e.code === "no_source") return res.status(e.status).json({ error: e.message, code: e.code });
        if (e.code === "upstream" || e.code === "upstream_unavailable" || e.code === "not_configured") return res.status(e.code === "upstream_unavailable" ? 503 : 502).json({ error: "ES Teams TV could not prepare this download right now. Please try again shortly.", code: "download_unavailable" });
        if (e.code === "bad_request") return res.status(400).json({ error: "That download selection is not available.", code: "download_unavailable" });
      }
      return res.status(502).json({ error: "ES Teams TV could not prepare this download right now. Please try again shortly.", code: "download_unavailable" });
    }
  });
}
