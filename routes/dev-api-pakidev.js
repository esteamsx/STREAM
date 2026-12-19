import { PAKIDEV_EXTRA_ENDPOINTS } from "../services/pakidev-extra-endpoints.js";
import { requestPakidevExtra, validatePakidevUrlInputs } from "../services/pakidev-extra-api.js";

const YOUTUBE_HOST = /(^|\.)(youtube\.com|youtu\.be)$/i;
const OTHER_SPORTS = new Set(["basketball", "tennis", "f1", "mma", "golf", "hockey", "baseball", "american-football", "rugby", "afl", "volleyball"]);
const RANDOM_CATEGORIES = new Set(["neko", "waifu", "husbando", "cat", "dog", "fox", "nature", "city"]);

function bad(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function parseParams(query) {
  const input = query && typeof query === "object" ? query : {};
  let source = input;
  if (Object.prototype.hasOwnProperty.call(input, "params")) {
    if (Object.keys(input).length !== 1 || typeof input.params !== "string") {
      throw bad("Pass query fields directly or as a single JSON params object.");
    }
    try { source = JSON.parse(input.params); } catch { throw bad("params must be a JSON object of provider query fields."); }
    if (!source || typeof source !== "object" || Array.isArray(source)) throw bad("params must be a JSON object of provider query fields.");
  }

  const entries = Object.entries(source);
  if (entries.length > 20) throw bad("A maximum of 20 provider query fields is allowed.");
  const params = Object.create(null);
  let totalLength = 0;
  for (const [name, rawValue] of entries) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(name) || ["__proto__", "prototype", "constructor"].includes(name.toLowerCase())) {
      throw bad("Provider query field names must be simple alphanumeric names.");
    }
    if (rawValue === null || rawValue === undefined) continue;
    if (!["string", "number", "boolean"].includes(typeof rawValue)) throw bad(`The ${name} field must be a scalar value.`);
    const value = String(rawValue).trim();
    if (value.length > 2048) throw bad(`The ${name} field is too long (max 2048 characters).`);
    totalLength += name.length + value.length;
    if (totalLength > 8192) throw bad("Provider query fields exceed the 8192-character limit.");
    if (value) params[name] = value;
  }
  return params;
}

