const DEFAULT_BASE_URL = "https://apis.emmyhenztech.name.ng";
const DEFAULT_TIMEOUT_MS = 25000;
const UA = "Mozilla/5.0 (compatible; ESTeamsTV/1.0; +https://esteamstv.devs.surf)";

function baseUrl() {
  return String(process.env.EMMY_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function fail(message, status, extra) {
  return Object.assign(new Error(message), { status }, extra || {});
}

export async function emmyGet(name, params = {}, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }
  const qs = query.toString();
  const url = `${baseUrl()}/api/${encodeURIComponent(name)}${qs ? `?${qs}` : ""}`;

  const headers = { Accept: "application/json", "User-Agent": UA };
  if (process.env.EMMY_API_KEY) headers["X-Api-Key"] = process.env.EMMY_API_KEY;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  let text;
  try {
    res = await fetch(url, { headers, signal: controller.signal });
    text = await res.text();
  } catch (err) {
    const timedOut = err && (err.name === "AbortError" || err.name === "TimeoutError");
    console.error(`emmy upstream unreachable endpoint=${name}: ${timedOut ? "timeout" : (err && err.message) || err}`);
    throw fail(timedOut ? "The download service timed out." : "Could not reach the download service right now.", 502, { emmy: name });
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }

  const providerMessage = body && typeof body === "object" && (body.error || body.message);
  if (!res.ok || (body && typeof body === "object" && body.status === false)) {
    console.error(`emmy upstream ${res.status} endpoint=${name}`);
    let status = 502;
    let message = typeof providerMessage === "string" && providerMessage ? providerMessage : `Download service responded ${res.status}.`;
    if (res.status === 400 || res.status === 404 || res.status === 422) status = 404;
    else if (res.status === 429) { status = 503; message = "The download service is busy, try again in a few seconds."; }
    else if (res.status === 401 || res.status === 403) message = "The download service rejected the request.";
    throw fail(message, status, { emmy: name, upstreamStatus: res.status });
  }

  if (!body || typeof body !== "object") throw fail("The download service returned an unreadable response.", 502, { emmy: name });
  const result = body.result !== undefined ? body.result : body.data;
  if (result === undefined || result === null) throw fail("The download service returned an empty result.", 502, { emmy: name });
  return result;
}

export async function firstSuccessful(steps, { budgetMs = 55000 } = {}) {
  const started = Date.now();
  let lastError = null;
  for (const step of steps) {
    if (Date.now() - started > budgetMs) break;
    try {
      const value = await step.run();
      if (value) return value;
    } catch (err) {
      lastError = err;
      console.error(`emmy step failed step=${step.name}: ${(err && err.message) || err}`);
    }
  }
  throw lastError || fail("The download service is not responding right now.", 502);
}

export {
  collectUrls,
  pickMediaUrl,
  deepFind,
  pickText,
  parseCount,
  parseDuration,
  TITLE_KEYS,
  THUMB_KEYS,
  AUTHOR_KEYS,
  DURATION_KEYS,
  probeMedia,
  pickAvatarUrl,
} from "./media-extract.js";
