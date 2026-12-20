// Thin client for the official Heroku Platform API (https://devcenter.heroku.com/articles/platform-api-reference).
// The API token lives only in this process (env var) and is never logged or returned to callers.
const ACCEPT = "application/vnd.heroku+json; version=3";

export class HerokuError extends Error {
  constructor(message, { status = 0, code = "error", retryAfterMs = 0, apiId = null } = {}) {
    super(message);
    this.name = "HerokuError";
    this.status = status;
    this.code = code;
    this.retryAfterMs = retryAfterMs;
    this.apiId = apiId;
  }
  get retryable() {
    return this.code === "rate_limited" || this.code === "unavailable";
  }
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function classify(status, apiId) {
  if (status === 401) return "auth_expired";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status === 409) return "conflict";
  if (status === 422 || apiId === "invalid_params") return "invalid";
  if (status >= 500) return "unavailable";
  return "bad_request";
}

export class HerokuClient {
  constructor(config, { fetchImpl = globalThis.fetch, sleep = defaultSleep, now = Date.now } = {}) {
    this.cfg = config.heroku;
    this.fetch = fetchImpl;
    this.sleep = sleep;
    this.now = now;
    this.token = this.cfg.apiKey;
    this.tokenExpiresAt = 0; // only meaningful for tokens minted from a refresh token
    this.authState = this.token || this.cfg.refreshToken ? "ok" : "missing";
    this.rateLimitRemaining = null;
    this.lastAuthFailureAt = 0;
  }

  get configured() {
    return !!(this.cfg.apiKey || (this.cfg.refreshToken && this.cfg.clientSecret));
  }

  get usable() {
    return this.configured && this.authState === "ok";
  }

  rateLimitLow(threshold = 300) {
    return this.rateLimitRemaining != null && this.rateLimitRemaining < threshold;
  }