function validateEndpointParams(spec, params) {
  for (const name of spec.required || []) {
    if (!params[name]) throw bad(`Missing ${name} query parameter.`);
  }
  if (spec.mode === "other-sports") {
    const sport = String(params.sport || "").toLowerCase();
    if (!OTHER_SPORTS.has(sport)) throw bad("sport must be one of the documented non-football, non-cricket options.");
    params.sport = sport;
    const type = String(params.type || "scores").toLowerCase();
    if (!new Set(["scores", "fixtures", "results"]).has(type)) throw bad("type must be scores, fixtures or results.");
    params.type = type;
  }
  if (spec.mode === "football-non-scores") {
    const type = String(params.type || "fixtures").toLowerCase();
    if (type !== "fixtures" && type !== "standings") throw bad("type must be fixtures or standings; use the existing live-score API for scores.");
    params.type = type;
  }
  if (spec.key === "cricket") {
    if (params.format && !new Set(["test", "odi", "t20"]).has(String(params.format).toLowerCase())) throw bad("format must be test, odi or t20.");
    if (params.type && !new Set(["scores", "fixtures", "results"]).has(String(params.type).toLowerCase())) throw bad("type must be scores, fixtures or results.");
  }
  if (["cricket", "sports", "football-data"].includes(spec.key)) {
    if (params.live !== undefined && !["0", "1", "true", "false"].includes(String(params.live).toLowerCase())) throw bad("live must be 0 or 1.");
    if (params.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(params.date)) throw bad("date must use YYYY-MM-DD format.");
  }
  if (spec.mode === "youtube-only") {
    let parsed;
    try { parsed = new URL(params.url); } catch { throw bad("url must be a valid YouTube link."); }
    if (!/^https?:$/.test(parsed.protocol) || !YOUTUBE_HOST.test(parsed.hostname)) throw bad("url must be a YouTube link.");
  }
  if (spec.key === "screenrecord" && params.seconds !== undefined) {
    const seconds = Number(params.seconds);
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 5) throw bad("seconds must be a whole number from 1 to 5.");
  }
  if (spec.key === "screenrecord" && params.scroll !== undefined && !["0", "1", "true", "false"].includes(String(params.scroll).toLowerCase())) {
    throw bad("scroll must be 0 or 1.");
  }
  if (spec.key === "manga" && params.limit !== undefined) {
    const limit = Number(params.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 30) throw bad("limit must be a whole number from 1 to 30.");
  }
  if (spec.key === "fakedata" && params.country !== undefined && !/^[a-z]{2}$/i.test(params.country)) {
    throw bad("country must be a two-letter country code.");
  }
  if (spec.mode === "bancheck" && !/^\+?[1-9]\d{7,14}$/.test(String(params.number || ""))) {
    throw bad("number must include a country code and contain 8 to 15 digits.");
  }
  if (spec.key === "image") {
    const allowed = new Set(["op", "format", "quality", "width", "url", "image_url"]);
    for (const name of Object.keys(params)) if (!allowed.has(name)) throw bad(`Unsupported image field: ${name}.`);
    const operation = String(params.op || "").toLowerCase();
    if (!new Set(["compress", "convert", "resize", "upscale"]).has(operation)) {
      throw bad("op must be compress, convert, resize or upscale; background removal is available through the existing site API.");
    }
    params.op = operation;
    if (params.width !== undefined && (!/^\d+$/.test(params.width) || Number(params.width) < 1 || Number(params.width) > 4096)) throw bad("width must be a whole number from 1 to 4096.");
    if (params.quality !== undefined && (!/^\d+$/.test(params.quality) || Number(params.quality) < 1 || Number(params.quality) > 100)) throw bad("quality must be a whole number from 1 to 100.");
    if (params.format !== undefined && !new Set(["png", "jpg", "jpeg", "webp"]).has(String(params.format).toLowerCase())) throw bad("format must be png, jpg, jpeg or webp.");
  }
  if (spec.key === "random") {
    if (params.category && !RANDOM_CATEGORIES.has(String(params.category).toLowerCase())) throw bad("category must be one of the documented image/video categories.");
    if (params.type && !new Set(["image", "video"]).has(String(params.type).toLowerCase())) throw bad("type must be image or video.");
    if (params.count !== undefined && (!/^\d+$/.test(params.count) || Number(params.count) < 1 || Number(params.count) > 10)) throw bad("count must be a whole number from 1 to 10.");
  }
}

export function registerPakidevAdditionalRoutes(router, deps = {}) {
  const { requireDevApiKey, SimpleRateLimiter } = deps;
  if (typeof requireDevApiKey !== "function" || typeof SimpleRateLimiter !== "function") {
    throw new TypeError("Additional API routes require API-key middleware and a rate limiter.");
  }
  const callProvider = deps.requestPakidevExtra || requestPakidevExtra;
  const checkUrls = deps.validatePakidevUrlInputs || validatePakidevUrlInputs;

  for (const spec of PAKIDEV_EXTRA_ENDPOINTS) {
    const limiter = new SimpleRateLimiter(spec.rateLimit, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
    router.get(`/api/v1/dev/additional/${spec.key}`, requireDevApiKey, limiter, async (req, res) => {
      try {
        const params = parseParams(req.query);
        validateEndpointParams(spec, params);
        const urlFields = new Set(spec.urlFields || []);
        for (const [name, value] of Object.entries(params)) {
          if (/^https?:\/\//i.test(value)) urlFields.add(name);
        }
        await checkUrls(params, [...urlFields]);
        const result = await callProvider(spec.upstreamPath, params, {
          responseMode: spec.responseMode,
          timeoutMs: spec.timeoutMs,
          maxBytes: spec.maxBytes,
        });
        if (result && result.kind === "media") {
          res.set("Content-Type", result.contentType);
          res.set("Content-Length", String(result.buffer.length));
          res.set("Cache-Control", "no-store");
          res.set("X-Content-Type-Options", "nosniff");
          return res.send(result.buffer);
        }
        res.set("Cache-Control", "no-store");
        const data = result && result.data !== undefined ? result.data : result;
        if (spec.mode === "bancheck") {
          const reason = String(data?.reason || data?.status || "").toLowerCase();
          const verdict = reason === "blocked" ? "banned" : reason === "incorrect" ? "active" : reason === "not_found" ? "not_found" : "unknown";
          return res.json({ ...data, reason: reason || null, verdict, conclusive: verdict !== "unknown" });
        }
        return res.json(data);
      } catch (err) {
        return res.status(err.status || 502).json({ error: err.message || "Could not complete that request." });
      }
    });
  }
}
