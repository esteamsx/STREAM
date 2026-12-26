
import crypto from "crypto";
import ipaddr from "ipaddr.js";
import helmet from "helmet";
import { readSessionToken } from "../services/auth.js";
import { DdosBurstGuard } from "./ddos-burst-guard.js";

export { DdosBurstGuard };

function extractSessionCookie(req) {
  const header = req.headers?.cookie;
  if (!header) return null;
  const match = header.match(/(?:^|;\s*)session=([^;]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function sessionUid(req) {
  const raw = extractSessionCookie(req);
  if (!raw) return null;
  const payload = readSessionToken(raw);
  if (!payload || typeof payload.exp !== "number" || Date.now() >= payload.exp) return null;
  return payload.uid || null;
}

const PRIVATE_GUARD_TAG = '<script nonce="__CSP_NONCE__" src="/incognito-guard.js" defer></script>';
const ACCESS_GUARD_TAG = '<script nonce="__CSP_NONCE__" src="/access-guard.js" defer></script>';
const IOS_MOTION_TAG = '<script nonce="__CSP_NONCE__" src="/ios-motion.js" defer></script>';
const ES_BADGES_TAG = '<script nonce="__CSP_NONCE__" src="/es-badges.js?v=2" defer></script>';
const PRIVATE_GUARD_SKIP = ["/api/", "/embed/", "/s/", "/.well-known/"];
const ALLOW_PRIVATE = /^(1|true|yes)$/i.test(String(process.env.ALLOW_PRIVATE_BROWSING || process.env.ALLOW_PRIVATE_LOGIN || ""));

export const cspNonce = (req, res, next) => {
  const nonce = crypto.randomBytes(16).toString("base64");
  res.locals.nonce = nonce;
  const originalSend = res.send.bind(res);
  res.send = (body) => {
    if (
      typeof body === "string" &&
      res.statusCode < 400 &&
      /^\s*<(!doctype|html)/i.test(body) &&
      body.indexOf("</head>") !== -1 &&
      body.indexOf("/ios-motion.js") === -1 &&
      !PRIVATE_GUARD_SKIP.some((p) => req.path.startsWith(p))
    ) {
      body = body.replace("</head>", IOS_MOTION_TAG + "</head>");
    }
    if (
      typeof body === "string" &&
      res.statusCode < 400 &&
      /^\s*<(!doctype|html)/i.test(body) &&
      body.indexOf("</head>") !== -1 &&
      body.indexOf("/es-badges.js") === -1 &&
      !PRIVATE_GUARD_SKIP.some((p) => req.path.startsWith(p))
    ) {
      body = body.replace("</head>", ES_BADGES_TAG + "</head>");
    }
    if (
      typeof body === "string" &&
      res.statusCode < 400 &&
      /^\s*<(!doctype|html)/i.test(body) &&
      body.indexOf("</head>") !== -1 &&
      body.indexOf("/access-guard.js") === -1 &&
      !PRIVATE_GUARD_SKIP.some((p) => req.path.startsWith(p))
    ) {
      body = body.replace("</head>", ACCESS_GUARD_TAG + "</head>");
    }
    if (
      !ALLOW_PRIVATE &&
      typeof body === "string" &&
      res.statusCode < 400 &&
      /^\s*<(!doctype|html)/i.test(body) &&
      body.indexOf("</head>") !== -1 &&
      body.indexOf("/incognito-guard.js") === -1 &&
      !PRIVATE_GUARD_SKIP.some((p) => req.path.startsWith(p))
    ) {
      body = body.replace("</head>", PRIVATE_GUARD_TAG + "</head>");
    }
    if (typeof body === "string" && body.indexOf("__CSP_NONCE__") !== -1) {
      body = body.split("__CSP_NONCE__").join(nonce);
    }
    return originalSend(body);
  };
  next();
};

export const helmetMiddleware = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
});

export const securityHeaders = (req, res, next) => {
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader("Origin-Agent-Cluster", "?1");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  const nonce = String(res.locals?.nonce || "");
  const proto = String(req.get?.("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  if (req.secure || proto === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  // Begin in report-only mode because the site uses feature-specific third-party
  // scripts. This gives us browser telemetry without breaking auth or ads.
  res.setHeader(
    "Content-Security-Policy-Report-Only",
    [
      "default-src 'self'",
      `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ""} 'unsafe-eval' https:`,
      "style-src 'self' 'unsafe-inline' https:",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      "connect-src 'self' https: wss:",
      "media-src 'self' blob: https:",
      "frame-src 'self' https:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https:",
      "frame-ancestors 'none'",
      "report-uri /api/security/csp-report",
    ].join("; ")
  );
  next();
};


export class SimpleRateLimiter {
  constructor(maxRequests = 100, windowMs = 60000, keyFn = (req) => req.ip, message = "Too many requests. Please slow down.") {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.keyFn = keyFn;
    this.message = message;
    this.hits = new Map();
    setInterval(() => {
      const now = Date.now();
      for (const [key, timestamps] of this.hits) {
        const fresh = timestamps.filter((t) => now - t < this.windowMs);
        if (fresh.length === 0) this.hits.delete(key);
        else if (fresh.length !== timestamps.length) this.hits.set(key, fresh);
      }
    }, Math.max(this.windowMs, 60000)).unref();
  }

  check(key) {
    const now = Date.now();
    const k = key || "unknown";
    const timestamps = (this.hits.get(k) || []).filter((t) => now - t < this.windowMs);
    if (timestamps.length >= this.maxRequests) return false;
    timestamps.push(now);
    this.hits.set(k, timestamps);
    return true;
  }

  middleware() {
    return (req, res, next) => {
      const key = this.keyFn(req) || req.ip;
      if (!this.check(key)) {
        console.warn(`Rate limit exceeded: ${key} on ${req.path}`);
        return res.status(429).json({ error: this.message });
      }
      next();
    };
  }
}

export class DurableRateLimiter extends SimpleRateLimiter {
  constructor(maxRequests, windowMs, keyFn, message, options = {}) {
    super(maxRequests, windowMs, keyFn, message);
    this.bucket = options.bucket || "default";
    this.collection = options.collection || "rate_limits";
    this.getDb = options.getDb || null;
  }

  docId(key) {
    const safe = String(key || "unknown").replace(/[^A-Za-z0-9_.@:-]/g, "_").slice(0, 120);
    return `${this.bucket}__${safe}`;
  }

  async checkShared(key) {
    if (!this.getDb) return true;
    let db;
    try {
      db = this.getDb();
    } catch {
      return true;
    }
    if (!db) return true;
    const ref = db.collection(this.collection).doc(this.docId(key));
    const now = Date.now();
    try {
      return await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const data = snap.exists ? snap.data() : null;
        if (!data || typeof data.resetAt !== "number" || now >= data.resetAt) {
          tx.set(ref, { count: 1, resetAt: now + this.windowMs, bucket: this.bucket });
          return true;
        }
        if ((data.count || 0) >= this.maxRequests) return false;
        tx.set(ref, { count: (data.count || 0) + 1, resetAt: data.resetAt, bucket: this.bucket }, { merge: true });
        return true;
      });
    } catch (err) {
      console.warn(`Durable rate limit unavailable for ${this.bucket}, allowing request: ${err.message}`);
      return true;
    }
  }

  middleware() {
    return (req, res, next) => {
      const key = this.keyFn(req) || req.ip;
      if (!this.check(key)) {
        console.warn(`Rate limit exceeded: ${key} on ${req.path}`);
        return res.status(429).json({ error: this.message });
      }
      this.checkShared(key)
        .then((allowed) => {
          if (allowed) return next();
          console.warn(`Shared rate limit exceeded: ${key} on ${req.path}`);
          res.status(429).json({ error: this.message });
        })
        .catch(() => next());
    };
  }
}

const SUSPICIOUS_PATTERNS = [
  /\.\.\//, /\.\.%2f/i, /\/\.env/i, /\/\.git/i, /etc\/passwd/i,
  /<script/i, /javascript:/i, /union.*select/i, /drop\s+table/i,
];

export const suspiciousRequestDetector = (req, res, next) => {
  if (SUSPICIOUS_PATTERNS.some((p) => p.test(req.url))) {
    console.warn(`Suspicious request: ${req.ip} - ${req.url}`);
    return res.status(403).json({ error: "Access denied" });
  }
  next();
};

const FRONTEND_GUARD_SKIP = ["/api/", "/embed/", "/health", "/.well-known/", "/robots.txt", "/sitemap", "/site.webmanifest", "/favicon", "/apple-touch-icon", "/og.png", "/icon-"];
const PREVIEW_BOTS = /(facebookexternalhit|facebot|twitterbot|whatsapp|telegrambot|linkedinbot|slackbot|discordbot|skypeuripreview|pinterest|redditbot|applebot|googlebot|bingbot)/i;
const COPY_TOOLS = /(curl|wget|httrack|webcopy|sitesucker|webzip|teleport|offline explorer|python-requests|python-urllib|python\/|aiohttp|httpx|scrapy|go-http-client|libwww|lwp|node-fetch|undici|axios|java\/|apache-httpclient|okhttp|postman|insomnia|httpie|guzzle|mechanize|colly|rest-client|powershell|winhttp|nikto|sqlmap|masscan|zgrab)/i;

export const frontendGuard = (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const p = req.path;
  if (FRONTEND_GUARD_SKIP.some((x) => p.startsWith(x))) return next();
  const ua = String(req.get("user-agent") || "");
  if (PREVIEW_BOTS.test(ua)) return next();

  const site = req.get("sec-fetch-site");
  const mode = req.get("sec-fetch-mode");
  let why = null;
  if (!ua || COPY_TOOLS.test(ua)) why = "copy-tool";
  else if (site === "cross-site" && mode && mode !== "navigate") why = "cross-site";   // visiting from a link is fine, loading our files from another site is not
  if (!why) return next();

  if (why === "cross-site") res.locals.noRefusalCount = true;
  res.setHeader("Cache-Control", "no-store");
  return res.status(403).type("text/plain").send("Forbidden");
};

export const ROBOTS_TXT = `User-agent: *
Disallow: /
Allow: /og.png
Allow: /favicon.ico
Allow: /favicon.svg
Allow: /apple-touch-icon.png
Allow: /icon-192.png
Allow: /icon-512.png
Allow: /site.webmanifest

User-agent: Twitterbot
Allow: /

User-agent: facebookexternalhit
Allow: /

User-agent: Facebot
Allow: /

User-agent: WhatsApp
Allow: /

User-agent: TelegramBot
Allow: /

User-agent: Discordbot
Allow: /

User-agent: Slackbot-LinkExpanding
Allow: /

User-agent: LinkedInBot
Allow: /

User-agent: Applebot
Allow: /

User-agent: SkypeUriPreview
Allow: /
`;

function parseBlocklist(raw) {
  const entries = String(raw || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const ranges = {};
  let i = 0;
  for (const entry of entries) {
    try {
      const range = entry.includes("/")
        ? ipaddr.parseCIDR(entry)
        : [ipaddr.parse(entry), ipaddr.parse(entry).kind() === "ipv6" ? 128 : 32];
      ranges[`blocked_${i++}`] = range;
    } catch {
      console.warn(`Ignoring invalid BLOCKED_IPS entry: "${entry}"`);
    }
  }
  return ranges;
}

const BLOCKED_RANGES = parseBlocklist(process.env.BLOCKED_IPS);
const HAS_BLOCKED_RANGES = Object.keys(BLOCKED_RANGES).length > 0;
const NO_MATCH = "__none__";

export const ipBlocklist = (req, res, next) => {
  if (!HAS_BLOCKED_RANGES) return next();

  let addr;
  try {
    addr = ipaddr.process(req.ip);
  } catch {
    return next();
  }

  const matched = ipaddr.subnetMatch(addr, BLOCKED_RANGES, NO_MATCH);
  if (matched !== NO_MATCH) {
    console.warn(`Blocked IP: ${req.ip} (${matched}) - ${req.path}`);
    return res.status(403).send("Forbidden");
  }
  next();
};

export const permissionsPolicy = (req, res, next) => {
  res.setHeader(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=(self), usb=(), payment=(self \"https://checkout.paystack.com\" \"https://js.paystack.co\"), interest-cohort=()"
  );
  next();
};

export const hppGuard = (req, res, next) => {
  for (const key of Object.keys(req.query)) {
    if (Array.isArray(req.query[key])) {
      req.query[key] = req.query[key][req.query[key].length - 1];
    }
  }
  next();
};

const PROBE_PATH_PREFIXES = [
  "/wp-admin", "/wp-login", "/wp-content", "/wp-includes", "/xmlrpc.php",
  "/phpmyadmin", "/pma", "/.aws", "/.ssh", "/.docker", "/config.json",
  "/server-status", "/actuator", "/.well-known/traffic-advice",
];

export const probePathTrap = (req, res, next) => {
  const p = req.path.toLowerCase();
  if (PROBE_PATH_PREFIXES.some((prefix) => p.startsWith(prefix))) {
    console.warn(`Blocked known-probe path: ${req.ip} - ${req.path}`);
    return res.status(404).end();
  }
  next();
};

const STATIC_ASSET_EXT = /\.(?:js|mjs|css|map|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|json|wasm|bin|mp3|mp4|webm|txt|webmanifest)$/i;
export function isStaticAssetPath(pathname) {
  const p = String(pathname || "");
  return STATIC_ASSET_EXT.test(p) || p.startsWith("/vendor/");
}

export class RepeatedRefusalGuard {
  constructor(maxRefusals = 15, windowMs = 5 * 60 * 1000, banMs = 30 * 60 * 1000) {
    this.maxRefusals = maxRefusals;
    this.windowMs = windowMs;
    this.banMs = banMs;
    this.refusals = new Map();
    this.bannedUntil = new Map();
    this.uidRefusals = new Map();
    this.uidBannedUntil = new Map();
    setInterval(() => {
      const now = Date.now();
      for (const [ip, timestamps] of this.refusals) {
        const fresh = timestamps.filter((t) => now - t < this.windowMs);
        if (fresh.length === 0) this.refusals.delete(ip);
        else if (fresh.length !== timestamps.length) this.refusals.set(ip, fresh);
      }
      for (const [ip, expiry] of this.bannedUntil) {
        if (now >= expiry) this.bannedUntil.delete(ip);
      }
      for (const [uid, timestamps] of this.uidRefusals) {
        const fresh = timestamps.filter((t) => now - t < this.windowMs);
        if (fresh.length === 0) this.uidRefusals.delete(uid);
        else if (fresh.length !== timestamps.length) this.uidRefusals.set(uid, fresh);
      }
      for (const [uid, expiry] of this.uidBannedUntil) {
        if (now >= expiry) this.uidBannedUntil.delete(uid);
      }
    }, Math.max(this.windowMs, 60000)).unref();
  }

  middleware() {
    return (req, res, next) => {
      if (req.method === "GET" && isStaticAssetPath(req.path)) return next();
      const ip = req.ip;
      const now = Date.now();
      const uid = sessionUid(req);

      if (uid) {
        const uidBanned = this.uidBannedUntil.get(uid);
        if (uidBanned && now < uidBanned) {
          return res.status(403).send("Forbidden");
        } else if (uidBanned) {
          this.uidBannedUntil.delete(uid);
        }
      }

      const bannedUntil = this.bannedUntil.get(ip);
      if (bannedUntil && now < bannedUntil) {
        if (uid) return next();
        return res.status(403).send("Forbidden");
      } else if (bannedUntil) {
        this.bannedUntil.delete(ip);
      }

      res.on("finish", () => {
        if (res.statusCode !== 403) return;
        if (res.locals && res.locals.noRefusalCount) return;
        if (req.path.startsWith("/api/v1/") || req.path.startsWith("/embed/")) return;

        if (uid) {
          const uidHits = (this.uidRefusals.get(uid) || []).filter((t) => now - t < this.windowMs);
          uidHits.push(now);
          this.uidRefusals.set(uid, uidHits);
          if (uidHits.length >= this.maxRefusals) {
            console.warn(`Auto-banning account ${uid} for ${Math.round(this.banMs / 60000)}min after ${uidHits.length} refused requests.`);
            this.uidBannedUntil.set(uid, now + this.banMs);
            this.uidRefusals.delete(uid);
          }
          return;
        }

        const hits = (this.refusals.get(ip) || []).filter((t) => now - t < this.windowMs);
        hits.push(now);
        this.refusals.set(ip, hits);
        if (hits.length >= this.maxRefusals) {
          console.warn(`Auto-banning ${ip} for ${Math.round(this.banMs / 60000)}min after ${hits.length} refused requests.`);
          this.bannedUntil.set(ip, now + this.banMs);
          this.refusals.delete(ip);
        }
      });

      next();
    };
  }
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CSRF_EXEMPT_PREFIXES = ["/api/v1/", "/embed/"];

// Server-to-server calls (no browser, no cookies): the bot service asks the site to send expiry emails with the shared internal key.
const NO_ORIGIN_EXEMPT_PATHS = ["/api/paystack/webhook", "/api/internal/bot-notify"];
// Every deployed bot calls this family directly (axios, no browser, no Origin header) using its own signed
// owner token -- that token is the real authentication here, not the Origin header this guard otherwise checks.
const NO_ORIGIN_EXEMPT_PREFIXES = ["/api/internal/bot-owner/"];
const NO_ORIGIN_EXEMPT_EXACT_EXTRA = ["/api/webhooks/github"]; // GitHub sends no Origin header; the HMAC signature is the real auth.

export const crossOriginWriteGuard = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  if (CSRF_EXEMPT_PREFIXES.some((p) => req.path.startsWith(p))) return next();

  const origin = req.get("origin");

  if (!origin || origin === "null") {
    if (NO_ORIGIN_EXEMPT_PATHS.includes(req.path) || NO_ORIGIN_EXEMPT_EXACT_EXTRA.includes(req.path) || NO_ORIGIN_EXEMPT_PREFIXES.some((p) => req.path.startsWith(p))) return next();
    console.warn(`Blocked write with missing origin: ${req.ip} -> ${req.method} ${req.path}`);
    return res.status(403).json({ error: "Unauthorized Access." });
  }

  let originHost;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return res.status(403).json({ error: "Access denied" });
  }

  if (originHost === String(req.headers.host || "").toLowerCase()) return next();

  console.warn(`Blocked cross-origin write: ${req.ip} - ${origin} -> ${req.method} ${req.path}`);
  return res.status(403).json({ error: "Access denied" });
};

export const requireSiteOrigin = (req, res, next) => {
  const origin = req.get("origin");
  let originHost = null;
  try {
    originHost = origin ? new URL(origin).host.toLowerCase() : null;
  } catch {
    originHost = null;
  }
  if (!originHost || originHost !== String(req.headers.host || "").toLowerCase()) {
    console.warn(`Blocked request with missing/mismatched origin: ${req.ip} -> ${req.method} ${req.path} origin=${origin || "none"}`);
    return res.status(403).json({ error: "Unauthorized Access." });
  }
  next();
};
