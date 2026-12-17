const STATIC_ASSET_EXT = /\.(?:js|mjs|css|map|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|json|wasm|bin|mp3|mp4|webm|txt|webmanifest)$/i;

function isStaticAssetPath(pathname) {
  const path = String(pathname || "");
  return STATIC_ASSET_EXT.test(path) || path.startsWith("/vendor/");
}

export class DdosBurstGuard {
  constructor(maxRequests = 200, windowMs = 10000, banMs = 60000, maxEntries = 50000) {
    this.maxRequests = Math.max(1, Number(maxRequests) || 200);
    this.windowMs = Math.max(1, Number(windowMs) || 10000);
    this.banMs = Math.max(1, Number(banMs) || 60000);
    this.maxEntries = Math.max(1, Number(maxEntries) || 50000);
    this.clients = new Map();
  }

  remember(ip, entry) {
    this.clients.delete(ip);
    if (!this.clients.has(ip) && this.clients.size >= this.maxEntries) {
      this.clients.delete(this.clients.keys().next().value);
    }
    this.clients.set(ip, entry);
  }

  middleware() {
    return (req, res, next) => {
      if (req.path.startsWith("/api/v1/hls/")) return next();
      if (req.method === "GET" && isStaticAssetPath(req.path)) return next();
      const ip = String(req.ip || req.socket?.remoteAddress || "unknown");
      const now = Date.now();
      let entry = this.clients.get(ip);

      if (entry && entry.blockedUntil > now) {
        this.remember(ip, entry);
        res.setHeader("Retry-After", String(Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000))));
        return res.status(429).json({ error: "Too many requests. Please try again shortly." });
      }
      if (!entry || now - entry.windowStartedAt >= this.windowMs) {
        entry = { windowStartedAt: now, count: 0, blockedUntil: 0 };
      }

      entry.count += 1;
      if (entry.count > this.maxRequests) {
        entry.blockedUntil = now + this.banMs;
        console.warn(`Burst limit exceeded: ${ip} on ${req.path}; blocked briefly.`);
        this.remember(ip, entry);
        res.setHeader("Retry-After", String(Math.max(1, Math.ceil(this.banMs / 1000))));
        return res.status(429).json({ error: "Too many requests. Please try again shortly." });
      }

      this.remember(ip, entry);
      next();
    };
  }
}
