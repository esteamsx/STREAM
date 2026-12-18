/*
 * PakiDev (SILENT APIs) client. Server-side only.
 *
 * Contract (from https://api.pakidev.com): base URL `https://api.pakidev.com/v1`,
 * key sent in the `x-api-key` header, every endpoint answers `{ ok, data }`.
 *
 * Environment variables:
 *   PAKIDEV_API_KEY       required. Never logged, never returned to clients.
 *   PAKIDEV_API_BASE_URL  optional override (used by the tests).
 *
 * Every error thrown from here carries a short, safe message and an HTTP status.
 * Provider response bodies, URLs and the key are never copied into messages.
 */
import { assertPublicHttpUrl } from "./url-safety.js";

const DEFAULT_BASE_URL = "https://api.pakidev.com/v1";
const DEFAULT_TIMEOUT_MS = 30000;
const UA = "Mozilla/5.0 (compatible; ESTeamsTV/1.0; +https://esteamstv.devs.surf)";

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX = 300;
const BREAKER_THRESHOLD = 5;
const BREAKER_COOLDOWN_MS = 30 * 1000;

const cache = new Map();
const inflight = new Map();
const breaker = { failures: 0, openUntil: 0 };

function baseUrl() {
  return String(process.env.PAKIDEV_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export function isPakidevConfigured() {
  return !!String(process.env.PAKIDEV_API_KEY || "").trim();
}

function fail(message, status = 502, extra) {
  return Object.assign(new Error(message), { status }, extra || {});
}

/* Strip anything that looks like a provider key from text that may reach a log line. */
function scrub(text) {
  return String(text || "").replace(/sk_(live|test)_[A-Za-z0-9]+/g, "[redacted]").slice(0, 200);
}

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expires < Date.now()) { cache.delete(key); return undefined; }
  return hit.value;
}

function cacheSet(key, value, ttlMs) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expires: Date.now() + ttlMs });
}

export function __resetPakidevStateForTests() {
  cache.clear();
  inflight.clear();
  breaker.failures = 0;
  breaker.openUntil = 0;
}

function noteSuccess() { breaker.failures = 0; }
function noteFailure() {
  breaker.failures += 1;
  if (breaker.failures >= BREAKER_THRESHOLD) breaker.openUntil = Date.now() + BREAKER_COOLDOWN_MS;
}

async function requestOnce(path, params, { method, timeoutMs }) {
  const key = String(process.env.PAKIDEV_API_KEY || "").trim();
  if (!key) throw fail("The download service is not configured.", 503);

  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params || {})) {
    if (value === undefined || value === null || value === "") continue;
    query.set(name, String(value));
  }
  const qs = query.toString();
  const url = `${baseUrl()}/${String(path).replace(/^\/+/, "")}${method === "GET" && qs ? `?${qs}` : ""}`;

  const headers = { Accept: "application/json", "User-Agent": UA, "x-api-key": key };
  const init = { method, headers };
  if (method !== "GET") {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(params || {});
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  let text;
  try {
    res = await fetch(url, { ...init, signal: controller.signal });
    text = await res.text();
  } catch (err) {
    const timedOut = err && (err.name === "AbortError" || err.name === "TimeoutError");
    console.error(`pakidev unreachable path=${path}: ${timedOut ? "timeout" : scrub(err && err.message)}`);
    throw fail(timedOut ? "The download service timed out." : "Could not reach the download service right now.", 502, { provider: "pakidev" });
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }

  if (!res.ok || (body && typeof body === "object" && body.ok === false)) {
    console.error(`pakidev upstream status=${res.status} path=${path}`);
    let status = 502;
    let message = "The download service could not process that request.";
    if (res.status === 400 || res.status === 404 || res.status === 422) {
      status = 404;
      message = "That link could not be processed. It may be private, removed or unsupported.";
    } else if (res.status === 429) {
      status = 503;
      message = "The download service is busy, try again in a few seconds.";
    } else if (res.status === 401 || res.status === 403) {
      // Our credential problem, not the caller's. Say nothing specific to the caller.
      status = 503;
      message = "The download service is temporarily unavailable.";
      console.error("pakidev rejected the configured API key (check PAKIDEV_API_KEY)");
    }
    throw fail(message, status, { provider: "pakidev", upstreamStatus: res.status });
  }

  if (!body || typeof body !== "object") throw fail("The download service returned an unreadable response.", 502, { provider: "pakidev" });
  const data = body.data !== undefined ? body.data : body.result;
  if (data === undefined || data === null) throw fail("The download service returned an empty result.", 502, { provider: "pakidev" });
  return data;
}

/**
 * Call a PakiDev endpoint and return its `data`.
 * options.cacheMs   cache successful results (default 5 minutes, 0 disables)
 * options.method    GET (default) or POST (params are sent as the JSON body)
 */
export async function pakidevRequest(path, params = {}, options = {}) {
  const method = options.method === "POST" ? "POST" : "GET";
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const ttl = options.cacheMs === undefined ? CACHE_TTL_MS : options.cacheMs;
  const cacheKey = `${method} ${path} ${JSON.stringify(params)}`;

  if (ttl > 0) {
    const cached = cacheGet(cacheKey);
    if (cached !== undefined) return cached;
  }
  if (Date.now() < breaker.openUntil) {
    throw fail("The download service is temporarily unavailable, try again shortly.", 503, { provider: "pakidev" });
  }
  if (inflight.has(cacheKey)) return inflight.get(cacheKey);

  const task = (async () => {
    try {
      const data = await requestOnce(path, params, { method, timeoutMs });
      noteSuccess();
      if (ttl > 0) cacheSet(cacheKey, data, ttl);
      return data;
    } catch (err) {
      // Bad input (404/400-style) says nothing about provider health.
      if (err.status !== 404) noteFailure();
      throw err;
    } finally {
      inflight.delete(cacheKey);
    }
  })();
  inflight.set(cacheKey, task);
  return task;
}

/* Reject provider-supplied links that point at private or internal addresses before they are signed into a download token. */
let urlCheck = assertPublicHttpUrl;
export function __setUrlCheckForTests(fn) {
  urlCheck = fn || assertPublicHttpUrl;
}

export async function assertSafeMediaUrl(url) {
  try {
    await urlCheck(url);
  } catch {
    throw fail("The service returned a link that cannot be downloaded.", 502, { provider: "pakidev" });
  }
  return url;
}