  async #refreshAccessToken() {
    if (!(this.cfg.refreshToken && this.cfg.clientSecret)) return false;
    const body = new URLSearchParams({
      grant_type: "refresh_token", refresh_token: this.cfg.refreshToken, client_secret: this.cfg.clientSecret,
    });
    let resp;
    try {
      resp = await this.fetch(`${this.cfg.oauthBase}/oauth/token`, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body,
        signal: AbortSignal.timeout(this.cfg.requestTimeoutMs),
      });
    } catch {
      return false;
    }
    if (!resp.ok) return false;
    const data = await resp.json().catch(() => null);
    if (!data || typeof data.access_token !== "string") return false;
    this.token = data.access_token;
    this.tokenExpiresAt = this.now() + Math.max(60, Number(data.expires_in) || 28800) * 900; // refresh at 90% of life
    this.authState = "ok";
    return true;
  }

  async #ensureToken() {
    if (!this.configured) throw new HerokuError("Heroku credentials are not configured.", { status: 401, code: "auth_missing" });
    if (this.authState === "expired" && !(this.cfg.refreshToken && this.cfg.clientSecret)) {
      throw new HerokuError("Heroku credentials were rejected. Replace HEROKU_API_KEY.", { status: 401, code: "auth_expired" });
    }
    const needsRefresh = this.cfg.refreshToken && this.cfg.clientSecret && (!this.token || (this.tokenExpiresAt && this.now() >= this.tokenExpiresAt));
    if (needsRefresh && !(await this.#refreshAccessToken())) {
      this.authState = "expired";
      throw new HerokuError("Heroku OAuth refresh failed.", { status: 401, code: "auth_expired" });
    }
  }

  async request(method, path, { body, headers = {}, retryable = method !== "POST", raw = false } = {}) {
    await this.#ensureToken();
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      let resp;
      try {
        resp = await this.fetch(`${this.cfg.apiBase}${path}`, {
          method,
          headers: {
            Accept: ACCEPT, Authorization: `Bearer ${this.token}`,
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...headers,
          },
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(this.cfg.requestTimeoutMs),
        });
      } catch (err) {
        if (retryable && attempt < this.cfg.maxRetries) {
          await this.sleep(this.#backoff(attempt++));
          continue;
        }
        throw new HerokuError(err.name === "TimeoutError" ? "Heroku did not respond in time." : "Could not reach Heroku.", { code: "unavailable" });
      }

      const remaining = Number(resp.headers.get("ratelimit-remaining"));
      if (Number.isFinite(remaining) && resp.headers.has("ratelimit-remaining")) this.rateLimitRemaining = remaining;

      if (resp.ok) {
        if (this.authState !== "ok") this.authState = "ok";
        if (raw) return resp;
        if (resp.status === 204) return null;
        return resp.json().catch(() => null);
      }

      const data = await resp.json().catch(() => ({}));
      const apiId = data && typeof data.id === "string" ? data.id : null;
      const message = (data && typeof data.message === "string" ? data.message : `Heroku returned HTTP ${resp.status}.`).slice(0, 300);

      if (resp.status === 401 && !refreshed && this.cfg.refreshToken && this.cfg.clientSecret) {
        refreshed = true;
        if (await this.#refreshAccessToken()) continue;
      }
      if (resp.status === 401) {
        this.authState = "expired";
        this.lastAuthFailureAt = this.now();
      }
      const code = classify(resp.status, apiId);
      const retryAfterMs = Math.min(60000, Math.max(0, (Number(resp.headers.get("retry-after")) || 0) * 1000));
      const canRetry = code === "rate_limited" || (code === "unavailable" && retryable);
      if (canRetry && attempt < this.cfg.maxRetries) {
        await this.sleep(code === "rate_limited" ? Math.max(retryAfterMs, this.#backoff(attempt, 2000)) : this.#backoff(attempt));
        attempt++;
        continue;
      }
      throw new HerokuError(message, { status: resp.status, code, retryAfterMs, apiId });
    }
  }

  #backoff(attempt, base = 500) {
    return Math.min(15000, base * 2 ** attempt) + Math.floor(Math.random() * 250);
  }

  // ---- account ----
  getAccount() { return this.request("GET", "/account"); }

  // ---- apps ----
  async createApp(name) {
    const common = { name, region: this.cfg.region, stack: this.cfg.stack };
    try {
      return this.cfg.team
        ? await this.request("POST", "/teams/apps", { body: { ...common, team: this.cfg.team } })
        : await this.request("POST", "/apps", { body: common });
    } catch (err) {
      if (err instanceof HerokuError && err.code === "invalid" && /taken|already/i.test(err.message)) err.code = "name_taken";
      throw err;
    }
  }
  getApp(name) { return this.request("GET", `/apps/${encodeURIComponent(name)}`); }
  async deleteApp(name) {
    try { await this.request("DELETE", `/apps/${encodeURIComponent(name)}`); }
    catch (err) { if (!(err instanceof HerokuError && err.code === "not_found")) throw err; }
  }

  // ---- config ----
  setConfigVars(app, vars) { return this.request("PATCH", `/apps/${encodeURIComponent(app)}/config-vars`, { body: vars }); }

  // ---- source + builds ----
  createSource() { return this.request("POST", "/sources"); }

  async uploadSource(putUrl, buffer) {
    let lastErr;
    for (let attempt = 0; attempt <= this.cfg.maxRetries; attempt++) {
      try {
        const resp = await this.fetch(putUrl, { method: "PUT", body: buffer, headers: { "Content-Length": String(buffer.length) }, signal: AbortSignal.timeout(Math.max(this.cfg.requestTimeoutMs, 120000)) });
        if (resp.ok) return;
        lastErr = new HerokuError(`Source upload failed (HTTP ${resp.status}).`, { status: resp.status, code: resp.status >= 500 ? "unavailable" : "bad_request" });
        if (resp.status < 500 && resp.status !== 429) break;
      } catch {
        lastErr = new HerokuError("Source upload did not complete.", { code: "unavailable" });
      }
      await this.sleep(this.#backoff(attempt));
    }
    throw lastErr;
  }

  createBuild(app, { url, version }) {
    return this.request("POST", `/apps/${encodeURIComponent(app)}/builds`, { body: { source_blob: { url, version: version || null } } });
  }
  getBuild(app, id) { return this.request("GET", `/apps/${encodeURIComponent(app)}/builds/${encodeURIComponent(id)}`); }
  getBuildResult(app, id) { return this.request("GET", `/apps/${encodeURIComponent(app)}/builds/${encodeURIComponent(id)}/result`); }
  getRelease(app, id) { return this.request("GET", `/apps/${encodeURIComponent(app)}/releases/${encodeURIComponent(id)}`); }

  // ---- runtime ----
  updateFormation(app, type, { quantity, size }) {
    return this.request("PATCH", `/apps/${encodeURIComponent(app)}/formation/${encodeURIComponent(type)}`, { body: { quantity, ...(size ? { size } : {}) } });
  }
  getFormation(app) { return this.request("GET", `/apps/${encodeURIComponent(app)}/formation`); }
  listDynos(app) { return this.request("GET", `/apps/${encodeURIComponent(app)}/dynos`); }
  restartDynos(app) { return this.request("DELETE", `/apps/${encodeURIComponent(app)}/dynos`); }

  async fetchLogLines(app, lines = 400) {
    const session = await this.request("POST", `/apps/${encodeURIComponent(app)}/log-sessions`, { body: { lines, tail: false }, retryable: true });
    if (!session || typeof session.logplex_url !== "string") throw new HerokuError("Heroku did not return a log session.", { code: "unavailable" });
    // Logplex session URLs are already authenticated by their embedded token; never send our bearer token there.
    const resp = await this.fetch(session.logplex_url, { signal: AbortSignal.timeout(this.cfg.requestTimeoutMs) }).catch(() => null);
    if (!resp || !resp.ok) throw new HerokuError("Could not read the application logs.", { code: "unavailable" });
    const text = await resp.text();
    return text.split(/\r?\n/).filter(Boolean);
  }
}
